using Microsoft.EntityFrameworkCore;
using server.domain.mission;
using server.domain.player;

namespace server.infrastructure.mission;

public sealed class DbMissionEventRecorder(IDbContextFactory<AppDbContext> dbContextFactory) : IMissionEventRecorder
{
    public async Task RecordQuestChallengeAsync(IReadOnlyCollection<PlayerId> playerIds)
    {
        ArgumentNullException.ThrowIfNull(playerIds);
        if (playerIds.Count == 0)
        {
            return;
        }

        var ids = playerIds.Select(x => x.Value).Distinct().ToArray();
        await using var dbContext = await dbContextFactory.CreateDbContextAsync();
        await dbContext.Players
            .Where(x => ids.Contains(x.Id))
            .ExecuteUpdateAsync(setters => setters.SetProperty(x => x.QuestChallengeCount, x => x.QuestChallengeCount + 1));
    }

    public async Task RecordStepAsync(PlayerId playerId, MissionStepFlags step)
    {
        var stepValue = (int)step;
        await using var dbContext = await dbContextFactory.CreateDbContextAsync();
        await dbContext.Players
            .Where(x => x.Id == playerId.Value && (x.MissionStepFlags & stepValue) != stepValue)
            .ExecuteUpdateAsync(setters => setters.SetProperty(x => x.MissionStepFlags, x => x.MissionStepFlags | stepValue));
    }

    public async Task<bool> RecordStepByEmailAsync(string email, MissionStepFlags step)
    {
        if (string.IsNullOrWhiteSpace(email))
        {
            return false;
        }

        await using var dbContext = await dbContextFactory.CreateDbContextAsync();
        var trimmed = email.Trim();
        var userIds = await dbContext.Database
            .SqlQuery<Guid>($"SELECT id AS \"Value\" FROM auth.users WHERE lower(email) = lower({trimmed})")
            .ToListAsync();
        if (userIds.Count == 0)
        {
            return false;
        }

        var stepValue = (int)step;
        var affected = await dbContext.Players
            .Where(x => userIds.Contains(x.Id))
            .ExecuteUpdateAsync(setters => setters.SetProperty(x => x.MissionStepFlags, x => x.MissionStepFlags | stepValue));
        return affected > 0;
    }
}
