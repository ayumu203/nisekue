namespace server.shared.scheduling;

// ランの行動期限（action_deadline_at）が変わったかもしれないことを、期限の監視処理に知らせる。
// 監視処理は次の期限まで DB に問い合わせずに待つため、ランの保存時にこれで起こして期限を取り直させる。
// プロセス内のメモリだけで動く（サーバーが 1 台であることが前提）。
public class RunDeadlineSignal
{
    private readonly Lock gate = new();
    private TaskCompletionSource source = CreateSource();

    // 待機を始める前（次の期限を取得する前）に呼ぶ。呼んだ後に Notify されると完了する。
    public Task WaitForNotifyAsync()
    {
        lock (gate)
        {
            return source.Task;
        }
    }

    public void Notify()
    {
        TaskCompletionSource completed;
        lock (gate)
        {
            completed = source;
            source = CreateSource();
        }

        completed.TrySetResult();
    }

    private static TaskCompletionSource CreateSource()
        => new(TaskCreationOptions.RunContinuationsAsynchronously);
}
