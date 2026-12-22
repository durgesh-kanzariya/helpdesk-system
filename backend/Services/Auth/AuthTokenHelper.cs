using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using HelpDeskSystem.Contracts.Auth;
using HelpDeskSystem.Data;
using HelpDeskSystem.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

namespace HelpDeskSystem.Services;

internal static class AuthTokenHelper
{
    internal static readonly TimeSpan AccessTokenLifetime = TimeSpan.FromMinutes(60);
    internal static readonly TimeSpan RefreshTokenLifetime = TimeSpan.FromDays(7);

    internal static (string Token, DateTimeOffset ExpiresAtUtc) CreateJwt(
        User user,
        JwtOptions jwtOptions,
        DateTimeOffset now)
    {
        var expiresAtUtc = now.Add(AccessTokenLifetime);
        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(JwtRegisteredClaimNames.Email, user.Email),
            new Claim(ClaimTypes.Email, user.Email),
            new Claim(ClaimTypes.Name, user.Name),
            new Claim(ClaimTypes.Role, user.Role)
        };
        var credentials = new SigningCredentials(
            new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtOptions.SigningKey)),
            SecurityAlgorithms.HmacSha256);
        var token = new JwtSecurityToken(
            issuer: jwtOptions.Issuer,
            audience: jwtOptions.Audience,
            claims: claims,
            notBefore: now.UtcDateTime,
            expires: expiresAtUtc.UtcDateTime,
            signingCredentials: credentials);

        return (new JwtSecurityTokenHandler().WriteToken(token), expiresAtUtc);
    }

    internal static (string RawToken, string TokenHash, DateTimeOffset ExpiresAtUtc) CreateOpaqueToken(
        TimeSpan lifetime,
        DateTimeOffset now)
    {
        var rawToken = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32))
            .Replace('+', '-')
            .Replace('/', '_')
            .TrimEnd('=');
        return (rawToken, HashToken(rawToken), now.Add(lifetime));
    }

    internal static string HashToken(string rawToken) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(rawToken)));

    internal static async Task<LoginResponse> IssueTokensAsync(
        HelpDeskDbContext db,
        User user,
        JwtOptions jwtOptions,
        DateTimeOffset now,
        CancellationToken ct)
    {
        var (accessToken, accessExpiresAt) = CreateJwt(user, jwtOptions, now);
        var (rawRefresh, refreshHash, refreshExpiresAt) = CreateOpaqueToken(RefreshTokenLifetime, now);

        db.RefreshTokens.Add(new RefreshToken
        {
            UserId = user.Id,
            TokenHash = refreshHash,
            CreatedAtUtc = now,
            ExpiresAtUtc = refreshExpiresAt
        });
        await db.SaveChangesAsync(ct);

        return new LoginResponse(
            accessToken,
            accessExpiresAt.UtcDateTime,
            new AuthUserResponse(user.Id, user.Name, user.Email, user.Role),
            rawRefresh,
            refreshExpiresAt.UtcDateTime);
    }

    internal static async Task RevokeAllRefreshTokensAsync(
        HelpDeskDbContext db,
        int userId,
        DateTimeOffset now,
        CancellationToken ct)
    {
        var activeTokens = await db.RefreshTokens
            .Where(rt => rt.UserId == userId && rt.RevokedAtUtc == null)
            .ToListAsync(ct);
        foreach (var token in activeTokens)
        {
            token.RevokedAtUtc = now;
        }
    }
}
