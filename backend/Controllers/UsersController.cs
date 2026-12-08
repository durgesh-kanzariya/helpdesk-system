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
    public async Task<ActionResult<HelpDeskSystem.Contracts.PageResponse<AdminUserResponse>>> GetAll(
        [FromQuery] int page = 1, [FromQuery] int pageSize = 25, CancellationToken cancellationToken = default)
    {
        if (page < 1 || pageSize is < 1 or > 100) throw new ApiException(400, "Page must be positive and pageSize must be between 1 and 100.");
        return Ok(await _service.GetAllAsync(page, pageSize, cancellationToken));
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
        var result = await _service.UpdateRoleAsync(id, request.Role, cancellationToken);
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
        var result = await _service.SetActiveAsync(id, request.IsActive!.Value, cancellationToken);
        return result switch
        {
            UserManagementResult.Updated => NoContent(),
            UserManagementResult.LastActiveAdmin => Conflict(new { message = "The last active Admin cannot be deactivated." }),
            _ => NotFound()
        };
    }

    [HttpPut("{id:int}/categories")]
    public async Task<IActionResult> UpdateCategories(int id, UpdateUserCategoriesRequest request, CancellationToken cancellationToken)
    {
        var result = await _service.UpdateAssignedCategoriesAsync(id, request.CategoryIds, cancellationToken);
        return result == UserManagementResult.Updated ? NoContent() : NotFound();
    }

    [HttpPatch("{id:int}/manager")]
    public async Task<IActionResult> UpdateReportingManager(int id, UpdateUserManagerRequest request, CancellationToken cancellationToken)
    {
        var result = await _service.UpdateReportingManagerAsync(id, request.ReportingManagerId, cancellationToken);
        return result == UserManagementResult.Updated ? NoContent() : NotFound();
    }
}
