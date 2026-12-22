using System.Security.Claims;
using HelpDeskSystem.Contracts;
using HelpDeskSystem.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace HelpDeskSystem.Controllers;

[ApiController]
[Route("api/notifications")]
[Authorize]
public sealed class NotificationsController(NotificationService service) : ControllerBase
{
    [HttpGet]
    public Task<PageResponse<NotificationResponse>> List(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] bool unreadOnly = false,
        CancellationToken ct = default)
    {
        if (page < 1 || pageSize is < 1 or > 100)
            throw new ApiException(400, "Page must be positive and pageSize must be between 1 and 100.");
        return service.ListAsync(CurrentUserId, page, pageSize, unreadOnly, ct);
    }

    [HttpGet("unread-count")]
    public async Task<UnreadCountResponse> UnreadCount(CancellationToken ct = default) =>
        new(await service.GetUnreadCountAsync(CurrentUserId, ct));

    [HttpPatch("{id:long}/read")]
    public async Task<IActionResult> MarkRead(long id, CancellationToken ct = default)
    {
        var ok = await service.MarkReadAsync(CurrentUserId, id, ct);
        return ok ? NoContent() : NotFound();
    }

    [HttpPost("read-all")]
    public async Task<IActionResult> MarkAllRead(CancellationToken ct = default)
    {
        await service.MarkAllReadAsync(CurrentUserId, ct);
        return NoContent();
    }

    private int CurrentUserId => int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : 0;
}
