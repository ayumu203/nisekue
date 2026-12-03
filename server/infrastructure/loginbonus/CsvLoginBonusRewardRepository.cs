using server.domain.loginbonus;
using server.domain.player;
using server.domain.reward;
using server.infrastructure.reward;

namespace server.infrastructure.loginbonus;

/// <summary>
/// login_bonus_rewards.csv を読む。
/// 列：course,day_no,reward_type,item_id,equipment_id,quantity,gold_amount,job_rank
/// </summary>
public sealed class CsvLoginBonusRewardRepository : ILoginBonusRewardRepository
{
    private const string FileName = "login_bonus_rewards.csv";
    private const int ColumnCount = 2 + RewardCsvParser.ColumnCount;

    private readonly IReadOnlyList<IReadOnlyList<RewardDefinition>> beginnerDays;
    private readonly IReadOnlyList<IReadOnlyList<RewardDefinition>> dailyDays;

    public CsvLoginBonusRewardRepository(
        IItemRepository itemRepository,
        IEquipmentRepository equipmentRepository,
        IJobRoadmapRankRepository jobRoadmapRankRepository)
        : this(
            Path.Combine(AppContext.BaseDirectory, "resources", "loginbonus", FileName),
            itemRepository,
            equipmentRepository,
            jobRoadmapRankRepository)
    {
    }

    public CsvLoginBonusRewardRepository(
        string csvPath,
        IItemRepository itemRepository,
        IEquipmentRepository equipmentRepository,
        IJobRoadmapRankRepository jobRoadmapRankRepository)
    {
        var parser = new RewardCsvParser(itemRepository, equipmentRepository, jobRoadmapRankRepository);
        var (beginner, daily) = Load(csvPath, parser);
        beginnerDays = beginner;
        dailyDays = daily;
    }

    public int BeginnerDays => beginnerDays.Count;

    public int DailyDays => dailyDays.Count;

    public IReadOnlyList<RewardDefinition> GetRewards(int dayNo)
    {
        if (dayNo < 1)
        {
            throw new ArgumentOutOfRangeException(nameof(dayNo), dayNo, "日数は 1 以上で指定してください。");
        }

        if (dayNo <= beginnerDays.Count)
        {
            return beginnerDays[dayNo - 1];
        }

        if (dailyDays.Count == 0)
        {
            return [];
        }

        return dailyDays[(dayNo - beginnerDays.Count - 1) % dailyDays.Count];
    }

    private static (IReadOnlyList<IReadOnlyList<RewardDefinition>> Beginner, IReadOnlyList<IReadOnlyList<RewardDefinition>> Daily) Load(
        string csvPath,
        RewardCsvParser parser)
    {
        if (!File.Exists(csvPath))
        {
            throw new InvalidOperationException($"CSVファイルが見つかりません: {csvPath}");
        }

        var beginner = new SortedDictionary<int, List<RewardDefinition>>();
        var daily = new SortedDictionary<int, List<RewardDefinition>>();
        var lines = File.ReadAllLines(csvPath);

        for (var i = 1; i < lines.Length; i++)
        {
            var line = lines[i].Trim();
            if (string.IsNullOrWhiteSpace(line))
            {
                continue;
            }

            var rowNo = i + 1;
            var columns = line.Split(',', StringSplitOptions.TrimEntries);
            if (columns.Length != ColumnCount)
            {
                throw new InvalidOperationException($"{FileName} の形式が不正です。行: {rowNo}");
            }

            var days = columns[0] switch
            {
                "Beginner" => beginner,
                "Daily" => daily,
                _ => throw new InvalidOperationException($"{FileName} の course が不正です。value: {columns[0]}, 行: {rowNo}"),
            };
            var dayNo = RewardCsvParser.ParseRequired(FileName, columns[1], "day_no", rowNo, min: 1);
            var reward = parser.Parse(FileName, columns, offset: 2, rowNo);

            if (!days.TryGetValue(dayNo, out var rewards))
            {
                rewards = [];
                days[dayNo] = rewards;
            }

            rewards.Add(reward);
        }

        return (ToContiguousDays(beginner, "Beginner"), ToContiguousDays(daily, "Daily"));
    }

    private static IReadOnlyList<IReadOnlyList<RewardDefinition>> ToContiguousDays(SortedDictionary<int, List<RewardDefinition>> days, string course)
    {
        var expected = 1;
        foreach (var dayNo in days.Keys)
        {
            if (dayNo != expected)
            {
                throw new InvalidOperationException($"{FileName} の {course} の day_no が 1 から連続していません。{expected} 日目がありません。");
            }

            expected++;
        }

        return days.Values.Select(x => (IReadOnlyList<RewardDefinition>)x.AsReadOnly()).ToArray();
    }
}
