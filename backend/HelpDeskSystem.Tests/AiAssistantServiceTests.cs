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
}
