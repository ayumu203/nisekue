namespace server.domain.game;

/// <summary>ゲーム全体の設定値（game_settings.csv）。</summary>
public interface IGameSettingRepository
{
    /// <summary>ゲーム内の日付が切り替わる時刻（日本時間の時、0〜23）。</summary>
    int DayStartHour { get; }
}
