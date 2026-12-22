using HelpDeskSystem.Contracts.Auth;
using HelpDeskSystem.Data;
using HelpDeskSystem.Models;
using HelpDeskSystem.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace HelpDeskSystem.Tests;

public sealed class AuthServiceTests
{
    private static HelpDeskDbContext CreateDb(string name)
    {
        var options = new DbContextOptionsBuilder<HelpDeskDbContext>()
            .UseInMemoryDatabase(name)
            .Options;
        return new HelpDeskDbContext(options);
    }

    private static AuthService CreateService(HelpDeskDbContext db)
    {
        var jwt = Options.Create(new JwtOptions
        {
            Issuer = "HelpDeskTest",
            Audience = "HelpDeskTestAudience",
            SigningKey = "super-secret-signing-key-at-least-32-bytes-long!"
        });
        return new AuthService(db, new PasswordHasher<User>(), jwt);
    }

    [Fact]
    public async Task RegisterAsync_AssignsRequesterRole_AndHashesPassword()
    {
        await using var db = CreateDb(nameof(RegisterAsync_AssignsRequesterRole_AndHashesPassword));
        var svc = CreateService(db);

        var res = await svc.RegisterAsync(new RegisterRequest { Name = "Alice", Email = "alice@test.local", Password = "Password123!" });

        Assert.NotNull(res);
        Assert.Equal(Roles.Requester, res!.Role);
        var saved = await db.Users.SingleAsync();
        Assert.NotEqual("Password123!", saved.PasswordHash);
    }

    [Fact]
    public async Task LoginAsync_LocksAccount_AfterFiveFailedAttempts()
    {
        await using var db = CreateDb(nameof(LoginAsync_LocksAccount_AfterFiveFailedAttempts));
        var svc = CreateService(db);
        await svc.RegisterAsync(new RegisterRequest { Name = "Bob", Email = "bob@test.local", Password = "CorrectPass123!" });

        for (var i = 0; i < 5; i++)
        {
            var attempt = await svc.LoginAsync(new LoginRequest { Email = "bob@test.local", Password = "WrongPass!" });
            Assert.Equal(LoginOutcome.InvalidCredentials, attempt.Outcome);
            Assert.Null(attempt.Response);
        }

        var locked = await svc.LoginAsync(new LoginRequest { Email = "bob@test.local", Password = "CorrectPass123!" });
        Assert.Equal(LoginOutcome.AccountLocked, locked.Outcome);
        Assert.Null(locked.Response);
    }

    [Fact]
    public async Task LoginAsync_ReturnsJwt_ForValidCredentials()
    {
        await using var db = CreateDb(nameof(LoginAsync_ReturnsJwt_ForValidCredentials));
        var svc = CreateService(db);
        await svc.RegisterAsync(new RegisterRequest { Name = "Carol", Email = "carol@test.local", Password = "CorrectPass123!" });

        var res = await svc.LoginAsync(new LoginRequest { Email = "CAROL@test.local", Password = "CorrectPass123!" });

        Assert.Equal(LoginOutcome.Succeeded, res.Outcome);
        Assert.NotNull(res.Response);
        Assert.False(string.IsNullOrWhiteSpace(res.Response!.AccessToken));
        Assert.Equal(Roles.Requester, res.Response.User.Role);
    }

    [Fact]
    public async Task LoginAsync_ReturnsAccountInactive_ForInactiveUserWithValidCredentials()
    {
        await using var db = CreateDb(nameof(LoginAsync_ReturnsAccountInactive_ForInactiveUserWithValidCredentials));
        var svc = CreateService(db);
        await svc.RegisterAsync(new RegisterRequest { Name = "Dave", Email = "dave@test.local", Password = "CorrectPass123!" });

        var user = await db.Users.SingleAsync();
        user.IsActive = false;
        await db.SaveChangesAsync();

        var res = await svc.LoginAsync(new LoginRequest { Email = "dave@test.local", Password = "CorrectPass123!" });
        Assert.Equal(LoginOutcome.AccountInactive, res.Outcome);
        Assert.Null(res.Response);
    }

