namespace server.domain.tutorial;

/// <summary>
/// tutorial_messages.csv に必要な吹き出しの ID と、話すキャラとして使える ID。
/// クライアント（client/src/lib/tutorialMessages.ts）と同じ一覧にする。
/// </summary>
public static class TutorialMessageCatalog
{
    public static IReadOnlyList<string> StepKeys { get; } =
    [
        "homePlayerSetting",
        "playerSettingName",
        "playerSettingRandom",
        "playerSettingImageList",
        "playerSettingSave",
        "playerSettingAccount",
        "playerSettingToHome",
        "homeTraining",
        "trainingFight",
        "trainingMoveSelect",
        "trainingConfirm",
        "trainingToLv5",
        "trainingToJobChange",
        "homeJobChange",
        "jobChangeInfo",
        "jobChangeSelect",
        "jobChangeRoadmap",
        "jobChangeToTraining",
        "backToTraining",
        "trainingToLv7",
        "trainingQuestGuide",
        "homeQuest",
        "questInfo",
        "questSolo",
        "questStart",
        "questBattleAttack",
        "questBattleSkill",
        "questResult",
        "questToHome",
        "homeMoveSetting",
        "moveSettingInfo",
        "moveSettingToHome",
        "homeTreasureMap",
        "treasureMapInfo",
        "treasureMapToHome",
        "tutorialComplete",
        "rebirthGuide",
        "surveyGuide",
    ];

    public static IReadOnlyList<string> Guides { get; } =
    [
        "receptionist",
        "instructor",
        "priest",
        "mage",
        "adventurer",
        "captain",
        "highPriest",
    ];
}
