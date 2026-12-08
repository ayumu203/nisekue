using FluentAssertions;
using server.application.player;
using Xunit;

namespace server.tests.player;

public class PlayerPresenceTrackerTests
{
    [Fact]
    public void CountActivePlayers_WhenNoConnections_ReturnsZero()
    {
        var tracker = new PlayerPresenceTracker(new ManualTimeProvider());

        tracker.CountActivePlayers().Should().Be(0);
    }

    [Fact]
    public void CountActivePlayers_WhenSamePlayerHasMultipleConnections_CountsOnce()
    {
        var tracker = new PlayerPresenceTracker(new ManualTimeProvider());
        var playerA = Guid.NewGuid();
        var playerB = Guid.NewGuid();

        tracker.Connect("a-1", playerA);
        tracker.Connect("a-2", playerA);
        tracker.Connect("b-1", playerB);

        tracker.CountActivePlayers().Should().Be(2);
    }

    [Fact]
    public void CountActivePlayers_WhenConnectedLongerThanRecentWindow_KeepsCounting()
    {
        var time = new ManualTimeProvider();
        var tracker = new PlayerPresenceTracker(time);
        tracker.Connect("a-1", Guid.NewGuid());

        time.Advance(PlayerPresenceTracker.RecentWindow * 3);

        tracker.CountActivePlayers().Should().Be(1);
    }

    [Fact]
    public void Disconnect_WhenOneOfMultipleConnectionsCloses_KeepsPlayerCounted()
    {
        var time = new ManualTimeProvider();
        var tracker = new PlayerPresenceTracker(time);
        var player = Guid.NewGuid();
        tracker.Connect("a-1", player);
        tracker.Connect("a-2", player);

        tracker.Disconnect("a-1");
        time.Advance(PlayerPresenceTracker.RecentWindow + TimeSpan.FromMinutes(1));

        tracker.CountActivePlayers().Should().Be(1);
    }

    [Fact]
    public void Disconnect_WhenWithinRecentWindow_KeepsPlayerCounted()
    {
        var time = new ManualTimeProvider();
        var tracker = new PlayerPresenceTracker(time);
        tracker.Connect("a-1", Guid.NewGuid());

        tracker.Disconnect("a-1");
        time.Advance(PlayerPresenceTracker.RecentWindow);

        tracker.CountActivePlayers().Should().Be(1);
    }

    [Fact]
    public void Disconnect_WhenRecentWindowHasPassed_RemovesPlayer()
    {
        var time = new ManualTimeProvider();
        var tracker = new PlayerPresenceTracker(time);
        tracker.Connect("a-1", Guid.NewGuid());

        tracker.Disconnect("a-1");
        time.Advance(PlayerPresenceTracker.RecentWindow + TimeSpan.FromSeconds(1));

        tracker.CountActivePlayers().Should().Be(0);
    }

    [Fact]
    public void Disconnect_WhenRecentWindowIsMeasuredFromDisconnect_CountsFromDisconnectTime()
    {
        var time = new ManualTimeProvider();
        var tracker = new PlayerPresenceTracker(time);
        tracker.Connect("a-1", Guid.NewGuid());

        time.Advance(TimeSpan.FromMinutes(30));
        tracker.Disconnect("a-1");
        time.Advance(TimeSpan.FromMinutes(4));

        tracker.CountActivePlayers().Should().Be(1);
    }

    [Fact]
    public void Connect_WhenPlayerReconnectsWithinRecentWindow_CountsOnce()
    {
        var time = new ManualTimeProvider();
        var tracker = new PlayerPresenceTracker(time);
        var player = Guid.NewGuid();
        tracker.Connect("a-1", player);
        tracker.Disconnect("a-1");

        time.Advance(TimeSpan.FromMinutes(2));
        tracker.Connect("a-2", player);

        tracker.CountActivePlayers().Should().Be(1);
    }

    [Fact]
    public void Disconnect_WhenConnectionIsUnknown_DoesNothing()
    {
        var tracker = new PlayerPresenceTracker(new ManualTimeProvider());
        tracker.Connect("a-1", Guid.NewGuid());

        tracker.Disconnect("unknown");

        tracker.CountActivePlayers().Should().Be(1);
    }

    private sealed class ManualTimeProvider : TimeProvider
    {
        private DateTimeOffset _now = new(2026, 1, 1, 0, 0, 0, TimeSpan.Zero);

        public override DateTimeOffset GetUtcNow() => _now;

        public void Advance(TimeSpan duration) => _now += duration;
    }
}
