namespace HelpDeskSystem.Contracts;

public sealed record PageResponse<T>(IReadOnlyList<T> Items, int Page, int PageSize, int Total);

public sealed record ActiveRequest(bool IsActive);
