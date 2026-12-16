using HelpDeskSystem.Configuration;
using HelpDeskSystem.Contracts.Ai;
using HelpDeskSystem.Data;
using HelpDeskSystem.Models;
using HelpDeskSystem.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Moq;

namespace HelpDeskSystem.Tests;

public sealed class AiAssistantServiceTests
{
    private static HelpDeskDbContext CreateDb(string name)
    {
        var options = new DbContextOptionsBuilder<HelpDeskDbContext>()
            .UseInMemoryDatabase(name)
            .Options;
        return new HelpDeskDbContext(options);
    }

    [Fact]
    public async Task AssistAsync_UsesSafeFallback_AndEscalatesSafetyHazard_WhenNoApiKey()
    {
        await using var db = CreateDb(nameof(AssistAsync_UsesSafeFallback_AndEscalatesSafetyHazard_WhenNoApiKey));
        var cat = new Category
        {
            Name = "Housekeeping & Maintenance",
            NormalizedName = "HOUSEKEEPING & MAINTENANCE",
            IsActive = true
        };
        db.Categories.Add(cat);
        await db.SaveChangesAsync();

        db.SubCategories.Add(new SubCategory
        {
            CategoryId = cat.Id,
            Name = "Electrical",
            NormalizedName = "ELECTRICAL",
            DefaultPriority = Priorities.Low,
            IsActive = true
        });
        await db.SaveChangesAsync();

        var httpFactory = new Mock<IHttpClientFactory>();
        var opts = Options.Create(new AiOptions { Enabled = true, ApiKey = "" });
        var svc = new AiAssistantService(db, httpFactory.Object, opts, NullLogger<AiAssistantService>.Instance);

        var res = await svc.AssistAsync(new AiAssistRequest("Exposed wire sparking near Room 403"));

        Assert.True(res.UsedFallback);
        Assert.NotEmpty(res.SuggestedSteps);
        Assert.NotNull(res.TicketDraft);
        Assert.True(res.TicketDraft!.IsSafetyHazard);
        Assert.Equal(Priorities.High, res.TicketDraft.Priority);
        Assert.Equal(cat.Id, res.TicketDraft.CategoryId);
    }

    [Fact]
    public async Task SummarizeTicketAsync_ReturnsFallbackSummary_ForAssignedSpecialist()
    {
        await using var db = CreateDb(nameof(SummarizeTicketAsync_ReturnsFallbackSummary_ForAssignedSpecialist));
        var cat = new Category { Name = "Maintenance", NormalizedName = "MAINTENANCE", IsActive = true };
        var sub = new SubCategory { Category = cat, Name = "HVAC", NormalizedName = "HVAC", DefaultPriority = Priorities.Medium, IsActive = true };
        var requester = new User { Name = "Req", Email = "r@test.local", NormalizedEmail = "R@TEST.LOCAL", PasswordHash = "x", Role = Roles.Requester, IsActive = true };
        var assignee = new User { Name = "Tech", Email = "t@test.local", NormalizedEmail = "T@TEST.LOCAL", PasswordHash = "x", Role = Roles.Assignee, IsActive = true };
        db.AddRange(cat, sub, requester, assignee);
        await db.SaveChangesAsync();

        var ticket = new Ticket
        {
            ReferenceCode = "HD-2026-0001",
            Title = "AC not cooling in Room 403",
            Description = "Air conditioner blows warm air.",
            CategoryId = cat.Id,
            SubCategoryId = sub.Id,
            CreatedByUserId = requester.Id,
            AssignedUserId = assignee.Id,
            Status = TicketStatuses.InProgress,
            Priority = Priorities.Medium,
            DueAtUtc = DateTimeOffset.UtcNow.AddHours(12)
        };
        db.Tickets.Add(ticket);
        await db.SaveChangesAsync();

        var svc = new AiAssistantService(db, new Mock<IHttpClientFactory>().Object, Options.Create(new AiOptions { Enabled = false }), NullLogger<AiAssistantService>.Instance);
        var summary = await svc.SummarizeTicketAsync(ticket.Id, assignee.Id, Roles.Assignee);

        Assert.True(summary.UsedFallback);
        Assert.Contains("HD-2026-0001", summary.Summary);
        Assert.NotEmpty(summary.KeyPoints);
    }

