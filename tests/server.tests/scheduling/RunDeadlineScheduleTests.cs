using FluentAssertions;
using server.shared.scheduling;
using Xunit;

namespace server.tests.scheduling;

public class RunDeadlineScheduleTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 10, 12, 0, 0, TimeSpan.Zero);
    private static readonly TimeSpan MinProcessInterval = TimeSpan.FromSeconds(2);
    private static readonly TimeSpan MaxWait = TimeSpan.FromSeconds(60);

    [Fact]
    public void Decide_WhenNoRunIsInProgress_WaitsMaxWait()
    {
        var decision = RunDeadlineSchedule.Decide(Now, null, null, MinProcessInterval, MaxWait);

        decision.ShouldProcess.Should().BeFalse();
        decision.Delay.Should().Be(MaxWait);
    }

    [Fact]
    public void Decide_WhenDeadlineIsInFuture_WaitsUntilDeadlinePlusMargin()
    {
        var decision = RunDeadlineSchedule.Decide(Now, Now.AddSeconds(10), null, MinProcessInterval, MaxWait);

        decision.ShouldProcess.Should().BeFalse();
        decision.Delay.Should().Be(TimeSpan.FromSeconds(10) + RunDeadlineSchedule.WakeMargin);
    }

    [Fact]
    public void Decide_WhenDeadlineIsBeyondMaxWait_WaitsMaxWait()
    {
        var decision = RunDeadlineSchedule.Decide(Now, Now.AddMinutes(5), null, MinProcessInterval, MaxWait);

        decision.ShouldProcess.Should().BeFalse();
        decision.Delay.Should().Be(MaxWait);
    }

    [Fact]
    public void Decide_WhenDeadlineHasPassed_ProcessesNow()
    {
        var decision = RunDeadlineSchedule.Decide(Now, Now.AddSeconds(-1), null, MinProcessInterval, MaxWait);

        decision.ShouldProcess.Should().BeTrue();
    }

    [Fact]
    public void Decide_WhenDeadlinePassedAfterLastProcessing_ProcessesNow()
    {
        // 前回の処理の後に期限が来たランは、前回からの間隔に関係なくすぐ処理する。
        var decision = RunDeadlineSchedule.Decide(
            Now, Now.AddMilliseconds(-100), Now.AddMilliseconds(-500), MinProcessInterval, MaxWait);

        decision.ShouldProcess.Should().BeTrue();
    }

    [Fact]
    public void Decide_WhenRunRemainsExpiredAfterLastProcessing_WaitsMinProcessInterval()
    {
        // 前回の処理の時点で期限切れだったのに残っているラン（処理の失敗など）は、すぐには処理し直さない。
        var lastProcessedAt = Now.AddMilliseconds(-500);
        var decision = RunDeadlineSchedule.Decide(
            Now, Now.AddSeconds(-1), lastProcessedAt, MinProcessInterval, MaxWait);

        decision.ShouldProcess.Should().BeFalse();
        decision.Delay.Should().Be(TimeSpan.FromMilliseconds(1500));
    }

    [Fact]
    public void Decide_WhenRunRemainsExpiredAndMinProcessIntervalElapsed_ProcessesNow()
    {
        var decision = RunDeadlineSchedule.Decide(
            Now, Now.AddSeconds(-10), Now.AddSeconds(-3), MinProcessInterval, MaxWait);

        decision.ShouldProcess.Should().BeTrue();
    }
}
