namespace server.shared.scheduling;

// 期限の監視処理が「今すぐ期限切れのランを処理するか」「どれだけ待つか」を決める。
public static class RunDeadlineSchedule
{
    // 期限ちょうどに起きると、タイマーの誤差で期限の直前に起きて空振りすることがあるため、少し遅らせる。
    public static readonly TimeSpan WakeMargin = TimeSpan.FromMilliseconds(100);

    // now: 現在時刻
    // nextDeadline: 進行中のランのうち最も早い行動期限（進行中のランが無ければ null）
    // lastProcessedAt: 前回、期限切れのランを処理した時刻（まだ処理していなければ null）
    // minProcessInterval: 処理しても残ったラン（処理の失敗など）を処理し直すまでの最短間隔
    // maxWait: 1 回に待つ最長時間（通知の取りこぼしに備えて、この間隔で期限を取り直す）
    public static RunDeadlineDecision Decide(
        DateTimeOffset now,
        DateTimeOffset? nextDeadline,
        DateTimeOffset? lastProcessedAt,
        TimeSpan minProcessInterval,
        TimeSpan maxWait)
    {
        if (nextDeadline is not { } deadline)
        {
            return RunDeadlineDecision.Wait(maxWait);
        }

        if (deadline > now)
        {
            return RunDeadlineDecision.Wait(Cap(deadline - now + WakeMargin, maxWait));
        }

        // 前回の処理の時点ですでに期限切れだったランが残っている（処理に失敗したなど）。
        // すぐに処理し直すと DB に連続で問い合わせることになるため、前回から minProcessInterval 空ける。
        if (lastProcessedAt is { } last && deadline <= last)
        {
            var retryAt = last + minProcessInterval;
            if (retryAt > now)
            {
                return RunDeadlineDecision.Wait(Cap(retryAt - now, maxWait));
            }
        }

        return RunDeadlineDecision.ProcessNow;
    }

    private static TimeSpan Cap(TimeSpan delay, TimeSpan maxWait) => delay > maxWait ? maxWait : delay;
}

public readonly record struct RunDeadlineDecision(bool ShouldProcess, TimeSpan Delay)
{
    public static RunDeadlineDecision ProcessNow { get; } = new(true, TimeSpan.Zero);

    public static RunDeadlineDecision Wait(TimeSpan delay) => new(false, delay);
}
