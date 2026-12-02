using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using server.application.reward;
using server.domain;
using server.domain.loginbonus;
using server.domain.player;
using server.domain.reward;
using server.infrastructure;
using server.infrastructure.player;
using static server.shared.constants.player.PlayerCacheConstants;

namespace server.application.loginbonus;

/// <summary>ログインボーナスの状態の取得と受け取り。</summary>
public sealed class LoginBonusService(
    IDbContextFactory<AppDbContext> dbContextFactory,
    PlayerForUpdateLockService playerForUpdateLockService,
    ILoginBonusRewardRepository loginBonusRewardRepository,
    ChangeJobItemChoiceResolver changeJobItemChoiceResolver,
    IItemRepository itemRepository,
    IEquipmentRepository equipmentRepository,
    PlayerRewardGranter playerRewardGranter,
    IMemoryCache cache)
{
    public const string NothingToClaimMessage = "受け取れるログインボーナスがありません。";

    public async Task<LoginBonusStatus?> GetStatusAsync(PlayerId playerId)
    {
        await using var dbContext = await dbContextFactory.CreateDbContextAsync();
        var player = await dbContext.Players
            .AsNoTracking()
            .Where(x => x.Id == playerId.Value)
            .Select(x => new { x.LoginDayCount, x.LoginBonusClaimedDay })
            .SingleOrDefaultAsync();
        if (player is null)
        {
            return null;
        }

        var masteredJobs = await LoadMasteredJobsAsync(dbContext, playerId.Value);
        int? pendingDay = NextPendingDay(player.LoginBonusClaimedDay, player.LoginDayCount);
        var pendingRewards = pendingDay is null
            ? []
            : await ToViewsAsync(loginBonusRewardRepository.GetRewards(pendingDay.Value), masteredJobs, includeChoices: true);

        var schedule = new List<LoginBonusDayView>();
        for (var dayNo = 1; dayNo <= loginBonusRewardRepository.BeginnerDays + loginBonusRewardRepository.DailyDays; dayNo++)
        {
            var course = dayNo <= loginBonusRewardRepository.BeginnerDays ? LoginBonusCourse.Beginner : LoginBonusCourse.Daily;
            var courseDayNo = course == LoginBonusCourse.Beginner ? dayNo : dayNo - loginBonusRewardRepository.BeginnerDays;
            schedule.Add(new LoginBonusDayView(
                course,
                courseDayNo,
                await ToViewsAsync(loginBonusRewardRepository.GetRewards(dayNo), masteredJobs, includeChoices: false)));
        }

        return new LoginBonusStatus(
            player.LoginDayCount,
            player.LoginBonusClaimedDay,
            pendingDay,
            pendingRewards,
            loginBonusRewardRepository.BeginnerDays,
            schedule);
    }

    public async Task<LoginBonusClaimResult> ClaimAsync(PlayerId playerId, int dayNo, int? selectedItemId, DateTimeOffset now)
    {
        await using var dbContext = await dbContextFactory.CreateDbContextAsync();
        await using var transaction = dbContext.Database.IsRelational()
            ? await dbContext.Database.BeginTransactionAsync()
            : null;

        var player = await playerForUpdateLockService.LockPlayerAsync(dbContext, playerId.Value);
        if (dayNo != NextPendingDay(player.LoginBonusClaimedDay, player.LoginDayCount))
        {
            throw new DomainException(NothingToClaimMessage);
        }

        var masteredJobs = await LoadMasteredJobsAsync(dbContext, playerId.Value);
        var granted = await ResolveAsync(loginBonusRewardRepository.GetRewards(dayNo), masteredJobs, selectedItemId);

        await playerRewardGranter.GrantAsync(dbContext, player, granted, now);
        player.LoginBonusClaimedDay = dayNo;

        await dbContext.SaveChangesAsync();
        if (transaction is not null)
        {
            await transaction.CommitAsync();
        }

        cache.Remove(PlayerKey(playerId.Value));
        cache.Remove(AllPlayersKey);

        var nextPendingDay = NextPendingDay(player.LoginBonusClaimedDay, player.LoginDayCount);
        return new LoginBonusClaimResult(dayNo, granted, nextPendingDay, player.Gold);
    }

    // 次に受け取れる日。毎日分（Daily）がなければ、初心者コースの最後の日で終わる
    private int? NextPendingDay(int claimedDay, int loginDayCount)
    {
        var lastDay = loginBonusRewardRepository.DailyDays == 0
            ? Math.Min(loginDayCount, loginBonusRewardRepository.BeginnerDays)
            : loginDayCount;
        return claimedDay < lastDay ? claimedDay + 1 : null;
    }

    private async Task<IReadOnlyList<GrantedReward>> ResolveAsync(
        IReadOnlyList<RewardDefinition> rewards,
        IReadOnlySet<Job> masteredJobs,
        int? selectedItemId)
    {
        var granted = new List<GrantedReward>();
        foreach (var reward in rewards)
        {
            switch (reward.Type)
            {
                case RewardType.Gold:
                    granted.Add(GrantedReward.Gold(reward.GoldAmount));
                    break;
                case RewardType.Item:
                    {
                        var item = await itemRepository.GetAsync(reward.ItemId!.Value)
                            ?? throw new KeyNotFoundException($"アイテムマスタが見つかりません。 itemId={reward.ItemId.Value.Value}");
                        granted.Add(new GrantedReward(GrantedRewardType.Item, item.Id.Value, item.Name, reward.Quantity, 0));
                        break;
                    }
                case RewardType.Equipment:
                    {
                        var equipment = await equipmentRepository.GetAsync(reward.EquipmentId!.Value)
                            ?? throw new KeyNotFoundException($"装備マスタが見つかりません。 equipmentId={reward.EquipmentId.Value.Value}");
                        granted.Add(new GrantedReward(GrantedRewardType.Equipment, equipment.Id.Value, equipment.Name, reward.Quantity, 0));
                        break;
                    }
                case RewardType.ChangeJobItem:
                    {
                        var choices = await changeJobItemChoiceResolver.GetChoicesAsync(reward.JobRank!.Value, masteredJobs);
                        var selected = choices.FirstOrDefault(x => x.Id.Value == selectedItemId)
                            ?? throw new DomainException("受け取る転職アイテムを選んでください。");
                        granted.Add(new GrantedReward(GrantedRewardType.Item, selected.Id.Value, selected.Name, reward.Quantity, 0));
                        break;
                    }
                default:
                    throw new InvalidOperationException($"未対応の報酬です。type={reward.Type}");
            }
        }

        return granted;
    }

    private async Task<IReadOnlyList<LoginBonusRewardView>> ToViewsAsync(
        IReadOnlyList<RewardDefinition> rewards,
        IReadOnlySet<Job> masteredJobs,
        bool includeChoices)
    {
        var views = new List<LoginBonusRewardView>();
        foreach (var reward in rewards)
        {
            var name = reward.Type switch
            {
                RewardType.Item => (await itemRepository.GetAsync(reward.ItemId!.Value))?.Name ?? string.Empty,
                RewardType.Equipment => (await equipmentRepository.GetAsync(reward.EquipmentId!.Value))?.Name ?? string.Empty,
                _ => string.Empty,
            };
            var choices = includeChoices && reward.Type == RewardType.ChangeJobItem
                ? (await changeJobItemChoiceResolver.GetChoicesAsync(reward.JobRank!.Value, masteredJobs))
                    .Select(x => ChangeJobItemChoiceView.From(x, masteredJobs))
                    .ToArray()
                : [];

            views.Add(new LoginBonusRewardView(
                reward.Type,
                reward.ItemId?.Value ?? reward.EquipmentId?.Value,
                name,
                reward.Quantity,
                reward.GoldAmount,
                reward.JobRank,
                choices));
        }

        return views;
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

public enum LoginBonusCourse
{
    Beginner,
    Daily,
}

public sealed record LoginBonusStatus(
    int LoginDayCount,
    int ClaimedDay,
    int? PendingDay,
    IReadOnlyList<LoginBonusRewardView> PendingRewards,
    int BeginnerDays,
    IReadOnlyList<LoginBonusDayView> Schedule);

public sealed record LoginBonusDayView(LoginBonusCourse Course, int DayNo, IReadOnlyList<LoginBonusRewardView> Rewards);

/// <param name="Id">Item・Equipment の ID。</param>
/// <param name="Choices">ChangeJobItem のとき、受け取りで選べる転職アイテム。</param>
public sealed record LoginBonusRewardView(
    RewardType Type,
    int? Id,
    string Name,
    int Quantity,
    int GoldAmount,
    int? JobRank,
    IReadOnlyList<ChangeJobItemChoiceView> Choices);

/// <param name="Job">証で転職できるジョブ。</param>
/// <param name="RequiredMasterJobs">転職の前提としてマスターが必要なジョブ。</param>
/// <param name="IsReady">前提のジョブをすべてマスター済みか。</param>
public sealed record ChangeJobItemChoiceView(int ItemId, string Name, Job Job, IReadOnlyList<Job> RequiredMasterJobs, bool IsReady)
{
    public static ChangeJobItemChoiceView From(Item item, IReadOnlySet<Job> masteredJobs)
    {
        ArgumentNullException.ThrowIfNull(item);
        ArgumentNullException.ThrowIfNull(masteredJobs);

        var requiredMasterJobs = item.RequiredMasterJobs.Order().ToArray();
        return new ChangeJobItemChoiceView(
            item.Id.Value,
            item.Name,
            item.ChangeJobTo!.Value,
            requiredMasterJobs,
            requiredMasterJobs.All(masteredJobs.Contains));
    }
}

public sealed record LoginBonusClaimResult(int DayNo, IReadOnlyList<GrantedReward> Rewards, int? NextPendingDay, int Gold);
