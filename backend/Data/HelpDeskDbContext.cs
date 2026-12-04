using HelpDeskSystem.Models;
using Microsoft.EntityFrameworkCore;

namespace HelpDeskSystem.Data;

public sealed class HelpDeskDbContext(DbContextOptions<HelpDeskDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<SubCategory> SubCategories => Set<SubCategory>();
    public DbSet<Ticket> Tickets => Set<Ticket>();
    public DbSet<TicketHistory> TicketHistory => Set<TicketHistory>();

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
            e.ToTable(t => t.HasCheckConstraint("CK_Users_Role", "\"Role\" IN ('Employee', 'Admin')"));
        });
        modelBuilder.Entity<Category>(e =>
        {
            e.HasIndex(x => x.NormalizedName).IsUnique();
            e.Property(x => x.Name).HasMaxLength(120).IsRequired();
            e.Property(x => x.NormalizedName).HasMaxLength(120).IsRequired();
        });
        modelBuilder.Entity<SubCategory>(e =>
        {
            e.HasIndex(x => new { x.CategoryId, x.NormalizedName }).IsUnique();
            e.HasAlternateKey(x => new { x.CategoryId, x.Id });
            e.Property(x => x.Name).HasMaxLength(120).IsRequired();
            e.Property(x => x.NormalizedName).HasMaxLength(120).IsRequired();
            e.Property(x => x.DefaultPriority).HasMaxLength(16).IsRequired();
            e.ToTable(t => t.HasCheckConstraint("CK_SubCategories_DefaultPriority", "\"DefaultPriority\" IN ('Critical', 'High', 'Medium', 'Low')"));
            e.HasOne(x => x.Category).WithMany(x => x.SubCategories).HasForeignKey(x => x.CategoryId).OnDelete(DeleteBehavior.Restrict);
        });
        modelBuilder.Entity<Ticket>(e =>
        {
            e.Property(x => x.Title).HasMaxLength(200).IsRequired();
            e.Property(x => x.Description).HasMaxLength(10000).IsRequired();
            e.Property(x => x.Status).HasMaxLength(16).IsRequired();
            e.Property(x => x.Priority).HasMaxLength(16).IsRequired();
            e.Property(x => x.BlockingReason).HasMaxLength(32);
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
        var now = DateTime.UtcNow;
        foreach (var entry in ChangeTracker.Entries())
        {
            if (entry.State == EntityState.Added)
            {
                foreach (var name in new[] { "CreatedAtUtc", "OccurredAtUtc" })
                    if (entry.Metadata.FindProperty(name) is not null && (DateTime)entry.Property(name).CurrentValue! == default)
                        entry.Property(name).CurrentValue = now;
                if (entry.Metadata.FindProperty("UpdatedAtUtc") is not null) entry.Property("UpdatedAtUtc").CurrentValue = now;
            }
            else if (entry.State == EntityState.Modified && entry.Metadata.FindProperty("UpdatedAtUtc") is not null)
                entry.Property("UpdatedAtUtc").CurrentValue = now;
        }
    }
}
