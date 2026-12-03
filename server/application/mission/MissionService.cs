using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using server.application.reward;
using server.domain;
using server.domain.mission;
using server.domain.player;
using server.infrastructure;
using server.infrastructure.player;
using static server.shared.constants.player.PlayerCacheConstants;

namespace server.application.mission;

public enum MissionState
{
    InProgress,
    Claimable,
    Claimed,
}

public sealed record MissionView(
    int MissionId,
    string Name,
    MissionConditionType ConditionType,
    int Current,
    int Target,
    MissionState State,
    IReadOnlyList<RewardView> Rewards);

public sealed record MissionClaimResult(int MissionId, IReadOnlyList<GrantedReward> Rewards, int Gold);

/// <summary>ミッションの一覧と受け取り。</summary>
public sealed class MissionService(
    IDbContextFactory<AppDbContext> dbContextFactory,
    PlayerForUpdateLockService playerForUpdateLockService,
    IMissionRepository missionRepository,
    RewardResolver rewardResolver,
    PlayerRewardGranter playerRewardGranter,
    IMemoryCache cache)
{
    public const string NotClaimableMessage = "受け取れるミッションではありません。";

    /// <summary>今の状態で達成しているミッションのビットを書き足してから、一覧を返す。プレイヤーがいなければ null。</summary>
    public async Task<IReadOnlyList<MissionView>?> GetMissionsAsync(PlayerId playerId)
    {
        await using var dbContext = await dbContextFactory.CreateDbContextAsync();
        var player = await dbContext.Players
            .AsNoTracking()
            .SingleOrDefaultAsync(x => x.Id == playerId.Value);
        if (player is null)
        {
            return null;
        }

        var snapshot = await LoadSnapshotAsync(dbContext, player);
        var newBits = MissionEvaluator.AchievedBits(missionRepository.GetAll(), snapshot) & ~player.MissionAchievedFlags;
        if (newBits != 0)
        {
            await AddAchievedBitsAsync(dbContext, playerId.Value, newBits);
        }

        var achieved = player.MissionAchievedFlags | newBits;
        var masteredJobs = await LoadMasteredJobsAsync(dbContext, playerId.Value);
        var views = new List<MissionView>();
        foreach (var mission in missionRepository.GetAll())
        {
            var state = ResolveState(mission, achieved, player.MissionClaimedFlags);
            var evaluated = MissionEvaluator.Evaluate(mission, snapshot);
            // 達成済みのものは、今の状態（転生でレベルが下がったなど）にかかわらず満タンで出す
            var progress = state == MissionState.InProgress
                ? evaluated
                : new MissionProgress(evaluated.Target, evaluated.Target);
            views.Add(new MissionView(
                mission.Id,
                mission.Name,
                mission.ConditionType,
                progress.Current,
                progress.Target,
                state,
                await rewardResolver.ToViewsAsync(mission.Rewards, masteredJobs, includeChoices: state == MissionState.Claimable)));
        }

        return views;
    }

    public async Task<MissionClaimResult> ClaimAsync(PlayerId playerId, int missionId, int? selectedItemId, DateTimeOffset now)
    {
        var mission = missionRepository.Get(missionId)
            ?? throw new KeyNotFoundException($"ミッションが見つかりません。 missionId={missionId}");

        await using var dbContext = await dbContextFactory.CreateDbContextAsync();
        await using var transaction = dbContext.Database.IsRelational()
            ? await dbContext.Database.BeginTransactionAsync()
            : null;

        var player = await playerForUpdateLockService.LockPlayerAsync(dbContext, playerId.Value);
        if ((player.MissionClaimedFlags & mission.Bit) != 0)
        {
            throw new DomainException(NotClaimableMessage);
        }

        if ((player.MissionAchievedFlags & mission.Bit) == 0)
        {
            var snapshot = await LoadSnapshotAsync(dbContext, player);
            if (!MissionEvaluator.Evaluate(mission, snapshot).IsAchieved)
            {
                throw new DomainException(NotClaimableMessage);
            }

            player.MissionAchievedFlags |= mission.Bit;
        }

        var masteredJobs = await LoadMasteredJobsAsync(dbContext, playerId.Value);
        var granted = await rewardResolver.ResolveAsync(mission.Rewards, masteredJobs, selectedItemId);
        await playerRewardGranter.GrantAsync(dbContext, player, granted, now);
        player.MissionClaimedFlags |= mission.Bit;

        await dbContext.SaveChangesAsync();
        if (transaction is not null)
        {
            await transaction.CommitAsync();
        }

        cache.Remove(PlayerKey(playerId.Value));
        cache.Remove(AllPlayersKey);
        return new MissionClaimResult(mission.Id, granted, player.Gold);
    }

    /// <summary>一度立ったビットは消さないので、OR で書き足す。</summary>
    private static async Task AddAchievedBitsAsync(AppDbContext dbContext, Guid playerId, long bits)
    {
        if (dbContext.Database.IsRelational())
        {
            await dbContext.Players
                .Where(x => x.Id == playerId)
                .ExecuteUpdateAsync(setters => setters.SetProperty(x => x.MissionAchievedFlags, x => x.MissionAchievedFlags | bits));
            return;
        }

        var entity = await dbContext.Players.SingleAsync(x => x.Id == playerId);
        entity.MissionAchievedFlags |= bits;
        await dbContext.SaveChangesAsync();
    }

    private static MissionState ResolveState(MissionDefinition mission, long achievedFlags, long claimedFlags)
    {
        if ((claimedFlags & mission.Bit) != 0)
        {
            return MissionState.Claimed;
        }

        return (achievedFlags & mission.Bit) != 0 ? MissionState.Claimable : MissionState.InProgress;
    }

    private static async Task<MissionProgressSnapshot> LoadSnapshotAsync(AppDbContext dbContext, PlayerEntity player)
    {
        var treasureMapCount = await dbContext.TreasureMapExpeditions
            .AsNoTracking()
            .CountAsync(x => x.PlayerId == player.Id);
        var hasMarketPurchase = await dbContext.MarketTradeHistories
            .AsNoTracking()
            .AnyAsync(x => x.BuyerId == player.Id);
        var senderId = new PlayerId(player.Id);
        var hasGlobalChatPost = await dbContext.GlobalChatMessages
            .AsNoTracking()
            .AnyAsync(x => x.SenderId == senderId);

        return new MissionProgressSnapshot(
            player.Level,
            player.RebirthCount,
            player.QuestChallengeCount,
            treasureMapCount,
            hasMarketPurchase,
            hasGlobalChatPost,
            (MissionStepFlags)player.MissionStepFlags);
    }

    private static async Task<IReadOnlySet<Job>> LoadMasteredJobsAsync(AppDbContext dbContext, Guid playerId)
    {
        var jobs = await dbContext.PlayerMasterJobs
            .AsNoTracking()
            .Where(x => x.PlayerId == playerId)
            .Select(x => x.Job)
            .ToListAsync();
        return jobs.ToHashSet();
    }
}
