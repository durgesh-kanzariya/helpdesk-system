using HelpDeskSystem.Models;
using HelpDeskSystem.Services;

namespace HelpDeskSystem.Tests;

public sealed class SafetyHazardTests
{
    [Theory]
    [InlineData("Exposed wire in lobby", "Near the main desk", true)]
    [InlineData("Ceiling leak", "Water leak near electrical panel", true)]
    [InlineData("Minor typo", "Update welcome sign text", false)]
    public void DetectSafetyHazard_DetectsKeywordsCaseInsensitively(string title, string description, bool expected)
    {
        Assert.Equal(expected, TicketWorkflowService.DetectSafetyHazard(title, description));
    }

    [Fact]
    public void EvaluateSafetyPriority_EscalatesLowAndMediumToHigh_WhenFlaggedOrDetected()
    {
        var explicitLow = TicketWorkflowService.EvaluateSafetyPriority(true, "Broken chair", "Loose leg", Priorities.Low);
        Assert.True(explicitLow.IsSafetyHazard);
        Assert.Equal(Priorities.High, explicitLow.EffectivePriority);
        Assert.True(explicitLow.Escalated);

        var keywordMedium = TicketWorkflowService.EvaluateSafetyPriority(false, "Short circuit in Room 4", "Breaker tripped", Priorities.Medium);
        Assert.True(keywordMedium.IsSafetyHazard);
        Assert.Equal(Priorities.High, keywordMedium.EffectivePriority);
        Assert.True(keywordMedium.Escalated);
    }

    [Fact]
    public void EvaluateSafetyPriority_DoesNotDowngradeCritical_AndLeavesNormalUnchanged()
    {
        var critical = TicketWorkflowService.EvaluateSafetyPriority(true, "Fire hazard", "Smoke detected", Priorities.Critical);
        Assert.True(critical.IsSafetyHazard);
        Assert.Equal(Priorities.Critical, critical.EffectivePriority);
        Assert.False(critical.Escalated);

        var normal = TicketWorkflowService.EvaluateSafetyPriority(false, "Request extra monitor", "Standard setup", Priorities.Low);
        Assert.False(normal.IsSafetyHazard);
        Assert.Equal(Priorities.Low, normal.EffectivePriority);
        Assert.False(normal.Escalated);
    }
}
