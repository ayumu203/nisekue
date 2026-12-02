using server.domain.player;

namespace server.application.reward;

/// <summary>
/// 報酬の転職アイテム（証）で選べるものを決める。
/// 指定したランクの証のうち、マスター済みジョブで条件を満たすもの。1 つもなければ、そのランクの証すべて。
/// </summary>
public sealed class ChangeJobItemChoiceResolver(IItemRepository itemRepository, IJobRoadmapRankRepository jobRoadmapRankRepository)
{
    public async Task<IReadOnlyList<Item>> GetChoicesAsync(int jobRank, IReadOnlySet<Job> masteredJobs)
    {
        ArgumentNullException.ThrowIfNull(masteredJobs);

        var items = await itemRepository.GetAllAsync();
        var candidates = items
            .Where(x => x.EffectType == ItemEffectType.ChangeJob && x.ChangeJobTo is not null)
            .Where(x => jobRoadmapRankRepository.GetRank(x.ChangeJobTo!.Value) == jobRank)
            .OrderBy(x => x.Id.Value)
            .ToArray();
        var usable = candidates
            .Where(x => x.RequiredMasterJobs.All(masteredJobs.Contains))
            .ToArray();

        return usable.Length > 0 ? usable : candidates;
    }
}
