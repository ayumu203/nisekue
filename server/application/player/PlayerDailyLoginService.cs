using server.domain.game;
using server.domain.player;

namespace server.application.player;

/// <summary>ゲームを開いた日を記録する（ゲーム内の日付で 1 日 1 回）。</summary>
public sealed class PlayerDailyLoginService(
    IPlayerDailyLoginRecorder recorder,
    IGameSettingRepository gameSettingRepository)
{
    public Task<PlayerDailyLoginResult?> RecordAsync(PlayerId playerId, DateTimeOffset now)
    {
        var loginDate = GameDate.FromInstant(now, gameSettingRepository.DayStartHour);
        return recorder.RecordAsync(playerId, loginDate, now);
    }
}
