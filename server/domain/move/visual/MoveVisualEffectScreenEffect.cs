namespace server.domain.move.visual;

/// <summary>技を使ったときの画面全体の演出（4 次職）。</summary>
public enum MoveVisualEffectScreenEffect
{
    /// <summary>神々しい：金の光が差し、当たった瞬間に白く光る</summary>
    Divine = 1,

    /// <summary>神々しい＋当たった瞬間に画面が揺れる</summary>
    DivineShake = 2,

    /// <summary>禍々しい：赤黒く暗くなり、当たった瞬間に赤く光る</summary>
    Ominous = 3,

    /// <summary>禍々しい＋当たった瞬間に画面が揺れる</summary>
    OminousShake = 4,
}
