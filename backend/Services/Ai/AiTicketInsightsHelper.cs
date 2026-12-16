using System.Text.Json;
using System.Text.RegularExpressions;
using HelpDeskSystem.Contracts.Ai;
using HelpDeskSystem.Models;

namespace HelpDeskSystem.Services;

internal static class AiTicketInsightsHelper
{
    private static readonly JsonSerializerOptions JsonOptions = GroqClient.JsonOptions;

    private static readonly HashSet<string> StopWords = new(StringComparer.OrdinalIgnoreCase)
    {
        "the", "and", "for", "with", "that", "this", "from", "have", "not", "are", "was",
        "were", "issue", "ticket", "help", "please", "need", "needs", "broken", "working"
    };

    public static object BuildSummaryPayload(string model, Ticket ticket)
    {
        var comments = ticket.Comments.TakeLast(15).Select(c => new
        {
            author = c.AuthorUser?.Name ?? "User",
            isInternal = c.IsInternal,
            createdAtUtc = c.CreatedAtUtc,
            body = c.Body
        });

        var history = ticket.History.OrderBy(h => h.OccurredAtUtc).Select(h => new
        {
            eventType = h.EventType,
            actor = h.ActorUser?.Name ?? "System",
            reason = h.Reason,
            at = h.OccurredAtUtc
        });

        var ticketContext = new
        {
            referenceCode = ticket.ReferenceCode,
            title = ticket.Title,
            description = ticket.Description,
            status = ticket.Status,
            priority = ticket.Priority,
            category = ticket.Category?.Name,
            subCategory = ticket.SubCategory?.Name,
            isSafetyHazard = ticket.IsSafetyHazard,
            dueAtUtc = ticket.DueAtUtc,
            customFields = ticket.CustomFieldsJson,
            comments,
            history
        };

        var systemPrompt = """
            You are an internal HelpDesk operations assistant summarizing a support ticket thread for a specialist or administrator.
            Respond with valid JSON ONLY matching:
            {
              "summary": "2-3 sentence overview of the issue, current status, and any blockers or next steps",
              "keyPoints": ["concise bullet 1", "concise bullet 2", "concise bullet 3"]
            }
            """;

        return new
        {
            model,
            temperature = 0.2,
            response_format = new { type = "json_object" },
            messages = new object[]
            {
                new { role = "system", content = systemPrompt },
                new { role = "user", content = JsonSerializer.Serialize(ticketContext, JsonOptions) }
            }
        };
    }

    public static AiTicketSummaryResponse? ParseSummaryResponse(int ticketId, string content)
    {
        var raw = JsonSerializer.Deserialize<RawSummaryPayload>(content, JsonOptions);
        if (raw is null || string.IsNullOrWhiteSpace(raw.Summary)) return null;

        var points = (raw.KeyPoints ?? [])
            .Where(p => !string.IsNullOrWhiteSpace(p))
            .Select(p => p.Trim())
            .Take(5)
            .ToList();
        return new AiTicketSummaryResponse(ticketId, raw.Summary.Trim(), points, UsedFallback: false);
    }

    public static AiTicketSummaryResponse BuildFallbackSummary(Ticket ticket)
    {
        var categoryLabel = ticket.SubCategory is not null
            ? $"{ticket.Category?.Name} > {ticket.SubCategory.Name}"
            : ticket.Category?.Name ?? "General";
        var latestComment = ticket.Comments.LastOrDefault();
        var isOverdue = ticket.DueAtUtc < DateTimeOffset.UtcNow &&
                        !string.Equals(ticket.Status, TicketStatuses.Resolved, StringComparison.OrdinalIgnoreCase);

        var summary = $"Ticket {ticket.ReferenceCode} ({categoryLabel}) is currently {ticket.Status} with {ticket.Priority} priority. " +
                      (latestComment is not null
                          ? $"The latest update from {latestComment.AuthorUser?.Name ?? "a participant"} noted: \"{AiTicketDraftHelper.BuildShortTitle(latestComment.Body)}\"."
                          : $"Reported issue: \"{AiTicketDraftHelper.BuildShortTitle(ticket.Description)}\".");

        var points = new List<string>
        {
            $"Status: {ticket.Status} | Priority: {ticket.Priority}{(ticket.IsSafetyHazard ? " (Safety Hazard)" : "")}",
            $"Category: {categoryLabel} | Comments: {ticket.Comments.Count} ({ticket.Comments.Count(c => c.IsInternal)} internal)",
            isOverdue
                ? $"SLA overdue since {ticket.DueAtUtc:yyyy-MM-dd HH:mm} UTC."
                : $"SLA target: {ticket.DueAtUtc:yyyy-MM-dd HH:mm} UTC."
        };

        return new AiTicketSummaryResponse(ticket.Id, summary, points, UsedFallback: true);
    }

