using Microsoft.EntityFrameworkCore;
using server.domain;
using server.domain.player;
using server.infrastructure;
using server.infrastructure.player;

namespace server.application.reward;

/// <summary>受け取りが確定した報酬 1 つ分（転職アイテムは選んだあとの Item になる）。</summary>
public sealed record GrantedReward(GrantedRewardType Type, int Id, string Name, int Quantity, int GoldAmount)
{
    public static GrantedReward Gold(int amount) => new(GrantedRewardType.Gold, 0, string.Empty, 0, amount);
}

public enum GrantedRewardType
{
    Gold,
    Item,
    Equipment,
}

/// <summary>
/// ログインボーナス・ミッションの報酬をプレイヤーに付与する。
/// 呼び出し側がプレイヤーの行をロックしたトランザクションの中で呼び、SaveChanges も呼び出し側で行う。
/// </summary>
public sealed class PlayerRewardGranter(IItemRepository itemRepository, IEquipmentRepository equipmentRepository)
{
    public const int ItemCapacity = 20;
    public const string CapacityShortageMessage = "所持枠が不足しています。";

    public async Task GrantAsync(AppDbContext dbContext, PlayerEntity player, IReadOnlyList<GrantedReward> rewards, DateTimeOffset now)
    {
        ArgumentNullException.ThrowIfNull(dbContext);
        ArgumentNullException.ThrowIfNull(player);
        ArgumentNullException.ThrowIfNull(rewards);

        var stacks = await dbContext.PlayerItemStacks
            .Where(x => x.PlayerId == player.Id)
            .ToListAsync();
        var usedSlots = await CalculateUsedSlotsAsync(dbContext, player.Id, stacks.Count, now);

        var newStackItemIds = rewards
            .Where(x => x.Type == GrantedRewardType.Item)
            .Select(x => x.Id)
            .Distinct()
            .Count(itemId => stacks.All(stack => stack.ItemId != itemId));
        var newEquipmentCount = rewards
            .Where(x => x.Type == GrantedRewardType.Equipment)
            .Sum(x => x.Quantity);
        var newSlots = newStackItemIds + newEquipmentCount;
        // 新しく枠を使わない報酬（ゴールドだけ・持っているアイテムに積むだけ）は、枠が埋まっていても受け取れる
        if (newSlots > 0 && usedSlots + newSlots > ItemCapacity)
        {
            throw new DomainException(CapacityShortageMessage);
        }

        foreach (var reward in rewards)
        {
            switch (reward.Type)
            {
                case GrantedRewardType.Gold:
                    player.Gold = (int)Math.Min(int.MaxValue, (long)player.Gold + reward.GoldAmount);
                    break;
                case GrantedRewardType.Item:
                    await AddItemAsync(dbContext, player.Id, stacks, reward, now);
                    break;
                case GrantedRewardType.Equipment:
                    await AddEquipmentAsync(dbContext, player.Id, reward, now);
                    break;
                default:
                    throw new InvalidOperationException($"未対応の報酬です。type={reward.Type}");
            }
        }
    }

    private async Task AddItemAsync(AppDbContext dbContext, Guid playerId, List<PlayerItemStackEntity> stacks, GrantedReward reward, DateTimeOffset now)
    {
        var item = await itemRepository.GetAsync(new ItemId(reward.Id))
            ?? throw new KeyNotFoundException($"アイテムマスタが見つかりません。 itemId={reward.Id}");
        var stack = stacks.FirstOrDefault(x => x.ItemId == reward.Id);
        if (stack is null)
        {
            stack = new PlayerItemStackEntity
            {
                Id = Guid.NewGuid(),
                PlayerId = playerId,
                ItemId = reward.Id,
                Quantity = 0,
                UpdatedAt = now,
            };
            stacks.Add(stack);
            dbContext.PlayerItemStacks.Add(stack);
        }

        stack.Quantity = Math.Min(item.MaxStack, stack.Quantity + reward.Quantity);
        stack.UpdatedAt = now;
    }

    private async Task AddEquipmentAsync(AppDbContext dbContext, Guid playerId, GrantedReward reward, DateTimeOffset now)
    {
        var equipment = await equipmentRepository.GetAsync(new EquipmentId(reward.Id))
            ?? throw new KeyNotFoundException($"装備マスタが見つかりません。 equipmentId={reward.Id}");
        for (var i = 0; i < reward.Quantity; i++)
        {
            dbContext.PlayerEquipments.Add(new PlayerEquipmentEntity
            {
                Id = Guid.NewGuid(),
                PlayerId = playerId,
                EquipmentId = equipment.Id.Value,
                EquipmentType = (int)equipment.Type,
                EquipmentStatus = (int)EquipmentStatus.Inventory,
                Durability = equipment.MaxDurability,
                Mastery = 0,
                PlusValue = 0,
                AcquiredAt = now,
                UpdatedAt = now,
            });
        }
    }

    /// <summary>所持枠の使用数（装備中・出品中の装備を除いた装備の数 ＋ アイテムの種類数）。</summary>
    public static async Task<int> CalculateUsedSlotsAsync(AppDbContext dbContext, Guid playerId, int stackCount, DateTimeOffset now)
    {
        var listedEquipmentIds = await dbContext.MarketListings
            .AsNoTracking()
            .Where(x => x.SellerId == playerId && x.ExpiresAt > now && x.RemainingQuantity > 0 && x.PlayerEquipmentId != null)
            .Select(x => x.PlayerEquipmentId!.Value)
            .ToListAsync();
        var inventoryEquipmentIds = await dbContext.PlayerEquipments
            .AsNoTracking()
            .Where(x => x.PlayerId == playerId && x.EquipmentStatus != (int)EquipmentStatus.Equipped)
            .Select(x => x.Id)
            .ToListAsync();

        return inventoryEquipmentIds.Count(id => !listedEquipmentIds.Contains(id)) + stackCount;
    }
}
