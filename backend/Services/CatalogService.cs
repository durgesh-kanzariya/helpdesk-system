using System.Text.Json;
using HelpDeskSystem.Contracts;
using HelpDeskSystem.Data;
using HelpDeskSystem.Models;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace HelpDeskSystem.Services;

public sealed class CatalogService(HelpDeskDbContext db)
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task<int> FindSubcategoryCategoryAsync(int id, CancellationToken ct) =>
        await db.SubCategories.Where(s => s.Id == id).Select(s => (int?)s.CategoryId).FirstOrDefaultAsync(ct)
        ?? throw new ApiException(404, "Subcategory not found.");

    public async Task<object> ListCategoriesAsync(bool admin, CancellationToken ct)
    {
        var items = await db.Categories.AsNoTracking()
            .Where(c => admin || c.IsActive).OrderBy(c => c.Name)
            .ToListAsync(ct);
        return items.Select(ToCategoryResponse).ToList();
    }

    public async Task<object> GetCategoryAsync(int id, bool admin, CancellationToken ct)
    {
        var c = await db.Categories.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id && (admin || x.IsActive), ct);
        return c is null ? throw new ApiException(404, "Category not found.") : ToCategoryResponse(c);
    }

    public async Task<object> SaveCategoryAsync(int? id, CategoryWriteRequest request, CancellationToken ct)
    {
        var name = request.Name.Trim();
        if (name.Length == 0) throw new ApiException(400, "Category name is required.");
        var normalized = name.ToUpperInvariant();
        if (await db.Categories.AnyAsync(c => c.NormalizedName == normalized && c.Id != (id ?? 0), ct))
            throw new ApiException(409, "A category with this name already exists.");

        if (request.SlaHours is not null)
        {
            foreach (var (priority, hours) in request.SlaHours)
            {
                if (!Priorities.All.Contains(priority)) throw new ApiException(400, $"Invalid SLA priority '{priority}'.");
                if (hours is < 1 or > 24 * 365) throw new ApiException(400, "SLA hours must be between 1 and 8760.");
            }
        }

        var item = id.HasValue ? await db.Categories.FindAsync([id.Value], ct) : new Category();
        if (item is null) throw new ApiException(404, "Category not found.");
        item.Name = name;
        item.NormalizedName = normalized;
        item.Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim();
        item.SupportsScheduledVisit = request.SupportsScheduledVisit;
        item.FieldSchemaJson = request.FieldSchema is { Count: > 0 }
            ? JsonSerializer.Serialize(request.FieldSchema.Select(f => new CategoryFieldDefinition(f.Key.Trim(), f.Label.Trim(), f.Required)), JsonOptions)
            : null;
        item.SlaHoursJson = request.SlaHours is { Count: > 0 }
            ? JsonSerializer.Serialize(request.SlaHours, JsonOptions)
            : null;
        item.UpdatedAtUtc = DateTimeOffset.UtcNow;
        if (!id.HasValue) db.Categories.Add(item);
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation }) { throw new ApiException(409, "A category with this name already exists."); }
        return ToCategoryResponse(item);
    }

    public async Task SetCategoryActiveAsync(int id, bool active, CancellationToken ct)
    { var x = await db.Categories.FindAsync([id], ct) ?? throw new ApiException(404, "Category not found."); x.IsActive = active; x.UpdatedAtUtc = DateTimeOffset.UtcNow; await db.SaveChangesAsync(ct); }

    public async Task<object> ListSubcategoriesAsync(int categoryId, bool admin, CancellationToken ct)
    {
        if (!await db.Categories.AnyAsync(c => c.Id == categoryId && (admin || c.IsActive), ct)) throw new ApiException(404, "Category not found.");
        return await db.SubCategories.AsNoTracking().Where(s => s.CategoryId == categoryId && (admin || s.IsActive))
            .OrderBy(s => s.Name).Select(s => new { s.Id, s.CategoryId, s.Name, s.Description, s.DefaultPriority, s.IsActive, s.CreatedAtUtc, s.UpdatedAtUtc }).ToListAsync(ct);
    }

    public async Task<object> SaveSubcategoryAsync(int categoryId, int? id, SubCategoryWriteRequest request, CancellationToken ct)
    {
        _ = await db.Categories.FindAsync([categoryId], ct) ?? throw new ApiException(404, "Category not found.");
        var x = id.HasValue ? await db.SubCategories.FindAsync([id.Value], ct) : new SubCategory { CategoryId = categoryId };
        if (x is null) throw new ApiException(404, "Subcategory not found.");
        if (x.CategoryId != categoryId) throw new ApiException(400, "Subcategory cannot be moved to another category.");
        var priority = request.DefaultPriority ?? x.DefaultPriority ?? Priorities.Medium;
        if (!Priorities.All.Contains(priority)) throw new ApiException(400, "Invalid default priority.");
        x.Name = request.Name.Trim();
        x.NormalizedName = x.Name.ToUpperInvariant();
        x.Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim();
        x.DefaultPriority = priority;
        x.UpdatedAtUtc = DateTimeOffset.UtcNow;
        if (x.Name.Length == 0) throw new ApiException(400, "Subcategory name is required.");
        if (await db.SubCategories.AnyAsync(s => s.CategoryId == categoryId && s.NormalizedName == x.NormalizedName && s.Id != (id ?? 0), ct))
            throw new ApiException(409, "A subcategory with this name already exists in this category.");
        if (!id.HasValue) db.SubCategories.Add(x);
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation }) { throw new ApiException(409, "A subcategory with this name already exists in this category."); }
        return new { x.Id, x.CategoryId, x.Name, x.Description, x.DefaultPriority, x.IsActive, x.CreatedAtUtc, x.UpdatedAtUtc };
    }

    public async Task SetSubcategoryActiveAsync(int id, bool active, CancellationToken ct)
    { var x = await db.SubCategories.FindAsync([id], ct) ?? throw new ApiException(404, "Subcategory not found."); x.IsActive = active; x.UpdatedAtUtc = DateTimeOffset.UtcNow; await db.SaveChangesAsync(ct); }

    public async Task SetDefaultPriorityAsync(int id, string priority, CancellationToken ct)
    { if (!Priorities.All.Contains(priority)) throw new ApiException(400, "Invalid default priority."); var x = await db.SubCategories.FindAsync([id], ct) ?? throw new ApiException(404, "Subcategory not found."); x.DefaultPriority = priority; x.UpdatedAtUtc = DateTimeOffset.UtcNow; await db.SaveChangesAsync(ct); }

    private static object ToCategoryResponse(Category c) => new
    {
        c.Id,
        c.Name,
        c.Description,
        c.SupportsScheduledVisit,
        FieldSchema = string.IsNullOrWhiteSpace(c.FieldSchemaJson)
            ? Array.Empty<CategoryFieldDefinition>()
            : JsonSerializer.Deserialize<CategoryFieldDefinition[]>(c.FieldSchemaJson, JsonOptions) ?? [],
        SlaHours = string.IsNullOrWhiteSpace(c.SlaHoursJson)
            ? null
            : JsonSerializer.Deserialize<Dictionary<string, int>>(c.SlaHoursJson, JsonOptions),
        c.IsActive,
        c.CreatedAtUtc,
        c.UpdatedAtUtc
    };
}
