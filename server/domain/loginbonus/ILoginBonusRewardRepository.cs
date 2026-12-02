using server.domain.reward;

namespace server.domain.loginbonus;

/// <summary>ログインボーナスの報酬（login_bonus_rewards.csv）。</summary>
public interface ILoginBonusRewardRepository
{
    /// <summary>Beginner コースの日数。</summary>
    int BeginnerDays { get; }

    /// <summary>Daily コースの日数（繰り返しの周期）。0 なら Beginner のあとは報酬なし。</summary>
    int DailyDays { get; }

    /// <summary>累計ログイン日数 dayNo（1 から）の日の報酬。</summary>
    IReadOnlyList<RewardDefinition> GetRewards(int dayNo);
}
