using server.domain;
using server.domain.player;
using server.domain.reward;

namespace server.application.reward;

/// <summary>画面に出す報酬 1 つ分。</summary>
/// <param name="Id">Item・Equipment の ID。</param>
/// <param name="Choices">ChangeJobItem のとき、受け取りで選べる転職アイテム。</param>
public sealed record RewardView(
    RewardType Type,
    int? Id,
    string Name,
    int Quantity,
    int GoldAmount,
    int? JobRank,
    IReadOnlyList<ChangeJobItemChoiceView> Choices);

/// <param name="Job">証で転職できるジョブ。</param>
/// <param name="RequiredMasterJobs">転職の前提としてマスターが必要なジョブ。</param>
/// <param name="IsReady">前提のジョブをすべてマスター済みか。</param>
public sealed record ChangeJobItemChoiceView(int ItemId, string Name, Job Job, IReadOnlyList<Job> RequiredMasterJobs, bool IsReady)
{
    public static ChangeJobItemChoiceView From(Item item, IReadOnlySet<Job> masteredJobs)
    {
        ArgumentNullException.ThrowIfNull(item);
        ArgumentNullException.ThrowIfNull(masteredJobs);

        var requiredMasterJobs = item.RequiredMasterJobs.Order().ToArray();
        return new ChangeJobItemChoiceView(
            item.Id.Value,
            item.Name,
            item.ChangeJobTo!.Value,
            requiredMasterJobs,
            requiredMasterJobs.All(masteredJobs.Contains));
    }
}

/// <summary>マスタデータの報酬を、画面用の表示と、受け取りで付与する内容に変換する（ログインボーナス・ミッションで共通）。</summary>
public sealed class RewardResolver(
    IItemRepository itemRepository,
    IEquipmentRepository equipmentRepository,
    ChangeJobItemChoiceResolver changeJobItemChoiceResolver)
{
    public const string ChangeJobItemNotSelectedMessage = "受け取る転職アイテムを選んでください。";

    public async Task<IReadOnlyList<GrantedReward>> ResolveAsync(
        IReadOnlyList<RewardDefinition> rewards,
        IReadOnlySet<Job> masteredJobs,
        int? selectedItemId)
    {
        ArgumentNullException.ThrowIfNull(rewards);

        var granted = new List<GrantedReward>();
        foreach (var reward in rewards)
        {
            switch (reward.Type)
            {
                case RewardType.Gold:
                    granted.Add(GrantedReward.Gold(reward.GoldAmount));
                    break;
                case RewardType.Item:
                    {
                        var item = await itemRepository.GetAsync(reward.ItemId!.Value)
                            ?? throw new KeyNotFoundException($"アイテムマスタが見つかりません。 itemId={reward.ItemId.Value.Value}");
                        granted.Add(new GrantedReward(GrantedRewardType.Item, item.Id.Value, item.Name, reward.Quantity, 0));
                        break;
                    }
                case RewardType.Equipment:
                    {
                        var equipment = await equipmentRepository.GetAsync(reward.EquipmentId!.Value)
                            ?? throw new KeyNotFoundException($"装備マスタが見つかりません。 equipmentId={reward.EquipmentId.Value.Value}");
                        granted.Add(new GrantedReward(GrantedRewardType.Equipment, equipment.Id.Value, equipment.Name, reward.Quantity, 0));
                        break;
                    }
                case RewardType.ChangeJobItem:
                    {
                        var choices = await changeJobItemChoiceResolver.GetChoicesAsync(reward.JobRank!.Value, masteredJobs);
                        var selected = choices.FirstOrDefault(x => x.Id.Value == selectedItemId)
                            ?? throw new DomainException(ChangeJobItemNotSelectedMessage);
                        granted.Add(new GrantedReward(GrantedRewardType.Item, selected.Id.Value, selected.Name, reward.Quantity, 0));
                        break;
                    }
                default:
                    throw new InvalidOperationException($"未対応の報酬です。type={reward.Type}");
            }
        }

        return granted;
    }

    public async Task<IReadOnlyList<RewardView>> ToViewsAsync(
        IReadOnlyList<RewardDefinition> rewards,
        IReadOnlySet<Job> masteredJobs,
        bool includeChoices)
    {
        ArgumentNullException.ThrowIfNull(rewards);

        var views = new List<RewardView>();
        foreach (var reward in rewards)
        {
            var name = reward.Type switch
            {
                RewardType.Item => (await itemRepository.GetAsync(reward.ItemId!.Value))?.Name ?? string.Empty,
                RewardType.Equipment => (await equipmentRepository.GetAsync(reward.EquipmentId!.Value))?.Name ?? string.Empty,
                _ => string.Empty,
            };
            var choices = includeChoices && reward.Type == RewardType.ChangeJobItem
                ? (await changeJobItemChoiceResolver.GetChoicesAsync(reward.JobRank!.Value, masteredJobs))
                    .Select(x => ChangeJobItemChoiceView.From(x, masteredJobs))
                    .ToArray()
                : [];

            views.Add(new RewardView(
                reward.Type,
                reward.ItemId?.Value ?? reward.EquipmentId?.Value,
                name,
                reward.Quantity,
                reward.GoldAmount,
                reward.JobRank,
                choices));
        }

        return views;
    }
}
