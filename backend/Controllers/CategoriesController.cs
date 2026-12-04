using HelpDeskSystem.Contracts;
using HelpDeskSystem.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace HelpDeskSystem.Controllers;

[ApiController, Route("api/categories"), Authorize]
public sealed class CategoriesController(CatalogService service) : ControllerBase
{
    [HttpGet] public Task<object> List(CancellationToken ct) => service.ListCategoriesAsync(IsAdmin, ct);
    [HttpGet("{id:int}")] public Task<object> Get(int id, CancellationToken ct) => service.GetCategoryAsync(id, IsAdmin, ct);
    [HttpPost, Authorize(Roles = "Admin")] public async Task<IActionResult> Create(CategoryWriteRequest request, CancellationToken ct) =>
        StatusCode(201, await service.SaveCategoryAsync(null, request.Name, ct));
    [HttpPut("{id:int}"), Authorize(Roles = "Admin")] public async Task<IActionResult> Update(int id, CategoryWriteRequest request, CancellationToken ct) =>
        Ok(await service.SaveCategoryAsync(id, request.Name, ct));
    [HttpPatch("{id:int}/active"), Authorize(Roles = "Admin")] public async Task<IActionResult> Active(int id, ActiveRequest request, CancellationToken ct)
    { await service.SetCategoryActiveAsync(id, request.IsActive, ct); return NoContent(); }
    [HttpGet("{categoryId:int}/subcategories")] public Task<object> Subcategories(int categoryId, CancellationToken ct) => service.ListSubcategoriesAsync(categoryId, IsAdmin, ct);
    [HttpPost("{categoryId:int}/subcategories"), Authorize(Roles = "Admin")] public async Task<IActionResult> CreateSubcategory(int categoryId, SubCategoryWriteRequest request, CancellationToken ct) =>
        StatusCode(201, await service.SaveSubcategoryAsync(categoryId, null, request, ct));
    private bool IsAdmin => User.IsInRole("Admin");
}

[ApiController, Route("api/subcategories"), Authorize(Roles = "Admin")]
public sealed class SubcategoriesController(CatalogService service) : ControllerBase
{
    [HttpPut("{id:int}")] public async Task<IActionResult> Update(int id, SubCategoryWriteRequest request, CancellationToken ct)
    {
        // Parent is immutable. Resolve it from the requested record's existing category through an admin-only lookup.
        var existing = await service.FindSubcategoryCategoryAsync(id, ct);
        return Ok(await service.SaveSubcategoryAsync(existing, id, request, ct));
    }
    [HttpPatch("{id:int}/active")] public async Task<IActionResult> Active(int id, ActiveRequest request, CancellationToken ct)
    { await service.SetSubcategoryActiveAsync(id, request.IsActive, ct); return NoContent(); }
    [HttpPatch("{id:int}/default-priority")] public async Task<IActionResult> Priority(int id, DefaultPriorityRequest request, CancellationToken ct)
    { await service.SetDefaultPriorityAsync(id, request.DefaultPriority, ct); return NoContent(); }
}
