using System.Text.Json;
using HelpDeskSystem.Contracts;
using HelpDeskSystem.Services;

namespace HelpDeskSystem.Domain;

public static class CustomFieldValidator
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public static Dictionary<string, string>? ValidateAndNormalize(
        string? fieldSchemaJson,
        Dictionary<string, string>? supplied)
    {
        if (string.IsNullOrWhiteSpace(fieldSchemaJson)) return null;
        var schema = JsonSerializer.Deserialize<CategoryFieldDefinition[]>(fieldSchemaJson, JsonOptions) ?? [];
        if (schema.Length == 0) return null;

        var result = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        foreach (var field in schema)
        {
            string? value = null;
            if (supplied is not null)
            {
                var match = supplied.FirstOrDefault(kv =>
                    string.Equals(kv.Key, field.Key, StringComparison.OrdinalIgnoreCase));
                value = match.Value?.Trim();
            }

            if (field.Required && string.IsNullOrWhiteSpace(value))
                throw new ApiException(400, $"Field '{field.Label}' is required for this category.");

            if (!string.IsNullOrWhiteSpace(value))
                result[field.Key] = value;
        }

        return result.Count == 0 ? null : result;
    }
}
