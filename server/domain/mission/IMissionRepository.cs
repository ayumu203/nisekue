namespace server.domain.mission;

public interface IMissionRepository
{
    /// <summary>sort_order の順。</summary>
    IReadOnlyList<MissionDefinition> GetAll();

    MissionDefinition? Get(int missionId);
}
