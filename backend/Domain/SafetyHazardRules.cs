using HelpDeskSystem.Models;

namespace HelpDeskSystem.Domain;

public static class SafetyHazardRules
{
    private static readonly string[] HazardKeywords =
    [
        "safety hazard",
        "exposed wire",
        "short circuit",
        "electric shock",
        "water leak near electrical",
        "gas leak",
        "spark",
        "fire hazard"
    ];

    public static (bool IsSafetyHazard, string EffectivePriority, bool Escalated) EvaluateSafetyPriority(
        bool explicitSafetyHazard,
        string title,
        string description,
        string defaultPriority)
    {
        var isSafetyHazard = explicitSafetyHazard || DetectSafetyHazard(title, description);
        var effectivePriority = isSafetyHazard && defaultPriority is Priorities.Low or Priorities.Medium
            ? Priorities.High
            : defaultPriority;

        return (isSafetyHazard, effectivePriority, isSafetyHazard && effectivePriority != defaultPriority);
    }

    public static bool DetectSafetyHazard(string title, string description)
    {
        var combined = $"{title} {description}";
        return HazardKeywords.Any(k => combined.Contains(k, StringComparison.OrdinalIgnoreCase));
    }
}
