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
}
