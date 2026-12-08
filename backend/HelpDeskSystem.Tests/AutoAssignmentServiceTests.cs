using HelpDeskSystem.Data;
using HelpDeskSystem.Models;
using HelpDeskSystem.Services;
using Microsoft.EntityFrameworkCore;

namespace HelpDeskSystem.Tests;

public sealed class AutoAssignmentServiceTests
{
    private static HelpDeskDbContext CreateDb(string name)
    {
        var options = new DbContextOptionsBuilder<HelpDeskDbContext>()
            .UseInMemoryDatabase(name)
            .Options;
        return new HelpDeskDbContext(options);
    }

    [Fact]
    public async Task FindBestAssigneeIdAsync_PicksAssigneeWithFewestOpenTickets_ExcludingCreator()
    {
        await using var db = CreateDb(nameof(FindBestAssigneeIdAsync_PicksAssigneeWithFewestOpenTickets_ExcludingCreator));
        var cat = new Category { Id = 1, Name = "Housekeeping", NormalizedName = "HOUSEKEEPING", IsActive = true };
        var sub = new SubCategory { Id = 1, CategoryId = 1, Name = "Plumbing", NormalizedName = "PLUMBING", DefaultPriority = Priorities.High };
        var requester = new User { Id = 1, Name = "Req", Email = "r@test.local", NormalizedEmail = "R@TEST.LOCAL", PasswordHash = "x", Role = Roles.Requester, IsActive = true };
        var busyAgent = new User { Id = 2, Name = "Busy", Email = "b@test.local", NormalizedEmail = "B@TEST.LOCAL", PasswordHash = "x", Role = Roles.Assignee, IsActive = true };
        var freeAgent = new User { Id = 3, Name = "Free", Email = "f@test.local", NormalizedEmail = "F@TEST.LOCAL", PasswordHash = "x", Role = Roles.Assignee, IsActive = true };

        db.Categories.Add(cat);
        db.SubCategories.Add(sub);
        db.Users.AddRange(requester, busyAgent, freeAgent);
        db.AssigneeCategories.AddRange(
            new AssigneeCategory { UserId = busyAgent.Id, CategoryId = 1 },
            new AssigneeCategory { UserId = freeAgent.Id, CategoryId = 1 });
        db.Tickets.Add(new Ticket
        {
            Id = 10, ReferenceCode = "HD-2026-0010", Title = "Open", Description = "Desc",
            CreatedByUserId = requester.Id, AssignedUserId = busyAgent.Id,
            CategoryId = 1, SubCategoryId = 1, Status = TicketStatuses.InProgress, Priority = Priorities.Medium
        });
        await db.SaveChangesAsync();

        var svc = new AutoAssignmentService(db);

        var picked = await svc.FindBestAssigneeIdAsync(1, requester.Id);
        Assert.Equal(freeAgent.Id, picked);

        // If freeAgent created the ticket, they must be excluded
        var pickedExcludingFree = await svc.FindBestAssigneeIdAsync(1, freeAgent.Id);
        Assert.Equal(busyAgent.Id, pickedExcludingFree);
    }

    [Fact]
    public async Task FindBestAssigneeIdAsync_ReturnsNull_WhenNoEligibleAssigneeExists()
    {
        await using var db = CreateDb(nameof(FindBestAssigneeIdAsync_ReturnsNull_WhenNoEligibleAssigneeExists));
        var svc = new AutoAssignmentService(db);

        var picked = await svc.FindBestAssigneeIdAsync(99, 1);

        Assert.Null(picked);
    }
}
