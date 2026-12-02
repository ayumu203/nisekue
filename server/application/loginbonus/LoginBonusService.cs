using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using server.application.reward;
using server.domain;
using server.domain.loginbonus;
using server.domain.player;
using server.infrastructure;
using server.infrastructure.player;
using static server.shared.constants.player.PlayerCacheConstants;

namespace server.application.loginbonus;

/// <summary>ログインボーナスの状態の取得と受け取り。</summary>
public sealed class LoginBonusService(
    IDbContextFactory<AppDbContext> dbContextFactory,
    PlayerForUpdateLockService playerForUpdateLockService,
    ILoginBonusRewardRepository loginBonusRewardRepository,
    RewardResolver rewardResolver,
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
        int? pendingDay = player.LoginBonusClaimedDay < player.LoginDayCount ? player.LoginBonusClaimedDay + 1 : null;
        var pendingRewards = pendingDay is null
            ? []
            : await rewardResolver.ToViewsAsync(loginBonusRewardRepository.GetRewards(pendingDay.Value), masteredJobs, includeChoices: true);

        var schedule = new List<LoginBonusDayView>();
        for (var dayNo = 1; dayNo <= loginBonusRewardRepository.BeginnerDays + loginBonusRewardRepository.DailyDays; dayNo++)
        {
            var course = dayNo <= loginBonusRewardRepository.BeginnerDays ? LoginBonusCourse.Beginner : LoginBonusCourse.Daily;
            var courseDayNo = course == LoginBonusCourse.Beginner ? dayNo : dayNo - loginBonusRewardRepository.BeginnerDays;
            schedule.Add(new LoginBonusDayView(
                course,
                courseDayNo,
                await rewardResolver.ToViewsAsync(loginBonusRewardRepository.GetRewards(dayNo), masteredJobs, includeChoices: false)));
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
        if (dayNo != player.LoginBonusClaimedDay + 1 || dayNo > player.LoginDayCount)
        {
            throw new DomainException(NothingToClaimMessage);
        }

        var masteredJobs = await LoadMasteredJobsAsync(dbContext, playerId.Value);
        var granted = await rewardResolver.ResolveAsync(loginBonusRewardRepository.GetRewards(dayNo), masteredJobs, selectedItemId);

        await playerRewardGranter.GrantAsync(dbContext, player, granted, now);
        player.LoginBonusClaimedDay = dayNo;

        await dbContext.SaveChangesAsync();
        if (transaction is not null)
        {
            await transaction.CommitAsync();
        }

        cache.Remove(PlayerKey(playerId.Value));
        cache.Remove(AllPlayersKey);

        int? nextPendingDay = player.LoginBonusClaimedDay < player.LoginDayCount ? player.LoginBonusClaimedDay + 1 : null;
        return new LoginBonusClaimResult(dayNo, granted, nextPendingDay, player.Gold);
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
    IReadOnlyList<RewardView> PendingRewards,
    int BeginnerDays,
    IReadOnlyList<LoginBonusDayView> Schedule);

public sealed record LoginBonusDayView(LoginBonusCourse Course, int DayNo, IReadOnlyList<RewardView> Rewards);

public sealed record LoginBonusClaimResult(int DayNo, IReadOnlyList<GrantedReward> Rewards, int? NextPendingDay, int Gold);
