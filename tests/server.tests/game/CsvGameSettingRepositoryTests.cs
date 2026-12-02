using FluentAssertions;
using server.infrastructure.game;
using Xunit;

namespace server.tests;

public class CsvGameSettingRepositoryTests
{
    [Fact]
    public void Constructor_WithFixture_ReadsDayStartHour()
    {
        var repository = new CsvGameSettingRepository();

        repository.DayStartHour.Should().Be(0);
    }

    [Theory]
    [InlineData("key,value\nday_start_hour,24\n")]
    [InlineData("key,value\nday_start_hour,abc\n")]
    [InlineData("key,value\n")]
    [InlineData("key,value\nday_start_hour,0\nday_start_hour,1\n")]
    public void Constructor_InvalidCsv_Throws(string content)
    {
        var path = Path.Combine(Path.GetTempPath(), $"game_settings_{Guid.NewGuid()}.csv");
        File.WriteAllText(path, content);
        try
        {
            var act = () => new CsvGameSettingRepository(path);

            act.Should().Throw<InvalidOperationException>();
        }
        finally
        {
            File.Delete(path);
        }
    }
}
