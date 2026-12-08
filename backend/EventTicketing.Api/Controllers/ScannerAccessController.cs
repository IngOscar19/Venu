using EventTicketing.Api.Common.Exceptions;
using EventTicketing.Api.Common.Helpers;
using EventTicketing.Api.Domain.Enums;
using EventTicketing.Api.DTOs.Scanner;
using EventTicketing.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EventTicketing.Api.Controllers;

[ApiController]
[Route("api/scanner-access")]
[Authorize]
public class ScannerAccessController : ControllerBase
{
    private readonly IScannerAccessService _scannerAccessService;

    public ScannerAccessController(IScannerAccessService scannerAccessService)
    {
        _scannerAccessService = scannerAccessService;
    }

    // ── Organizador ──────────────────────────────────────────────────

    [HttpPost("requests")]
    [Authorize(Roles = "ORGANIZER")]
    public async Task<ActionResult<ScannerRequestDto>> CreateRequest([FromBody] CreateScannerRequestDto dto)
    {
        var organizerId = User.GetOrganizerId()
            ?? throw new ValidationException("No se encontró el perfil de organizador en tu sesión.");
        var userId = User.GetUserId()
            ?? throw new UnauthorizedAccessException("Usuario no identificado.");

        var created = await _scannerAccessService.CreateRequestAsync(organizerId, userId, dto);
        return CreatedAtAction(nameof(GetMyRequests), new { id = created.Id }, created);
    }

    [HttpGet("requests/mine")]
    [Authorize(Roles = "ORGANIZER")]
    public async Task<ActionResult<List<ScannerRequestDto>>> GetMyRequests()
    {
        var organizerId = User.GetOrganizerId()
            ?? throw new ValidationException("No se encontró el perfil de organizador en tu sesión.");

        return Ok(await _scannerAccessService.GetOrganizerRequestsAsync(organizerId));
    }

    [HttpGet("operators/mine")]
    [Authorize(Roles = "ORGANIZER")]
    public async Task<ActionResult<List<ScannerOperatorDto>>> GetMyOperators()
    {
        var organizerId = User.GetOrganizerId()
            ?? throw new ValidationException("No se encontró el perfil de organizador en tu sesión.");

        return Ok(await _scannerAccessService.GetOrganizerOperatorsAsync(organizerId));
    }

    [HttpPost("operators/{id:guid}/deactivate")]
    [Authorize(Roles = "ORGANIZER")]
    public async Task<IActionResult> DeactivateMyOperator(Guid id)
    {
        var organizerId = User.GetOrganizerId()
            ?? throw new ValidationException("No se encontró el perfil de organizador en tu sesión.");
        var userId = User.GetUserId()
            ?? throw new UnauthorizedAccessException("Usuario no identificado.");

        await _scannerAccessService.DeactivateOrganizerOperatorAsync(organizerId, id, userId);
        return Ok(new { message = "Cuenta de Venu Scanner desactivada correctamente." });
    }

    // ── Venú Admin ───────────────────────────────────────────────────

    [HttpGet("admin/requests")]
    [Authorize(Roles = "ADMIN")]
    public async Task<ActionResult<List<ScannerRequestDto>>> GetAdminRequests(
        [FromQuery] ScannerRequestStatus? status,
        [FromQuery] string? search)
    {
        return Ok(await _scannerAccessService.GetAdminRequestsAsync(status, search));
    }

    [HttpPost("admin/requests/{id:guid}/approve")]
    [Authorize(Roles = "ADMIN")]
    public async Task<ActionResult<ApproveScannerRequestResultDto>> ApproveRequest(
        Guid id,
        [FromBody] ApproveScannerRequestDto dto)
    {
        var adminId = User.GetUserId()
            ?? throw new UnauthorizedAccessException("Administrador no identificado.");

        var result = await _scannerAccessService.ApproveRequestAsync(id, adminId, dto);
        return Ok(result);
    }

    [HttpPost("admin/requests/{id:guid}/reject")]
    [Authorize(Roles = "ADMIN")]
    public async Task<IActionResult> RejectRequest(
        Guid id,
        [FromBody] RejectScannerRequestDto dto)
    {
        var adminId = User.GetUserId()
            ?? throw new UnauthorizedAccessException("Administrador no identificado.");

        await _scannerAccessService.RejectRequestAsync(id, adminId, dto);
        return Ok(new { message = "Solicitud rechazada correctamente." });
    }

    [HttpGet("admin/operators")]
    [Authorize(Roles = "ADMIN")]
    public async Task<ActionResult<List<ScannerOperatorDto>>> GetAdminOperators(
        [FromQuery] string? search,
        [FromQuery] bool? isActive,
        [FromQuery] Guid? eventId)
    {
        return Ok(await _scannerAccessService.GetAdminOperatorsAsync(search, isActive, eventId));
    }

    [HttpPatch("admin/operators/{id:guid}/status")]
    [Authorize(Roles = "ADMIN")]
    public async Task<ActionResult<ScannerOperatorDto>> SetOperatorStatus(
        Guid id,
        [FromBody] ToggleScannerOperatorStatusDto dto)
    {
        var adminId = User.GetUserId()
            ?? throw new UnauthorizedAccessException("Administrador no identificado.");

        return Ok(await _scannerAccessService.SetOperatorStatusAsync(id, adminId, dto.IsActive));
    }

    [HttpPost("admin/operators/{id:guid}/reset-password")]
    [Authorize(Roles = "ADMIN")]
    public async Task<ActionResult<GeneratedScannerCredentialDto>> ResetOperatorPassword(Guid id)
    {
        var adminId = User.GetUserId()
            ?? throw new UnauthorizedAccessException("Administrador no identificado.");

        return Ok(await _scannerAccessService.ResetOperatorPasswordAsync(id, adminId));
    }
}
