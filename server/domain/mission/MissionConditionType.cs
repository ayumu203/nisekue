namespace server.domain.mission;

/// <summary>ミッションの達成条件の種類。condition_value（n）と組み合わせて使う。</summary>
public enum MissionConditionType
{
    /// <summary>クエストに挑戦した回数 ≥ n。</summary>
    QuestChallengeCount,

    /// <summary>宝の地図の探索を始めた回数 ≥ n。</summary>
    TreasureMapCount,

    /// <summary>技の設定を保存した。</summary>
    MoveSetChange,

    /// <summary>レベル ≥ n、または転生済み。</summary>
    Level,

    /// <summary>転生回数 ≥ n。</summary>
    RebirthCount,

    /// <summary>マーケットに出品し、かつ購入した。</summary>
    MarketListAndPurchase,

    /// <summary>アンケートに回答した。</summary>
    SurveyAnswer,

    /// <summary>全体チャットに投稿した。</summary>
    GlobalChatPost,
}
