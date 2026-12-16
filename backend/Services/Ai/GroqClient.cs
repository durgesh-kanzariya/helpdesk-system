using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using HelpDeskSystem.Configuration;

namespace HelpDeskSystem.Services;

internal static class GroqClient
{
    public static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public static async Task<string?> SendJsonPromptAsync(
        IHttpClientFactory httpClientFactory,
        AiOptions aiConfig,
        ILogger logger,
        object payload,
        CancellationToken cancellationToken)
    {
        if (!aiConfig.Enabled ||
            string.IsNullOrWhiteSpace(aiConfig.ApiKey) ||
            aiConfig.ApiKey.StartsWith("replace-with", StringComparison.OrdinalIgnoreCase))
        {
            return null;
        }

        try
        {
            using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            timeoutCts.CancelAfter(TimeSpan.FromSeconds(Math.Clamp(aiConfig.TimeoutSeconds, 3, 30)));

            var client = httpClientFactory.CreateClient();
            using var httpRequest = new HttpRequestMessage(HttpMethod.Post, aiConfig.BaseUrl);
            httpRequest.Headers.Authorization = new AuthenticationHeaderValue("Bearer", aiConfig.ApiKey.Trim());
            httpRequest.Content = new StringContent(
                JsonSerializer.Serialize(payload, JsonOptions),
                Encoding.UTF8,
                "application/json");

            using var response = await client.SendAsync(httpRequest, timeoutCts.Token);
            if (!response.IsSuccessStatusCode)
            {
                var errBody = await response.Content.ReadAsStringAsync(timeoutCts.Token);
                logger.LogWarning("AI provider returned HTTP {StatusCode}: {Body}; using fallback.", (int)response.StatusCode, errBody);
                return null;
            }

            var rawBody = await response.Content.ReadAsStringAsync(timeoutCts.Token);
            using var doc = JsonDocument.Parse(rawBody);
            if (!doc.RootElement.TryGetProperty("choices", out var choices) || choices.GetArrayLength() == 0)
                return null;

            var content = choices[0].GetProperty("message").GetProperty("content").GetString();
            return string.IsNullOrWhiteSpace(content) ? null : StripMarkdownFences(content);
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning("AI provider request timed out; using fallback.");
            return null;
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "AI provider request failed; using fallback.");
            return null;
        }
    }

    private static string StripMarkdownFences(string raw)
    {
        var content = raw.Trim();
        if (!content.StartsWith("```")) return content;

        var firstNewline = content.IndexOf('\n');
        var lastFence = content.LastIndexOf("```", StringComparison.Ordinal);
        return firstNewline > 0 && lastFence > firstNewline
            ? content[(firstNewline + 1)..lastFence].Trim()
            : content;
    }
}
