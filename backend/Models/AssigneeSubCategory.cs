namespace HelpDeskSystem.Models;

public sealed class AssigneeSubCategory
{
    public int UserId { get; set; }
    public int SubCategoryId { get; set; }
    public User User { get; set; } = null!;
    public SubCategory SubCategory { get; set; } = null!;
}