    public static object BuildSimilarPayload(string model, Ticket target, List<SimilarTicketMatchDto> candidates)
    {
        var context = new
        {
            currentTicket = new
            {
                ticketId = target.Id,
                referenceCode = target.ReferenceCode,
                title = target.Title,
                description = target.Description,
                customFields = target.CustomFieldsJson
            },
            assignedCandidates = candidates.Select(c => new
            {
                ticketId = c.TicketId,
                referenceCode = c.ReferenceCode,
                title = c.Title,
                status = c.Status
            })
        };

        var systemPrompt = """
            You help a HelpDesk specialist spot whether a newly assigned ticket is similar to other tickets already assigned to them.
            For each candidate that is genuinely related, provide a concise 1-sentence reason (max 15 words).
            Respond with valid JSON ONLY:
            {
              "matches": [
                { "ticketId": number, "reason": "short explanation of similarity" }
              ]
            }
            """;

        return new
        {
            model,
            temperature = 0.2,
            response_format = new { type = "json_object" },
            messages = new object[]
            {
                new { role = "system", content = systemPrompt },
                new { role = "user", content = JsonSerializer.Serialize(context, JsonOptions) }
            }
        };
    }

    public static List<SimilarTicketMatchDto> EnrichSimilarReasons(string content, List<SimilarTicketMatchDto> fallbackMatches)
    {
        var raw = JsonSerializer.Deserialize<RawSimilarPayload>(content, JsonOptions);
        if (raw?.Matches is not { Count: > 0 }) return fallbackMatches;

        var reasonById = raw.Matches
            .Where(m => !string.IsNullOrWhiteSpace(m.Reason))
            .GroupBy(m => m.TicketId)
            .ToDictionary(g => g.Key, g => g.First().Reason!.Trim());

        return fallbackMatches
            .Select(m => reasonById.TryGetValue(m.TicketId, out var aiReason) ? m with { Reason = aiReason } : m)
            .ToList();
    }

    public static int ScoreSimilarity(Ticket target, Ticket candidate, out string reason)
    {
        var score = 0;
        var reasons = new List<string>();

        if (target.SubCategoryId == candidate.SubCategoryId)
        {
            score += 35;
            reasons.Add($"Same subcategory ({target.SubCategory?.Name ?? "match"})");
        }
        else if (target.CategoryId == candidate.CategoryId)
        {
            score += 15;
            reasons.Add($"Same category ({target.Category?.Name ?? "match"})");
        }

        var targetFields = ParseCustomFieldDict(target.CustomFieldsJson);
        var candidateFields = ParseCustomFieldDict(candidate.CustomFieldsJson);
        var matchedLocs = new List<string>();
        foreach (var key in new[] { "building", "floor", "room" })
        {
            if (targetFields.TryGetValue(key, out var tv) &&
                candidateFields.TryGetValue(key, out var cv) &&
                string.Equals(tv.Trim(), cv.Trim(), StringComparison.OrdinalIgnoreCase))
            {
                score += 20;
                matchedLocs.Add($"{char.ToUpperInvariant(key[0])}{key[1..]} {tv.Trim()}");
            }
        }
        if (matchedLocs.Count > 0) reasons.Add($"Same location ({string.Join(", ", matchedLocs)})");

        var shared = Tokenize($"{target.Title} {target.Description}")
            .Intersect(Tokenize($"{candidate.Title} {candidate.Description}"), StringComparer.OrdinalIgnoreCase)
            .Take(4)
            .ToList();
        if (shared.Count > 0)
        {
            score += Math.Min(35, shared.Count * 10);
            reasons.Add($"Matching terms: {string.Join(", ", shared)}");
        }

        score = Math.Clamp(score, 0, 100);
        reason = reasons.Count > 0 ? string.Join(" · ", reasons) : "Related ticket in your queue";
        return score;
    }

    private static Dictionary<string, string> ParseCustomFieldDict(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return new(StringComparer.OrdinalIgnoreCase);
        try
        {
            var dict = JsonSerializer.Deserialize<Dictionary<string, string>>(json, JsonOptions);
            return dict is null ? new(StringComparer.OrdinalIgnoreCase) : new(dict, StringComparer.OrdinalIgnoreCase);
        }
        catch { return new(StringComparer.OrdinalIgnoreCase); }
    }

    private static HashSet<string> Tokenize(string text)
    {
        var set = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (Match m in Regex.Matches(text.ToLowerInvariant(), @"[a-z0-9]{3,}"))
            if (!StopWords.Contains(m.Value))
                set.Add(m.Value);
        return set;
    }

    private sealed class RawSummaryPayload
    {
        public string? Summary { get; set; }
        public List<string>? KeyPoints { get; set; }
    }

    private sealed class RawSimilarPayload
    {
        public List<RawSimilarMatch>? Matches { get; set; }
    }

    private sealed class RawSimilarMatch
    {
        public int TicketId { get; set; }
        public string? Reason { get; set; }
    }
}
