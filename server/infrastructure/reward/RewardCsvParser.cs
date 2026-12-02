using System.Globalization;
using server.domain.player;
using server.domain.reward;

namespace server.infrastructure.reward;

/// <summary>
/// 報酬の列（reward_type,item_id,equipment_id,quantity,gold_amount,job_rank）を読む。
/// login_bonus_rewards.csv と mission_rewards.csv で共通。
/// </summary>
public sealed class RewardCsvParser
{
    public const int ColumnCount = 6;

    private readonly IReadOnlySet<ItemId> itemIds;
    private readonly IReadOnlySet<EquipmentId> equipmentIds;
    private readonly IReadOnlySet<int> changeJobItemRanks;

    public RewardCsvParser(
        IItemRepository itemRepository,
        IEquipmentRepository equipmentRepository,
        IJobRoadmapRankRepository jobRoadmapRankRepository)
    {
        var items = itemRepository.GetAllAsync().GetAwaiter().GetResult();
        itemIds = items.Select(x => x.Id).ToHashSet();
        equipmentIds = equipmentRepository.GetAllAsync().GetAwaiter().GetResult().Select(x => x.Id).ToHashSet();
        changeJobItemRanks = items
            .Where(x => x.EffectType == ItemEffectType.ChangeJob && x.ChangeJobTo is not null)
            .Select(x => jobRoadmapRankRepository.GetRank(x.ChangeJobTo!.Value))
            .OfType<int>()
            .ToHashSet();
    }

    /// <param name="columns">行の全列。</param>
    /// <param name="offset">reward_type の列の位置。</param>
    public RewardDefinition Parse(string fileName, string[] columns, int offset, int rowNo)
    {
        var rewardTypeRaw = columns[offset];
        if (!Enum.TryParse<RewardType>(rewardTypeRaw, ignoreCase: false, out var rewardType) || !Enum.IsDefined(rewardType))
        {
            throw new InvalidOperationException($"{fileName} の reward_type が不正です。value: {rewardTypeRaw}, 行: {rowNo}");
        }

        switch (rewardType)
        {
            case RewardType.Gold:
                return RewardDefinition.Gold(ParseRequired(fileName, columns[offset + 4], "gold_amount", rowNo, min: 1));
            case RewardType.Item:
                {
                    var itemId = new ItemId(ParseRequired(fileName, columns[offset + 1], "item_id", rowNo, min: 1));
                    if (!itemIds.Contains(itemId))
                    {
                        throw new InvalidOperationException($"{fileName} の item_id が item_master.csv にありません。value: {itemId.Value}, 行: {rowNo}");
                    }

                    return RewardDefinition.Item(itemId, ParseRequired(fileName, columns[offset + 3], "quantity", rowNo, min: 1));
                }
            case RewardType.Equipment:
                {
                    var equipmentId = new EquipmentId(ParseRequired(fileName, columns[offset + 2], "equipment_id", rowNo, min: 1));
                    if (!equipmentIds.Contains(equipmentId))
                    {
                        throw new InvalidOperationException($"{fileName} の equipment_id が equipment_master.csv にありません。value: {equipmentId.Value}, 行: {rowNo}");
                    }

                    return RewardDefinition.Equipment(equipmentId, ParseRequired(fileName, columns[offset + 3], "quantity", rowNo, min: 1));
                }
            case RewardType.ChangeJobItem:
                {
                    var jobRank = ParseRequired(fileName, columns[offset + 5], "job_rank", rowNo, min: 1);
                    if (!changeJobItemRanks.Contains(jobRank))
                    {
                        throw new InvalidOperationException($"{fileName} の job_rank の転職アイテムが item_master.csv にありません。value: {jobRank}, 行: {rowNo}");
                    }

                    return RewardDefinition.ChangeJobItem(jobRank, ParseRequired(fileName, columns[offset + 3], "quantity", rowNo, min: 1));
                }
            default:
                throw new InvalidOperationException($"{fileName} の reward_type が不正です。value: {rewardTypeRaw}, 行: {rowNo}");
        }
    }

    public static int ParseRequired(string fileName, string raw, string column, int rowNo, int min)
    {
        if (!int.TryParse(raw, NumberStyles.Integer, CultureInfo.InvariantCulture, out var value) || value < min)
        {
            throw new InvalidOperationException($"{fileName} の {column} が不正です。value: {raw}, 行: {rowNo}");
        }

        return value;
    }
}
