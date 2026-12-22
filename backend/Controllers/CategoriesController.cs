using HelpDeskSystem.Contracts;
using HelpDeskSystem.Models;
using HelpDeskSystem.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace HelpDeskSystem.Controllers;

[ApiController]
[Route("api/categories")]
[Authorize]
public sealed class CategoriesController(CatalogService service) : ControllerBase
{
    [HttpGet]
    public Task<object> List(CancellationToken ct) =>
        service.ListCategoriesAsync(IsAdmin, ct);

    [HttpGet("{id:int}")]
    public Task<object> Get(int id, CancellationToken ct) =>
        service.GetCategoryAsync(id, IsAdmin, ct);

    [HttpPost]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Create(CategoryWriteRequest request, CancellationToken ct) =>
        StatusCode(StatusCodes.Status201Created, await service.SaveCategoryAsync(null, request, ct));

    [HttpPut("{id:int}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Update(int id, CategoryWriteRequest request, CancellationToken ct) =>
        Ok(await service.SaveCategoryAsync(id, request, ct));

    [HttpPatch("{id:int}/active")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Active(int id, ActiveRequest request, CancellationToken ct)
    {
        await service.SetCategoryActiveAsync(id, request.IsActive, ct);
        return NoContent();
    }

    [HttpGet("{categoryId:int}/subcategories")]
    public Task<object> Subcategories(int categoryId, CancellationToken ct) =>
        service.ListSubcategoriesAsync(categoryId, IsAdmin, ct);

    [HttpPost("{categoryId:int}/subcategories")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> CreateSubcategory(
        int categoryId,
        SubCategoryWriteRequest request,
        CancellationToken ct) =>
        StatusCode(StatusCodes.Status201Created, await service.SaveSubcategoryAsync(categoryId, null, request, ct));

    private bool IsAdmin => User.IsInRole(Roles.Admin);
}
