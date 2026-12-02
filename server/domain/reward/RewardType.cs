namespace server.domain.reward;

/// <summary>ログインボーナス・ミッションの報酬の種類。</summary>
public enum RewardType
{
    Gold,
    Item,
    Equipment,

    /// <summary>転職アイテム（証）。受け取るときに、指定したランクの証から 1 つ選ぶ。</summary>
    ChangeJobItem,
}
