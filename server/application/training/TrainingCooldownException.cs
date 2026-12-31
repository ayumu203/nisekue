namespace server.application.training;

public sealed class TrainingCooldownException(DateTimeOffset cooldownUntil)
    : Exception("訓練の待機時間中です。")
{
    public DateTimeOffset CooldownUntil { get; } = cooldownUntil;
}
