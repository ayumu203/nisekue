using server.domain.mission;
using server.domain.player;
using server.domain.reward;
using server.infrastructure.reward;

namespace server.infrastructure.mission;

/// <summary>
/// missions.csv（mission_id,bit_no,sort_order,name,condition_type,condition_value）と
/// mission_rewards.csv（mission_id,reward_type,item_id,equipment_id,quantity,gold_amount,job_rank）を読む。
/// </summary>
public sealed class CsvMissionRepository : IMissionRepository
{
    private const string MissionsFileName = "missions.csv";
    private const string RewardsFileName = "mission_rewards.csv";

    private readonly IReadOnlyList<MissionDefinition> missions;
    private readonly IReadOnlyDictionary<int, MissionDefinition> missionsById;

    public CsvMissionRepository(
        IItemRepository itemRepository,
        IEquipmentRepository equipmentRepository,
        IJobRoadmapRankRepository jobRoadmapRankRepository)
        : this(
            Path.Combine(AppContext.BaseDirectory, "resources", "mission"),
            itemRepository,
            equipmentRepository,
            jobRoadmapRankRepository)
    {
    }

    public CsvMissionRepository(
        string directory,
        IItemRepository itemRepository,
        IEquipmentRepository equipmentRepository,
        IJobRoadmapRankRepository jobRoadmapRankRepository)
    {
        var parser = new RewardCsvParser(itemRepository, equipmentRepository, jobRoadmapRankRepository);
        var rewardsByMissionId = LoadRewards(Path.Combine(directory, RewardsFileName), parser);
        missions = LoadMissions(Path.Combine(directory, MissionsFileName), rewardsByMissionId);
        missionsById = missions.ToDictionary(x => x.Id);

        foreach (var missionId in rewardsByMissionId.Keys)
        {
            if (!missionsById.ContainsKey(missionId))
            {
                throw new InvalidOperationException($"{RewardsFileName} の mission_id が {MissionsFileName} にありません。value: {missionId}");
            }
        }
    }

    public IReadOnlyList<MissionDefinition> GetAll() => missions;

    public MissionDefinition? Get(int missionId) => missionsById.GetValueOrDefault(missionId);

    private static IReadOnlyList<MissionDefinition> LoadMissions(string csvPath, IReadOnlyDictionary<int, List<RewardDefinition>> rewardsByMissionId)
    {
        var lines = ReadLines(csvPath);
        var result = new List<MissionDefinition>();
        var ids = new HashSet<int>();
        var bits = new HashSet<int>();

        for (var i = 1; i < lines.Length; i++)
        {
            var line = lines[i].Trim();
            if (string.IsNullOrWhiteSpace(line))
            {
                continue;
            }

            var rowNo = i + 1;
            var columns = line.Split(',', StringSplitOptions.TrimEntries);
            if (columns.Length != 6)
            {
                throw new InvalidOperationException($"{MissionsFileName} の形式が不正です。行: {rowNo}");
            }

            var id = RewardCsvParser.ParseRequired(MissionsFileName, columns[0], "mission_id", rowNo, min: 1);
            var bitNo = RewardCsvParser.ParseRequired(MissionsFileName, columns[1], "bit_no", rowNo, min: 0);
            var sortOrder = RewardCsvParser.ParseRequired(MissionsFileName, columns[2], "sort_order", rowNo, min: 0);
            var name = columns[3];
            if (bitNo > MissionDefinition.MaxBitNo)
            {
                throw new InvalidOperationException($"{MissionsFileName} の bit_no は 0〜{MissionDefinition.MaxBitNo} で指定してください。value: {bitNo}, 行: {rowNo}");
            }

            if (string.IsNullOrWhiteSpace(name))
            {
                throw new InvalidOperationException($"{MissionsFileName} の name が空です。行: {rowNo}");
            }

            if (!Enum.TryParse<MissionConditionType>(columns[4], ignoreCase: false, out var conditionType) || !Enum.IsDefined(conditionType))
            {
                throw new InvalidOperationException($"{MissionsFileName} の condition_type が不正です。value: {columns[4]}, 行: {rowNo}");
            }

            var conditionValue = RewardCsvParser.ParseRequired(MissionsFileName, columns[5], "condition_value", rowNo, min: 1);
            if (!ids.Add(id))
            {
                throw new InvalidOperationException($"{MissionsFileName} の mission_id が重複しています。value: {id}, 行: {rowNo}");
            }

            if (!bits.Add(bitNo))
            {
                throw new InvalidOperationException($"{MissionsFileName} の bit_no が重複しています。value: {bitNo}, 行: {rowNo}");
            }

            if (!rewardsByMissionId.TryGetValue(id, out var rewards) || rewards.Count == 0)
            {
                throw new InvalidOperationException($"{MissionsFileName} の mission_id={id} の報酬が {RewardsFileName} にありません。");
            }

            result.Add(new MissionDefinition(id, bitNo, sortOrder, name, conditionType, conditionValue, rewards.AsReadOnly()));
        }

        return result.OrderBy(x => x.SortOrder).ThenBy(x => x.Id).ToArray();
    }

    private static Dictionary<int, List<RewardDefinition>> LoadRewards(string csvPath, RewardCsvParser parser)
    {
        var lines = ReadLines(csvPath);
        var result = new Dictionary<int, List<RewardDefinition>>();

        for (var i = 1; i < lines.Length; i++)
        {
            var line = lines[i].Trim();
            if (string.IsNullOrWhiteSpace(line))
            {
                continue;
            }

            var rowNo = i + 1;
            var columns = line.Split(',', StringSplitOptions.TrimEntries);
            if (columns.Length != 1 + RewardCsvParser.ColumnCount)
            {
                throw new InvalidOperationException($"{RewardsFileName} の形式が不正です。行: {rowNo}");
            }

            var missionId = RewardCsvParser.ParseRequired(RewardsFileName, columns[0], "mission_id", rowNo, min: 1);
            if (!result.TryGetValue(missionId, out var rewards))
            {
                rewards = [];
                result[missionId] = rewards;
            }

            rewards.Add(parser.Parse(RewardsFileName, columns, offset: 1, rowNo));
        }

        return result;
    }

    private static string[] ReadLines(string csvPath)
    {
        if (!File.Exists(csvPath))
        {
            throw new InvalidOperationException($"CSVファイルが見つかりません: {csvPath}");
        }

        return File.ReadAllLines(csvPath);
    }
}
