using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using server.application.mission;
using server.application.reward;
using server.domain;
using server.domain.mission;
using server.domain.player;
using server.infrastructure;
using server.infrastructure.player;
using Xunit;

namespace server.tests;

public class MissionServiceTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 2, 3, 0, 0, TimeSpan.Zero);

    [Fact]
    public async Task GetMissionsAsync_ExistingLevel30Player_MarksLevelMissionClaimableAndSavesBit()
    {
        var databaseName = NewDatabaseName();
        var playerId = await SeedPlayerAsync(databaseName, level: 30);

        var missions = await CreateService(databaseName).GetMissionsAsync(playerId);

        missions!.Single(x => x.MissionId == 22).State.Should().Be(MissionState.Claimable);
        missions!.Single(x => x.MissionId == 23).State.Should().Be(MissionState.InProgress);
        missions!.Single(x => x.MissionId == 23).Current.Should().Be(30);
        await using var verify = CreateDbContext(databaseName);
        var entity = await verify.Players.SingleAsync();
        (entity.MissionAchievedFlags & (1L << 21)).Should().NotBe(0);
    }

    [Fact]
    public async Task ClaimAsync_AchievedGoldMission_AddsGoldAndSetsClaimedBit()
    {
        var databaseName = NewDatabaseName();
        var playerId = await SeedPlayerAsync(databaseName, questChallengeCount: 1, gold: 10);

        var result = await CreateService(databaseName).ClaimAsync(playerId, 1, null, Now);

        result.Gold.Should().Be(1010);
        await using var verify = CreateDbContext(databaseName);
        var entity = await verify.Players.SingleAsync();
        (entity.MissionClaimedFlags & 1L).Should().Be(1L);
    }

    [Fact]
    public async Task ClaimAsync_Twice_Throws()
    {
        var databaseName = NewDatabaseName();
        var playerId = await SeedPlayerAsync(databaseName, questChallengeCount: 1);
        var service = CreateService(databaseName);
        await service.ClaimAsync(playerId, 1, null, Now);

        var act = () => service.ClaimAsync(playerId, 1, null, Now);

        await act.Should().ThrowAsync<DomainException>().WithMessage(MissionService.NotClaimableMessage);
    }

    [Fact]
    public async Task ClaimAsync_NotAchieved_Throws()
    {
        var databaseName = NewDatabaseName();
        var playerId = await SeedPlayerAsync(databaseName, questChallengeCount: 1);

        var act = () => CreateService(databaseName).ClaimAsync(playerId, 2, null, Now);

        await act.Should().ThrowAsync<DomainException>().WithMessage(MissionService.NotClaimableMessage);
    }

    [Fact]
    public async Task ClaimAsync_Level30WithMasteredGuardian_GrantsSelectedGuardianItem()
    {
        var databaseName = NewDatabaseName();
        var playerId = await SeedPlayerAsync(databaseName, level: 30, masteredJobs: [Job.Guardian]);

        var result = await CreateService(databaseName).ClaimAsync(playerId, 22, 3055, Now);

        result.Rewards.Should().ContainSingle().Which.Name.Should().Be("クルセイダーの証");
    }

    [Fact]
    public async Task ClaimAsync_MarketListedAndPurchased_GrantsReward()
    {
        var databaseName = NewDatabaseName();
        var playerId = await SeedPlayerAsync(databaseName, steps: MissionStepFlags.MarketListed);
        await using (var context = CreateDbContext(databaseName))
        {
            context.MarketTradeHistories.Add(new MarketTradeHistoryEntity
            {
                Id = Guid.NewGuid(),
                SellerId = Guid.NewGuid(),
                BuyerId = playerId.Value,
                ItemIdentifier = "3001",
                Quantity = 1,
                UnitPrice = 10,
                PurchasedAt = Now,
            });
            await context.SaveChangesAsync();
        }

        var result = await CreateService(databaseName).ClaimAsync(playerId, 27, null, Now);

        result.Gold.Should().Be(5000);
    }

    [Fact]
    public async Task ClaimAsync_GoldMissionWithInventoryOverCapacity_AddsGold()
    {
        var databaseName = NewDatabaseName();
        var playerId = await SeedPlayerAsync(databaseName, questChallengeCount: 1, gold: 10, fillInventory: PlayerRewardGranter.ItemCapacity + 1);

        var result = await CreateService(databaseName).ClaimAsync(playerId, 1, null, Now);

        result.Gold.Should().Be(1010);
    }

    [Fact]
    public async Task ClaimAsync_NewItemMissionWithInventoryFull_ThrowsAndKeepsUnclaimed()
    {
        var databaseName = NewDatabaseName();
        var playerId = await SeedPlayerAsync(databaseName, steps: MissionStepFlags.SurveyAnswered, fillInventory: PlayerRewardGranter.ItemCapacity);

        var act = () => CreateService(databaseName).ClaimAsync(playerId, 28, null, Now);

        await act.Should().ThrowAsync<DomainException>().WithMessage(PlayerRewardGranter.CapacityShortageMessage);
        await using var verify = CreateDbContext(databaseName);
        (await verify.Players.SingleAsync()).MissionClaimedFlags.Should().Be(0);
    }

    private static MissionService CreateService(string databaseName)
    {
        var items = new CsvItemRepository();
        var equipments = new CsvEquipmentRepository();
        return new MissionService(
            new TestDbContextFactory(databaseName),
            new PlayerForUpdateLockService(),
            CsvMissionRepositoryTests.CreateDefault(),
            new RewardResolver(items, equipments, new ChangeJobItemChoiceResolver(items, new CsvJobRoadmapRankRepository())),
            new PlayerRewardGranter(items, equipments),
            new MemoryCache(new MemoryCacheOptions()));
    }

    private static async Task<PlayerId> SeedPlayerAsync(
        string databaseName,
        int level = 1,
        int questChallengeCount = 0,
        int gold = 0,
        MissionStepFlags steps = MissionStepFlags.None,
        Job[]? masteredJobs = null,
        int fillInventory = 0)
    {
        var id = Guid.NewGuid();
        await using var context = CreateDbContext(databaseName);
        context.Players.Add(new PlayerEntity
        {
            Id = id,
            Name = "Hero",
            Level = level,
            JobLevel = 1,
            Gold = gold,
            QuestChallengeCount = questChallengeCount,
            MissionStepFlags = (int)steps,
        });
        foreach (var job in masteredJobs ?? [])
        {
            context.PlayerMasterJobs.Add(new PlayerMasterJobEntity { PlayerId = id, Job = job, MasteredAt = Now });
        }

        for (var i = 0; i < fillInventory; i++)
        {
            context.PlayerItemStacks.Add(new PlayerItemStackEntity { Id = Guid.NewGuid(), PlayerId = id, ItemId = 3001 + i, Quantity = 1, UpdatedAt = Now });
        }

        await context.SaveChangesAsync();
        return new PlayerId(id);
    }

    private static string NewDatabaseName() => $"missions-{Guid.NewGuid()}";

    private static AppDbContext CreateDbContext(string databaseName)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(databaseName)
            .Options;
        return new AppDbContext(options);
    }

    private sealed class TestDbContextFactory(string databaseName) : IDbContextFactory<AppDbContext>
    {
        public AppDbContext CreateDbContext() => MissionServiceTests.CreateDbContext(databaseName);

        public Task<AppDbContext> CreateDbContextAsync(CancellationToken cancellationToken = default)
            => Task.FromResult(MissionServiceTests.CreateDbContext(databaseName));
    }
}
