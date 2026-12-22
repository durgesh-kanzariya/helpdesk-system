using HelpDeskSystem.Contracts.Auth;
using HelpDeskSystem.Data;
using HelpDeskSystem.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Npgsql;

namespace HelpDeskSystem.Services;

public sealed class AuthService(
    HelpDeskDbContext context,
    IPasswordHasher<User> passwordHasher,
    IOptions<JwtOptions> jwtOptions,
    IEmailNotificationService? emailService = null,
    IOptions<EmailOptions>? emailOptions = null) : IAuthService
{
    private const int MaxFailedLoginAttempts = 5;
    private const int PasswordResetExpiryMinutes = 30;
    private static readonly TimeSpan LockoutDuration = TimeSpan.FromMinutes(15);
    private readonly JwtOptions _jwtOptions = jwtOptions.Value;
    private readonly EmailOptions _emailOptions = emailOptions?.Value ?? new EmailOptions();

    public async Task<AuthUserResponse?> RegisterAsync(RegisterRequest request, CancellationToken cancellationToken = default)
    {
        var email = request.Email.Trim();
        var normalizedEmail = email.ToUpperInvariant();
        if (await context.Users.AnyAsync(u => u.NormalizedEmail == normalizedEmail, cancellationToken))
            return null;

        var user = new User { Name = request.Name.Trim(), Email = email, NormalizedEmail = normalizedEmail, Role = Roles.Requester };
        user.PasswordHash = passwordHasher.HashPassword(user, request.Password);
        context.Users.Add(user);

        try
        {
            await context.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            context.Entry(user).State = EntityState.Detached;
            return null;
        }

        return ToResponse(user);
    }

    public async Task<LoginAttemptResult> LoginAsync(LoginRequest request, CancellationToken cancellationToken = default)
    {
        var normalizedEmail = request.Email.Trim().ToUpperInvariant();
        var user = await context.Users.FirstOrDefaultAsync(u => u.NormalizedEmail == normalizedEmail, cancellationToken);
        if (user?.PasswordHash is null)
            return new(LoginOutcome.InvalidCredentials, Message: "Invalid email or password.");

        var now = DateTimeOffset.UtcNow;
        if (user.LockoutEndUtc.HasValue && user.LockoutEndUtc.Value > now)
            return new(LoginOutcome.AccountLocked, Message: "Account is locked due to multiple failed login attempts. Please try again later.");

        if (passwordHasher.VerifyHashedPassword(user, user.PasswordHash, request.Password) == PasswordVerificationResult.Failed)
        {
            user.FailedLoginAttempts++;
            if (user.FailedLoginAttempts >= MaxFailedLoginAttempts)
            {
                user.LockoutEndUtc = now.Add(LockoutDuration);
                user.FailedLoginAttempts = 0;
            }
            await context.SaveChangesAsync(cancellationToken);
            return new(LoginOutcome.InvalidCredentials, Message: "Invalid email or password.");
        }

        if (!user.IsActive)
            return new(LoginOutcome.AccountInactive, Message: "Your account is inactive. Please contact an administrator.");

        user.FailedLoginAttempts = 0;
        user.LockoutEndUtc = null;

        var response = await AuthTokenHelper.IssueTokensAsync(context, user, _jwtOptions, now, cancellationToken);
        return new(LoginOutcome.Succeeded, Response: response);
    }

    public async Task<LoginAttemptResult> RefreshAsync(string refreshToken, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(refreshToken))
            return new(LoginOutcome.InvalidCredentials, Message: "Refresh token is required.");

        var tokenHash = AuthTokenHelper.HashToken(refreshToken.Trim());
        var existing = await context.RefreshTokens.Include(rt => rt.User)
            .FirstOrDefaultAsync(rt => rt.TokenHash == tokenHash, cancellationToken);
        if (existing is null)
            return new(LoginOutcome.InvalidCredentials, Message: "Invalid refresh token.");

        var now = DateTimeOffset.UtcNow;
        if (existing.RevokedAtUtc.HasValue)
        {
            // Reuse detection: revoke all active tokens in this user's chain.
            await AuthTokenHelper.RevokeAllRefreshTokensAsync(context, existing.UserId, now, cancellationToken);
            await context.SaveChangesAsync(cancellationToken);
            return new(LoginOutcome.InvalidCredentials, Message: "Refresh token has been revoked. Please sign in again.");
        }

        if (existing.ExpiresAtUtc <= now)
            return new(LoginOutcome.InvalidCredentials, Message: "Refresh token has expired. Please sign in again.");

        if (!existing.User.IsActive)
        {
            existing.RevokedAtUtc = now;
            await context.SaveChangesAsync(cancellationToken);
            return new(LoginOutcome.AccountInactive, Message: "Your account is inactive. Please contact an administrator.");
        }

        var (rawNewToken, newHash, newExpiresAt) = AuthTokenHelper.CreateOpaqueToken(AuthTokenHelper.RefreshTokenLifetime, now);
        existing.RevokedAtUtc = now;
        existing.ReplacedByTokenHash = newHash;
        context.RefreshTokens.Add(new RefreshToken { UserId = existing.UserId, TokenHash = newHash, CreatedAtUtc = now, ExpiresAtUtc = newExpiresAt });
        await context.SaveChangesAsync(cancellationToken);

        var (accessToken, accessExpiresAt) = AuthTokenHelper.CreateJwt(existing.User, _jwtOptions, now);
        return new(LoginOutcome.Succeeded, Response: new LoginResponse(accessToken, accessExpiresAt.UtcDateTime, ToResponse(existing.User), rawNewToken, newExpiresAt.UtcDateTime));
    }

    public async Task LogoutAsync(string? refreshToken, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(refreshToken)) return;

        var tokenHash = AuthTokenHelper.HashToken(refreshToken.Trim());
        var existing = await context.RefreshTokens.FirstOrDefaultAsync(rt => rt.TokenHash == tokenHash && rt.RevokedAtUtc == null, cancellationToken);
        if (existing is null) return;

        existing.RevokedAtUtc = DateTimeOffset.UtcNow;
        await context.SaveChangesAsync(cancellationToken);
    }

    public async Task<AuthUserResponse?> GetCurrentUserAsync(int userId, CancellationToken cancellationToken = default)
    {
        var user = await context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId && u.IsActive, cancellationToken);
        return user is null ? null : ToResponse(user);
    }

    public async Task<AuthUserResponse?> UpdateProfileAsync(int userId, UpdateProfileRequest request, CancellationToken cancellationToken = default)
    {
        var user = await context.Users.FirstOrDefaultAsync(u => u.Id == userId && u.IsActive, cancellationToken);
        if (user is null) return null;

        var trimmedName = request.Name.Trim();
        if (string.IsNullOrWhiteSpace(trimmedName)) throw new ApiException(400, "Name is required.");

        user.Name = trimmedName;
        user.UpdatedAtUtc = DateTimeOffset.UtcNow;
        await context.SaveChangesAsync(cancellationToken);
        return ToResponse(user);
    }

    public async Task<bool> ChangePasswordAsync(int userId, ChangePasswordRequest request, CancellationToken cancellationToken = default)
    {
        var user = await context.Users.FirstOrDefaultAsync(u => u.Id == userId && u.IsActive, cancellationToken);
        if (user is null) return false;

        if (passwordHasher.VerifyHashedPassword(user, user.PasswordHash, request.CurrentPassword) == PasswordVerificationResult.Failed)
            throw new ApiException(400, "Current password is incorrect.");
        if (string.Equals(request.CurrentPassword, request.NewPassword, StringComparison.Ordinal))
            throw new ApiException(400, "New password must be different from your current password.");

        var now = DateTimeOffset.UtcNow;
        user.PasswordHash = passwordHasher.HashPassword(user, request.NewPassword);
        user.UpdatedAtUtc = now;
        await AuthTokenHelper.RevokeAllRefreshTokensAsync(context, user.Id, now, cancellationToken);
        await context.SaveChangesAsync(cancellationToken);
        return true;
    }

    public async Task ForgotPasswordAsync(string email, CancellationToken cancellationToken = default)
    {
        var normalizedEmail = email.Trim().ToUpperInvariant();
        var user = await context.Users.FirstOrDefaultAsync(u => u.NormalizedEmail == normalizedEmail && u.IsActive, cancellationToken);
        if (user is null) return;

        var now = DateTimeOffset.UtcNow;
        var priorTokens = await context.PasswordResetTokens
            .Where(t => t.UserId == user.Id && t.UsedAtUtc == null && t.ExpiresAtUtc > now)
            .ToListAsync(cancellationToken);
        foreach (var prior in priorTokens) prior.UsedAtUtc = now;

        var (rawToken, tokenHash, expiresAt) = AuthTokenHelper.CreateOpaqueToken(TimeSpan.FromMinutes(PasswordResetExpiryMinutes), now);
        context.PasswordResetTokens.Add(new PasswordResetToken { UserId = user.Id, TokenHash = tokenHash, CreatedAtUtc = now, ExpiresAtUtc = expiresAt });
        await context.SaveChangesAsync(cancellationToken);

        if (emailService is not null)
        {
            var baseUrl = (_emailOptions.FrontendBaseUrl ?? "http://localhost:5173").TrimEnd('/');
            var resetUrl = $"{baseUrl}/reset-password?token={Uri.EscapeDataString(rawToken)}";
            var html = EmailTemplateBuilder.BuildPasswordResetEmail(user.Name, resetUrl, PasswordResetExpiryMinutes);
            await emailService.SendAsync([user.Email], "Reset your HelpDesk password", html, cancellationToken, isHtml: true);
        }
    }

    public async Task<bool> ResetPasswordAsync(ResetPasswordRequest request, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.Token)) return false;

        var tokenHash = AuthTokenHelper.HashToken(request.Token.Trim());
        var now = DateTimeOffset.UtcNow;
        var resetToken = await context.PasswordResetTokens.Include(t => t.User)
            .FirstOrDefaultAsync(t => t.TokenHash == tokenHash, cancellationToken);
        if (resetToken is null || resetToken.UsedAtUtc.HasValue || resetToken.ExpiresAtUtc <= now || !resetToken.User.IsActive)
            return false;

        resetToken.UsedAtUtc = now;
        resetToken.User.PasswordHash = passwordHasher.HashPassword(resetToken.User, request.NewPassword);
        resetToken.User.FailedLoginAttempts = 0;
        resetToken.User.LockoutEndUtc = null;
        resetToken.User.UpdatedAtUtc = now;
        await AuthTokenHelper.RevokeAllRefreshTokensAsync(context, resetToken.UserId, now, cancellationToken);
        await context.SaveChangesAsync(cancellationToken);
        return true;
    }

    private static AuthUserResponse ToResponse(User user) => new(user.Id, user.Name, user.Email, user.Role);
}
