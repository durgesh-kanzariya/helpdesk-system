using HelpDeskSystem.Configuration;
using HelpDeskSystem.Contracts;
using HelpDeskSystem.Data;
using HelpDeskSystem.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace HelpDeskSystem.Services;

public sealed class TicketAttachmentService(
    HelpDeskDbContext db,
    IHostEnvironment hostEnvironment,
    IConfiguration configuration,
    IOptions<CloudinaryOptions> cloudinaryOptions,
    IHttpClientFactory httpClientFactory)
{
    private const long MaxAttachmentBytes = 5 * 1024 * 1024;
    private static readonly HashSet<string> AllowedExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".png", ".jpg", ".jpeg", ".webp", ".pdf", ".txt", ".docx", ".xlsx"
    };

    public async Task<IReadOnlyList<AttachmentResponse>> ListAttachmentsAsync(
        int ticketId,
        int actorId,
        bool admin,
        CancellationToken ct)
    {
        var allowed = await db.Tickets.AnyAsync(
            t => t.Id == ticketId && (admin || (t.ArchivedAtUtc == null && (t.CreatedByUserId == actorId || t.AssignedUserId == actorId))), ct);
        if (!allowed) throw new ApiException(404, "Ticket not found.");

        return await db.TicketAttachments.AsNoTracking()
            .Where(a => a.TicketId == ticketId)
            .OrderByDescending(a => a.UploadedAtUtc)
            .Select(a => new AttachmentResponse(
                a.Id, a.TicketId, a.UploadedByUserId, a.UploadedByUser.Name,
                a.OriginalFileName, a.ContentType, a.SizeBytes, a.UploadedAtUtc))
            .ToListAsync(ct);
    }

    public async Task<AttachmentResponse> AddAttachmentAsync(
        int ticketId,
        IFormFile file,
        int actorId,
        bool admin,
        CancellationToken ct)
    {
        var ticket = await db.Tickets.FirstOrDefaultAsync(
            t => t.Id == ticketId && (admin || t.CreatedByUserId == actorId || t.AssignedUserId == actorId), ct)
            ?? throw new ApiException(404, "Ticket not found.");
        TicketMapper.EnsureActive(ticket);

        if (file is null || file.Length == 0) throw new ApiException(400, "A non-empty file is required.");
        if (file.Length > MaxAttachmentBytes) throw new ApiException(400, "File size cannot exceed 5 MB.");

        var ext = Path.GetExtension(file.FileName);
        if (string.IsNullOrWhiteSpace(ext) || !AllowedExtensions.Contains(ext))
            throw new ApiException(400, "Unsupported file type. Allowed: .png, .jpg, .jpeg, .webp, .pdf, .txt, .docx, .xlsx.");

        var storedName = $"{Guid.NewGuid():N}{ext.ToLowerInvariant()}";
        if (CloudinaryStorageHelper.IsConfigured(cloudinaryOptions.Value))
        {
            var publicId = Path.GetFileNameWithoutExtension(storedName);
            storedName = await CloudinaryStorageHelper.UploadAsync(
                httpClientFactory, cloudinaryOptions.Value, file, publicId, ext, ct);
        }
        else
        {
            var root = GetAttachmentRootPath();
            Directory.CreateDirectory(root);
            var fullPath = Path.Combine(root, storedName);

            await using var stream = File.Create(fullPath);
            await file.CopyToAsync(stream, ct);
        }

        var now = DateTimeOffset.UtcNow;
        var entity = new TicketAttachment
        {
            TicketId = ticketId,
            UploadedByUserId = actorId,
            OriginalFileName = Path.GetFileName(file.FileName),
            StoredFileName = storedName,
            ContentType = string.IsNullOrWhiteSpace(file.ContentType) ? "application/octet-stream" : file.ContentType,
            SizeBytes = file.Length,
            UploadedAtUtc = now
        };
        db.TicketAttachments.Add(entity);
        ticket.UpdatedAtUtc = now;
        await db.SaveChangesAsync(ct);

        return await db.TicketAttachments.AsNoTracking()
            .Where(a => a.Id == entity.Id)
            .Select(a => new AttachmentResponse(
                a.Id, a.TicketId, a.UploadedByUserId, a.UploadedByUser.Name,
                a.OriginalFileName, a.ContentType, a.SizeBytes, a.UploadedAtUtc))
            .FirstAsync(ct);
    }

    public async Task<(byte[]? FileBytes, string? FilePath, string ContentType, string DownloadName)> GetAttachmentFileAsync(
        int ticketId,
        long attachmentId,
        int actorId,
        bool admin,
        CancellationToken ct)
    {
        var allowed = await db.Tickets.AnyAsync(
            t => t.Id == ticketId && (admin || (t.ArchivedAtUtc == null && (t.CreatedByUserId == actorId || t.AssignedUserId == actorId))), ct);
        if (!allowed) throw new ApiException(404, "Ticket not found.");

        var attachment = await db.TicketAttachments.AsNoTracking()
            .FirstOrDefaultAsync(a => a.Id == attachmentId && a.TicketId == ticketId, ct)
            ?? throw new ApiException(404, "Attachment not found.");

        if (CloudinaryStorageHelper.IsCloudinaryRecord(attachment.StoredFileName))
        {
            var bytes = await CloudinaryStorageHelper.DownloadBytesAsync(
                httpClientFactory, cloudinaryOptions.Value, attachment.StoredFileName, ct);
            return (bytes, null, attachment.ContentType, attachment.OriginalFileName);
        }

        var fullPath = Path.Combine(GetAttachmentRootPath(), attachment.StoredFileName);
        if (!File.Exists(fullPath)) throw new ApiException(404, "Attachment file is missing from storage.");

        return (null, fullPath, attachment.ContentType, attachment.OriginalFileName);
    }

    private string GetAttachmentRootPath()
    {
        var configured = configuration["Storage:AttachmentsPath"];
        return !string.IsNullOrWhiteSpace(configured)
            ? Path.GetFullPath(configured)
            : Path.Combine(hostEnvironment.ContentRootPath, "App_Data", "attachments");
    }
}
