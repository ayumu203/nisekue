using System.Globalization;
using server.domain.loginbonus;
using server.domain.player;
using server.domain.reward;

namespace server.infrastructure.loginbonus;

/// <summary>
/// login_bonus_rewards.csv を読む。
/// 列：course,day_no,reward_type,item_id,equipment_id,quantity,gold_amount,job_rank
/// </summary>
public sealed class CsvLoginBonusRewardRepository : ILoginBonusRewardRepository
{
    private const string FileName = "login_bonus_rewards.csv";
    private const int ColumnCount = 8;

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
        var items = itemRepository.GetAllAsync().GetAwaiter().GetResult();
        var equipmentIds = equipmentRepository.GetAllAsync().GetAwaiter().GetResult().Select(x => x.Id).ToHashSet();
        var changeJobItemRanks = items
            .Where(x => x.EffectType == ItemEffectType.ChangeJob && x.ChangeJobTo is not null)
            .Select(x => jobRoadmapRankRepository.GetRank(x.ChangeJobTo!.Value))
            .OfType<int>()
            .ToHashSet();
        var itemIds = items.Select(x => x.Id).ToHashSet();

        var (beginner, daily) = Load(csvPath, itemIds, equipmentIds, changeJobItemRanks);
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
        IReadOnlySet<ItemId> itemIds,
        IReadOnlySet<EquipmentId> equipmentIds,
        IReadOnlySet<int> changeJobItemRanks)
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
            var dayNo = ParseRequired(columns[1], "day_no", rowNo, min: 1);
            var reward = ParseReward(columns, rowNo, itemIds, equipmentIds, changeJobItemRanks);

            if (!days.TryGetValue(dayNo, out var rewards))
            {
                rewards = [];
                days[dayNo] = rewards;
            }

            rewards.Add(reward);
        }

        return (ToContiguousDays(beginner, "Beginner"), ToContiguousDays(daily, "Daily"));
    }

    private static RewardDefinition ParseReward(
        string[] columns,
        int rowNo,
        IReadOnlySet<ItemId> itemIds,
        IReadOnlySet<EquipmentId> equipmentIds,
        IReadOnlySet<int> changeJobItemRanks)
    {
        if (!Enum.TryParse<RewardType>(columns[2], ignoreCase: false, out var rewardType) || !Enum.IsDefined(rewardType))
        {
            throw new InvalidOperationException($"{FileName} の reward_type が不正です。value: {columns[2]}, 行: {rowNo}");
        }

        switch (rewardType)
        {
            case RewardType.Gold:
                return RewardDefinition.Gold(ParseRequired(columns[6], "gold_amount", rowNo, min: 1));
            case RewardType.Item:
                {
                    var itemId = new ItemId(ParseRequired(columns[3], "item_id", rowNo, min: 1));
                    if (!itemIds.Contains(itemId))
                    {
                        throw new InvalidOperationException($"{FileName} の item_id が item_master.csv にありません。value: {itemId.Value}, 行: {rowNo}");
                    }

                    return RewardDefinition.Item(itemId, ParseRequired(columns[5], "quantity", rowNo, min: 1));
                }
            case RewardType.Equipment:
                {
                    var equipmentId = new EquipmentId(ParseRequired(columns[4], "equipment_id", rowNo, min: 1));
                    if (!equipmentIds.Contains(equipmentId))
                    {
                        throw new InvalidOperationException($"{FileName} の equipment_id が equipment_master.csv にありません。value: {equipmentId.Value}, 行: {rowNo}");
                    }

                    return RewardDefinition.Equipment(equipmentId, ParseRequired(columns[5], "quantity", rowNo, min: 1));
                }
            case RewardType.ChangeJobItem:
                {
                    var jobRank = ParseRequired(columns[7], "job_rank", rowNo, min: 1);
                    if (!changeJobItemRanks.Contains(jobRank))
                    {
                        throw new InvalidOperationException($"{FileName} の job_rank の転職アイテムが item_master.csv にありません。value: {jobRank}, 行: {rowNo}");
                    }

                    return RewardDefinition.ChangeJobItem(jobRank, ParseRequired(columns[5], "quantity", rowNo, min: 1));
                }
            default:
                throw new InvalidOperationException($"{FileName} の reward_type が不正です。value: {columns[2]}, 行: {rowNo}");
        }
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

    private static int ParseRequired(string raw, string column, int rowNo, int min)
    {
        if (!int.TryParse(raw, NumberStyles.Integer, CultureInfo.InvariantCulture, out var value) || value < min)
        {
            throw new InvalidOperationException($"{FileName} の {column} が不正です。value: {raw}, 行: {rowNo}");
        }

        return value;
    }
}
