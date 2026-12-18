namespace server.shared.scheduling;

// クエストのランの期限変更を QuestRunTimeoutBackgroundService に知らせる（Singleton）。
public sealed class QuestRunDeadlineSignal : RunDeadlineSignal;
