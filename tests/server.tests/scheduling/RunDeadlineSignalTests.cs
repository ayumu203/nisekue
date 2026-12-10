using FluentAssertions;
using server.shared.scheduling;
using Xunit;

namespace server.tests.scheduling;

public class RunDeadlineSignalTests
{
    [Fact]
    public void WaitForNotifyAsync_BeforeNotify_IsNotCompleted()
    {
        var signal = new QuestRunDeadlineSignal();

        var notified = signal.WaitForNotifyAsync();

        notified.IsCompleted.Should().BeFalse();
    }

    [Fact]
    public async Task Notify_AfterWaitStarted_CompletesWait()
    {
        var signal = new QuestRunDeadlineSignal();
        var notified = signal.WaitForNotifyAsync();

        signal.Notify();

        var completed = await Task.WhenAny(notified, Task.Delay(TimeSpan.FromSeconds(5)));
        completed.Should().BeSameAs(notified);
    }

    [Fact]
    public void Notify_BeforeWaitStarted_DoesNotCompleteLaterWait()
    {
        // 通知は「待ち受けを始めた後の変更」だけを知らせる。古い通知で起きないこと。
        var signal = new PetBattleRunDeadlineSignal();
        signal.Notify();

        var notified = signal.WaitForNotifyAsync();

        notified.IsCompleted.Should().BeFalse();
    }
}
