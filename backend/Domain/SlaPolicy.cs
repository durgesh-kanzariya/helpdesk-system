using System.Text.Json;
using HelpDeskSystem.Models;

namespace HelpDeskSystem.Domain;

public static class SlaPolicy
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public static int ResolveSlaHours(string? slaHoursJson, string priority)
    {
        if (!string.IsNullOrWhiteSpace(slaHoursJson))
        {
            var overrides = JsonSerializer.Deserialize<Dictionary<string, int>>(slaHoursJson, JsonOptions);
            if (overrides is not null && overrides.TryGetValue(priority, out var customHours) && customHours > 0)
                return customHours;
        }

        return priority switch
        {
            Priorities.Critical => 4,
            Priorities.High => 24,
            Priorities.Medium => 72,
            Priorities.Low => 120,
            _ => 72
        };
    }
}
