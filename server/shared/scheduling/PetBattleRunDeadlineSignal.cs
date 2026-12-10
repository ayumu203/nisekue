namespace server.shared.scheduling;

// ペットバトルのランの期限変更を PetBattleRunTimeoutBackgroundService に知らせる（Singleton）。
public sealed class PetBattleRunDeadlineSignal : RunDeadlineSignal;