    [Fact]
    public async Task RefreshAndLogout_RotateTokens_AndRevokeChainOnReuse()
    {
        await using var db = CreateDb(nameof(RefreshAndLogout_RotateTokens_AndRevokeChainOnReuse));
        var svc = CreateService(db);
        await svc.RegisterAsync(new RegisterRequest { Name = "Erin", Email = "erin@test.local", Password = "Password123!" });

        var login = await svc.LoginAsync(new LoginRequest { Email = "erin@test.local", Password = "Password123!" });
        Assert.Equal(LoginOutcome.Succeeded, login.Outcome);
        Assert.False(string.IsNullOrWhiteSpace(login.Response!.RefreshToken));

        var firstRefresh = login.Response.RefreshToken;
        var rotated = await svc.RefreshAsync(firstRefresh);
        Assert.Equal(LoginOutcome.Succeeded, rotated.Outcome);
        Assert.NotEqual(firstRefresh, rotated.Response!.RefreshToken);

        // Reusing the already-rotated token should fail and revoke the active successor token.
        var reused = await svc.RefreshAsync(firstRefresh);
        Assert.Equal(LoginOutcome.InvalidCredentials, reused.Outcome);

        var successorAfterReuse = await svc.RefreshAsync(rotated.Response.RefreshToken);
        Assert.Equal(LoginOutcome.InvalidCredentials, successorAfterReuse.Outcome);

        // Logout revokes the fresh refresh token.
        var login2 = await svc.LoginAsync(new LoginRequest { Email = "erin@test.local", Password = "Password123!" });
        await svc.LogoutAsync(login2.Response!.RefreshToken);
        var afterLogout = await svc.RefreshAsync(login2.Response.RefreshToken);
        Assert.Equal(LoginOutcome.InvalidCredentials, afterLogout.Outcome);
    }

    [Fact]
    public async Task ChangePassword_VerifiesCurrent_AndRevokesRefreshTokens()
    {
        await using var db = CreateDb(nameof(ChangePassword_VerifiesCurrent_AndRevokesRefreshTokens));
        var svc = CreateService(db);
        var user = await svc.RegisterAsync(new RegisterRequest { Name = "Frank", Email = "frank@test.local", Password = "OldPassword1!" });
        var login = await svc.LoginAsync(new LoginRequest { Email = "frank@test.local", Password = "OldPassword1!" });

        await Assert.ThrowsAsync<ApiException>(() =>
            svc.ChangePasswordAsync(user!.Id, new ChangePasswordRequest("WrongPass!", "NewPassword1!")));

        var changed = await svc.ChangePasswordAsync(user!.Id, new ChangePasswordRequest("OldPassword1!", "NewPassword1!"));
        Assert.True(changed);

        var refreshAfterChange = await svc.RefreshAsync(login.Response!.RefreshToken);
        Assert.Equal(LoginOutcome.InvalidCredentials, refreshAfterChange.Outcome);

        var newLogin = await svc.LoginAsync(new LoginRequest { Email = "frank@test.local", Password = "NewPassword1!" });
        Assert.Equal(LoginOutcome.Succeeded, newLogin.Outcome);
    }

    [Fact]
    public async Task AdminUnlock_ClearsLockout_AndRecordsAuditLog()
    {
        await using var db = CreateDb(nameof(AdminUnlock_ClearsLockout_AndRecordsAuditLog));
        var auth = CreateService(db);
        var admin = await auth.RegisterAsync(new RegisterRequest { Name = "Admin", Email = "admin@test.local", Password = "Password123!" });
        var user = await auth.RegisterAsync(new RegisterRequest { Name = "Grace", Email = "grace@test.local", Password = "Password123!" });

        var dbUser = await db.Users.SingleAsync(u => u.Id == user!.Id);
        dbUser.LockoutEndUtc = DateTimeOffset.UtcNow.AddMinutes(15);
        dbUser.FailedLoginAttempts = 5;
        await db.SaveChangesAsync();

        var userSvc = new UserService(db);
        var unlockResult = await userSvc.UnlockAsync(user!.Id, admin!.Id);
        Assert.Equal(UserManagementResult.Updated, unlockResult);

        var reloaded = await db.Users.SingleAsync(u => u.Id == user.Id);
        Assert.Null(reloaded.LockoutEndUtc);
        Assert.Equal(0, reloaded.FailedLoginAttempts);

        var logs = await userSvc.GetAuditLogsAsync(1, 10);
        Assert.Single(logs.Items);
        Assert.Equal("AccountUnlocked", logs.Items[0].Action);
    }
}
