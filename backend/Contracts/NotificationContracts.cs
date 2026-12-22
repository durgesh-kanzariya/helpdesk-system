namespace HelpDeskSystem.Contracts;

public sealed record NotificationResponse(
    long Id,
    int? TicketId,
    string Title,
    string Message,
    string Type,
    bool IsRead,
    DateTimeOffset CreatedAtUtc);

public sealed record UnreadCountResponse(int UnreadCount);
