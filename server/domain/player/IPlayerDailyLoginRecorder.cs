namespace server.domain.player;

/// <summary>ゲームを開いた日の記録。ゲーム内の日付が変わって最初の 1 回だけ書き込む。</summary>
public interface IPlayerDailyLoginRecorder
{
    /// <summary>
    /// loginDate がまだ記録されていなければ記録する。プレイヤーがいなければ null。
    /// </summary>
    Task<PlayerDailyLoginResult?> RecordAsync(PlayerId playerId, DateOnly loginDate, DateTimeOffset now);
}

/// <param name="LoginDate">今日（ゲーム内の日付）。</param>
/// <param name="IsFirstLoginToday">今回の呼び出しで今日の分を記録したか。</param>
/// <param name="LoginDayCount">累計のログイン日数。</param>
/// <param name="FirstLoginDate">最初にゲームを開いた日。</param>
public sealed record PlayerDailyLoginResult(
    DateOnly LoginDate,
    bool IsFirstLoginToday,
    int LoginDayCount,
    DateOnly FirstLoginDate);
