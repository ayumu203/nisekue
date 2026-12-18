using FluentAssertions;
using server.domain.tutorial;
using server.infrastructure.tutorial;
using Xunit;

namespace server.tests;

public class CsvTutorialMessageRepositoryTests
{
    private const string Header = "step_key,guide,message,dismiss_label";

    [Fact]
    public async Task GetAllAsync_WithFixture_ReturnsEveryStepInCatalogOrder()
    {
        var messages = await new CsvTutorialMessageRepository().GetAllAsync();

        messages.Select(x => x.StepKey).Should().Equal(TutorialMessageCatalog.StepKeys);
    }

    [Fact]
    public async Task GetAllAsync_WithFixture_RestoresLineBreaksAndDismissLabel()
    {
        var messages = await new CsvTutorialMessageRepository().GetAllAsync();

        var questInfo = messages.Single(x => x.StepKey == "questInfo");
        questInfo.Guide.Should().Be("captain");
        questInfo.Message.Should().Contain("\n").And.NotContain("\\n");
        questInfo.DismissLabel.Should().Be("次へ");
        messages.Single(x => x.StepKey == "homePlayerSetting").DismissLabel.Should().BeNull();
    }

    [Fact]
    public async Task Constructor_EscapedBackslash_RestoresBackslash()
    {
        var rows = BuildValidRows();
        rows[0] = "homePlayerSetting,receptionist,a\\\\nb,";

        var messages = await WithCsv(rows, path => new CsvTutorialMessageRepository(path).GetAllAsync());

        messages[0].Message.Should().Be("a\\nb");
    }

    [Theory]
    [InlineData("homePlayerSetting,unknownGuide,本文,")]
    [InlineData("homePlayerSetting,receptionist,,")]
    [InlineData("homePlayerSetting,receptionist,本文")]
    [InlineData("homePlayerSetting,receptionist,本文\\t,")]
    [InlineData("unknownStep,receptionist,本文,")]
    public void Constructor_InvalidRow_Throws(string firstRow)
    {
        var rows = BuildValidRows();
        rows[0] = firstRow;

        var act = () => WithCsv(rows, path => new CsvTutorialMessageRepository(path));

        act.Should().Throw<InvalidOperationException>();
    }

    [Fact]
    public void Constructor_MissingStep_Throws()
    {
        var rows = BuildValidRows();
        rows.RemoveAt(rows.Count - 1);

        var act = () => WithCsv(rows, path => new CsvTutorialMessageRepository(path));

        act.Should().Throw<InvalidOperationException>().WithMessage("*surveyGuide*");
    }

    [Fact]
    public void Constructor_DuplicatedStep_Throws()
    {
        var rows = BuildValidRows();
        rows.Add(rows[0]);

        var act = () => WithCsv(rows, path => new CsvTutorialMessageRepository(path));

        act.Should().Throw<InvalidOperationException>().WithMessage("*重複*");
    }

    private static List<string> BuildValidRows()
    {
        return TutorialMessageCatalog.StepKeys.Select(key => $"{key},receptionist,本文,").ToList();
    }

    private static T WithCsv<T>(IEnumerable<string> rows, Func<string, T> action)
    {
        var path = Path.Combine(Path.GetTempPath(), $"tutorial_messages_{Guid.NewGuid()}.csv");
        File.WriteAllText(path, string.Join('\n', rows.Prepend(Header)) + "\n");
        try
        {
            return action(path);
        }
        finally
        {
            File.Delete(path);
        }
    }
}
