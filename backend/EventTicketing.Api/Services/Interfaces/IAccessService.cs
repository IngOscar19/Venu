using EventTicketing.Api.DTOs.Access;

namespace EventTicketing.Api.Services.Interfaces;

public interface IAccessService
{
    Task<TicketValidationResultDto> ValidateAndCheckInAsync(
        ValidateTicketDto dto,
        Guid? organizerId = null,
        bool isAdmin = false,
        Guid? assignedEventId = null,
        Guid? operatorUserId = null);
}
