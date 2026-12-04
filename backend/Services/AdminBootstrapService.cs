using System.ComponentModel.DataAnnotations;
using System.Data;
using HelpDeskSystem.Data;
using HelpDeskSystem.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace HelpDeskSystem.Services;

public sealed class AdminBootstrapService
{
    private const string NameVariable = "HELPDESK_BOOTSTRAP_ADMIN_NAME";
    private const string EmailVariable = "HELPDESK_BOOTSTRAP_ADMIN_EMAIL";
    private const string PasswordVariable = "HELPDESK_BOOTSTRAP_ADMIN_PASSWORD";
    private readonly HelpDeskDbContext _context;
    private readonly IPasswordHasher<User> _passwordHasher;

    public AdminBootstrapService(
        HelpDeskDbContext context,
        IPasswordHasher<User> passwordHasher)
    {
        _context = context;
        _passwordHasher = passwordHasher;
    }

    public async Task<bool> BootstrapAsync(CancellationToken cancellationToken = default)
    {
        var name = Environment.GetEnvironmentVariable(NameVariable)?.Trim();
        var email = Environment.GetEnvironmentVariable(EmailVariable)?.Trim();
        var password = Environment.GetEnvironmentVariable(PasswordVariable);

        if (string.IsNullOrWhiteSpace(name) || name.Length > 120 ||
            string.IsNullOrWhiteSpace(email) || email.Length > 320 ||
            !new EmailAddressAttribute().IsValid(email) ||
            string.IsNullOrEmpty(password) || password.Length < 8 || password.Length > 128)
        {
            throw new InvalidOperationException(
                "Bootstrap requires a valid name, email, and password of 8 to 128 characters in the HELPDESK_BOOTSTRAP_ADMIN_* environment variables.");
        }

        var normalizedEmail = email.ToUpperInvariant();
        await using var transaction = await _context.Database.BeginTransactionAsync(
            IsolationLevel.Serializable, cancellationToken);

        // Serialize concurrent bootstrap attempts across app instances using PostgreSQL's transaction lock.
        await _context.Database.ExecuteSqlRawAsync(
            "SELECT pg_advisory_xact_lock(723461208)", cancellationToken);

        if (await _context.Users.AnyAsync(u => u.Role == Roles.Admin, cancellationToken))
        {
            await transaction.CommitAsync(cancellationToken);
            return false;
        }

        if (await _context.Users.AnyAsync(u => u.NormalizedEmail == normalizedEmail, cancellationToken))
        {
            throw new InvalidOperationException("The bootstrap email is already assigned to an account.");
        }

        var admin = new User
        {
            Name = name,
            Email = email,
            NormalizedEmail = normalizedEmail,
            Role = Roles.Admin
        };
        admin.PasswordHash = _passwordHasher.HashPassword(admin, password);

        _context.Users.Add(admin);
        await _context.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return true;
    }
}
