using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.IdentityModel.Tokens;
using System.Text.Json.Serialization;
using System.Linq;
using server.application.announcement;
using server.application.battle;
using server.application.chat;
using server.application.loginbonus;
using server.application.mission;
using server.application.reward;
using server.application.debug;
using server.application.maintenance;
using server.application.pet;
using server.application.quest;
using server.application.ranking;
using server.application.training;
using server.application.player;
using server.domain.announcement;
using server.domain.chat;
using server.domain.game;
using server.domain.loginbonus;
using server.domain.mission;
using server.domain.move;
using server.domain.move.visual;
using server.domain.pet;
using server.domain.player;
using server.domain.quest;
using server.domain.treasuremap;
using server.domain.training;
using server.domain.tutorial;
using server.endpoints;
using server.infrastructure;
using server.infrastructure.announcement;
using server.infrastructure.chat;
using server.infrastructure.game;
using server.infrastructure.loginbonus;
using server.infrastructure.mission;
using server.infrastructure.move;
using server.infrastructure.pet;
using server.infrastructure.player;
using server.application.pet_battle;
using server.domain.pet_battle;
using server.infrastructure.pet_battle;
using server.infrastructure.quest;
using server.infrastructure.quest.room;
using server.infrastructure.quest.run;
using server.infrastructure.training;
using server.infrastructure.treasuremap;
using server.infrastructure.tutorial;
using server.shared.scheduling;

var builder = WebApplication.CreateBuilder(args);

var defaultCorsAllowedOrigins = builder.Environment.IsDevelopment()
    ? new[] { "http://localhost:5173", "https://ayumu203.github.io" }
    : new[] { "https://game.arm203.org" };

var configuredCorsAllowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins")
    .Get<string[]>()?
    .Where(origin => !string.IsNullOrWhiteSpace(origin))
    .Distinct(StringComparer.OrdinalIgnoreCase)
    .ToArray();

var corsAllowedOrigins = configuredCorsAllowedOrigins is { Length: > 0 }
    ? configuredCorsAllowedOrigins
    : defaultCorsAllowedOrigins;

