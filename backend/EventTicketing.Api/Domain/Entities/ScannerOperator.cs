using EventTicketing.Api.Domain.Enums;

namespace EventTicketing.Api.Domain.Entities;

public class ScannerOperator
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public Guid OrganizerId { get; set; }
    public Guid EventId { get; set; }
    public Guid? RequestId { get; set; }

    public ScannerAccountType AccountType { get; set; } = ScannerAccountType.TEMPORARY;
    public DateTime? ExpiresAt { get; set; }

    public Guid? CreatedByAdminId { get; set; }
    public DateTime? DeactivatedAt { get; set; }
    public Guid? DeactivatedByUserId { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    // Navigation properties
    public User User { get; set; } = null!;
    public Organizer Organizer { get; set; } = null!;
    public Event Event { get; set; } = null!;
    public ScannerAccessRequest? Request { get; set; }
}
