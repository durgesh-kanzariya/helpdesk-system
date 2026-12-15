using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;

namespace HelpDeskSystem.Extensions;

public static class RateLimitingExtensions
{
    public static IServiceCollection AddLoginRateLimiting(
        this IServiceCollection services,
        IHostEnvironment environment)
    {
        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            var permitLimit = environment.IsDevelopment() || environment.IsEnvironment("Testing") ? 100 : 15;

            options.AddPolicy("login", httpContext =>
                RateLimitPartition.GetFixedWindowLimiter(
                    partitionKey: httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                    factory: _ => new FixedWindowRateLimiterOptions
                    {
                        PermitLimit = permitLimit,
                        Window = TimeSpan.FromMinutes(1),
                        QueueLimit = 0
                    }));
        });

        return services;
    }
}
