using FluentAssertions;
using server.domain.move;
using server.domain.move.visual;
using server.infrastructure.move;
using Xunit;

namespace server.tests;

public class CsvMoveVisualEffectRepositoryTests
{
    [Fact]
    public async Task GetSettingsAsync_WhenSettingsCsvHasOneRow_ReturnsValues()
    {
        var repository = new CsvMoveVisualEffectRepository();

        var settings = await repository.GetSettingsAsync();

        settings.FrameMs.Should().Be(100);
        settings.LastFrameMs.Should().Be(300);
        settings.ActionGapMs.Should().Be(150);
        settings.HitDelayMs.Should().Be(200);
        settings.AllySizePercent.Should().Be(90);
        settings.DefaultSizePercent.Should().Be(120);
        settings.StepDistancePx.Should().Be(14);
        settings.HopHeightPx.Should().Be(8);
    }

    [Fact]
    public async Task GetAllAsync_WhenRowHasNoSecondSprite_ReturnsOneSpriteAndTargetMotion()
    {
        var repository = new CsvMoveVisualEffectRepository();

        var effects = await repository.GetAllAsync();
        var slash = effects.Single(x => x.MoveId.Id == 102);

        slash.Sprites.Should().ContainSingle();
        slash.Sprites[0].FileName.Should().Be("102.png");
        slash.Sprites[0].Anchor.Should().Be(MoveVisualEffectAnchor.Center);
        slash.FrameCount.Should().Be(5);
        slash.CasterMotion.Should().Be(MoveVisualEffectCasterMotion.Step);
        slash.TargetMotion.Should().Be(MoveVisualEffectTargetMotion.Shake);
        slash.StaggerMs.Should().Be(100);
    }

    [Fact]
    public async Task GetAllAsync_WhenRowHasSecondSpriteAndNoTargetMotion_ReturnsTwoSpritesAndNullMotion()
    {
        var repository = new CsvMoveVisualEffectRepository();

        var effects = await repository.GetAllAsync();
        var taunt = effects.Single(x => x.MoveId.Id == 501);

        taunt.Sprites.Select(x => (x.FileName, x.Anchor)).Should().Equal(
            ("501.png", MoveVisualEffectAnchor.Overhead),
            ("501-shield.png", MoveVisualEffectAnchor.Front));
        taunt.TargetMotion.Should().BeNull();
    }

    [Theory]
    [InlineData("../secret.png")]
    [InlineData("effect.gif")]
    [InlineData("")]
    public void MoveVisualEffectSprite_WhenFileNameIsNotPlainPng_Throws(string fileName)
    {
        var act = () => new MoveVisualEffectSprite(fileName, MoveVisualEffectAnchor.Center);

        act.Should().Throw<ArgumentException>();
    }

    [Fact]
    public void MoveVisualEffect_WhenFrameCountIsLessThanTwo_Throws()
    {
        var act = () => new MoveVisualEffect(
            new MoveId(101),
            [new MoveVisualEffectSprite("101.png", MoveVisualEffectAnchor.Center)],
            1,
            MoveVisualEffectCasterMotion.Step,
            null,
            0);

        act.Should().Throw<ArgumentOutOfRangeException>();
    }

    [Fact]
    public void MoveVisualEffectSettings_WhenFrameMsIsZero_Throws()
    {
        var act = () => new MoveVisualEffectSettings(0, 300, 150, 200, 90, 120, 14, 8);

        act.Should().Throw<ArgumentOutOfRangeException>();
    }
}
