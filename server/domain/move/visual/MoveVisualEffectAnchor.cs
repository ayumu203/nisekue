namespace server.domain.move.visual;

/// <summary>技エフェクトの絵を置く場所。</summary>
public enum MoveVisualEffectAnchor
{
    /// <summary>体の中心</summary>
    Center = 1,

    /// <summary>足元</summary>
    Ground = 2,

    /// <summary>頭上</summary>
    Overhead = 3,

    /// <summary>体の前（相手のいる側）</summary>
    Front = 4,
}
