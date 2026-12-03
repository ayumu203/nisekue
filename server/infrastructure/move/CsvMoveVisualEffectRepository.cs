using System.Globalization;
using server.domain.move;
using server.domain.move.visual;

namespace server.infrastructure.move;

/// <summary>
/// 技エフェクト（クエスト戦闘の見た目）の設定を読む。
/// move_visual_effect_settings.csv（1 行）と move_visual_effects.csv（技ごとに 1 行）。
/// </summary>
public class CsvMoveVisualEffectRepository : IMoveVisualEffectRepository
{
    private const int SettingsColumnCount = 13;
    private const int EffectColumnCount = 12;

    private readonly MoveVisualEffectSettings settings;
    private readonly IReadOnlyList<MoveVisualEffect> effects;

    public CsvMoveVisualEffectRepository()
    {
        var resourceDir = Path.Combine(AppContext.BaseDirectory, "resources", "move");
        settings = LoadSettings(Path.Combine(resourceDir, "move_visual_effect_settings.csv"));
        effects = LoadEffects(Path.Combine(resourceDir, "move_visual_effects.csv"));
    }

    public Task<MoveVisualEffectSettings> GetSettingsAsync()
    {
        return Task.FromResult(settings);
    }

    public Task<IReadOnlyList<MoveVisualEffect>> GetAllAsync()
    {
        return Task.FromResult(effects);
    }

    private static MoveVisualEffectSettings LoadSettings(string csvPath)
    {
        var rows = ReadDataRows(csvPath);
        if (rows.Count != 1)
        {
            throw new InvalidOperationException($"move_visual_effect_settings.csv はデータ行がちょうど 1 行である必要があります。行数: {rows.Count}");
        }

        var (columns, lineNumber) = rows[0];
        if (columns.Length != SettingsColumnCount)
        {
            throw new InvalidOperationException($"move_visual_effect_settings.csv の形式が不正です。行: {lineNumber}");
        }

        try
        {
            return new MoveVisualEffectSettings(
                ParseInt(columns[0], "frame_ms", lineNumber),
                ParseInt(columns[1], "last_frame_ms", lineNumber),
                ParseInt(columns[2], "action_gap_ms", lineNumber),
                ParseInt(columns[3], "hit_delay_ms", lineNumber),
                ParseInt(columns[4], "ally_size_percent", lineNumber),
                ParseInt(columns[5], "default_size_percent", lineNumber),
                ParseInt(columns[6], "step_distance_px", lineNumber),
                ParseInt(columns[7], "hop_height_px", lineNumber),
                ParseInt(columns[8], "charge_lead_ms", lineNumber),
                ParseInt(columns[9], "divine_tint_percent", lineNumber),
                ParseInt(columns[10], "ominous_tint_percent", lineNumber),
                ParseInt(columns[11], "screen_flash_ms", lineNumber),
                ParseInt(columns[12], "screen_shake_px", lineNumber));
        }
        catch (ArgumentException ex)
        {
            throw new InvalidOperationException($"move_visual_effect_settings.csv の値が不正です。行: {lineNumber}, {ex.Message}", ex);
        }
    }

