using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using HelpDeskSystem.Configuration;

namespace HelpDeskSystem.Services;

public static class CloudinaryStorageHelper
{
    private const string Prefix = "cloudinary|";

    public static bool IsConfigured(CloudinaryOptions opts) =>
        opts.Enabled &&
        !string.IsNullOrWhiteSpace(opts.CloudName) &&
        !string.IsNullOrWhiteSpace(opts.ApiKey) &&
        !string.IsNullOrWhiteSpace(opts.ApiSecret) &&
        !opts.ApiKey.StartsWith("replace-with", StringComparison.OrdinalIgnoreCase);

    public static bool IsCloudinaryRecord(string storedFileName) =>
        storedFileName.StartsWith(Prefix, StringComparison.Ordinal);

    public static string GetResourceType(string extension) =>
        extension.ToLowerInvariant() switch
        {
            ".png" or ".jpg" or ".jpeg" or ".webp" => "image",
            _ => "raw"
        };

    public static async Task<string> UploadAsync(
        IHttpClientFactory httpClientFactory,
        CloudinaryOptions opts,
        IFormFile file,
        string publicId,
        string extension,
        CancellationToken ct)
    {
        var resourceType = GetResourceType(extension);
        var folder = string.IsNullOrWhiteSpace(opts.Folder) ? "helpdesk-attachments" : opts.Folder.Trim();
        var timestamp = DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString();

        // Cloudinary signature: SHA1 of alphabetically sorted params + ApiSecret
        var toSign = $"folder={folder}&public_id={publicId}&timestamp={timestamp}{opts.ApiSecret.Trim()}";
        var signature = Convert.ToHexString(SHA1.HashData(Encoding.UTF8.GetBytes(toSign))).ToLowerInvariant();

        var uploadUrl = $"https://api.cloudinary.com/v1_1/{opts.CloudName.Trim()}/{resourceType}/upload";
        var client = httpClientFactory.CreateClient();

        using var form = new MultipartFormDataContent();
        await using var fileStream = file.OpenReadStream();
        using var streamContent = new StreamContent(fileStream);
        if (!string.IsNullOrWhiteSpace(file.ContentType))
        {
            streamContent.Headers.TryAddWithoutValidation("Content-Type", file.ContentType);
        }
        form.Add(streamContent, "file", Path.GetFileName(file.FileName));
        form.Add(new StringContent(opts.ApiKey.Trim()), "api_key");
        form.Add(new StringContent(timestamp), "timestamp");
        form.Add(new StringContent(folder), "folder");
        form.Add(new StringContent(publicId), "public_id");
        form.Add(new StringContent(signature), "signature");

        using var request = new HttpRequestMessage(HttpMethod.Post, uploadUrl) { Content = form };
        request.Headers.UserAgent.ParseAdd("HelpDeskSystem/1.0");

        using var response = await client.SendAsync(request, ct);
        var body = await response.Content.ReadAsStringAsync(ct);
        if (!response.IsSuccessStatusCode)
        {
            var reason = TryExtractErrorMessage(body);
            throw new ApiException(502, $"Cloud attachment upload failed ({(int)response.StatusCode}): {reason}");
        }

        using var doc = JsonDocument.Parse(body);
        if (!doc.RootElement.TryGetProperty("secure_url", out var urlProp) ||
            string.IsNullOrWhiteSpace(urlProp.GetString()))
        {
            throw new ApiException(502, "Cloud attachment upload did not return a download URL.");
        }

        // Keep StoredFileName well under PostgreSQL's 128-char limit by storing the path after /upload/
        var secureUrl = urlProp.GetString()!;
        var uploadMarker = $"/{resourceType}/upload/";
        var markerIdx = secureUrl.IndexOf(uploadMarker, StringComparison.OrdinalIgnoreCase);
        var pathPart = markerIdx >= 0 ? secureUrl[(markerIdx + uploadMarker.Length)..] : secureUrl;
        var record = $"{Prefix}{resourceType}|{pathPart}";
        return record.Length <= 128 ? record : $"{Prefix}{resourceType}|{folder}/{publicId}{extension.ToLowerInvariant()}";
    }

    public static async Task<byte[]> DownloadBytesAsync(
        IHttpClientFactory httpClientFactory,
        CloudinaryOptions opts,
        string storedRecord,
        CancellationToken ct)
    {
        var parts = storedRecord.Split('|', 3);
        if (parts.Length < 3 || string.IsNullOrWhiteSpace(parts[2]))
        {
            throw new ApiException(404, "Attachment cloud reference is invalid.");
        }

        var resourceType = parts[1];
        var pathOrUrl = parts[2];
        var downloadUrl = pathOrUrl.StartsWith("https://", StringComparison.OrdinalIgnoreCase)
            ? pathOrUrl
            : $"https://res.cloudinary.com/{opts.CloudName.Trim()}/{resourceType}/upload/{pathOrUrl}";

        var client = httpClientFactory.CreateClient();
        using var request = new HttpRequestMessage(HttpMethod.Get, downloadUrl);
        request.Headers.UserAgent.ParseAdd("HelpDeskSystem/1.0");
        using var response = await client.SendAsync(request, ct);
        if (!response.IsSuccessStatusCode)
        {
            throw new ApiException(404, "Attachment file could not be retrieved from cloud storage.");
        }

        return await response.Content.ReadAsByteArrayAsync(ct);
    }

    private static string TryExtractErrorMessage(string body)
    {
        if (string.IsNullOrWhiteSpace(body)) return "Empty error response.";
        try
        {
            using var doc = JsonDocument.Parse(body);
            if (doc.RootElement.TryGetProperty("error", out var err) &&
                err.TryGetProperty("message", out var msg) &&
                !string.IsNullOrWhiteSpace(msg.GetString()))
            {
                return msg.GetString()!;
            }
        }
        catch
        {
            // Ignore non-JSON error body
        }

        return body.Length <= 180 ? body : body[..180];
    }
}
