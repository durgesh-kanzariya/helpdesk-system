using System.Text.Json;
using HelpDeskSystem.Contracts;
using HelpDeskSystem.Data;
using HelpDeskSystem.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HelpDeskSystem.Controllers;

[ApiController]
[Route("api/test")]
[AllowAnonymous]
public sealed class TestSupportController(
    HelpDeskDbContext db,
    IPasswordHasher<User> passwordHasher,
    IHostEnvironment env) : ControllerBase
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    [HttpPost("reset-seed")]
    public async Task<IActionResult> ResetAndSeed(CancellationToken ct)
    {
        if (!env.IsDevelopment() && !env.IsEnvironment("Testing"))
        {
            return NotFound();
        }

        await using var tx = await db.Database.BeginTransactionAsync(ct);

        await db.TicketAttachments.ExecuteDeleteAsync(ct);
        await db.TicketComments.ExecuteDeleteAsync(ct);
        await db.TicketHistory.ExecuteDeleteAsync(ct);
        await db.Tickets.ExecuteDeleteAsync(ct);
        await db.AssigneeCategories.ExecuteDeleteAsync(ct);
        await db.SubCategories.ExecuteDeleteAsync(ct);
        await db.Categories.ExecuteDeleteAsync(ct);
        await db.Users.ExecuteDeleteAsync(ct);

        var now = DateTimeOffset.UtcNow;

        var admin = new User
        {
            Name = "Test Admin",
            Email = "admin@helpdesk.local",
            NormalizedEmail = "ADMIN@HELPDESK.LOCAL",
            Role = Roles.Admin,
            IsActive = true,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };
        admin.PasswordHash = passwordHasher.HashPassword(admin, "Admin123!");

        var assignee = new User
        {
            Name = "Test Assignee",
            Email = "assignee@helpdesk.local",
            NormalizedEmail = "ASSIGNEE@HELPDESK.LOCAL",
            Role = Roles.Assignee,
            IsActive = true,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };
        assignee.PasswordHash = passwordHasher.HashPassword(assignee, "Agent123!");

        var requester = new User
        {
            Name = "Test Requester",
            Email = "requester@helpdesk.local",
            NormalizedEmail = "REQUESTER@HELPDESK.LOCAL",
            Role = Roles.Requester,
            IsActive = true,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };
        requester.PasswordHash = passwordHasher.HashPassword(requester, "User123!");

        db.Users.AddRange(admin, assignee, requester);

        var fieldSchema = new[]
        {
            new CategoryFieldDefinition("building", "Building", true),
            new CategoryFieldDefinition("floor", "Floor", true),
            new CategoryFieldDefinition("room", "Room", true)
        };

        var housekeeping = new Category
        {
            Name = "Housekeeping & Maintenance",
            NormalizedName = "HOUSEKEEPING & MAINTENANCE",
            Description = "Building, facilities, cleaning, electrical, plumbing, and HVAC maintenance.",
            SupportsScheduledVisit = true,
            FieldSchemaJson = JsonSerializer.Serialize(fieldSchema, JsonOptions),
            IsActive = true,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };
        db.Categories.Add(housekeeping);
        await db.SaveChangesAsync(ct);

        db.AssigneeCategories.Add(new AssigneeCategory
        {
            UserId = assignee.Id,
            CategoryId = housekeeping.Id
        });

        db.SubCategories.AddRange(
            new SubCategory { CategoryId = housekeeping.Id, Name = "Cleaning", NormalizedName = "CLEANING", Description = "Office, pantry, and restroom cleaning requests", DefaultPriority = Priorities.Low, IsActive = true, CreatedAtUtc = now, UpdatedAtUtc = now },
            new SubCategory { CategoryId = housekeeping.Id, Name = "Electrical", NormalizedName = "ELECTRICAL", Description = "Lighting, power outlets, and wiring issues", DefaultPriority = Priorities.High, IsActive = true, CreatedAtUtc = now, UpdatedAtUtc = now },
            new SubCategory { CategoryId = housekeeping.Id, Name = "Plumbing", NormalizedName = "PLUMBING", Description = "Water leaks, taps, sinks, and pipe repairs", DefaultPriority = Priorities.High, IsActive = true, CreatedAtUtc = now, UpdatedAtUtc = now },
            new SubCategory { CategoryId = housekeeping.Id, Name = "Air Conditioning", NormalizedName = "AIR CONDITIONING", Description = "HVAC cooling, heating, and airflow issues", DefaultPriority = Priorities.Medium, IsActive = true, CreatedAtUtc = now, UpdatedAtUtc = now },
            new SubCategory { CategoryId = housekeeping.Id, Name = "Furniture", NormalizedName = "FURNITURE", Description = "Desks, chairs, doors, and fixture repairs", DefaultPriority = Priorities.Low, IsActive = true, CreatedAtUtc = now, UpdatedAtUtc = now }
        );

        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        return Ok(new
        {
            message = "Test database reset and seeded.",
            users = new[] { admin.Email, assignee.Email, requester.Email },
            category = housekeeping.Name
        });
    }
}
