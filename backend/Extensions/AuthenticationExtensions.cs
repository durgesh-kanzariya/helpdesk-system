using System.Security.Claims;
using System.Text;
using HelpDeskSystem.Data;
using HelpDeskSystem.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

namespace HelpDeskSystem.Extensions;

public static class AuthenticationExtensions
{
    public static IServiceCollection AddJwtAuthentication(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var jwtOptions = configuration.GetSection(JwtOptions.SectionName).Get<JwtOptions>()!;

        services.AddOptions<JwtOptions>()
            .BindConfiguration(JwtOptions.SectionName)
            .Validate(options => !string.IsNullOrWhiteSpace(options.Issuer), "JWT issuer is required.")
            .Validate(options => !string.IsNullOrWhiteSpace(options.Audience), "JWT audience is required.")
            .Validate(options => Encoding.UTF8.GetByteCount(options.SigningKey) >= 32,
                "JWT signing key must be at least 32 bytes.")
            .ValidateOnStart();

        services
            .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(options =>
            {
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidIssuer = jwtOptions.Issuer,
                    ValidateAudience = true,
                    ValidAudience = jwtOptions.Audience,
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtOptions.SigningKey)),
                    ValidateLifetime = true,
                    ClockSkew = TimeSpan.FromSeconds(30),
                    NameClaimType = ClaimTypes.Name,
                    RoleClaimType = ClaimTypes.Role
                };

                options.Events = new JwtBearerEvents
                {
                    OnTokenValidated = async context =>
                    {
                        var identity = context.Principal;
                        if (!int.TryParse(identity?.FindFirstValue(ClaimTypes.NameIdentifier), out var userId))
                        {
                            context.Fail("Token has no valid user identifier.");
                            return;
                        }

                        var dbContext = context.HttpContext.RequestServices.GetRequiredService<HelpDeskDbContext>();
                        try
                        {
                            var currentUser = await dbContext.Users
                                .AsNoTracking()
                                .Where(user => user.Id == userId)
                                .Select(user => new { user.IsActive, user.Role })
                                .FirstOrDefaultAsync(context.HttpContext.RequestAborted);

                            var tokenRole = identity!.FindFirstValue(ClaimTypes.Role);
                            if (currentUser is null ||
                                !currentUser.IsActive ||
                                !string.Equals(currentUser.Role, tokenRole, StringComparison.Ordinal))
                            {
                                context.Fail("Account is inactive or its role has changed.");
                            }
                        }
                        catch (OperationCanceledException) when (context.HttpContext.RequestAborted.IsCancellationRequested)
                        {
                            // Client aborted/refreshed the request while validating the JWT; exit cleanly.
                            context.NoResult();
                        }
                    }
                };
            });

        return services;
    }
}
