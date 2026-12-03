using server.domain.player;

namespace server.infrastructure.player;

public class PlayerEntity
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? ImagePath { get; set; }
    public Job Job { get; set; } = Job.Apprentice;
    public int RebirthCount { get; set; }
    public int Level { get; set; }
    public int Exp { get; set; }
    public int JobLevel { get; set; }

    /// <summary>廃止済み。職業レベルはプレイヤーレベルに連動するため未使用で、常に 0 を書き込む。列自体は未削除。</summary>
    public int JobExp { get; set; }
    public int Gold { get; set; }
    public int MaxHp { get; set; }
    public int MaxMp { get; set; }
    public int Strength { get; set; }
    public int Defense { get; set; }
    public int Intelligence { get; set; }
    public int Luck { get; set; }
    public int Speed { get; set; }
    public int TrainingBattleCount { get; set; }
    public DateTimeOffset? TrainingCooldownUntil { get; set; }
    public DateTimeOffset? QuestCooldownUntil { get; set; }
    public DateTimeOffset? PetBattleCooldownUntil { get; set; }
    public int ExpMultiplierFlags { get; set; }
    public int MapUnlockFlags { get; set; }
    public long RoadmapUnlockFlags { get; set; }
    public int EndlessBestFloor { get; set; }
    /// <summary>その日最初にゲームを開いた時刻。ゲーム内の日付が変わって最初の POST /player/daily-login でだけ更新する。</summary>
    public DateTimeOffset? LastActiveAt { get; set; }

    /// <summary>最初にゲームを開いた日（ゲーム内の日付）。</summary>
    public DateOnly? FirstLoginDate { get; set; }

    /// <summary>最後にゲームを開いた日（ゲーム内の日付）。</summary>
    public DateOnly? CurrentLoginDate { get; set; }

    /// <summary>累計のログイン日数。</summary>
    public int LoginDayCount { get; set; }

    /// <summary>ログインボーナスを受け取った最後の日数。LoginDayCount より小さければ受け取り待ち。</summary>
    public int LoginBonusClaimedDay { get; set; }

    /// <summary>達成したミッションのビット（ビット番号は missions.csv の bit_no）。</summary>
    public long MissionAchievedFlags { get; set; }

    /// <summary>報酬を受け取ったミッションのビット。</summary>
    public long MissionClaimedFlags { get; set; }

    /// <summary>今の状態からは分からないミッション用の行動の記録（MissionStepFlags）。</summary>
    public int MissionStepFlags { get; set; }

    /// <summary>クエストに挑戦した回数（開始時に +1）。</summary>
    public int QuestChallengeCount { get; set; }

    /// <summary>権限。null は一般プレイヤー、"admin" はデバッグ機能を利用可。Supabase から手動で設定する。</summary>
    public string? Role { get; set; }
}
