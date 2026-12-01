namespace server.domain.move.visual;

/// <summary>技を受けたキャラの反応。</summary>
public enum MoveVisualEffectTargetMotion
{
    /// <summary>小さく揺れる</summary>
    Shake = 1,

    /// <summary>大きく揺れる</summary>
    ShakeStrong = 2,

    /// <summary>細かく 3 回揺れる</summary>
    Twitch = 3,
}
