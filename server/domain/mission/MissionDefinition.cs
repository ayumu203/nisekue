using server.domain.reward;

namespace server.domain.mission;

/// <summary>ミッション 1 つ分（missions.csv と mission_rewards.csv）。</summary>
public sealed record MissionDefinition(
    int Id,
    int BitNo,
    int SortOrder,
    string Name,
    MissionConditionType ConditionType,
    int ConditionValue,
    IReadOnlyList<RewardDefinition> Rewards)
{
    public const int MaxBitNo = 62;

    public long Bit => 1L << BitNo;
}
