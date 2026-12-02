using Microsoft.EntityFrameworkCore;
using server.domain.player;

namespace server.infrastructure.player;

public sealed class DbPlayerDailyLoginRecorder(IDbContextFactory<AppDbContext> dbContextFactory) : IPlayerDailyLoginRecorder
{
    public async Task<PlayerDailyLoginResult?> RecordAsync(PlayerId playerId, DateOnly loginDate, DateTimeOffset now)
    {
        await using var dbContext = await dbContextFactory.CreateDbContextAsync();

        // 同じ日の 2 回目以降・同時に呼ばれた場合は条件に合わず 0 行になるので、1 日 1 回しか書き込まない
        var affectedRows = await dbContext.Players
            .Where(x => x.Id == playerId.Value)
            .Where(x => x.CurrentLoginDate == null || x.CurrentLoginDate != loginDate)
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(x => x.LastActiveAt, now)
                .SetProperty(x => x.CurrentLoginDate, loginDate)
                .SetProperty(x => x.FirstLoginDate, x => x.FirstLoginDate ?? loginDate)
                .SetProperty(x => x.LoginDayCount, x => x.LoginDayCount + 1));

        var player = await dbContext.Players
            .AsNoTracking()
            .Where(x => x.Id == playerId.Value)
            .Select(x => new { x.LoginDayCount, x.FirstLoginDate })
            .SingleOrDefaultAsync();

        if (player is null)
        {
            return null;
        }

        return new PlayerDailyLoginResult(
            loginDate,
            affectedRows > 0,
            player.LoginDayCount,
            player.FirstLoginDate ?? loginDate);
    }
}
