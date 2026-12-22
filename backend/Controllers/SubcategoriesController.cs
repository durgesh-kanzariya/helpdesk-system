using HelpDeskSystem.Contracts;
using HelpDeskSystem.Models;
using HelpDeskSystem.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace HelpDeskSystem.Controllers;

[ApiController]
[Route("api/subcategories")]
[Authorize(Roles = Roles.Admin)]
public sealed class SubcategoriesController(CatalogService service) : ControllerBase
{
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, SubCategoryWriteRequest request, CancellationToken ct)
    {
        // Parent is immutable. Resolve it from the requested record's existing category through an admin-only lookup.
        var existing = await service.FindSubcategoryCategoryAsync(id, ct);
        return Ok(await service.SaveSubcategoryAsync(existing, id, request, ct));
    }

    [HttpPatch("{id:int}/active")]
    public async Task<IActionResult> Active(int id, ActiveRequest request, CancellationToken ct)
    {
        await service.SetSubcategoryActiveAsync(id, request.IsActive, ct);
        return NoContent();
    }

    [HttpPatch("{id:int}/default-priority")]
    public async Task<IActionResult> Priority(int id, DefaultPriorityRequest request, CancellationToken ct)
    {
        await service.SetDefaultPriorityAsync(id, request.DefaultPriority, ct);
        return NoContent();
    }
}
