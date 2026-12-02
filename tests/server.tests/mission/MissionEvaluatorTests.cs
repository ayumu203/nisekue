using FluentAssertions;
using server.domain.mission;
using Xunit;

namespace server.tests;

public class MissionEvaluatorTests
{
    private static readonly MissionProgressSnapshot Empty = new(1, 0, 0, 0, false, false, MissionStepFlags.None);

    [Fact]
    public void Evaluate_QuestChallengeCount_CapsCurrentAtTarget()
    {
        var mission = Mission(MissionConditionType.QuestChallengeCount, 3);

        MissionEvaluator.Evaluate(mission, Empty with { QuestChallengeCount = 2 }).Should().Be(new MissionProgress(2, 3));
        MissionEvaluator.Evaluate(mission, Empty with { QuestChallengeCount = 5 }).Should().Be(new MissionProgress(3, 3));
    }

    [Fact]
    public void Evaluate_LevelAfterRebirth_IsAchieved()
    {
        var mission = Mission(MissionConditionType.Level, 100);

        MissionEvaluator.Evaluate(mission, Empty with { Level = 3, RebirthCount = 1 }).IsAchieved.Should().BeTrue();
        MissionEvaluator.Evaluate(mission, Empty with { Level = 99 }).IsAchieved.Should().BeFalse();
    }

    [Fact]
    public void Evaluate_MarketListAndPurchase_NeedsBoth()
    {
        var mission = Mission(MissionConditionType.MarketListAndPurchase, 1);

        MissionEvaluator.Evaluate(mission, Empty with { Steps = MissionStepFlags.MarketListed }).Should().Be(new MissionProgress(1, 2));
        MissionEvaluator.Evaluate(mission, Empty with { HasMarketPurchase = true }).IsAchieved.Should().BeFalse();
        MissionEvaluator.Evaluate(mission, Empty with { Steps = MissionStepFlags.MarketListed, HasMarketPurchase = true }).IsAchieved.Should().BeTrue();
    }

    [Fact]
    public void AchievedBits_CombinesBitsOfAchievedMissions()
    {
        var missions = new[]
        {
            Mission(MissionConditionType.MoveSetChange, 1, bitNo: 3),
            Mission(MissionConditionType.SurveyAnswer, 1, bitNo: 5),
            Mission(MissionConditionType.GlobalChatPost, 1, bitNo: 62),
        };
        var snapshot = Empty with { Steps = MissionStepFlags.MoveSetChanged, HasGlobalChatPost = true };

        MissionEvaluator.AchievedBits(missions, snapshot).Should().Be((1L << 3) | (1L << 62));
    }

    private static MissionDefinition Mission(MissionConditionType type, int value, int bitNo = 0) =>
        new(1, bitNo, 1, "テスト", type, value, []);
}
