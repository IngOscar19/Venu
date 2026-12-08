using EventTicketing.Api.Domain.Enums;

namespace EventTicketing.Api.Domain.Entities;

public class ScannerAccessRequest
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid OrganizerId { get; set; }
    public Guid EventId { get; set; }
    public Guid RequestedByUserId { get; set; }

    public ScannerAccountType AccountType { get; set; } = ScannerAccountType.TEMPORARY;
    public int RequestedCount { get; set; } = 1;
    public string? LabelPrefix { get; set; }

    /// <summary>
    /// JSON con la lista de operadores solicitados cuando AccountType == FIXED.
    /// Formato: [{"firstName":"...","lastName":"...","email":"..."}]
    /// </summary>
    public string? RequestedOperatorsJson { get; set; }

    public string? Notes { get; set; }

    public ScannerRequestStatus Status { get; set; } = ScannerRequestStatus.PENDING;
    public Guid? ReviewedByAdminId { get; set; }
    public string? ReviewNotes { get; set; }
    public string? RejectionReason { get; set; }
    public DateTime? ReviewedAt { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    // Navigation properties
    public Organizer Organizer { get; set; } = null!;
    public Event Event { get; set; } = null!;
    public User RequestedByUser { get; set; } = null!;
    public User? ReviewedByAdmin { get; set; }
    public ICollection<ScannerOperator> Operators { get; set; } = new List<ScannerOperator>();
}