builder.Services.AddCors(options =>
{
    options.AddPolicy("ClientCors", policy =>
    {
        policy
            .WithOrigins(corsAllowedOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

var supabaseProjectUrl = builder.Configuration["Supabase:ProjectUrl"];
var issuer = $"{supabaseProjectUrl?.TrimEnd('/')}/auth/v1";
var supabaseAudience = builder.Configuration["Supabase:JwtAudience"] ?? "authenticated";

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(options =>
{
    options.MetadataAddress = $"{issuer}/.well-known/openid-configuration";
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,
        ValidIssuer = issuer,
        ValidateAudience = true,
        ValidAudience = supabaseAudience,
        ValidateLifetime = true,
        ClockSkew = TimeSpan.FromMinutes(2),
        ValidateIssuerSigningKey = true
    };
    options.Events = new JwtBearerEvents
    {
        OnMessageReceived = context =>
        {
            var accessToken = context.Request.Query["access_token"];
            var path = context.HttpContext.Request.Path;

            if (!string.IsNullOrWhiteSpace(accessToken) && (path.StartsWithSegments("/quest-hubs/runs") || path.StartsWithSegments("/player-hubs/presence")))
            {
                context.Token = accessToken;
            }

            return Task.CompletedTask;
        }
    };

    if (builder.Environment.IsDevelopment())
    {
        options.RequireHttpsMetadata = false;
    }
});

builder.Services.AddAuthorization();
builder.Services.AddExceptionHandler<ApiExceptionHandler>();
builder.Services.AddProblemDetails();
builder.Services.ConfigureHttpJsonOptions(options =>
{
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter());
});
builder.Services.AddSignalR();
builder.Services.AddMemoryCache();

var supabaseConnectionString = builder.Configuration.GetConnectionString("Supabase")
    ?? throw new InvalidOperationException("Connection string 'Supabase' is not configured.");

var rankingEnabled = builder.Configuration.GetValue<bool>("Ranking:Enabled");

builder.Services.AddDbContextFactory<AppDbContext>(options =>
{
    options.UseNpgsql(supabaseConnectionString, npgsqlOptions =>
    {
        npgsqlOptions.MigrationsHistoryTable("__EFMigrationsHistory", "internal");
    });
    options.ConfigureWarnings(warnings =>
        warnings.Ignore(RelationalEventId.PendingModelChangesWarning));
});

builder.Services.AddScoped<IPlayerRepository, SupabasePlayerRepository>();
builder.Services.AddScoped<IPlayerMutationService, DbPlayerMutationService>();
builder.Services.AddScoped<IPlayerRebirthExecutor, DbPlayerRebirthExecutor>();
builder.Services.AddScoped<IPlayerRebirthHistoryRepository, DbPlayerRebirthHistoryRepository>();
builder.Services.AddScoped<IPlayerRoleRepository, DbPlayerRoleRepository>();
builder.Services.AddSingleton(DebugSettings.FromConfiguration(builder.Configuration));
builder.Services.AddScoped<DebugAccessService>();
builder.Services.AddScoped<DebugPlayerService>();
builder.Services.AddScoped<DebugInventoryService>();
builder.Services.AddScoped<DebugTemplateService>();
builder.Services.AddScoped<DebugWaitService>();
builder.Services.AddScoped<DebugLoginService>();
builder.Services.AddScoped<PlayerForUpdateLockService>();
builder.Services.AddScoped<IPlayerEquipmentRepository, DbPlayerEquipmentRepository>();
builder.Services.AddScoped<IPlayerItemStackRepository, DbPlayerItemStackRepository>();
builder.Services.AddSingleton<ITreasureMapRepository, CsvTreasureMapRepository>();
builder.Services.AddSingleton<ITreasureMapRewardPoolRepository, CsvTreasureMapRewardPoolRepository>();
builder.Services.AddScoped<ITreasureMapExpeditionRepository, DbTreasureMapExpeditionRepository>();
builder.Services.AddScoped<ITreasureMapClaimHistoryRepository, DbTreasureMapClaimHistoryRepository>();
builder.Services.AddSingleton<IEquipmentRepository, CsvEquipmentRepository>();
builder.Services.AddSingleton<IItemRepository, CsvItemRepository>();
builder.Services.AddScoped<IMarketListingRepository, DbMarketListingRepository>();
builder.Services.AddScoped<IMarketTradeHistoryRepository, DbMarketTradeHistoryRepository>();
builder.Services.AddScoped<IItemDeletionLogRepository, DbItemDeletionLogRepository>();
builder.Services.AddSingleton<IJobProfileRepository, CsvJobProfileRepository>();
builder.Services.AddSingleton<IJobRoadmapRankRepository, CsvJobRoadmapRankRepository>();
builder.Services.AddSingleton<IGameSettingRepository, CsvGameSettingRepository>();
builder.Services.AddScoped<IPlayerDailyLoginRecorder, DbPlayerDailyLoginRecorder>();
builder.Services.AddScoped<PlayerDailyLoginService>();
builder.Services.AddSingleton<ILoginBonusRewardRepository, CsvLoginBonusRewardRepository>();
builder.Services.AddSingleton<ChangeJobItemChoiceResolver>();
builder.Services.AddSingleton<RewardResolver>();
builder.Services.AddSingleton<PlayerRewardGranter>();
builder.Services.AddScoped<LoginBonusService>();
builder.Services.AddSingleton<IMissionRepository, CsvMissionRepository>();
builder.Services.AddScoped<IMissionEventRecorder, DbMissionEventRecorder>();
builder.Services.AddScoped<MissionService>();
builder.Services.AddSingleton<IStatusRankThresholdRepository, CsvStatusRankThresholdRepository>();
builder.Services.AddSingleton<ICombatIndexWeightRepository, CsvCombatIndexWeightRepository>();
builder.Services.AddSingleton<ICombatIndexRankThresholdRepository, CsvCombatIndexRankThresholdRepository>();
builder.Services.AddScoped<IChatRoomRepository, DbChatRoomRepository>();
builder.Services.AddScoped<IGlobalChatRoomRepository, DbGlobalChatRoomRepository>();
builder.Services.AddScoped<IThreadRepository, DbThreadRepository>();
builder.Services.AddScoped<IAnnouncementRepository, DbAnnouncementRepository>();
builder.Services.AddScoped<AnnouncementService>();
builder.Services.AddSingleton<ITrainingEnemyRepository, CsvTrainingEnemyRepository>();
builder.Services.AddSingleton<IMoveRepository, CsvMoveRepository>();
builder.Services.AddSingleton<IMoveVisualEffectRepository, CsvMoveVisualEffectRepository>();
builder.Services.AddSingleton<ITutorialMessageRepository, CsvTutorialMessageRepository>();
builder.Services.AddSingleton<IJobMoveLearningRuleRepository, CsvJobMoveLearningRuleRepository>();
builder.Services.AddSingleton<IQuestStageRepository, CsvQuestStageRepository>();
builder.Services.AddSingleton<IQuestEnemyDefinitionRepository, CsvQuestEnemyDefinitionRepository>();
builder.Services.AddSingleton<IQuestEndlessConfigRepository, CsvQuestEndlessConfigRepository>();
builder.Services.AddSingleton<IQuestMirrorConfigRepository, CsvQuestMirrorConfigRepository>();
builder.Services.AddSingleton<IQuestEndlessEnemyTemplateRepository, CsvQuestEndlessEnemyTemplateRepository>();
builder.Services.AddSingleton<IQuestNpcTemplateRepository, CsvQuestNpcTemplateRepository>();
builder.Services.AddScoped<IQuestRoomRepository, DbQuestRoomRepository>();
builder.Services.AddScoped<IQuestRunRepository, DbQuestRunRepository>();
builder.Services.AddScoped<IQuestInProgressGuard, QuestInProgressGuard>();
builder.Services.AddScoped<IPlayerPetRepository, DbPlayerPetRepository>();
builder.Services.AddScoped<IPetTrainingExecutor, DbPetTrainingExecutor>();
builder.Services.AddScoped<IPetBattleRoomRepository, DbPetBattleRoomRepository>();
builder.Services.AddScoped<IPetBattleRunRepository, DbPetBattleRunRepository>();
builder.Services.AddScoped<IPlayerPetBattleStatsRepository, DbPlayerPetBattleStatsRepository>();
builder.Services.AddScoped<IMatchingCandidateRepository, DbMatchingCandidateRepository>();
builder.Services.AddScoped<PetBattleSnapshotFactory>();
builder.Services.AddScoped<PetBattleRunFactory>();
builder.Services.AddScoped<PetBattleService>();
builder.Services.AddScoped<PetBattleResponseMapper>();
builder.Services.AddSingleton<PetBattleRunDeadlineSignal>();
builder.Services.AddHostedService<PetBattleRunTimeoutBackgroundService>();
builder.Services.AddScoped<BattleService>();
builder.Services.AddScoped<QuestSnapshotFactory>();
builder.Services.AddScoped<QuestBattleFactory>();
builder.Services.AddScoped<QuestRunFactory>();
builder.Services.AddSingleton<QuestEndlessFloorGenerator>();
builder.Services.AddScoped<QuestNpcAssignmentService>();
builder.Services.AddScoped<QuestPetActionService>();
builder.Services.AddScoped<IMirrorCandidateRepository, DbMirrorCandidateRepository>();
builder.Services.AddScoped<QuestMirrorEnemyPlanService>();
builder.Services.AddScoped<QuestRoomService>();
builder.Services.AddScoped<QuestRunService>();
builder.Services.AddScoped<PetService>();
builder.Services.AddScoped<QuestResponseMapper>();
builder.Services.AddSingleton<QuestRunDeadlineSignal>();
builder.Services.AddHostedService<QuestRunTimeoutBackgroundService>();
builder.Services.AddScoped<TrainingBattleFactory>();
builder.Services.AddScoped<TrainingOutcomeJudge>();
builder.Services.AddScoped<TrainingExpCalculator>();
builder.Services.AddScoped<TrainingWeaponMasteryPolicy>();
builder.Services.AddScoped<EquipmentStatusResolver>();
builder.Services.AddSingleton<StatusRankEvaluator>();
builder.Services.AddSingleton<CombatIndexCalculator>();
builder.Services.AddSingleton<CombatIndexRankEvaluator>();
builder.Services.AddScoped<ItemStatBoostService>();
builder.Services.AddScoped<PlayerJobService>();
builder.Services.AddScoped<JobRoadmapService>();
builder.Services.AddScoped<PlayerMoveSetService>();
builder.Services.AddScoped<PlayerMoveSetSanitizer>();
builder.Services.AddSingleton(_ => new PlayerPresenceTracker(TimeProvider.System));
builder.Services.AddScoped<PlayerRebirthService>();
builder.Services.AddScoped<PlayerDataResetService>();
builder.Services.AddScoped<MarketPurchaseService>();
builder.Services.AddScoped<DevelopmentDataCleanupService>();
builder.Services.AddScoped<QuestDataCleanupService>();
builder.Services.AddScoped<RankingAggregationService>();
builder.Services.AddScoped<RankingReadService>();
builder.Services.AddScoped<ChatService>();
builder.Services.AddScoped<GlobalChatService>();
builder.Services.AddScoped<ThreadService>();
builder.Services.AddScoped<TrainingService>();
if (rankingEnabled)
{
    builder.Services.AddHostedService<RankingRebuildBackgroundService>();
}

builder.Services.AddHostedService<QuestDataCleanupBackgroundService>();

var app = builder.Build();

app.UseCors("ClientCors");
app.UseExceptionHandler();
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/", () => Results.Ok(new { message = "Hello World!" }));
app.MapPlayerEndpoints();
app.MapLoginBonusEndpoints();
app.MapMissionEndpoints();
app.MapItemEndpoints();
app.MapQuestEndpoints();
app.MapPetEndpoints();
app.MapPetBattleEndpoints();
app.MapChatEndpoints();
app.MapThreadEndpoints();
app.MapTrainingEndpoints();
app.MapTreasureMapEndpoints();
app.MapRankingEndpoints();
app.MapAnnouncementEndpoints();
app.MapTutorialEndpoints();
app.MapMaintenanceEndpoints();
app.MapDebugEndpoints();

app.Run();
