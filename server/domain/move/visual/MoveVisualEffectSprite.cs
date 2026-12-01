using System.Text.RegularExpressions;

namespace server.domain.move.visual;

/// <summary>技エフェクトの絵 1 枚（image/move-effect/ の PNG と、置く場所）。</summary>
public partial class MoveVisualEffectSprite(string fileName, MoveVisualEffectAnchor anchor)
{
    public string FileName { get; } = ValidateFileName(fileName);
    public MoveVisualEffectAnchor Anchor { get; } = ValidateAnchor(anchor);

    // パスとして組み立てるので、フォルダの区切りなどを含まない PNG のファイル名だけを受け付ける
    [GeneratedRegex("^[A-Za-z0-9_-]+\\.png$")]
    private static partial Regex FileNamePattern();

    private static string ValidateFileName(string fileName)
    {
        if (string.IsNullOrWhiteSpace(fileName) || !FileNamePattern().IsMatch(fileName))
        {
            throw new ArgumentException($"技エフェクトの絵のファイル名が不正です: {fileName}", nameof(fileName));
        }

        return fileName;
    }

    private static MoveVisualEffectAnchor ValidateAnchor(MoveVisualEffectAnchor anchor)
    {
        if (!Enum.IsDefined(anchor))
        {
            throw new ArgumentOutOfRangeException(nameof(anchor), "技エフェクトの置き場所が不正です。");
        }

        return anchor;
    }
}
