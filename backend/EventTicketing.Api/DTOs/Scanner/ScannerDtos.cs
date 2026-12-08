using EventTicketing.Api.Domain.Enums;

namespace EventTicketing.Api.DTOs.Scanner;

public record RequestedOperatorItemDto(
    string FirstName,
    string LastName,
    string Email
);

public record CreateScannerRequestDto(
    Guid EventId,
    ScannerAccountType AccountType,
    int? RequestedCount,
    string? LabelPrefix,
    List<RequestedOperatorItemDto>? Operators,
    string? Notes
);

public record ScannerRequestDto(
    Guid Id,
    Guid OrganizerId,
    string OrganizerName,
    string OrganizerEmail,
    Guid EventId,
    string EventName,
    DateTime EventStartDate,
    DateTime EventEndDate,
    ScannerAccountType AccountType,
    int RequestedCount,
    string? LabelPrefix,
    List<RequestedOperatorItemDto> RequestedOperators,
    string? Notes,
    ScannerRequestStatus Status,
    string? ReviewNotes,
    string? RejectionReason,
    DateTime? ReviewedAt,
    DateTime CreatedAt,
    int CreatedOperatorsCount
);

public record ApproveScannerRequestDto(
    string? ReviewNotes,
    DateTime? ExpiresAt
);

public record RejectScannerRequestDto(
    string Reason
);

public record GeneratedScannerCredentialDto(
    Guid OperatorId,
    Guid UserId,
    string FirstName,
    string LastName,
    string Email,
    string TemporaryPassword,
    ScannerAccountType AccountType,
    string EventName,
    string OrganizerName,
    DateTime? ExpiresAt,
    string? RecipientEmail = null,
    bool EmailSent = false,
    bool EmailSimulated = false,
    string? EmailError = null
);

public record ApproveScannerRequestResultDto(
    Guid RequestId,
    string Message,
    string EventName,
    string OrganizerName,
    ScannerAccountType AccountType,
    List<GeneratedScannerCredentialDto> Credentials,
    string RecipientEmail,
    bool EmailSent,
    bool EmailSimulated,
    string? EmailError
);

public record ScannerOperatorDto(
    Guid Id,
    Guid UserId,
    string FirstName,
    string LastName,
    string Email,
    Guid OrganizerId,
    string OrganizerName,
    Guid EventId,
    string EventName,
    ScannerAccountType AccountType,
    bool IsActive,
    bool IsExpired,
    DateTime? ExpiresAt,
    DateTime? DeactivatedAt,
    DateTime CreatedAt
);

public record ToggleScannerOperatorStatusDto(
    bool IsActive
);
