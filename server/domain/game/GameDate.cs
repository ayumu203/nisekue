namespace server.domain.game;

/// <summary>ゲーム内の日付。日本時間で、設定した時刻（day_start_hour）に切り替わる。</summary>
public static class GameDate
{
    public static readonly TimeSpan JapanUtcOffset = TimeSpan.FromHours(9);

    public static DateOnly FromInstant(DateTimeOffset instant, int dayStartHour)
    {
        if (dayStartHour is < 0 or > 23)
        {
            throw new ArgumentOutOfRangeException(nameof(dayStartHour), dayStartHour, "day_start_hour は 0〜23 で指定してください。");
        }

        var japanTime = instant.ToOffset(JapanUtcOffset).AddHours(-dayStartHour);
        return DateOnly.FromDateTime(japanTime.DateTime);
    }
}
