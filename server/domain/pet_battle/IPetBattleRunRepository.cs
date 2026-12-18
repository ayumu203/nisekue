using server.domain.player;

namespace server.domain.pet_battle;

public interface IPetBattleRunRepository
{
    Task<PetBattleRun?> GetAsync(PetBattleRunId id);
    Task<PetBattleRun?> GetByRoomIdAsync(PetBattleRoomId roomId);
    Task<PetBattleRun?> GetActiveByOwnerAsync(PlayerId ownerId);
    Task<IReadOnlyList<PetBattleRun>> ListExpiredAsync(DateTimeOffset now);

    // 進行中のランのうち最も早い行動期限（進行中のランが無ければ null）。
    // タイムアウトの監視処理が、次の期限まで DB に問い合わせずに待つために使う（1 列 1 行だけ読む）。
    Task<DateTimeOffset?> GetNextActionDeadlineAsync();
    Task SaveAsync(PetBattleRun run);
}
