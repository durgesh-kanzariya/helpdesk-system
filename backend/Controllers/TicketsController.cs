using System.Security.Claims;
using HelpDeskSystem.Contracts;
using HelpDeskSystem.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace HelpDeskSystem.Controllers;

[ApiController, Route("api/tickets"), Authorize]
public sealed class TicketsController(
    TicketQueryService queryService,
    TicketCommandService commandService,
    TicketWorkflowService workflowService,
    TicketCommentService commentService,
    TicketAttachmentService attachmentService) : ControllerBase
{
    [HttpGet]
    public Task<PageResponse<TicketResponse>> List([FromQuery] int page = 1, [FromQuery] int pageSize = 25, [FromQuery] string? status = null,
        [FromQuery] string? priority = null, [FromQuery] int? categoryId = null, [FromQuery] int? subCategoryId = null,
        [FromQuery] int? assigneeId = null, [FromQuery] DateTimeOffset? fromUtc = null, [FromQuery] DateTimeOffset? toUtc = null, CancellationToken ct = default) =>
        ListCore(null, page, pageSize, status, priority, categoryId, subCategoryId, assigneeId, fromUtc, toUtc, false, ct);

    [HttpGet("my-requests")]
    public Task<PageResponse<TicketResponse>> Mine([FromQuery] int page = 1, [FromQuery] int pageSize = 25, CancellationToken ct = default) =>
        ListCore("mine", page, pageSize, null, null, null, null, null, null, null, false, ct);

    [HttpGet("assigned-to-me")]
    public Task<PageResponse<TicketResponse>> Assigned([FromQuery] int page = 1, [FromQuery] int pageSize = 25, CancellationToken ct = default) =>
        ListCore("assigned", page, pageSize, null, null, null, null, null, null, null, false, ct);

    [HttpGet("archived"), Authorize(Roles = "Admin")]
    public Task<PageResponse<TicketResponse>> Archived([FromQuery] int page = 1, [FromQuery] int pageSize = 25, CancellationToken ct = default) =>
        ListCore(null, page, pageSize, null, null, null, null, null, null, null, true, ct);

    [HttpGet("{id:int}")]
    public Task<TicketResponse> Get(int id, CancellationToken ct) => queryService.GetAsync(id, CurrentUserId, IsAdmin, ct);

    [HttpPost]
    public async Task<IActionResult> Create(TicketCreateRequest request, CancellationToken ct)
    {
        var result = await commandService.CreateAsync(request, CurrentUserId, ct);
        return CreatedAtAction(nameof(Get), new { id = result.Id }, result);
    }

    [HttpPatch("{id:int}/details")]
    public async Task<IActionResult> Details(int id, TicketDetailsRequest request, CancellationToken ct)
    {
        await commandService.UpdateDetailsAsync(id, request, CurrentUserId, IsAdmin, ct);
        return NoContent();
    }

    [HttpPatch("{id:int}/assignment"), Authorize(Roles = "Admin")]
    public async Task<IActionResult> Assignment(int id, TicketAssignmentRequest request, CancellationToken ct)
    {
        await workflowService.AssignAsync(id, request.AssignedUserId, CurrentUserId, ct);
        return NoContent();
    }

    [HttpPatch("{id:int}/status")]
    public async Task<IActionResult> Status(int id, TicketStatusRequest request, CancellationToken ct)
    {
        await workflowService.ChangeStatusAsync(id, request, CurrentUserId, IsAdmin, ct);
        return NoContent();
    }

    [HttpPatch("{id:int}/priority")]
    public async Task<IActionResult> Priority(int id, TicketPriorityRequest request, CancellationToken ct)
    {
        await workflowService.ChangePriorityAsync(id, request, CurrentUserId, IsAdmin, ct);
        return NoContent();
    }

    [HttpPatch("{id:int}/category")]
    public async Task<IActionResult> Category(int id, TicketCategoryRequest request, CancellationToken ct)
    {
        await workflowService.ChangeCategoryAsync(id, request, CurrentUserId, IsAdmin, ct);
        return NoContent();
    }

    [HttpPost("{id:int}/approve"), Authorize(Roles = "Admin")]
    public async Task<IActionResult> Approve(int id, CancellationToken ct)
    {
        await workflowService.ApproveAsync(id, CurrentUserId, ct);
        return NoContent();
    }

    [HttpPost("{id:int}/reject"), Authorize(Roles = "Admin")]
    public async Task<IActionResult> Reject(int id, TicketRejectRequest request, CancellationToken ct)
    {
        await workflowService.RejectApprovalAsync(id, CurrentUserId, request.Reason, ct);
        return NoContent();
    }

    [HttpPatch("{id:int}/scheduled-visit")]
    public async Task<IActionResult> ScheduledVisit(int id, TicketScheduledVisitRequest request, CancellationToken ct)
    {
        await workflowService.SetScheduledVisitAsync(id, request.ScheduledVisitDateUtc, CurrentUserId, IsAdmin, ct);
        return NoContent();
    }

    [HttpPost("{id:int}/archive"), Authorize(Roles = "Admin")]
    public async Task<IActionResult> Archive(int id, TicketReasonRequest request, CancellationToken ct)
    {
        await commandService.ArchiveAsync(id, CurrentUserId, request.Reason, false, ct);
        return NoContent();
    }

    [HttpPost("{id:int}/restore"), Authorize(Roles = "Admin")]
    public async Task<IActionResult> Restore(int id, CancellationToken ct)
    {
        await commandService.ArchiveAsync(id, CurrentUserId, null, true, ct);
        return NoContent();
    }

    [HttpGet("{id:int}/history")]
    public Task<IReadOnlyList<HistoryResponse>> History(int id, CancellationToken ct) =>
        queryService.HistoryAsync(id, CurrentUserId, IsAdmin, ct);

    [HttpGet("{id:int}/comments")]
    public Task<IReadOnlyList<CommentResponse>> Comments(int id, CancellationToken ct) =>
        commentService.ListCommentsAsync(id, CurrentUserId, IsAdmin, ct);

    [HttpPost("{id:int}/comments")]
    public async Task<IActionResult> AddComment(int id, CreateCommentRequest request, CancellationToken ct) =>
        StatusCode(201, await commentService.AddCommentAsync(id, request, CurrentUserId, IsAdmin, ct));

    [HttpGet("{id:int}/attachments")]
    public Task<IReadOnlyList<AttachmentResponse>> Attachments(int id, CancellationToken ct) =>
        attachmentService.ListAttachmentsAsync(id, CurrentUserId, IsAdmin, ct);

    [HttpPost("{id:int}/attachments")]
    public async Task<IActionResult> AddAttachment(int id, IFormFile file, CancellationToken ct) =>
        StatusCode(201, await attachmentService.AddAttachmentAsync(id, file, CurrentUserId, IsAdmin, ct));

    [HttpGet("{id:int}/attachments/{attachmentId:long}/download")]
    public async Task<IActionResult> DownloadAttachment(int id, long attachmentId, CancellationToken ct)
    {
        var (fileBytes, filePath, contentType, downloadName) = await attachmentService.GetAttachmentFileAsync(id, attachmentId, CurrentUserId, IsAdmin, ct);
        return fileBytes is not null
            ? File(fileBytes, contentType, downloadName)
            : PhysicalFile(filePath!, contentType, downloadName);
    }

    [HttpGet("reports"), Authorize(Roles = "Admin")]
    public Task<AdminReportResponse> Reports(CancellationToken ct) => queryService.GetAdminReportAsync(ct);

    private Task<PageResponse<TicketResponse>> ListCore(string? view, int page, int pageSize, string? status, string? priority, int? categoryId,
        int? subCategoryId, int? assigneeId, DateTimeOffset? fromUtc, DateTimeOffset? toUtc, bool archived, CancellationToken ct)
    {
        if (page < 1 || pageSize is < 1 or > 100) throw new ApiException(400, "Page must be positive and pageSize must be between 1 and 100.");
        return queryService.ListAsync(CurrentUserId, IsAdmin, view, page, pageSize, status, priority, categoryId, subCategoryId, assigneeId, fromUtc, toUtc, archived, ct);
    }

    private int CurrentUserId => int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : 0;
    private bool IsAdmin => User.IsInRole("Admin");
}
