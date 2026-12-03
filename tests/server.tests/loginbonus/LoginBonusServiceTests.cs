using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using server.application.loginbonus;
using server.application.reward;
using server.domain;
using server.domain.player;
using server.infrastructure;
using server.infrastructure.player;
using Xunit;

namespace server.tests;

public class LoginBonusServiceTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 2, 3, 0, 0, TimeSpan.Zero);

    [Fact]
    public async Task GetStatusAsync_UnclaimedDay_ReturnsPendingDayAndRewards()
    {
        var databaseName = NewDatabaseName();
        var playerId = await SeedPlayerAsync(databaseName, loginDayCount: 1, claimedDay: 0);

        var status = await CreateService(databaseName).GetStatusAsync(playerId);

        status.Should().NotBeNull();
        status!.PendingDay.Should().Be(1);
        status.PendingRewards.Select(x => x.Name).Should().Equal("冒険者の剣", "冒険者の鎧");
        status.Schedule.Should().HaveCount(5);
    }

    [Fact]
    public async Task GetStatusAsync_AllClaimed_ReturnsNoPendingDay()
    {
        var databaseName = NewDatabaseName();
        var playerId = await SeedPlayerAsync(databaseName, loginDayCount: 3, claimedDay: 3);

        var status = await CreateService(databaseName).GetStatusAsync(playerId);

        status!.PendingDay.Should().BeNull();
        status.PendingRewards.Should().BeEmpty();
    }

    [Fact]
    public async Task GetStatusAsync_LastBeginnerDayClaimedWithoutDaily_ReturnsNoPendingDay()
    {
        var databaseName = NewDatabaseName();
        var playerId = await SeedPlayerAsync(databaseName, loginDayCount: 8, claimedDay: 5);

        var status = await CreateService(databaseName).GetStatusAsync(playerId);

        status!.PendingDay.Should().BeNull();
    }

    [Fact]
    public async Task ClaimAsync_DayAfterLastBeginnerDayWithoutDaily_Throws()
    {
        var databaseName = NewDatabaseName();
        var playerId = await SeedPlayerAsync(databaseName, loginDayCount: 8, claimedDay: 5);

        var act = () => CreateService(databaseName).ClaimAsync(playerId, 6, null, Now);

        await act.Should().ThrowAsync<DomainException>();
    }

    [Fact]
    public async Task GetStatusAsync_ChangeJobItemDay_ReturnsJobAndRequiredJobsOfChoices()
    {
        var databaseName = NewDatabaseName();
        var playerId = await SeedPlayerAsync(databaseName, loginDayCount: 2, claimedDay: 1, masteredJobs: [Job.Warrior]);

        var status = await CreateService(databaseName).GetStatusAsync(playerId);

        var choice = status!.PendingRewards.Single().Choices.First(x => x.ItemId == 3052);
        choice.Job.Should().Be(Job.OniWarrior);
        choice.RequiredMasterJobs.Should().Equal(Job.Warrior);
        choice.IsReady.Should().BeTrue();
    }

    [Fact]
    public async Task ClaimAsync_EquipmentDay_AddsEquipmentAndAdvancesClaimedDay()
    {
        var databaseName = NewDatabaseName();
        var playerId = await SeedPlayerAsync(databaseName, loginDayCount: 2, claimedDay: 0);

        var result = await CreateService(databaseName).ClaimAsync(playerId, 1, null, Now);

        result.NextPendingDay.Should().Be(2);
        await using var verify = CreateDbContext(databaseName);
        (await verify.Players.SingleAsync()).LoginBonusClaimedDay.Should().Be(1);
        (await verify.PlayerEquipments.Select(x => x.EquipmentId).ToListAsync()).Should().BeEquivalentTo([1008, 2017]);
    }

    [Fact]
    public async Task ClaimAsync_GoldAndItemDay_AddsGoldAndItems()
    {
        var databaseName = NewDatabaseName();
        var playerId = await SeedPlayerAsync(databaseName, loginDayCount: 3, claimedDay: 2, gold: 100);

        var result = await CreateService(databaseName).ClaimAsync(playerId, 3, null, Now);

        result.Gold.Should().Be(30100);
        await using var verify = CreateDbContext(databaseName);
        var stack = await verify.PlayerItemStacks.SingleAsync();
        stack.ItemId.Should().Be(3072);
        stack.Quantity.Should().Be(3);
    }

    [Fact]
    public async Task ClaimAsync_ChangeJobItemWithMasteredWarrior_GrantsSelectedWarriorItem()
    {
        var databaseName = NewDatabaseName();
        var playerId = await SeedPlayerAsync(databaseName, loginDayCount: 2, claimedDay: 1, masteredJobs: [Job.Warrior]);
        var service = CreateService(databaseName);

        var status = await service.GetStatusAsync(playerId);
        var result = await service.ClaimAsync(playerId, 2, 3053, Now);

        // ランク 2 の証はすべて選べる。前提を満たす戦士系の証が先に並ぶ
        var choiceIds = status!.PendingRewards.Single().Choices.Select(x => x.ItemId).ToArray();
        choiceIds.Should().HaveCount(11);
        choiceIds.Take(2).Should().Equal(3052, 3053);
        result.Rewards.Should().ContainSingle().Which.Name.Should().Be("ソードマスターの証");
    }

    [Fact]
    public async Task ClaimAsync_ChangeJobItemWithoutPrerequisite_GrantsSelectedItem()
    {
        var databaseName = NewDatabaseName();
        var playerId = await SeedPlayerAsync(databaseName, loginDayCount: 2, claimedDay: 1, masteredJobs: [Job.Warrior]);

        var result = await CreateService(databaseName).ClaimAsync(playerId, 2, 3056, Now);

        result.Rewards.Should().ContainSingle().Which.Name.Should().Be("火魔導の証");
    }

    [Fact]
    public async Task ClaimAsync_ChangeJobItemOfOtherRank_Throws()
    {
        var databaseName = NewDatabaseName();
        var playerId = await SeedPlayerAsync(databaseName, loginDayCount: 2, claimedDay: 1, masteredJobs: [Job.Warrior]);

        // 2 日目はランク 2 の証。ランク 3 の覇道の証は選べない
        var act = () => CreateService(databaseName).ClaimAsync(playerId, 2, 3063, Now);

        await act.Should().ThrowAsync<DomainException>();
    }

    [Fact]
    public async Task ClaimAsync_ChangeJobItemWithoutMasteredJob_AllowsAnyItemOfRank()
    {
        var databaseName = NewDatabaseName();
        var playerId = await SeedPlayerAsync(databaseName, loginDayCount: 2, claimedDay: 1);

        var result = await CreateService(databaseName).ClaimAsync(playerId, 2, 3056, Now);

        result.Rewards.Should().ContainSingle().Which.Name.Should().Be("火魔導の証");
    }

    [Theory]
    [InlineData(1)] // 受け取り済み
    [InlineData(3)] // 順番を飛ばしている
    public async Task ClaimAsync_NotPendingDay_Throws(int dayNo)
    {
        var databaseName = NewDatabaseName();
        var playerId = await SeedPlayerAsync(databaseName, loginDayCount: 3, claimedDay: 1);

        var act = () => CreateService(databaseName).ClaimAsync(playerId, dayNo, null, Now);

        await act.Should().ThrowAsync<DomainException>().WithMessage(LoginBonusService.NothingToClaimMessage);
    }

    [Fact]
    public async Task ClaimAsync_InventoryFull_ThrowsAndKeepsPending()
    {
        var databaseName = NewDatabaseName();
        var playerId = await SeedPlayerAsync(databaseName, loginDayCount: 1, claimedDay: 0, fillInventory: 19);

        var act = () => CreateService(databaseName).ClaimAsync(playerId, 1, null, Now);

        await act.Should().ThrowAsync<DomainException>().WithMessage(PlayerRewardGranter.CapacityShortageMessage);
        await using var verify = CreateDbContext(databaseName);
        (await verify.Players.SingleAsync()).LoginBonusClaimedDay.Should().Be(0);
    }

    [Fact]
    public async Task ClaimAsync_GoldDayWithInventoryOverCapacity_AddsGold()
    {
        var databaseName = NewDatabaseName();
        var playerId = await SeedPlayerAsync(databaseName, loginDayCount: 5, claimedDay: 4, gold: 10, fillInventory: PlayerRewardGranter.ItemCapacity + 1);

        await CreateService(databaseName).ClaimAsync(playerId, 5, null, Now);

        await using var verify = CreateDbContext(databaseName);
        var entity = await verify.Players.SingleAsync();
        entity.Gold.Should().Be(50010);
        entity.LoginBonusClaimedDay.Should().Be(5);
    }

    private static LoginBonusService CreateService(string databaseName)
    {
        var items = new CsvItemRepository();
        var equipments = new CsvEquipmentRepository();
        var ranks = new CsvJobRoadmapRankRepository();
        return new LoginBonusService(
            new TestDbContextFactory(databaseName),
            new PlayerForUpdateLockService(),
            CsvLoginBonusRewardRepositoryTests.CreateDefault(),
            new RewardResolver(items, equipments, new ChangeJobItemChoiceResolver(items, ranks)),
            new PlayerRewardGranter(items, equipments),
            new MemoryCache(new MemoryCacheOptions()));
    }

    private static async Task<PlayerId> SeedPlayerAsync(
        string databaseName,
        int loginDayCount,
        int claimedDay,
        int gold = 0,
        Job[]? masteredJobs = null,
        int fillInventory = 0)
    {
        var id = Guid.NewGuid();
        await using var context = CreateDbContext(databaseName);
        context.Players.Add(new PlayerEntity
        {
            Id = id,
            Name = "Hero",
            Level = 30,
            JobLevel = 1,
            Gold = gold,
            LoginDayCount = loginDayCount,
            LoginBonusClaimedDay = claimedDay,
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

    private static string NewDatabaseName() => $"login-bonus-{Guid.NewGuid()}";

    private static AppDbContext CreateDbContext(string databaseName)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(databaseName)
            .Options;
        return new AppDbContext(options);
    }

    private sealed class TestDbContextFactory(string databaseName) : IDbContextFactory<AppDbContext>
    {
        public AppDbContext CreateDbContext() => LoginBonusServiceTests.CreateDbContext(databaseName);

        public Task<AppDbContext> CreateDbContextAsync(CancellationToken cancellationToken = default)
            => Task.FromResult(LoginBonusServiceTests.CreateDbContext(databaseName));
    }
}
