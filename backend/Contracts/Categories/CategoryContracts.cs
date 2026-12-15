using System.ComponentModel.DataAnnotations;

namespace HelpDeskSystem.Contracts;

public sealed record CategoryFieldDefinition(
    [Required, StringLength(64, MinimumLength = 1)] string Key,
    [Required, StringLength(120, MinimumLength = 1)] string Label,
    bool Required = true);

public sealed record CategoryWriteRequest(
    [Required, StringLength(120, MinimumLength = 1)] string Name,
    [StringLength(1000)] string? Description = null,
    bool SupportsScheduledVisit = false,
    IReadOnlyList<CategoryFieldDefinition>? FieldSchema = null,
    Dictionary<string, int>? SlaHours = null);

public sealed record SubCategoryWriteRequest(
    [Required, StringLength(120, MinimumLength = 1)] string Name,
    string? DefaultPriority = null,
    [StringLength(1000)] string? Description = null);

public sealed record DefaultPriorityRequest([Required] string DefaultPriority);
