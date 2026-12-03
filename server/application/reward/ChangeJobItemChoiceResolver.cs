using server.domain.player;

namespace server.application.reward;

/// <summary>
/// 報酬の転職アイテム（証）で選べるものを決める。
/// 指定したランクの証すべて。前提のジョブをマスターしていなくても受け取れる（転職するときに前提が要る）。
/// マスター済みジョブで前提を満たす証を先に並べる。
/// </summary>
public sealed class ChangeJobItemChoiceResolver(IItemRepository itemRepository, IJobRoadmapRankRepository jobRoadmapRankRepository)
{
    public async Task<IReadOnlyList<Item>> GetChoicesAsync(int jobRank, IReadOnlySet<Job> masteredJobs)
    {
        ArgumentNullException.ThrowIfNull(masteredJobs);

        var items = await itemRepository.GetAllAsync();
        return items
            .Where(x => x.EffectType == ItemEffectType.ChangeJob && x.ChangeJobTo is not null)
            .Where(x => jobRoadmapRankRepository.GetRank(x.ChangeJobTo!.Value) == jobRank)
            .OrderByDescending(x => x.RequiredMasterJobs.All(masteredJobs.Contains))
            .ThenBy(x => x.Id.Value)
            .ToArray();
    }
}
