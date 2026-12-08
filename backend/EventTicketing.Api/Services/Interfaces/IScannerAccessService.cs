using EventTicketing.Api.Domain.Enums;
using EventTicketing.Api.DTOs.Scanner;

namespace EventTicketing.Api.Services.Interfaces;

public interface IScannerAccessService
{
    // Organizer operations
    Task<ScannerRequestDto> CreateRequestAsync(Guid organizerId, Guid requestedByUserId, CreateScannerRequestDto dto);
    Task<List<ScannerRequestDto>> GetOrganizerRequestsAsync(Guid organizerId);
    Task<List<ScannerOperatorDto>> GetOrganizerOperatorsAsync(Guid organizerId);
    Task DeactivateOrganizerOperatorAsync(Guid organizerId, Guid operatorId, Guid actingUserId);

    // Admin operations
    Task<List<ScannerRequestDto>> GetAdminRequestsAsync(ScannerRequestStatus? status, string? search);
    Task<ApproveScannerRequestResultDto> ApproveRequestAsync(Guid requestId, Guid adminUserId, ApproveScannerRequestDto dto);
    Task RejectRequestAsync(Guid requestId, Guid adminUserId, RejectScannerRequestDto dto);
    Task<List<ScannerOperatorDto>> GetAdminOperatorsAsync(string? search, bool? isActive, Guid? eventId);
    Task<ScannerOperatorDto> SetOperatorStatusAsync(Guid operatorId, Guid adminUserId, bool isActive);
    Task<GeneratedScannerCredentialDto> ResetOperatorPasswordAsync(Guid operatorId, Guid adminUserId);
}
