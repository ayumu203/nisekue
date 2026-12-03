using System.Globalization;
using server.domain.game;

namespace server.infrastructure.game;

/// <summary>game_settings.csv（key,value の 1 行 1 設定）を読む。</summary>
public sealed class CsvGameSettingRepository : IGameSettingRepository
{
    private const string FileName = "game_settings.csv";
    private const string DayStartHourKey = "day_start_hour";

    public CsvGameSettingRepository()
        : this(Path.Combine(AppContext.BaseDirectory, "resources", "game", FileName))
    {
    }

    public CsvGameSettingRepository(string csvPath)
    {
        var values = Load(csvPath);
        DayStartHour = ReadInt(values, DayStartHourKey, min: 0, max: 23);
    }

    public int DayStartHour { get; }

    private static Dictionary<string, string> Load(string csvPath)
    {
        if (!File.Exists(csvPath))
        {
            throw new InvalidOperationException($"CSVファイルが見つかりません: {csvPath}");
        }

        var lines = File.ReadAllLines(csvPath);
        var values = new Dictionary<string, string>(StringComparer.Ordinal);

        for (var i = 1; i < lines.Length; i++)
        {
            var line = lines[i].Trim();
            if (string.IsNullOrWhiteSpace(line))
            {
                continue;
            }

            var columns = line.Split(',', StringSplitOptions.TrimEntries);
            if (columns.Length != 2 || string.IsNullOrWhiteSpace(columns[0]))
            {
                throw new InvalidOperationException($"{FileName} の形式が不正です。行: {i + 1}");
            }

            if (!values.TryAdd(columns[0], columns[1]))
            {
                throw new InvalidOperationException($"{FileName} の key が重複しています。key: {columns[0]}, 行: {i + 1}");
            }
        }

        return values;
    }

    private static int ReadInt(Dictionary<string, string> values, string key, int min, int max)
    {
        if (!values.TryGetValue(key, out var raw))
        {
            throw new InvalidOperationException($"{FileName} に {key} がありません。");
        }

        if (!int.TryParse(raw, NumberStyles.Integer, CultureInfo.InvariantCulture, out var value) || value < min || value > max)
        {
            throw new InvalidOperationException($"{FileName} の {key} が不正です（{min}〜{max}）。value: {raw}");
        }

        return value;
    }
}
