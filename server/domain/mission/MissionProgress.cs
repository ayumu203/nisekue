namespace server.domain.mission;

/// <summary>ミッションの判定に使うプレイヤーの状態。</summary>
public sealed record MissionProgressSnapshot(
    int Level,
    int RebirthCount,
    int QuestChallengeCount,
    int TreasureMapCount,
    bool HasMarketPurchase,
    bool HasGlobalChatPost,
    MissionStepFlags Steps);

/// <summary>進み具合（current／target）。</summary>
public readonly record struct MissionProgress(int Current, int Target)
{
    public bool IsAchieved => Current >= Target;
}

public static class MissionEvaluator
{
    public static MissionProgress Evaluate(MissionDefinition mission, MissionProgressSnapshot snapshot)
    {
        ArgumentNullException.ThrowIfNull(mission);
        ArgumentNullException.ThrowIfNull(snapshot);

        var target = mission.ConditionValue;
        return mission.ConditionType switch
        {
            MissionConditionType.QuestChallengeCount => Count(snapshot.QuestChallengeCount, target),
            MissionConditionType.TreasureMapCount => Count(snapshot.TreasureMapCount, target),
            MissionConditionType.MoveSetChange => Flag(snapshot.Steps.HasFlag(MissionStepFlags.MoveSetChanged)),
            MissionConditionType.Level => snapshot.RebirthCount > 0 ? new MissionProgress(target, target) : Count(snapshot.Level, target),
            MissionConditionType.RebirthCount => Count(snapshot.RebirthCount, target),
            MissionConditionType.MarketListAndPurchase => new MissionProgress(
                (snapshot.Steps.HasFlag(MissionStepFlags.MarketListed) ? 1 : 0) + (snapshot.HasMarketPurchase ? 1 : 0),
                2),
            MissionConditionType.SurveyAnswer => Flag(snapshot.Steps.HasFlag(MissionStepFlags.SurveyAnswered)),
            MissionConditionType.GlobalChatPost => Flag(snapshot.HasGlobalChatPost),
            _ => throw new ArgumentOutOfRangeException(nameof(mission), mission.ConditionType, "未対応の達成条件です。"),
        };
    }

    /// <summary>今の状態で達成しているミッションのビットをまとめる。</summary>
    public static long AchievedBits(IEnumerable<MissionDefinition> missions, MissionProgressSnapshot snapshot) =>
        missions.Where(mission => Evaluate(mission, snapshot).IsAchieved).Aggregate(0L, (bits, mission) => bits | mission.Bit);

    private static MissionProgress Count(int current, int target) => new(Math.Min(current, target), target);

    private static MissionProgress Flag(bool done) => new(done ? 1 : 0, 1);
}