    private static IReadOnlyList<MoveVisualEffect> LoadEffects(string csvPath)
    {
        var list = new List<MoveVisualEffect>();
        var usedMoveIds = new HashSet<int>();

        foreach (var (rawColumns, lineNumber) in ReadDataRows(csvPath))
        {
            // 末尾の空の列（ため・画面演出・大きさなど）が省かれていても読めるようにする
            if (rawColumns.Length < 7 || rawColumns.Length > EffectColumnCount)
            {
                throw new InvalidOperationException($"move_visual_effects.csv の形式が不正です。行: {lineNumber}");
            }

            var columns = rawColumns;
            if (columns.Length < EffectColumnCount)
            {
                Array.Resize(ref columns, EffectColumnCount);
            }

            var moveId = ParseInt(columns[0], "move_id", lineNumber);
            if (!usedMoveIds.Add(moveId))
            {
                throw new InvalidOperationException($"move_visual_effects.csv で move_id が重複しています。move_id={moveId}, 行: {lineNumber}");
            }

            try
            {
                var sprites = new List<MoveVisualEffectSprite>
                {
                    new(columns[1], ParseEnum<MoveVisualEffectAnchor>(columns[2], "sprite_anchor", lineNumber)),
                };
                var secondFile = columns[3];
                var secondAnchor = columns[4];
                if (!string.IsNullOrWhiteSpace(secondFile) || !string.IsNullOrWhiteSpace(secondAnchor))
                {
                    sprites.Add(new(secondFile ?? string.Empty, ParseEnum<MoveVisualEffectAnchor>(secondAnchor ?? string.Empty, "sprite_anchor_2", lineNumber)));
                }

                list.Add(new MoveVisualEffect(
                    new MoveId(moveId),
                    sprites,
                    ParseInt(columns[5], "frame_count", lineNumber),
                    ParseEnum<MoveVisualEffectCasterMotion>(columns[6], "caster_motion", lineNumber),
                    string.IsNullOrWhiteSpace(columns[7]) ? null : ParseEnum<MoveVisualEffectTargetMotion>(columns[7], "target_motion", lineNumber),
                    ParseInt(columns[8] ?? string.Empty, "stagger_ms", lineNumber),
                    string.IsNullOrWhiteSpace(columns[9]) ? null : new MoveVisualEffectSprite(columns[9]!, MoveVisualEffectAnchor.Ground),
                    string.IsNullOrWhiteSpace(columns[10]) ? null : ParseEnum<MoveVisualEffectScreenEffect>(columns[10]!, "screen_effect", lineNumber),
                    string.IsNullOrWhiteSpace(columns[11]) ? null : ParseInt(columns[11]!, "size_scale_percent", lineNumber)));
            }
            catch (ArgumentException ex)
            {
                throw new InvalidOperationException($"move_visual_effects.csv の値が不正です。行: {lineNumber}, {ex.Message}", ex);
            }
        }

        return list.OrderBy(x => x.MoveId.Id).ToArray();
    }

    private static List<(string[] Columns, int LineNumber)> ReadDataRows(string csvPath)
    {
        if (!File.Exists(csvPath))
        {
            throw new InvalidOperationException($"CSVファイルが見つかりません: {csvPath}");
        }

        var lines = File.ReadAllLines(csvPath);
        var rows = new List<(string[] Columns, int LineNumber)>();
        for (var i = 1; i < lines.Length; i++)
        {
            var line = lines[i].Trim();
            if (string.IsNullOrWhiteSpace(line))
            {
                continue;
            }

            rows.Add((line.Split(',', StringSplitOptions.TrimEntries), i + 1));
        }

        return rows;
    }

    private static int ParseInt(string value, string columnName, int lineNumber)
    {
        if (!int.TryParse(value, NumberStyles.Integer, CultureInfo.InvariantCulture, out var parsed))
        {
            throw new InvalidOperationException($"CSVの数値変換に失敗しました。column: {columnName}, 行: {lineNumber}");
        }

        return parsed;
    }

    private static TEnum ParseEnum<TEnum>(string value, string columnName, int lineNumber) where TEnum : struct, Enum
    {
        // 数字だけの値（"1" など）は Enum.TryParse が通してしまうので受け付けない
        if (string.IsNullOrWhiteSpace(value) || char.IsDigit(value[0]) || !Enum.TryParse<TEnum>(value, ignoreCase: true, out var parsed) || !Enum.IsDefined(parsed))
        {
            throw new InvalidOperationException($"CSVの enum 変換に失敗しました。column: {columnName}, 行: {lineNumber}, value: {value}");
        }

        return parsed;
    }
}
