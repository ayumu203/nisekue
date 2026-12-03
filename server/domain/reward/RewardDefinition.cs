using server.domain.player;

namespace server.domain.reward;

/// <summary>マスタデータで定義した報酬 1 つ分。</summary>
public sealed record RewardDefinition(
    RewardType Type,
    ItemId? ItemId,
    EquipmentId? EquipmentId,
    int Quantity,
    int GoldAmount,
    int? JobRank)
{
    public static RewardDefinition Gold(int amount) => new(RewardType.Gold, null, null, 0, amount, null);

    public static RewardDefinition Item(ItemId itemId, int quantity) => new(RewardType.Item, itemId, null, quantity, 0, null);

    public static RewardDefinition Equipment(EquipmentId equipmentId, int quantity) => new(RewardType.Equipment, null, equipmentId, quantity, 0, null);

    public static RewardDefinition ChangeJobItem(int jobRank, int quantity) => new(RewardType.ChangeJobItem, null, null, quantity, 0, jobRank);
}
