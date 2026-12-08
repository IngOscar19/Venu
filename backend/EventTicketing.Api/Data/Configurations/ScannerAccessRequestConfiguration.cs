using EventTicketing.Api.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EventTicketing.Api.Data.Configurations;

public class ScannerAccessRequestConfiguration : IEntityTypeConfiguration<ScannerAccessRequest>
{
    public void Configure(EntityTypeBuilder<ScannerAccessRequest> builder)
    {
        builder.ToTable("scanner_access_requests");

        builder.HasKey(r => r.Id);

        builder.Property(r => r.AccountType)
            .HasConversion<string>()
            .IsRequired()
            .HasMaxLength(20);

        builder.Property(r => r.Status)
            .HasConversion<string>()
            .IsRequired()
            .HasMaxLength(20);

        builder.Property(r => r.RequestedCount)
            .IsRequired()
            .HasDefaultValue(1);

        builder.Property(r => r.LabelPrefix)
            .HasMaxLength(60);

        builder.Property(r => r.Notes)
            .HasMaxLength(500);

        builder.Property(r => r.ReviewNotes)
            .HasMaxLength(500);

        builder.Property(r => r.RejectionReason)
            .HasMaxLength(500);

        builder.Property(r => r.CreatedAt)
            .HasDefaultValueSql("now()");

        builder.Property(r => r.UpdatedAt)
            .HasDefaultValueSql("now()");

        builder.HasOne(r => r.Organizer)
            .WithMany()
            .HasForeignKey(r => r.OrganizerId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(r => r.Event)
            .WithMany()
            .HasForeignKey(r => r.EventId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(r => r.RequestedByUser)
            .WithMany()
            .HasForeignKey(r => r.RequestedByUserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(r => r.ReviewedByAdmin)
            .WithMany()
            .HasForeignKey(r => r.ReviewedByAdminId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasIndex(r => new { r.OrganizerId, r.Status });
        builder.HasIndex(r => r.EventId);
    }
}
