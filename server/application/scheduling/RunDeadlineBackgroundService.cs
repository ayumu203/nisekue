using server.shared.scheduling;

namespace server.application.scheduling;

// 進行中のランの行動期限を監視し、期限切れのランを処理するバックグラウンド処理の共通部分。
// 一定間隔で期限切れのランを探すのではなく、「最も早い期限」だけを取得してその時刻まで待つ。
// 待っている間に期限が変わったら（ランの保存時）、RunDeadlineSignal で起こされて期限を取り直す。
// 進行中のランが無いときは MaxWait ごとに期限を確認するだけなので、DB への問い合わせがほぼ無くなる。
public abstract class RunDeadlineBackgroundService(RunDeadlineSignal deadlineSignal, ILogger logger) : BackgroundService
{
    // 処理しても残ったラン（処理の失敗など）を処理し直すまでの最短間隔。処理に失敗したときの待ち時間にも使う。
    protected abstract TimeSpan MinProcessInterval { get; }

    // 1 回に待つ最長時間。通知を取りこぼしても、この間隔で期限を取り直す。
    protected virtual TimeSpan MaxWait => TimeSpan.FromSeconds(60);

    // ログに出すランの種類（quest / pet battle）。
    protected abstract string RunKind { get; }

    // 進行中のランのうち最も早い行動期限。進行中のランが無ければ null。
    protected abstract Task<DateTimeOffset?> GetNextDeadlineAsync(CancellationToken stoppingToken);

    // now の時点で期限切れのランを処理する。
    protected abstract Task ProcessExpiredRunsAsync(DateTimeOffset now, CancellationToken stoppingToken);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        DateTimeOffset? lastProcessedAt = null;

        while (!stoppingToken.IsCancellationRequested)
        {
            // 期限を取得する前に待ち受けを始め、取得中に保存されたランの通知を取りこぼさないようにする。
            var notified = deadlineSignal.WaitForNotifyAsync();
            TimeSpan delay;

            try
            {
                var nextDeadline = await GetNextDeadlineAsync(stoppingToken);
                var now = DateTimeOffset.UtcNow;
                var decision = RunDeadlineSchedule.Decide(now, nextDeadline, lastProcessedAt, MinProcessInterval, MaxWait);
                if (decision.ShouldProcess)
                {
                    lastProcessedAt = now;
                    await ProcessExpiredRunsAsync(now, stoppingToken);

                    // 処理で期限が更新されたので、待たずに次の期限を取り直す。
                    continue;
                }

                delay = decision.Delay;
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                return;
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Failed to process expired {RunKind} runs.", RunKind);
                delay = MinProcessInterval;
            }

            await Task.WhenAny(Task.Delay(delay, stoppingToken), notified);
        }
    }
}
