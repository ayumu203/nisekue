namespace server.domain.tutorial;

/// <summary>チュートリアルの吹き出しの文言（tutorial_messages.csv）。</summary>
public interface ITutorialMessageRepository
{
    Task<IReadOnlyList<TutorialMessage>> GetAllAsync();
}
