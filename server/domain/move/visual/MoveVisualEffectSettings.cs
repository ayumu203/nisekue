namespace server.domain.move.visual;

/// <summary>
/// 技エフェクト（クエスト戦闘の見た目）の全体の設定（move_visual_effect_settings.csv 由来、1 行）。
/// </summary>
public class MoveVisualEffectSettings(
    int frameMs,
    int lastFrameMs,
    int actionGapMs,
    int hitDelayMs,
    int allySizePercent,
    int defaultSizePercent,
    int stepDistancePx,
    int hopHeightPx,
    int chargeLeadMs,
    int divineTintPercent,
    int ominousTintPercent,
    int screenFlashMs,
    int screenShakePx)
{
    /// <summary>1 コマの時間</summary>
    public int FrameMs { get; } = ValidatePositive(frameMs, nameof(frameMs));

    /// <summary>最後のコマを残す時間（1 コマ分を含む）</summary>
    public int LastFrameMs { get; } = ValidatePositive(lastFrameMs, nameof(lastFrameMs));

    /// <summary>行動と行動のあいだの間</summary>
    public int ActionGapMs { get; } = ValidateNonNegative(actionGapMs, nameof(actionGapMs));

    /// <summary>絵が出てから対象が揺れる・HP が減るまで</summary>
    public int HitDelayMs { get; } = ValidateNonNegative(hitDelayMs, nameof(hitDelayMs));

    /// <summary>味方の絵の枠の横幅に対するエフェクトの大きさ（%）</summary>
    public int AllySizePercent { get; } = ValidatePositive(allySizePercent, nameof(allySizePercent));

    /// <summary>敵・ペットの絵の枠の横幅に対するエフェクトの大きさ（%）</summary>
    public int DefaultSizePercent { get; } = ValidatePositive(defaultSizePercent, nameof(defaultSizePercent));

    /// <summary>踏み込む距離（px）</summary>
    public int StepDistancePx { get; } = ValidateNonNegative(stepDistancePx, nameof(stepDistancePx));

    /// <summary>跳ねる高さ（px）</summary>
    public int HopHeightPx { get; } = ValidateNonNegative(hopHeightPx, nameof(hopHeightPx));

    /// <summary>「ため」の絵を出してから、技の本体の絵を出すまで</summary>
    public int ChargeLeadMs { get; } = ValidateNonNegative(chargeLeadMs, nameof(chargeLeadMs));

    /// <summary>神々しい演出で画面に重ねる金の光の濃さ（%）</summary>
    public int DivineTintPercent { get; } = ValidatePercent(divineTintPercent, nameof(divineTintPercent));

    /// <summary>禍々しい演出で画面に重ねる暗さ（%）</summary>
    public int OminousTintPercent { get; } = ValidatePercent(ominousTintPercent, nameof(ominousTintPercent));

    /// <summary>当たった瞬間に画面が光る時間</summary>
    public int ScreenFlashMs { get; } = ValidateNonNegative(screenFlashMs, nameof(screenFlashMs));

    /// <summary>画面が揺れる幅（px）</summary>
    public int ScreenShakePx { get; } = ValidateNonNegative(screenShakePx, nameof(screenShakePx));

    private static int ValidatePositive(int value, string paramName)
    {
        if (value <= 0)
        {
            throw new ArgumentOutOfRangeException(paramName, $"{paramName} は 1 以上である必要があります。");
        }

        return value;
    }

    private static int ValidatePercent(int value, string paramName)
    {
        if (value is < 0 or > 100)
        {
            throw new ArgumentOutOfRangeException(paramName, $"{paramName} は 0〜100 である必要があります。");
        }

        return value;
    }

    private static int ValidateNonNegative(int value, string paramName)
    {
        if (value < 0)
        {
            throw new ArgumentOutOfRangeException(paramName, $"{paramName} は 0 以上である必要があります。");
        }

        return value;
    }
}