    [Fact]
    public async Task FindSimilarAssignedTicketsAsync_MatchesSameAssigneeLocationAndKeywords()
    {
        await using var db = CreateDb(nameof(FindSimilarAssignedTicketsAsync_MatchesSameAssigneeLocationAndKeywords));
        var cat = new Category { Name = "Maintenance", NormalizedName = "MAINTENANCE", IsActive = true };
        var sub = new SubCategory { Category = cat, Name = "Air Conditioning", NormalizedName = "AIR CONDITIONING", DefaultPriority = Priorities.Medium, IsActive = true };
        var requester = new User { Name = "Req", Email = "r@test.local", NormalizedEmail = "R@TEST.LOCAL", PasswordHash = "x", Role = Roles.Requester, IsActive = true };
        var assignee1 = new User { Name = "Tech 1", Email = "t1@test.local", NormalizedEmail = "T1@TEST.LOCAL", PasswordHash = "x", Role = Roles.Assignee, IsActive = true };
        var assignee2 = new User { Name = "Tech 2", Email = "t2@test.local", NormalizedEmail = "T2@TEST.LOCAL", PasswordHash = "x", Role = Roles.Assignee, IsActive = true };
        db.AddRange(cat, sub, requester, assignee1, assignee2);
        await db.SaveChangesAsync();

        var target = new Ticket
        {
            ReferenceCode = "HD-2026-0010",
            Title = "AC compressor noise in Building A",
            Description = "Loud rattle from AC unit in Room 403.",
            CategoryId = cat.Id,
            SubCategoryId = sub.Id,
            CreatedByUserId = requester.Id,
            AssignedUserId = assignee1.Id,
            Status = TicketStatuses.New,
            Priority = Priorities.Medium,
            CustomFieldsJson = "{\"building\":\"A\",\"floor\":\"4\",\"room\":\"403\"}",
            DueAtUtc = DateTimeOffset.UtcNow.AddHours(24)
        };
        var matching = new Ticket
        {
            ReferenceCode = "HD-2026-0009",
            Title = "AC not cooling in Building A",
            Description = "AC unit in Room 403 stopped cooling.",
            CategoryId = cat.Id,
            SubCategoryId = sub.Id,
            CreatedByUserId = requester.Id,
            AssignedUserId = assignee1.Id,
            Status = TicketStatuses.InProgress,
            Priority = Priorities.Medium,
            CustomFieldsJson = "{\"building\":\"A\",\"floor\":\"4\",\"room\":\"403\"}",
            DueAtUtc = DateTimeOffset.UtcNow.AddHours(12)
        };
        var otherAssigneeTicket = new Ticket
        {
            ReferenceCode = "HD-2026-0008",
            Title = "AC not cooling in Building A",
            Description = "Room 403 unit issue.",
            CategoryId = cat.Id,
            SubCategoryId = sub.Id,
            CreatedByUserId = requester.Id,
            AssignedUserId = assignee2.Id,
            Status = TicketStatuses.InProgress,
            Priority = Priorities.Medium,
            CustomFieldsJson = "{\"building\":\"A\",\"floor\":\"4\",\"room\":\"403\"}",
            DueAtUtc = DateTimeOffset.UtcNow.AddHours(12)
        };
        db.Tickets.AddRange(target, matching, otherAssigneeTicket);
        await db.SaveChangesAsync();

        var svc = new AiAssistantService(db, new Mock<IHttpClientFactory>().Object, Options.Create(new AiOptions { Enabled = false }), NullLogger<AiAssistantService>.Instance);
        var res = await svc.FindSimilarAssignedTicketsAsync(target.Id, assignee1.Id, Roles.Assignee);

        Assert.Single(res.Matches);
        Assert.Equal(matching.Id, res.Matches[0].TicketId);
        Assert.Equal("HD-2026-0009", res.Matches[0].ReferenceCode);
    }
}
