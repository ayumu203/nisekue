using server.domain.player;

namespace server.domain.mission;

/// <summary>今の状態からは分からない行動を記録する（players.quest_challenge_count・mission_step_flags）。</summary>
public interface IMissionEventRecorder
{
    Task RecordQuestChallengeAsync(IReadOnlyCollection<PlayerId> playerIds);

    Task RecordStepAsync(PlayerId playerId, MissionStepFlags step);

    /// <summary>登録しているメールアドレスでプレイヤーを探して記録する。見つからなければ false。</summary>
    Task<bool> RecordStepByEmailAsync(string email, MissionStepFlags step);
}
