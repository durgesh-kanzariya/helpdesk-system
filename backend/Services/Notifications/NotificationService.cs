using HelpDeskSystem.Contracts;
using HelpDeskSystem.Data;
using HelpDeskSystem.Models;
using Microsoft.EntityFrameworkCore;

namespace HelpDeskSystem.Services;

public sealed class NotificationService(HelpDeskDbContext db)
{
    public async Task<PageResponse<NotificationResponse>> ListAsync(
        int userId,
        int page,
        int pageSize,
        bool unreadOnly,
        CancellationToken ct = default)
    {
        var query = db.UserNotifications.AsNoTracking()
            .Where(n => n.UserId == userId);

        if (unreadOnly)
        {
            query = query.Where(n => !n.IsRead);
        }

        query = query.OrderByDescending(n => n.CreatedAtUtc).ThenByDescending(n => n.Id);
        var total = await query.CountAsync(ct);
        var items = await query.Skip((page - 1) * pageSize).Take(pageSize)
            .Select(n => new NotificationResponse(
                n.Id, n.TicketId, n.Title, n.Message, n.Type, n.IsRead, n.CreatedAtUtc))
            .ToListAsync(ct);

        return new(items, page, pageSize, total);
    }

    public async Task<int> GetUnreadCountAsync(int userId, CancellationToken ct = default) =>
        await db.UserNotifications.AsNoTracking()
            .CountAsync(n => n.UserId == userId && !n.IsRead, ct);

    public async Task<bool> MarkReadAsync(int userId, long notificationId, CancellationToken ct = default)
    {
        var notification = await db.UserNotifications
            .FirstOrDefaultAsync(n => n.Id == notificationId && n.UserId == userId, ct);
        if (notification is null) return false;

        if (!notification.IsRead)
        {
            notification.IsRead = true;
            await db.SaveChangesAsync(ct);
        }
        return true;
    }

    public async Task<int> MarkAllReadAsync(int userId, CancellationToken ct = default)
    {
        var unread = await db.UserNotifications
            .Where(n => n.UserId == userId && !n.IsRead)
            .ToListAsync(ct);

        if (unread.Count == 0) return 0;

        foreach (var n in unread)
        {
            n.IsRead = true;
        }
        await db.SaveChangesAsync(ct);
        return unread.Count;
    }

    public async Task CreateForUsersAsync(
        IEnumerable<int> userIds,
        int? ticketId,
        string title,
        string message,
        string type,
        CancellationToken ct = default)
    {
        var distinctIds = userIds.Where(id => id > 0).Distinct().ToList();
        if (distinctIds.Count == 0) return;

        var now = DateTimeOffset.UtcNow;
        foreach (var userId in distinctIds)
        {
            db.UserNotifications.Add(new UserNotification
            {
                UserId = userId,
                TicketId = ticketId,
                Title = title.Length > 160 ? title[..160] : title,
                Message = message.Length > 1000 ? message[..1000] : message,
                Type = type,
                IsRead = false,
                CreatedAtUtc = now
            });
        }
        await db.SaveChangesAsync(ct);
    }
}
