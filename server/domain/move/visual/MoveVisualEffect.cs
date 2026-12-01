namespace server.domain.move.visual;

/// <summary>技ごとのエフェクト（move_visual_effects.csv 由来）。</summary>
public class MoveVisualEffect(
    MoveId moveId,
    IReadOnlyList<MoveVisualEffectSprite> sprites,
    int frameCount,
    MoveVisualEffectCasterMotion casterMotion,
    MoveVisualEffectTargetMotion? targetMotion,
    int staggerMs)
{
    public MoveId MoveId { get; } = moveId ?? throw new ArgumentNullException(nameof(moveId));
    public IReadOnlyList<MoveVisualEffectSprite> Sprites { get; } = ValidateSprites(sprites);

    /// <summary>絵のコマ数（PNG を横に何等分するか）</summary>
    public int FrameCount { get; } = ValidateFrameCount(frameCount);

    public MoveVisualEffectCasterMotion CasterMotion { get; } = casterMotion;
    public MoveVisualEffectTargetMotion? TargetMotion { get; } = targetMotion;

    /// <summary>範囲技で、対象 1 体ごとにずらす時間</summary>
    public int StaggerMs { get; } = ValidateStagger(staggerMs);

    private static IReadOnlyList<MoveVisualEffectSprite> ValidateSprites(IReadOnlyList<MoveVisualEffectSprite> sprites)
    {
        ArgumentNullException.ThrowIfNull(sprites);
        if (sprites.Count == 0)
        {
            throw new ArgumentException("技エフェクトの絵が 1 枚もありません。", nameof(sprites));
        }

        return sprites;
    }

    private static int ValidateFrameCount(int frameCount)
    {
        if (frameCount < 2)
        {
            throw new ArgumentOutOfRangeException(nameof(frameCount), "frame_count は 2 以上である必要があります。");
        }

        return frameCount;
    }

    private static int ValidateStagger(int staggerMs)
    {
        if (staggerMs < 0)
        {
            throw new ArgumentOutOfRangeException(nameof(staggerMs), "stagger_ms は 0 以上である必要があります。");
        }

        return staggerMs;
    }
}
