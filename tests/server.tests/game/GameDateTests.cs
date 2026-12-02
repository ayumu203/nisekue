using FluentAssertions;
using server.domain.game;
using Xunit;

namespace server.tests;

public class GameDateTests
{
    [Theory]
    [InlineData("2026-12-01T14:59:59Z", 0, "2026-12-01")] // 日本時間 12/1 23:59:59
    [InlineData("2026-12-01T15:00:00Z", 0, "2026-12-02")] // 日本時間 12/2 0:00
    [InlineData("2026-12-01T19:59:59Z", 5, "2026-12-01")] // 日本時間 12/2 4:59:59、5 時切り替え
    [InlineData("2026-12-01T20:00:00Z", 5, "2026-12-02")] // 日本時間 12/2 5:00、5 時切り替え
    public void FromInstant_JapanTimeWithDayStartHour_ReturnsGameDate(string instant, int dayStartHour, string expected)
    {
        var result = GameDate.FromInstant(DateTimeOffset.Parse(instant, System.Globalization.CultureInfo.InvariantCulture), dayStartHour);

        result.Should().Be(DateOnly.Parse(expected, System.Globalization.CultureInfo.InvariantCulture));
    }

    [Theory]
    [InlineData(-1)]
    [InlineData(24)]
    public void FromInstant_OutOfRangeHour_Throws(int dayStartHour)
    {
        var act = () => GameDate.FromInstant(DateTimeOffset.UtcNow, dayStartHour);

        act.Should().Throw<ArgumentOutOfRangeException>();
    }
}
