using FluentAssertions;
using server.domain.player;
using server.domain.reward;
using server.infrastructure.loginbonus;
using server.infrastructure.player;
using Xunit;

namespace server.tests;

public class CsvLoginBonusRewardRepositoryTests
{
    private const string Header = "course,day_no,reward_type,item_id,equipment_id,quantity,gold_amount,job_rank";

    [Fact]
    public void GetRewards_WithFixture_ReturnsBeginnerThenRepeatsDaily()
    {
        var repository = CreateDefault();

        repository.BeginnerDays.Should().Be(5);
        repository.DailyDays.Should().Be(1);
        repository.GetRewards(1).Select(x => x.EquipmentId).Should().Equal(new EquipmentId(1008), new EquipmentId(2017));
        repository.GetRewards(2).Should().ContainSingle().Which.Should().Be(RewardDefinition.ChangeJobItem(2, 1));
        repository.GetRewards(5).Should().ContainSingle().Which.Should().Be(RewardDefinition.Gold(50000));
        repository.GetRewards(6).Should().Equal(RewardDefinition.Gold(3000), RewardDefinition.Item(new ItemId(3071), 1));
        repository.GetRewards(30).Should().Equal(repository.GetRewards(6));
    }

    [Theory]
    [InlineData("Beginner,2,Gold,,,,100,")] // 1 日目がない
    [InlineData("Weekly,1,Gold,,,,100,")] // course が不正
    [InlineData("Beginner,1,Item,9999,,1,,")] // 存在しないアイテム
    [InlineData("Beginner,1,Equipment,,9999,1,,")] // 存在しない装備
    [InlineData("Beginner,1,ChangeJobItem,,,1,,9")] // そのランクの証がない
    [InlineData("Beginner,1,Gold,,,,0,")] // Gold が 0
    [InlineData("Beginner,1,Gold,,,,100")] // 列が足りない
    public void Constructor_InvalidRow_Throws(string row)
    {
        var path = Path.Combine(Path.GetTempPath(), $"login_bonus_rewards_{Guid.NewGuid()}.csv");
        File.WriteAllText(path, $"{Header}\n{row}\n");
        try
        {
            var act = () => new CsvLoginBonusRewardRepository(path, new CsvItemRepository(), new CsvEquipmentRepository(), new CsvJobRoadmapRankRepository());

            act.Should().Throw<InvalidOperationException>();
        }
        finally
        {
            File.Delete(path);
        }
    }

    internal static CsvLoginBonusRewardRepository CreateDefault() =>
        new(new CsvItemRepository(), new CsvEquipmentRepository(), new CsvJobRoadmapRankRepository());
}
