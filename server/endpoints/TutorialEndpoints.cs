using server.domain.tutorial;

namespace server.endpoints;

internal static class TutorialEndpoints
{
    internal static WebApplication MapTutorialEndpoints(this WebApplication app)
    {
        // チュートリアルの吹き出しの文言。マスタデータのスプレッドシートで管理する。
        // 個人情報を含まないので、お知らせと同じく認証なしで公開する
        app.MapGet("/tutorial/messages", async (ITutorialMessageRepository tutorialMessageRepository) =>
        {
            var messages = await tutorialMessageRepository.GetAllAsync();
            return Results.Ok(new
            {
                items = messages.Select(message => new
                {
                    message.StepKey,
                    message.Guide,
                    message.Message,
                    message.DismissLabel,
                }),
            });
        });

        return app;
    }
}
