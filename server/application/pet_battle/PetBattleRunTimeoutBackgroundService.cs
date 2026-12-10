using server.application.scheduling;
using server.domain.pet_battle;
using server.shared.scheduling;

namespace server.application.pet_battle;

public class PetBattleRunTimeoutBackgroundService(
    IServiceScopeFactory serviceScopeFactory,
    PetBattleRunDeadlineSignal deadlineSignal,
    ILogger<PetBattleRunTimeoutBackgroundService> logger) : RunDeadlineBackgroundService(deadlineSignal, logger)
{
    // 以前のポーリング間隔と同じ。処理しても残ったランは、この間隔で処理し直す。
    protected override TimeSpan MinProcessInterval => TimeSpan.FromSeconds(5);

    protected override string RunKind => "pet battle";

    protected override async Task<DateTimeOffset?> GetNextDeadlineAsync(CancellationToken stoppingToken)
    {
        await using var scope = serviceScopeFactory.CreateAsyncScope();
        var runRepository = scope.ServiceProvider.GetRequiredService<IPetBattleRunRepository>();
        return await runRepository.GetNextActionDeadlineAsync();
    }

    protected override async Task ProcessExpiredRunsAsync(DateTimeOffset now, CancellationToken stoppingToken)
    {
        await using var scope = serviceScopeFactory.CreateAsyncScope();
        var petBattleService = scope.ServiceProvider.GetRequiredService<PetBattleService>();
        await petBattleService.ProcessExpiredRunsAsync(now);
    }
}
