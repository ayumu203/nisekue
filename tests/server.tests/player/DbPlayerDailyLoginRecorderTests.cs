using FluentAssertions;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using server.domain.player;
using server.infrastructure.player;
using Xunit;

namespace server.tests;

public class DbPlayerDailyLoginRecorderTests
{
    private static readonly DateOnly Day1 = new(2026, 12, 2);
    private static readonly DateOnly Day2 = new(2026, 12, 3);

    [Fact]
    public async Task RecordAsync_FirstLogin_SetsDatesAndCount()
    {
        await using var connection = await OpenConnectionAsync();
        var playerId = await SeedPlayerAsync(connection);
        var recorder = new DbPlayerDailyLoginRecorder(new TestHelpers.SqliteDbContextFactory(connection));
        var now = new DateTimeOffset(2026, 12, 2, 3, 0, 0, TimeSpan.Zero);

        var result = await recorder.RecordAsync(playerId, Day1, now);

        result.Should().Be(new PlayerDailyLoginResult(Day1, true, 1, Day1));
        await using var verify = TestHelpers.CreateSqliteDbContext(connection);
        var entity = await verify.Players.AsNoTracking().SingleAsync();
        entity.FirstLoginDate.Should().Be(Day1);
        entity.CurrentLoginDate.Should().Be(Day1);
        entity.LoginDayCount.Should().Be(1);
        entity.LastActiveAt.Should().Be(now);
    }

    [Fact]
    public async Task RecordAsync_SameDayTwice_WritesOnlyOnce()
    {
        await using var connection = await OpenConnectionAsync();
        var playerId = await SeedPlayerAsync(connection);
        var recorder = new DbPlayerDailyLoginRecorder(new TestHelpers.SqliteDbContextFactory(connection));
        var first = new DateTimeOffset(2026, 12, 2, 3, 0, 0, TimeSpan.Zero);
        var second = first.AddHours(5);

        await recorder.RecordAsync(playerId, Day1, first);
        var result = await recorder.RecordAsync(playerId, Day1, second);

        result.Should().Be(new PlayerDailyLoginResult(Day1, false, 1, Day1));
        await using var verify = TestHelpers.CreateSqliteDbContext(connection);
        var entity = await verify.Players.AsNoTracking().SingleAsync();
        entity.LastActiveAt.Should().Be(first);
    }

    [Fact]
    public async Task RecordAsync_NextDay_IncrementsCountAndKeepsFirstDate()
    {
        await using var connection = await OpenConnectionAsync();
        var playerId = await SeedPlayerAsync(connection);
        var recorder = new DbPlayerDailyLoginRecorder(new TestHelpers.SqliteDbContextFactory(connection));
        var now = new DateTimeOffset(2026, 12, 2, 3, 0, 0, TimeSpan.Zero);

        await recorder.RecordAsync(playerId, Day1, now);
        var result = await recorder.RecordAsync(playerId, Day2, now.AddDays(1));

        result.Should().Be(new PlayerDailyLoginResult(Day2, true, 2, Day1));
    }

    [Fact]
    public async Task RecordAsync_UnknownPlayer_ReturnsNull()
    {
        await using var connection = await OpenConnectionAsync();
        await SeedPlayerAsync(connection);
        var recorder = new DbPlayerDailyLoginRecorder(new TestHelpers.SqliteDbContextFactory(connection));

        var result = await recorder.RecordAsync(new PlayerId(Guid.NewGuid()), Day1, DateTimeOffset.UtcNow);

        result.Should().BeNull();
    }

    private static async Task<SqliteConnection> OpenConnectionAsync()
    {
        var connection = new SqliteConnection("DataSource=:memory:");
        await connection.OpenAsync();
        return connection;
    }

    private static async Task<PlayerId> SeedPlayerAsync(SqliteConnection connection)
    {
        var id = Guid.NewGuid();
        await using var context = TestHelpers.CreateSqliteDbContext(connection);
        await context.Database.EnsureCreatedAsync();
        context.Players.Add(new PlayerEntity { Id = id, Name = "Hero", Level = 1, JobLevel = 1 });
        await context.SaveChangesAsync();
        return new PlayerId(id);
    }
}
