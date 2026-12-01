namespace server.domain.move.visual;

public interface IMoveVisualEffectRepository
{
    Task<MoveVisualEffectSettings> GetSettingsAsync();
    Task<IReadOnlyList<MoveVisualEffect>> GetAllAsync();
}
