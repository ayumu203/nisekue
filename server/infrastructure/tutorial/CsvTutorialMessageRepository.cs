using System.Text;
using server.domain.tutorial;

namespace server.infrastructure.tutorial;

/// <summary>
/// tutorial_messages.csv（step_key,guide,message,dismiss_label）を読む。
/// セル内の改行は書き出し時に \n（\ は \\）になっているので、ここで元に戻す。
/// </summary>
public sealed class CsvTutorialMessageRepository : ITutorialMessageRepository
{
    private const string FileName = "tutorial_messages.csv";
    private const int ColumnCount = 4;

    private readonly IReadOnlyList<TutorialMessage> messages;

    public CsvTutorialMessageRepository()
        : this(Path.Combine(AppContext.BaseDirectory, "resources", "tutorial", FileName))
    {
    }

    public CsvTutorialMessageRepository(string csvPath)
    {
        messages = Load(csvPath);
    }

    public Task<IReadOnlyList<TutorialMessage>> GetAllAsync()
    {
        return Task.FromResult(messages);
    }

    private static IReadOnlyList<TutorialMessage> Load(string csvPath)
    {
        if (!File.Exists(csvPath))
        {
            throw new InvalidOperationException($"CSVファイルが見つかりません: {csvPath}");
        }

        var stepKeys = TutorialMessageCatalog.StepKeys.ToHashSet(StringComparer.Ordinal);
        var guides = TutorialMessageCatalog.Guides.ToHashSet(StringComparer.Ordinal);
        var lines = File.ReadAllLines(csvPath);
        var byKey = new Dictionary<string, TutorialMessage>(StringComparer.Ordinal);

        for (var i = 1; i < lines.Length; i++)
        {
            var lineNumber = i + 1;
            if (string.IsNullOrWhiteSpace(lines[i]))
            {
                continue;
            }

            var columns = lines[i].Split(',', StringSplitOptions.TrimEntries);
            if (columns.Length != ColumnCount)
            {
                throw new InvalidOperationException($"{FileName} の形式が不正です（列数 {ColumnCount}）。行: {lineNumber}");
            }

            var stepKey = columns[0];
            if (!stepKeys.Contains(stepKey))
            {
                throw new InvalidOperationException($"{FileName} の step_key が不明です。step_key: {stepKey}, 行: {lineNumber}");
            }

            var guide = columns[1];
            if (!guides.Contains(guide))
            {
                throw new InvalidOperationException(
                    $"{FileName} の guide が不明です（{string.Join(" / ", TutorialMessageCatalog.Guides)}）。guide: {guide}, 行: {lineNumber}");
            }

            var message = Unescape(columns[2], lineNumber).Trim();
            if (message.Length == 0)
            {
                throw new InvalidOperationException($"{FileName} の message が空です。step_key: {stepKey}, 行: {lineNumber}");
            }

            var dismissLabel = Unescape(columns[3], lineNumber).Trim();
            var entry = new TutorialMessage(stepKey, guide, message, dismissLabel.Length == 0 ? null : dismissLabel);
            if (!byKey.TryAdd(stepKey, entry))
            {
                throw new InvalidOperationException($"{FileName} の step_key が重複しています。step_key: {stepKey}, 行: {lineNumber}");
            }
        }

        var missing = TutorialMessageCatalog.StepKeys.Where(key => !byKey.ContainsKey(key)).ToList();
        if (missing.Count > 0)
        {
            throw new InvalidOperationException($"{FileName} に必要な step_key がありません: {string.Join(", ", missing)}");
        }

        return TutorialMessageCatalog.StepKeys.Select(key => byKey[key]).ToList();
    }

    /// <summary>\n を改行に、\\ を \ に戻す。それ以外の \ の使い方はエラーにする。</summary>
    internal static string Unescape(string value, int lineNumber)
    {
        if (!value.Contains('\\'))
        {
            return value;
        }

        var builder = new StringBuilder(value.Length);
        for (var i = 0; i < value.Length; i++)
        {
            if (value[i] != '\\')
            {
                builder.Append(value[i]);
                continue;
            }

            var next = i + 1 < value.Length ? value[i + 1] : '\0';
            switch (next)
            {
                case 'n':
                    builder.Append('\n');
                    break;
                case '\\':
                    builder.Append('\\');
                    break;
                default:
                    throw new InvalidOperationException($"{FileName} の \\ の使い方が不正です（改行は \\n、\\ は \\\\）。行: {lineNumber}");
            }

            i++;
        }

        return builder.ToString();
    }
}
