using Microsoft.AspNetCore.SignalR;
using server.application.scheduling;
using server.domain.quest;
using server.shared.scheduling;

namespace server.application.quest;

public class QuestRunTimeoutBackgroundService(
    IServiceScopeFactory serviceScopeFactory,
    QuestRunDeadlineSignal deadlineSignal,
    ILogger<QuestRunTimeoutBackgroundService> logger) : RunDeadlineBackgroundService(deadlineSignal, logger)
{
    // 以前のポーリング間隔と同じ。処理しても残ったランは、この間隔で処理し直す。
    protected override TimeSpan MinProcessInterval => TimeSpan.FromSeconds(2);

    protected override string RunKind => "quest";

    protected override async Task<DateTimeOffset?> GetNextDeadlineAsync(CancellationToken stoppingToken)
    {
        await using var scope = serviceScopeFactory.CreateAsyncScope();
        var questRunRepository = scope.ServiceProvider.GetRequiredService<IQuestRunRepository>();
        return await questRunRepository.GetNextActionDeadlineAsync();
    }

    protected override async Task ProcessExpiredRunsAsync(DateTimeOffset now, CancellationToken stoppingToken)
    {
        await using var scope = serviceScopeFactory.CreateAsyncScope();
        var questRunService = scope.ServiceProvider.GetRequiredService<QuestRunService>();
        var mapper = scope.ServiceProvider.GetRequiredService<QuestResponseMapper>();
        var hubContext = scope.ServiceProvider.GetRequiredService<IHubContext<QuestRunHub>>();

        var updatedRuns = await questRunService.ProcessExpiredRunsAsync(now);
        foreach (var run in updatedRuns)
        {
            var payload = await mapper.MapQuestRunDetailAsync(run);
            await hubContext.Clients.Group(run.Id.Value.ToString()).SendAsync("QuestRunUpdated", payload, stoppingToken);
        }
    }
}
