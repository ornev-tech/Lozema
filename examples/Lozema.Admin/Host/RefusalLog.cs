using System.Net;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Core.Infrastructure;
using Microsoft.AspNetCore.Mvc.Filters;

namespace Lozema.Admin.Host;

/// <summary>
/// Writes down each request that was refused: to somebody who may not do it, without the token of a form, or after too many tries.
/// Somebody who tries doors shows in the log this way. Visitors who are only sent to the sign-in page are not in it.
/// </summary>
public static partial class RefusalLog
{
    private static readonly object Refused = new();

    public static void UseRefusalLog(this IApplicationBuilder app) => app.Use(async (context, next) =>
    {
        await next(context);
        var status = context.Response.StatusCode;
        var reason = context.Items[Refused] as string ?? status switch
        {
            StatusCodes.Status403Forbidden => "no right",
            StatusCodes.Status429TooManyRequests => "too many tries",
            _ => null,
        };
        if (reason is not null)
            LogRefused(context.RequestServices.GetRequiredService<ILoggerFactory>().CreateLogger(typeof(RefusalLog)), reason, context.Request.Method,
                // Written as in an address, so no line break of a request gets into the log. Without the query, which may hold what somebody searched.
                context.Request.Path.ToUriComponent(), context.User.GetIdentifier() ?? "none", context.Connection.RemoteIpAddress);
    });

    /// <summary>A service says in its content that a right is missing, and the check of the token says it by the kind of its result. Both may answer 400.</summary>
    public sealed class Filter : IAlwaysRunResultFilter
    {
        public void OnResultExecuting(ResultExecutingContext context)
        {
            ArgumentNullException.ThrowIfNull(context);
            if (context.Result is IAntiforgeryValidationFailedResult)
                context.HttpContext.Items[Refused] = "no token";
            else if (ErrorOf(context.Result) == "AccessDenied")
                context.HttpContext.Items[Refused] = "no right";
        }

        /// <summary>The door of a service answers with the first type. An error inside comes in the second one, made for the answer of that service.</summary>
        private static string? ErrorOf(IActionResult result) => (result switch
        {
            Result<ServiceResponse> door => door.Data,
            _ when result.GetType() is { IsGenericType: true } type && type.GetGenericTypeDefinition() == typeof(ResultWithStatus<>) =>
                type.GetProperty(nameof(ResultWithStatus<ServiceResponse>.Data))!.GetValue(result) as ServiceResponse,
            _ => null,
        })?.Error?.Code;

        public void OnResultExecuted(ResultExecutedContext context)
        {
        }
    }

    [LoggerMessage(1, LogLevel.Warning, "Refused, {Reason}: {Method} {Path}, user {UserId}, from {Address}")]
    private static partial void LogRefused(ILogger log, string reason, string method, string path, string userId, IPAddress? address);
}
