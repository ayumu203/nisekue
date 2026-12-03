using Microsoft.EntityFrameworkCore;
using server.application.player;
using server.domain.player;
using server.infrastructure;

namespace server.application.debug;

/// <summary>
/// デバッグ機能で、ログイン日とログインボーナスを動かす（日付が変わるのを待たずに確認するため）。
/// 利用可否の判定は呼び出し側（DebugEndpoints のフィルター）で行う。
/// </summary>
public class DebugLoginService(
    IDbContextFactory<AppDbContext> dbContextFactory,
    PlayerDailyLoginService playerDailyLoginService)
{
    /// <summary>今日のログインを取り消してから記録し直す。累計ログイン日数が 1 増え、次の日のログインボーナスが受け取り待ちになる。</summary>
    public async Task<PlayerDailyLoginResult?> AdvanceLoginDayAsync(PlayerId playerId, DateTimeOffset now)
    {
        await using (var dbContext = await dbContextFactory.CreateDbContextAsync())
        {
            await dbContext.Players
                .Where(x => x.Id == playerId.Value)
                .ExecuteUpdateAsync(setters => setters.SetProperty(x => x.CurrentLoginDate, (DateOnly?)null));
        }

        return await playerDailyLoginService.RecordAsync(playerId, now);
    }

    /// <summary>ログイン日とログインボーナスの記録を消す。次に開いたときがログイン 1 日目になる。</summary>
    public async Task ResetLoginBonusAsync(PlayerId playerId)
    {
        await using var dbContext = await dbContextFactory.CreateDbContextAsync();
        await dbContext.Players
            .Where(x => x.Id == playerId.Value)
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(x => x.FirstLoginDate, (DateOnly?)null)
                .SetProperty(x => x.CurrentLoginDate, (DateOnly?)null)
                .SetProperty(x => x.LoginDayCount, 0)
                .SetProperty(x => x.LoginBonusClaimedDay, 0));
    }
}
