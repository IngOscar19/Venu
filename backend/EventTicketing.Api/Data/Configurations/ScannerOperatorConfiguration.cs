using EventTicketing.Api.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EventTicketing.Api.Data.Configurations;

public class ScannerOperatorConfiguration : IEntityTypeConfiguration<ScannerOperator>
{
    public void Configure(EntityTypeBuilder<ScannerOperator> builder)
    {
        builder.ToTable("scanner_operators");

        builder.HasKey(o => o.Id);

        builder.Property(o => o.AccountType)
            .HasConversion<string>()
            .IsRequired()
            .HasMaxLength(20);

        builder.Property(o => o.CreatedAt)
            .HasDefaultValueSql("now()");

        builder.Property(o => o.UpdatedAt)
            .HasDefaultValueSql("now()");

        builder.HasOne(o => o.User)
            .WithOne()
            .HasForeignKey<ScannerOperator>(o => o.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(o => o.UserId)
            .IsUnique();

        builder.HasOne(o => o.Organizer)
            .WithMany()
            .HasForeignKey(o => o.OrganizerId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(o => o.Event)
            .WithMany()
            .HasForeignKey(o => o.EventId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(o => o.Request)
            .WithMany(r => r.Operators)
            .HasForeignKey(o => o.RequestId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasIndex(o => new { o.OrganizerId, o.EventId });
    }
}
