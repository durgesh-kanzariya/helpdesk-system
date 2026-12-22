using System.Security.Claims;
using HelpDeskSystem.Contracts;
using HelpDeskSystem.Contracts.Users;
using HelpDeskSystem.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace HelpDeskSystem.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "Admin")]
public sealed class UsersController : ControllerBase
{
    private readonly IUserService _service;

    public UsersController(IUserService service)
    {
        _service = service;
    }

    [HttpGet]
    public async Task<ActionResult<PageResponse<AdminUserResponse>>> GetAll(
        [FromQuery] int page = 1, [FromQuery] int pageSize = 25, CancellationToken cancellationToken = default)
    {
        if (page < 1 || pageSize is < 1 or > 100) throw new ApiException(400, "Page must be positive and pageSize must be between 1 and 100.");
        return Ok(await _service.GetAllAsync(page, pageSize, cancellationToken));
    }

    [HttpGet("audit-logs")]
    public async Task<ActionResult<PageResponse<AdminAuditLogResponse>>> GetAuditLogs(
        [FromQuery] int page = 1, [FromQuery] int pageSize = 25, CancellationToken cancellationToken = default)
    {
        if (page < 1 || pageSize is < 1 or > 100) throw new ApiException(400, "Page must be positive and pageSize must be between 1 and 100.");
        return Ok(await _service.GetAuditLogsAsync(page, pageSize, cancellationToken));
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<AdminUserResponse>> GetById(int id, CancellationToken cancellationToken)
    {
        var user = await _service.GetByIdAsync(id, cancellationToken);
        return user is null ? NotFound() : Ok(user);
    }

    [HttpPatch("{id:int}/role")]
    public async Task<IActionResult> UpdateRole(int id, UpdateUserRoleRequest request, CancellationToken cancellationToken)
    {
        var result = await _service.UpdateRoleAsync(id, request.Role, cancellationToken, CurrentUserId);
        return result switch
        {
            UserManagementResult.Updated => NoContent(),
            UserManagementResult.LastActiveAdmin => Conflict(new { message = "The last active Admin cannot be demoted." }),
            _ => NotFound()
        };
    }

    [HttpPatch("{id:int}/active")]
    public async Task<IActionResult> SetActive(int id, UpdateUserActiveRequest request, CancellationToken cancellationToken)
    {
        var result = await _service.SetActiveAsync(id, request.IsActive!.Value, cancellationToken, CurrentUserId);
        return result switch
        {
            UserManagementResult.Updated => NoContent(),
            UserManagementResult.LastActiveAdmin => Conflict(new { message = "The last active Admin cannot be deactivated." }),
            _ => NotFound()
        };
    }

    [HttpPost("{id:int}/unlock")]
    public async Task<IActionResult> Unlock(int id, CancellationToken cancellationToken)
    {
        var result = await _service.UnlockAsync(id, CurrentUserId, cancellationToken);
        return result == UserManagementResult.Updated ? NoContent() : NotFound();
    }

    [HttpPut("{id:int}/categories")]
    public async Task<IActionResult> UpdateCategories(int id, UpdateUserCategoriesRequest request, CancellationToken cancellationToken)
    {
        var result = await _service.UpdateAssignedCategoriesAsync(id, request.CategoryIds, cancellationToken, CurrentUserId);
        return result == UserManagementResult.Updated ? NoContent() : NotFound();
    }

    [HttpPut("{id:int}/subcategories")]
    public async Task<IActionResult> UpdateSubCategories(int id, UpdateUserSubCategoriesRequest request, CancellationToken cancellationToken)
    {
        var result = await _service.UpdateAssignedSubCategoriesAsync(id, request.SubCategoryIds, cancellationToken, CurrentUserId);
        return result == UserManagementResult.Updated ? NoContent() : NotFound();
    }

    [HttpPatch("{id:int}/manager")]
    public async Task<IActionResult> UpdateReportingManager(int id, UpdateUserManagerRequest request, CancellationToken cancellationToken)
    {
        var result = await _service.UpdateReportingManagerAsync(id, request.ReportingManagerId, cancellationToken, CurrentUserId);
        return result == UserManagementResult.Updated ? NoContent() : NotFound();
    }

    private int CurrentUserId => int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : 0;
}
