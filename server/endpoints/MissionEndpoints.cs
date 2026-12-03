using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using server.application.mission;
using server.domain.mission;

namespace server.endpoints;

internal static class MissionEndpoints
{
    private const string MaintenanceTokenHeaderName = "X-Maintenance-Token";

    internal sealed record ClaimMissionRequest(int? SelectedItemId);

    internal sealed record SurveyAnsweredRequest(string Email);

    internal static WebApplication MapMissionEndpoints(this WebApplication app)
    {
        app.MapGet("/player/missions", async (
            ClaimsPrincipal user,
            MissionService missionService) =>
        {
            var playerId = EndpointHelpers.TryGetPlayerId(user);
            if (playerId is null)
            {
                return Results.Unauthorized();
            }

            var missions = await missionService.GetMissionsAsync(playerId.Value);
            if (missions is null)
            {
                return Results.NotFound(new { message = "プレイヤーが見つかりません。" });
            }

            return Results.Ok(new
            {
                missions = missions.Select(mission => new
                {
                    missionId = mission.MissionId,
                    name = mission.Name,
                    conditionType = mission.ConditionType.ToString(),
                    current = mission.Current,
                    target = mission.Target,
                    state = mission.State.ToString(),
                    rewards = mission.Rewards.Select(LoginBonusEndpoints.ToRewardResponse),
                }),
            });
        }).RequireAuthorization();

        app.MapPost("/player/missions/{missionId:int}/claim", async (
            int missionId,
            ClaimsPrincipal user,
            ClaimMissionRequest? request,
            MissionService missionService) =>
        {
            var playerId = EndpointHelpers.TryGetPlayerId(user);
            if (playerId is null)
            {
                return Results.Unauthorized();
            }

            var result = await missionService.ClaimAsync(playerId.Value, missionId, request?.SelectedItemId, DateTimeOffset.UtcNow);
            return Results.Ok(new
            {
                missionId = result.MissionId,
                rewards = result.Rewards.Select(LoginBonusEndpoints.ToGrantedRewardResponse),
                gold = result.Gold,
            });
        }).RequireAuthorization();

        // アンケート（Google フォーム）の送信時に Apps Script から呼ぶ。回答者のメールアドレスでプレイヤーを探す
        app.MapPost("/internal/missions/survey-answered", async (
            HttpRequest httpRequest,
            SurveyAnsweredRequest request,
            IConfiguration configuration,
            IMissionEventRecorder missionEventRecorder) =>
        {
            var expectedToken = configuration["Maintenance:MarketCleanupToken"];
            if (string.IsNullOrWhiteSpace(expectedToken))
            {
                return Results.Problem(
                    detail: "Maintenance:MarketCleanupToken が設定されていません。",
                    statusCode: StatusCodes.Status503ServiceUnavailable);
            }

            var providedToken = httpRequest.Headers[MaintenanceTokenHeaderName].ToString();
            if (!SecureEquals(providedToken, expectedToken))
            {
                return Results.Unauthorized();
            }

            var found = await missionEventRecorder.RecordStepByEmailAsync(request.Email, MissionStepFlags.SurveyAnswered);
            return found
                ? Results.Ok(new { message = "アンケートの回答を記録しました。" })
                : Results.NotFound(new { message = "このメールアドレスのプレイヤーが見つかりません。" });
        }).ExcludeFromDescription();

        return app;
    }

    private static bool SecureEquals(string actual, string expected)
    {
        if (string.IsNullOrEmpty(actual) || string.IsNullOrEmpty(expected))
        {
            return false;
        }

        return CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(actual), Encoding.UTF8.GetBytes(expected));
    }
}
