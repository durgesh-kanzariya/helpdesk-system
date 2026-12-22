using HelpDeskSystem.Models;
using Microsoft.EntityFrameworkCore;

namespace HelpDeskSystem.Data;

public sealed class HelpDeskDbContext(DbContextOptions<HelpDeskDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<AssigneeCategory> AssigneeCategories => Set<AssigneeCategory>();
    public DbSet<AssigneeSubCategory> AssigneeSubCategories => Set<AssigneeSubCategory>();
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<SubCategory> SubCategories => Set<SubCategory>();
    public DbSet<Ticket> Tickets => Set<Ticket>();
    public DbSet<TicketHistory> TicketHistory => Set<TicketHistory>();
    public DbSet<TicketComment> TicketComments => Set<TicketComment>();
    public DbSet<TicketAttachment> TicketAttachments => Set<TicketAttachment>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<PasswordResetToken> PasswordResetTokens => Set<PasswordResetToken>();
    public DbSet<AdminAuditLog> AdminAuditLogs => Set<AdminAuditLog>();
    public DbSet<UserNotification> UserNotifications => Set<UserNotification>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<User>(e =>
        {
            e.HasIndex(x => x.NormalizedEmail).IsUnique();
            e.Property(x => x.Name).HasMaxLength(120).IsRequired();
            e.Property(x => x.Email).HasMaxLength(320).IsRequired();
            e.Property(x => x.NormalizedEmail).HasMaxLength(320).IsRequired();
            e.Property(x => x.PasswordHash).IsRequired();
            e.Property(x => x.Role).HasMaxLength(16).IsRequired();
            e.ToTable(t => t.HasCheckConstraint("CK_Users_Role", "\"Role\" IN ('Requester', 'Assignee', 'Admin')"));
            e.HasOne(x => x.ReportingManager).WithMany(x => x.DirectReports).HasForeignKey(x => x.ReportingManagerId).OnDelete(DeleteBehavior.Restrict);
        });
        modelBuilder.Entity<AssigneeCategory>(e =>
        {
            e.HasKey(x => new { x.UserId, x.CategoryId });
            e.HasOne(x => x.User).WithMany(x => x.AssignedCategories).HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Category).WithMany(x => x.Assignees).HasForeignKey(x => x.CategoryId).OnDelete(DeleteBehavior.Cascade);
        });
        modelBuilder.Entity<AssigneeSubCategory>(e =>
        {
            e.HasKey(x => new { x.UserId, x.SubCategoryId });
            e.HasOne(x => x.User).WithMany(x => x.AssignedSubCategories).HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.SubCategory).WithMany(x => x.Assignees).HasForeignKey(x => x.SubCategoryId).OnDelete(DeleteBehavior.Cascade);
        });
        modelBuilder.Entity<Category>(e =>
        {
            e.HasIndex(x => x.NormalizedName).IsUnique();
            e.Property(x => x.Name).HasMaxLength(120).IsRequired();
            e.Property(x => x.NormalizedName).HasMaxLength(120).IsRequired();
            e.Property(x => x.Description).HasMaxLength(1000);
            e.Property(x => x.FieldSchemaJson).HasColumnType("jsonb");
            e.Property(x => x.SlaHoursJson).HasColumnType("jsonb");
        });
        modelBuilder.Entity<SubCategory>(e =>
        {
            e.HasIndex(x => new { x.CategoryId, x.NormalizedName }).IsUnique();
            e.HasAlternateKey(x => new { x.CategoryId, x.Id });
            e.Property(x => x.Name).HasMaxLength(120).IsRequired();
            e.Property(x => x.NormalizedName).HasMaxLength(120).IsRequired();
            e.Property(x => x.Description).HasMaxLength(1000);
            e.Property(x => x.DefaultPriority).HasMaxLength(16).IsRequired();
            e.ToTable(t => t.HasCheckConstraint("CK_SubCategories_DefaultPriority", "\"DefaultPriority\" IN ('Critical', 'High', 'Medium', 'Low')"));
            e.HasOne(x => x.Category).WithMany(x => x.SubCategories).HasForeignKey(x => x.CategoryId).OnDelete(DeleteBehavior.Restrict);
        });
        modelBuilder.Entity<Ticket>(e =>
        {
            e.Property(x => x.ReferenceCode).HasMaxLength(32).IsRequired();
            e.HasIndex(x => x.ReferenceCode).IsUnique();
            e.Property(x => x.Title).HasMaxLength(200).IsRequired();
            e.Property(x => x.Description).HasMaxLength(10000).IsRequired();
            e.Property(x => x.Status).HasMaxLength(16).IsRequired();
            e.Property(x => x.Priority).HasMaxLength(16).IsRequired();
            e.Property(x => x.BlockingReason).HasMaxLength(32);
            e.Property(x => x.CustomFieldsJson).HasColumnType("jsonb");
            e.HasIndex(x => new { x.CreatedByUserId, x.CreatedAtUtc });
            e.HasIndex(x => new { x.AssignedUserId, x.CreatedAtUtc });
            e.HasIndex(x => new { x.Status, x.CreatedAtUtc });
            e.HasIndex(x => new { x.Priority, x.CreatedAtUtc });
            e.HasIndex(x => new { x.CategoryId, x.SubCategoryId });
            e.HasIndex(x => x.ArchivedAtUtc);
            e.ToTable(t =>
            {
                t.HasCheckConstraint("CK_Tickets_Status", "\"Status\" IN ('New', 'InProgress', 'Blocked', 'Resolved', 'Reopened')");
                t.HasCheckConstraint("CK_Tickets_Priority", "\"Priority\" IN ('Critical', 'High', 'Medium', 'Low')");
                t.HasCheckConstraint("CK_Tickets_BlockingReason", "\"BlockingReason\" IS NULL OR \"BlockingReason\" IN ('WaitingForApproval', 'WaitingForInformation', 'WaitingForThirdParty')");
                t.HasCheckConstraint("CK_Tickets_BlockedRequiresReason", "\"Status\" <> 'Blocked' OR \"BlockingReason\" IS NOT NULL");
                t.HasCheckConstraint("CK_Tickets_ArchiveMetadata", "(\"ArchivedAtUtc\" IS NULL AND \"ArchivedByUserId\" IS NULL) OR (\"ArchivedAtUtc\" IS NOT NULL AND \"ArchivedByUserId\" IS NOT NULL)");
            });
            e.HasOne(x => x.CreatedByUser).WithMany(x => x.CreatedTickets).HasForeignKey(x => x.CreatedByUserId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.AssignedUser).WithMany(x => x.AssignedTickets).HasForeignKey(x => x.AssignedUserId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.ArchivedByUser).WithMany().HasForeignKey(x => x.ArchivedByUserId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Category).WithMany(x => x.Tickets).HasForeignKey(x => x.CategoryId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.SubCategory).WithMany(x => x.Tickets).HasForeignKey(x => new { x.CategoryId, x.SubCategoryId }).HasPrincipalKey(x => new { x.CategoryId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        });
        modelBuilder.Entity<TicketHistory>(e =>
        {
            e.Property(x => x.EventType).HasMaxLength(40).IsRequired();
            e.Property(x => x.PreviousValue).HasColumnType("jsonb");
            e.Property(x => x.NewValue).HasColumnType("jsonb");
            e.Property(x => x.Reason).HasMaxLength(1000);
            e.HasIndex(x => new { x.TicketId, x.OccurredAtUtc, x.Id });
            e.HasIndex(x => new { x.ActorUserId, x.OccurredAtUtc });
            e.HasOne(x => x.Ticket).WithMany(x => x.History).HasForeignKey(x => x.TicketId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.ActorUser).WithMany(x => x.HistoryEntries).HasForeignKey(x => x.ActorUserId).OnDelete(DeleteBehavior.Restrict);
        });
        modelBuilder.Entity<TicketComment>(e =>
        {
            e.Property(x => x.Body).HasMaxLength(5000).IsRequired();
            e.HasIndex(x => new { x.TicketId, x.CreatedAtUtc, x.Id });
            e.HasOne(x => x.Ticket).WithMany(x => x.Comments).HasForeignKey(x => x.TicketId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.AuthorUser).WithMany().HasForeignKey(x => x.AuthorUserId).OnDelete(DeleteBehavior.Restrict);
        });
        modelBuilder.Entity<TicketAttachment>(e =>
        {
            e.Property(x => x.OriginalFileName).HasMaxLength(255).IsRequired();
            e.Property(x => x.StoredFileName).HasMaxLength(128).IsRequired();
            e.Property(x => x.ContentType).HasMaxLength(128).IsRequired();
            e.HasIndex(x => new { x.TicketId, x.UploadedAtUtc });
            e.HasOne(x => x.Ticket).WithMany(x => x.Attachments).HasForeignKey(x => x.TicketId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.UploadedByUser).WithMany().HasForeignKey(x => x.UploadedByUserId).OnDelete(DeleteBehavior.Restrict);
        });
        modelBuilder.Entity<RefreshToken>(e =>
        {
            e.Property(x => x.TokenHash).HasMaxLength(128).IsRequired();
            e.Property(x => x.ReplacedByTokenHash).HasMaxLength(128);
            e.HasIndex(x => x.TokenHash).IsUnique();
            e.HasIndex(x => new { x.UserId, x.ExpiresAtUtc });
            e.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        });
        modelBuilder.Entity<PasswordResetToken>(e =>
        {
            e.Property(x => x.TokenHash).HasMaxLength(128).IsRequired();
            e.HasIndex(x => x.TokenHash).IsUnique();
            e.HasIndex(x => new { x.UserId, x.ExpiresAtUtc });
            e.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        });
        modelBuilder.Entity<AdminAuditLog>(e =>
        {
            e.Property(x => x.Action).HasMaxLength(64).IsRequired();
            e.Property(x => x.DetailsJson).HasColumnType("jsonb");
            e.HasIndex(x => x.OccurredAtUtc);
            e.HasIndex(x => new { x.TargetUserId, x.OccurredAtUtc });
            e.HasOne(x => x.ActorUser).WithMany().HasForeignKey(x => x.ActorUserId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.TargetUser).WithMany().HasForeignKey(x => x.TargetUserId).OnDelete(DeleteBehavior.Restrict);
        });
        modelBuilder.Entity<UserNotification>(e =>
        {
            e.Property(x => x.Title).HasMaxLength(160).IsRequired();
            e.Property(x => x.Message).HasMaxLength(1000).IsRequired();
            e.Property(x => x.Type).HasMaxLength(32).IsRequired();
            e.HasIndex(x => new { x.UserId, x.IsRead, x.CreatedAtUtc });
            e.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Ticket).WithMany().HasForeignKey(x => x.TicketId).OnDelete(DeleteBehavior.Cascade);
        });
    }

    public override int SaveChanges()
    {
        ApplyTimestamps();
        return base.SaveChanges();
    }

    public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        ApplyTimestamps();
        return base.SaveChangesAsync(cancellationToken);
    }

    private void ApplyTimestamps()
    {
        var now = DateTimeOffset.UtcNow;
        foreach (var entry in ChangeTracker.Entries())
        {
            if (entry.State == EntityState.Added)
            {
                foreach (var name in new[] { "CreatedAtUtc", "OccurredAtUtc" })
                    if (entry.Metadata.FindProperty(name) is not null && (DateTimeOffset)entry.Property(name).CurrentValue! == default)
                        entry.Property(name).CurrentValue = now;
                if (entry.Metadata.FindProperty("UpdatedAtUtc") is not null) entry.Property("UpdatedAtUtc").CurrentValue = now;
            }
            else if (entry.State == EntityState.Modified && entry.Metadata.FindProperty("UpdatedAtUtc") is not null)
                entry.Property("UpdatedAtUtc").CurrentValue = now;
        }
    }
}
