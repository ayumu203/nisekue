namespace server.domain.mission;

/// <summary>今の状態からは分からない、ミッション用の行動の記録（players.mission_step_flags）。値は変えない。</summary>
[Flags]
public enum MissionStepFlags
{
    None = 0,
    MoveSetChanged = 1,
    MarketListed = 2,
    SurveyAnswered = 4,
}
