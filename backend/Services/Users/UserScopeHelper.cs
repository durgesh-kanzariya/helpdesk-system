using System.Text.Json;
using HelpDeskSystem.Data;
using HelpDeskSystem.Models;
using Microsoft.EntityFrameworkCore;

namespace HelpDeskSystem.Services;

internal static class UserScopeHelper
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    internal static void AddAuditLog(HelpDeskDbContext db, int? actorUserId, int? targetUserId, string action, object? details)
    {
        if (!actorUserId.HasValue || actorUserId.Value <= 0) return;

        db.AdminAuditLogs.Add(new AdminAuditLog
        {
            ActorUserId = actorUserId.Value,
            TargetUserId = targetUserId,
            Action = action,
            DetailsJson = details is null ? null : JsonSerializer.Serialize(details, JsonOptions),
            OccurredAtUtc = DateTimeOffset.UtcNow
        });
    }

    internal static async Task<UserManagementResult> UpdateAssignedCategoriesAsync(
        HelpDeskDbContext db,
        int id,
        IReadOnlyList<int> categoryIds,
        int? actorUserId,
        CancellationToken ct)
    {
        var user = await db.Users.Include(u => u.AssignedCategories).FirstOrDefaultAsync(u => u.Id == id, ct);
        if (user is null) return UserManagementResult.NotFound;
        if (user.Role != Roles.Assignee)
            throw new ApiException(400, "Categories can only be assigned to users with the Assignee role.");

        var distinctIds = categoryIds.Distinct().ToList();
        if (distinctIds.Count > 0 && await db.Categories.CountAsync(c => distinctIds.Contains(c.Id), ct) != distinctIds.Count)
            throw new ApiException(400, "One or more selected categories do not exist.");

        var previousCategoryIds = user.AssignedCategories.Select(ac => ac.CategoryId).OrderBy(x => x).ToList();
        var newCategoryIds = distinctIds.OrderBy(x => x).ToList();
        if (previousCategoryIds.SequenceEqual(newCategoryIds)) return UserManagementResult.Updated;

        db.AssigneeCategories.RemoveRange(user.AssignedCategories);
        foreach (var categoryId in distinctIds)
            db.AssigneeCategories.Add(new AssigneeCategory { UserId = id, CategoryId = categoryId });

        AddAuditLog(db, actorUserId, id, "CategoriesUpdated", new { previousCategoryIds, newCategoryIds });
        await db.SaveChangesAsync(ct);
        return UserManagementResult.Updated;
    }

    internal static async Task<UserManagementResult> UpdateAssignedSubCategoriesAsync(
        HelpDeskDbContext db,
        int id,
        IReadOnlyList<int> subCategoryIds,
        int? actorUserId,
        CancellationToken ct)
    {
        var user = await db.Users.Include(u => u.AssignedSubCategories).FirstOrDefaultAsync(u => u.Id == id, ct);
        if (user is null) return UserManagementResult.NotFound;
        if (user.Role != Roles.Assignee)
            throw new ApiException(400, "Subcategories can only be assigned to users with the Assignee role.");

        var distinctIds = subCategoryIds.Distinct().ToList();
        if (distinctIds.Count > 0 && await db.SubCategories.CountAsync(sc => distinctIds.Contains(sc.Id), ct) != distinctIds.Count)
            throw new ApiException(400, "One or more selected subcategories do not exist.");

        var previousSubCategoryIds = user.AssignedSubCategories.Select(asc => asc.SubCategoryId).OrderBy(x => x).ToList();
        var newSubCategoryIds = distinctIds.OrderBy(x => x).ToList();
        if (previousSubCategoryIds.SequenceEqual(newSubCategoryIds)) return UserManagementResult.Updated;

        db.AssigneeSubCategories.RemoveRange(user.AssignedSubCategories);
        foreach (var subCategoryId in distinctIds)
            db.AssigneeSubCategories.Add(new AssigneeSubCategory { UserId = id, SubCategoryId = subCategoryId });

        AddAuditLog(db, actorUserId, id, "SubCategoriesUpdated", new { previousSubCategoryIds, newSubCategoryIds });
        await db.SaveChangesAsync(ct);
        return UserManagementResult.Updated;
    }

    internal static async Task<UserManagementResult> UpdateReportingManagerAsync(
        HelpDeskDbContext db,
        int id,
        int? managerId,
        int? actorUserId,
        CancellationToken ct)
    {
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == id, ct);
        if (user is null) return UserManagementResult.NotFound;

        if (managerId.HasValue)
        {
            if (managerId.Value == id) throw new ApiException(400, "A user cannot be their own reporting manager.");
            if (!await db.Users.AnyAsync(u => u.Id == managerId.Value && u.IsActive, ct))
                throw new ApiException(400, "The selected reporting manager does not exist or is inactive.");
        }

        var previousManagerId = user.ReportingManagerId;
        user.ReportingManagerId = managerId;
        AddAuditLog(db, actorUserId, id, "ReportingManagerUpdated", new { previousManagerId, newManagerId = managerId });
        await db.SaveChangesAsync(ct);
        return UserManagementResult.Updated;
    }
}
