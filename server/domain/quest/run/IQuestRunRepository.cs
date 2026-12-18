using server.domain.player;

namespace server.domain.quest;

public interface IQuestRunRepository
{
    Task<QuestRun?> GetAsync(QuestRunId id);

    // ターン解決ホットパス向けの軽量ロード。表示専用で毎ターン数KBになる last_turn_results_json を
    // 読み込まずにランを取得する（DBエグレス削減）。表示用途にはこのランを流さないこと。
    Task<QuestRun?> GetForResolutionAsync(QuestRunId id);

    // 集約全体を読まずにランの所属ルームIDだけを取得する（存在しなければ null）。
    // コマンド送信前段の参加者検証など、ルームIDだけで足りる経路向けのエグレス削減ロード。
    Task<QuestRoomId?> GetRoomIdAsync(QuestRunId id);
    Task<QuestRun?> GetByRoomIdAsync(QuestRoomId roomId);
    Task<QuestRun?> GetActiveByPlayerAsync(PlayerId playerId);
    Task<bool> ExistsActiveRunByPlayerAsync(PlayerId playerId);
    Task<IReadOnlyList<QuestRun>> ListExpiredAsync(DateTimeOffset now);

    // 進行中のランのうち最も早い行動期限（進行中のランが無ければ null）。
    // タイムアウトの監視処理が、次の期限まで DB に問い合わせずに待つために使う（1 列 1 行だけ読む）。
    Task<DateTimeOffset?> GetNextActionDeadlineAsync();
    Task SaveAsync(QuestRun run);
    Task SaveChatMessagesAsync(QuestRun run);
}
