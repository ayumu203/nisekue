namespace server.domain.move.visual;

/// <summary>技ごとのエフェクト（move_visual_effects.csv 由来）。</summary>
public class MoveVisualEffect(
    MoveId moveId,
    IReadOnlyList<MoveVisualEffectSprite> sprites,
    int frameCount,
    MoveVisualEffectCasterMotion casterMotion,
    MoveVisualEffectTargetMotion? targetMotion,
    int staggerMs,
    MoveVisualEffectSprite? chargeSprite = null,
    MoveVisualEffectScreenEffect? screenEffect = null,
    int? sizeScalePercent = null)
{
    public MoveId MoveId { get; } = moveId ?? throw new ArgumentNullException(nameof(moveId));
    public IReadOnlyList<MoveVisualEffectSprite> Sprites { get; } = ValidateSprites(sprites);

    /// <summary>絵のコマ数（PNG を横に何等分するか）</summary>
    public int FrameCount { get; } = ValidateFrameCount(frameCount);

    public MoveVisualEffectCasterMotion CasterMotion { get; } = casterMotion;
    public MoveVisualEffectTargetMotion? TargetMotion { get; } = targetMotion;

    /// <summary>範囲技で、対象 1 体ごとにずらす時間</summary>
    public int StaggerMs { get; } = ValidateStagger(staggerMs);

    /// <summary>技の前に使用者の足元に出す「ため」の絵（なければ null）</summary>
    public MoveVisualEffectSprite? ChargeSprite { get; } = chargeSprite;

    /// <summary>画面全体の演出（なければ null）</summary>
    public MoveVisualEffectScreenEffect? ScreenEffect { get; } = ValidateScreenEffect(screenEffect);

    /// <summary>この技だけ絵を大きくする倍率（%、100 で等倍）。全体の設定（ally_size_percent・default_size_percent）に掛ける。null なら等倍</summary>
    public int? SizeScalePercent { get; } = ValidateSizeScalePercent(sizeScalePercent);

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

    private static MoveVisualEffectScreenEffect? ValidateScreenEffect(MoveVisualEffectScreenEffect? screenEffect)
    {
        if (screenEffect is not null && !Enum.IsDefined(screenEffect.Value))
        {
            throw new ArgumentOutOfRangeException(nameof(screenEffect), "screen_effect が不正です。");
        }

        return screenEffect;
    }

    private static int? ValidateSizeScalePercent(int? sizeScalePercent)
    {
        if (sizeScalePercent is <= 0)
        {
            throw new ArgumentOutOfRangeException(nameof(sizeScalePercent), "size_scale_percent は 1 以上である必要があります。");
        }

        return sizeScalePercent;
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
