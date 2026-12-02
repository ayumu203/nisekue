using System.Security.Claims;
using server.application.loginbonus;
using server.application.reward;
using server.domain.player;

namespace server.endpoints;

internal static class LoginBonusEndpoints
{
    internal sealed record ClaimLoginBonusRequest(int DayNo, int? SelectedItemId);

    internal static WebApplication MapLoginBonusEndpoints(this WebApplication app)
    {
        app.MapGet("/player/login-bonus", async (
            ClaimsPrincipal user,
            LoginBonusService loginBonusService) =>
        {
            var playerId = EndpointHelpers.TryGetPlayerId(user);
            if (playerId is null)
            {
                return Results.Unauthorized();
            }

            var status = await loginBonusService.GetStatusAsync(playerId.Value);
            if (status is null)
            {
                return Results.NotFound(new { message = "プレイヤーが見つかりません。" });
            }

            return Results.Ok(new
            {
                loginDayCount = status.LoginDayCount,
                claimedDay = status.ClaimedDay,
                pendingDay = status.PendingDay,
                pendingRewards = status.PendingRewards.Select(ToRewardResponse),
                beginnerDays = status.BeginnerDays,
                schedule = status.Schedule.Select(day => new
                {
                    course = day.Course.ToString(),
                    dayNo = day.DayNo,
                    rewards = day.Rewards.Select(ToRewardResponse),
                }),
            });
        }).RequireAuthorization();

        app.MapPost("/player/login-bonus/claim", async (
            ClaimsPrincipal user,
            ClaimLoginBonusRequest request,
            LoginBonusService loginBonusService) =>
        {
            var playerId = EndpointHelpers.TryGetPlayerId(user);
            if (playerId is null)
            {
                return Results.Unauthorized();
            }

            var result = await loginBonusService.ClaimAsync(playerId.Value, request.DayNo, request.SelectedItemId, DateTimeOffset.UtcNow);
            return Results.Ok(new
            {
                dayNo = result.DayNo,
                rewards = result.Rewards.Select(ToGrantedRewardResponse),
                nextPendingDay = result.NextPendingDay,
                gold = result.Gold,
            });
        }).RequireAuthorization();

        return app;
    }

    internal static object ToRewardResponse(LoginBonusRewardView reward) => new
    {
        type = reward.Type.ToString(),
        id = reward.Id,
        name = reward.Name,
        quantity = reward.Quantity,
        goldAmount = reward.GoldAmount,
        jobRank = reward.JobRank,
        choices = reward.Choices.Select(choice => new
        {
            itemId = choice.ItemId,
            name = choice.Name,
            jobCode = choice.Job.ToString(),
            jobName = JobDisplayNames.GetDisplayName(choice.Job),
            requiredJobs = choice.RequiredMasterJobs.Select(job => new { code = job.ToString(), name = JobDisplayNames.GetDisplayName(job) }),
            isReady = choice.IsReady,
        }),
    };

    internal static object ToGrantedRewardResponse(GrantedReward reward) => new
    {
        type = reward.Type.ToString(),
        id = reward.Type == GrantedRewardType.Gold ? (int?)null : reward.Id,
        name = reward.Name,
        quantity = reward.Quantity,
        goldAmount = reward.GoldAmount,
    };
}
