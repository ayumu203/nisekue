using FluentAssertions;
using server.domain.mission;
using server.domain.reward;
using server.infrastructure.mission;
using server.infrastructure.player;
using Xunit;

namespace server.tests;

public class CsvMissionRepositoryTests
{
    private const string MissionsHeader = "mission_id,bit_no,sort_order,name,condition_type,condition_value";
    private const string RewardsHeader = "mission_id,reward_type,item_id,equipment_id,quantity,gold_amount,job_rank";

    [Fact]
    public void GetAll_WithFixture_LoadsMissionsInSortOrder()
    {
        var repository = CreateDefault();

        var missions = repository.GetAll();

        missions.Should().HaveCount(29);
        missions.Select(x => x.BitNo).Should().OnlyHaveUniqueItems();
        repository.Get(22)!.Rewards.Should().ContainSingle().Which.Should().Be(RewardDefinition.ChangeJobItem(2, 1));
        repository.Get(1)!.ConditionType.Should().Be(MissionConditionType.QuestChallengeCount);
    }

    [Theory]
    [InlineData("1,0,1,a,Level,1\n2,0,2,b,Level,2", "1,Gold,,,,100,\n2,Gold,,,,100,")] // bit_no の重複
    [InlineData("1,63,1,a,Level,1", "1,Gold,,,,100,")] // bit_no が大きすぎる
    [InlineData("1,0,1,a,Unknown,1", "1,Gold,,,,100,")] // condition_type が不正
    [InlineData("1,0,1,a,Level,1", "2,Gold,,,,100,")] // 報酬がない・存在しないミッションの報酬
    public void Constructor_InvalidData_Throws(string missions, string rewards)
    {
        var directory = Path.Combine(Path.GetTempPath(), $"missions_{Guid.NewGuid()}");
        Directory.CreateDirectory(directory);
        File.WriteAllText(Path.Combine(directory, "missions.csv"), $"{MissionsHeader}\n{missions}\n");
        File.WriteAllText(Path.Combine(directory, "mission_rewards.csv"), $"{RewardsHeader}\n{rewards}\n");
        try
        {
            var act = () => new CsvMissionRepository(directory, new CsvItemRepository(), new CsvEquipmentRepository(), new CsvJobRoadmapRankRepository());

            act.Should().Throw<InvalidOperationException>();
        }
        finally
        {
            Directory.Delete(directory, recursive: true);
        }
    }

    internal static CsvMissionRepository CreateDefault() =>
        new(new CsvItemRepository(), new CsvEquipmentRepository(), new CsvJobRoadmapRankRepository());
}
