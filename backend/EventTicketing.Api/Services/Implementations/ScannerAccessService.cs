using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using EventTicketing.Api.Common.Exceptions;
using EventTicketing.Api.Data;
using EventTicketing.Api.Domain.Entities;
using EventTicketing.Api.Domain.Enums;
using EventTicketing.Api.DTOs.Scanner;
using EventTicketing.Api.Services.Interfaces;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace EventTicketing.Api.Services.Implementations;

public class ScannerAccessService : IScannerAccessService
{
    private readonly ApplicationDbContext _context;
    private readonly IAuditService _audit;
    private readonly IHttpContextAccessor _httpContextAccessor;

    private static readonly JsonSerializerOptions JsonOpts = new(JsonSerializerDefaults.Web);
    private const int MaxAccountsPerRequest = 30;
    private const string PasswordAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%";

    public ScannerAccessService(
        ApplicationDbContext context,
        IAuditService audit,
        IHttpContextAccessor httpContextAccessor)
    {
        _context = context;
        _audit = audit;
        _httpContextAccessor = httpContextAccessor;
    }

    public async Task<ScannerRequestDto> CreateRequestAsync(
        Guid organizerId,
        Guid requestedByUserId,
        CreateScannerRequestDto dto)
    {
        var ev = await _context.Events
            .Include(e => e.Organizer)
                .ThenInclude(o => o.User)
            .FirstOrDefaultAsync(e => e.Id == dto.EventId && e.OrganizerId == organizerId)
            ?? throw new NotFoundException("Evento no encontrado o no pertenece a tu organización.");

        if (ev.Status == EventStatus.CANCELLED || ev.Status == EventStatus.FINISHED)
        {
            throw new ValidationException("No puedes solicitar cuentas de Venu Scanner para un evento cancelado o finalizado.");
        }

        int requestedCount;
        string? labelPrefix = null;
        string? requestedOperatorsJson = null;

        if (dto.AccountType == ScannerAccountType.FIXED)
        {
            var items = dto.Operators ?? new List<RequestedOperatorItemDto>();
            if (items.Count == 0)
                throw new ValidationException("Debes agregar al menos una persona con su correo electrónico para cuentas fijas.");

            if (items.Count > MaxAccountsPerRequest)
                throw new ValidationException($"Puedes solicitar máximo {MaxAccountsPerRequest} cuentas por solicitud.");

            var normalized = new List<RequestedOperatorItemDto>();
            var seenEmails = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

            foreach (var item in items)
            {
                var firstName = (item.FirstName ?? string.Empty).Trim();
                var lastName = (item.LastName ?? string.Empty).Trim();
                var email = (item.Email ?? string.Empty).Trim().ToLowerInvariant();

                if (string.IsNullOrWhiteSpace(firstName) || string.IsNullOrWhiteSpace(lastName))
                    throw new ValidationException("Cada operador debe tener nombre y apellido.");

                if (string.IsNullOrWhiteSpace(email) || !email.Contains('@') || !email.Contains('.'))
                    throw new ValidationException($"El correo electrónico '{item.Email}' no es válido.");

                if (!seenEmails.Add(email))
                    throw new ValidationException($"El correo '{email}' está duplicado en tu solicitud.");

                normalized.Add(new RequestedOperatorItemDto(firstName, lastName, email));
            }

            var existingEmails = await _context.Users
                .Where(u => seenEmails.Contains(u.Email.ToLower()))
                .Select(u => u.Email.ToLower())
                .ToListAsync();

            if (existingEmails.Count > 0)
            {
                throw new ValidationException(
                    $"Los siguientes correos ya tienen una cuenta registrada en Venú: {string.Join(", ", existingEmails)}. Usa correos nuevos o solicita cuentas temporales.");
            }

            requestedCount = normalized.Count;
            requestedOperatorsJson = JsonSerializer.Serialize(normalized, JsonOpts);
        }
        else
        {
            requestedCount = dto.RequestedCount ?? 0;
            if (requestedCount < 1 || requestedCount > MaxAccountsPerRequest)
                throw new ValidationException($"La cantidad de cuentas temporales debe estar entre 1 y {MaxAccountsPerRequest}.");

            labelPrefix = string.IsNullOrWhiteSpace(dto.LabelPrefix)
                ? "Puerta"
                : dto.LabelPrefix.Trim();

            if (labelPrefix.Length > 40)
                labelPrefix = labelPrefix[..40];
        }

        var notes = string.IsNullOrWhiteSpace(dto.Notes) ? null : dto.Notes.Trim();
        if (notes != null && notes.Length > 500)
            notes = notes[..500];

        var request = new ScannerAccessRequest
        {
            Id = Guid.NewGuid(),
            OrganizerId = organizerId,
            EventId = ev.Id,
            RequestedByUserId = requestedByUserId,
            AccountType = dto.AccountType,
            RequestedCount = requestedCount,
            LabelPrefix = labelPrefix,
            RequestedOperatorsJson = requestedOperatorsJson,
            Notes = notes,
            Status = ScannerRequestStatus.PENDING,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        _context.ScannerAccessRequests.Add(request);
        await _context.SaveChangesAsync();

        await _audit.LogAsync(
            action: AuditActions.ScannerRequestSubmitted,
            entityType: "ScannerAccessRequest",
            entityId: request.Id,
            userId: requestedByUserId,
            details: $"Solicitud {request.AccountType} ({request.RequestedCount} cuenta(s)) para evento '{ev.Name}'",
            httpContext: _httpContextAccessor.HttpContext);

        request.Event = ev;
        request.Organizer = ev.Organizer;

        return MapRequest(request, 0);
    }

    public async Task<List<ScannerRequestDto>> GetOrganizerRequestsAsync(Guid organizerId)
    {
        var requests = await _context.ScannerAccessRequests
            .AsNoTracking()
            .Include(r => r.Event)
            .Include(r => r.Organizer)
                .ThenInclude(o => o.User)
            .Include(r => r.Operators)
            .Where(r => r.OrganizerId == organizerId)
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync();

        return requests.Select(r => MapRequest(r, r.Operators.Count)).ToList();
    }

    public async Task<List<ScannerOperatorDto>> GetOrganizerOperatorsAsync(Guid organizerId)
    {
        var now = DateTime.UtcNow;
        var operators = await _context.ScannerOperators
            .AsNoTracking()
            .Include(o => o.User)
            .Include(o => o.Organizer)
            .Include(o => o.Event)
            .Where(o => o.OrganizerId == organizerId)
            .OrderByDescending(o => o.CreatedAt)
            .ToListAsync();

        return operators.Select(o => MapOperator(o, now)).ToList();
    }

    public async Task DeactivateOrganizerOperatorAsync(Guid organizerId, Guid operatorId, Guid actingUserId)
    {
        var op = await _context.ScannerOperators
            .Include(o => o.User)
            .FirstOrDefaultAsync(o => o.Id == operatorId && o.OrganizerId == organizerId)
            ?? throw new NotFoundException("Cuenta de operador no encontrada.");

        if (!op.User.IsActive)
            throw new ValidationException("Esta cuenta ya se encuentra desactivada.");

        op.User.IsActive = false;
        op.User.UpdatedAt = DateTime.UtcNow;
        op.DeactivatedAt = DateTime.UtcNow;
        op.DeactivatedByUserId = actingUserId;
        op.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        await _audit.LogAsync(
            action: AuditActions.ScannerOperatorDeactivated,
            entityType: "ScannerOperator",
            entityId: op.Id,
            userId: actingUserId,
            details: $"Operador {op.User.Email} desactivado por el organizador.",
            httpContext: _httpContextAccessor.HttpContext);
    }

    public async Task<List<ScannerRequestDto>> GetAdminRequestsAsync(ScannerRequestStatus? status, string? search)
    {
        var query = _context.ScannerAccessRequests
            .AsNoTracking()
            .Include(r => r.Event)
            .Include(r => r.Organizer)
                .ThenInclude(o => o.User)
            .Include(r => r.Operators)
            .AsQueryable();

        if (status.HasValue)
            query = query.Where(r => r.Status == status.Value);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim().ToLower();
            query = query.Where(r =>
                r.Organizer.Name.ToLower().Contains(s) ||
                r.Organizer.User.Email.ToLower().Contains(s) ||
                r.Event.Name.ToLower().Contains(s));
        }

        var requests = await query
            .OrderBy(r => r.Status == ScannerRequestStatus.PENDING ? 0 : 1)
            .ThenByDescending(r => r.CreatedAt)
            .ToListAsync();

        return requests.Select(r => MapRequest(r, r.Operators.Count)).ToList();
    }

    public async Task<ApproveScannerRequestResultDto> ApproveRequestAsync(
        Guid requestId,
        Guid adminUserId,
        ApproveScannerRequestDto dto)
    {
        var request = await _context.ScannerAccessRequests
            .Include(r => r.Event)
            .Include(r => r.Organizer)
                .ThenInclude(o => o.User)
            .FirstOrDefaultAsync(r => r.Id == requestId)
            ?? throw new NotFoundException("Solicitud no encontrada.");

        if (request.Status != ScannerRequestStatus.PENDING)
            throw new ValidationException("Esta solicitud ya fue procesada anteriormente.");

        var createdCredentials = new List<GeneratedScannerCredentialDto>();
        var now = DateTime.UtcNow;

        if (request.AccountType == ScannerAccountType.FIXED)
        {
            var requestedOps = ParseRequestedOperators(request.RequestedOperatorsJson);
            if (requestedOps.Count == 0)
                throw new ValidationException("La solicitud no contiene operadores válidos.");

            var emails = requestedOps.Select(o => o.Email.Trim().ToLowerInvariant()).ToList();
            var existingEmails = await _context.Users
                .Where(u => emails.Contains(u.Email.ToLower()))
                .Select(u => u.Email.ToLower())
                .ToListAsync();

            if (existingEmails.Count > 0)
            {
                throw new ValidationException(
                    $"No se puede aprobar porque estos correos ya existen en el sistema: {string.Join(", ", existingEmails)}.");
            }

            foreach (var item in requestedOps)
            {
                var plainPassword = GenerateSecurePassword(12);
                var email = item.Email.Trim().ToLowerInvariant();

                var user = new User
                {
                    Id = Guid.NewGuid(),
                    Email = email,
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword(plainPassword),
                    FirstName = item.FirstName.Trim(),
                    LastName = item.LastName.Trim(),
                    Role = "ACCESS_OPERATOR",
                    EmailVerified = true,
                    EmailVerifiedAt = now,
                    IsActive = true,
                    CreatedAt = now,
                    UpdatedAt = now
                };

                var scannerOp = new ScannerOperator
                {
                    Id = Guid.NewGuid(),
                    UserId = user.Id,
                    OrganizerId = request.OrganizerId,
                    EventId = request.EventId,
                    RequestId = request.Id,
                    AccountType = ScannerAccountType.FIXED,
                    ExpiresAt = null,
                    CreatedByAdminId = adminUserId,
                    CreatedAt = now,
                    UpdatedAt = now
                };

                _context.Users.Add(user);
                _context.ScannerOperators.Add(scannerOp);

                createdCredentials.Add(new GeneratedScannerCredentialDto(
                    scannerOp.Id,
                    user.Id,
                    user.FirstName,
                    user.LastName,
                    user.Email,
                    plainPassword,
                    ScannerAccountType.FIXED,
                    request.Event.Name,
                    request.Organizer.Name,
                    null
                ));
            }
        }
        else
        {
            var prefixDisplay = string.IsNullOrWhiteSpace(request.LabelPrefix) ? "Puerta" : request.LabelPrefix.Trim();
            var prefixSlug = Slugify(prefixDisplay, 16);
            var eventSlug = Slugify(string.IsNullOrWhiteSpace(request.Event.Slug) ? request.Event.Name : request.Event.Slug, 20);

            var defaultExpiry = DateTime.SpecifyKind(request.Event.EndDate.Date.Add(request.Event.EndTime), DateTimeKind.Utc)
                .AddHours(24);
            if (defaultExpiry < now.AddHours(12))
            {
                defaultExpiry = now.AddHours(24);
            }

            var expiresAt = dto.ExpiresAt.HasValue
                ? DateTime.SpecifyKind(dto.ExpiresAt.Value.ToUniversalTime(), DateTimeKind.Utc)
                : defaultExpiry;

            var lastNameEvent = request.Event.Name.Length > 100
                ? request.Event.Name[..100]
                : request.Event.Name;

            for (var i = 1; i <= request.RequestedCount; i++)
            {
                var plainPassword = GenerateSecurePassword(12);
                var uniqueSuffix = GenerateRandomToken(4);
                var email = $"{prefixSlug}-{i}.{eventSlug}-{uniqueSuffix}@scanner.venu.app";

                // Garantizar unicidad absoluta
                while (await _context.Users.AnyAsync(u => u.Email.ToLower() == email))
                {
                    uniqueSuffix = GenerateRandomToken(5);
                    email = $"{prefixSlug}-{i}.{eventSlug}-{uniqueSuffix}@scanner.venu.app";
                }

                var user = new User
                {
                    Id = Guid.NewGuid(),
                    Email = email,
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword(plainPassword),
                    FirstName = $"{prefixDisplay} {i}",
                    LastName = lastNameEvent,
                    Role = "ACCESS_OPERATOR",
                    EmailVerified = true,
                    EmailVerifiedAt = now,
                    IsActive = true,
                    CreatedAt = now,
                    UpdatedAt = now
                };

                var scannerOp = new ScannerOperator
                {
                    Id = Guid.NewGuid(),
                    UserId = user.Id,
                    OrganizerId = request.OrganizerId,
                    EventId = request.EventId,
                    RequestId = request.Id,
                    AccountType = ScannerAccountType.TEMPORARY,
                    ExpiresAt = expiresAt,
                    CreatedByAdminId = adminUserId,
                    CreatedAt = now,
                    UpdatedAt = now
                };

                _context.Users.Add(user);
                _context.ScannerOperators.Add(scannerOp);

                createdCredentials.Add(new GeneratedScannerCredentialDto(
                    scannerOp.Id,
                    user.Id,
                    user.FirstName,
                    user.LastName,
                    user.Email,
                    plainPassword,
                    ScannerAccountType.TEMPORARY,
                    request.Event.Name,
                    request.Organizer.Name,
                    expiresAt
                ));
            }
        }

        request.Status = ScannerRequestStatus.APPROVED;
        request.ReviewedByAdminId = adminUserId;
        request.ReviewNotes = string.IsNullOrWhiteSpace(dto.ReviewNotes) ? null : dto.ReviewNotes.Trim();
        request.ReviewedAt = now;
        request.UpdatedAt = now;

        await _context.SaveChangesAsync();

        await _audit.LogAsync(
            action: AuditActions.ScannerRequestApproved,
            entityType: "ScannerAccessRequest",
            entityId: request.Id,
            userId: adminUserId,
            details: $"Aprobada solicitud {request.AccountType}: {createdCredentials.Count} cuenta(s) creada(s) para evento '{request.Event.Name}'",
            httpContext: _httpContextAccessor.HttpContext);

        return new ApproveScannerRequestResultDto(
            request.Id,
            $"Se crearon {createdCredentials.Count} cuenta(s) de Venu Scanner correctamente.",
            request.Event.Name,
            request.Organizer.Name,
            request.AccountType,
            createdCredentials
        );
    }

    public async Task RejectRequestAsync(Guid requestId, Guid adminUserId, RejectScannerRequestDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Reason))
            throw new ValidationException("Debes indicar el motivo del rechazo.");

        var request = await _context.ScannerAccessRequests
            .FirstOrDefaultAsync(r => r.Id == requestId)
            ?? throw new NotFoundException("Solicitud no encontrada.");

        if (request.Status != ScannerRequestStatus.PENDING)
            throw new ValidationException("Esta solicitud ya fue procesada anteriormente.");

        request.Status = ScannerRequestStatus.REJECTED;
        request.RejectionReason = dto.Reason.Trim();
        request.ReviewedByAdminId = adminUserId;
        request.ReviewedAt = DateTime.UtcNow;
        request.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        await _audit.LogAsync(
            action: AuditActions.ScannerRequestRejected,
            entityType: "ScannerAccessRequest",
            entityId: request.Id,
            userId: adminUserId,
            details: $"Solicitud rechazada. Motivo: {request.RejectionReason}",
            httpContext: _httpContextAccessor.HttpContext);
    }

    public async Task<List<ScannerOperatorDto>> GetAdminOperatorsAsync(string? search, bool? isActive, Guid? eventId)
    {
        var query = _context.ScannerOperators
            .AsNoTracking()
            .Include(o => o.User)
            .Include(o => o.Organizer)
            .Include(o => o.Event)
            .AsQueryable();

        if (isActive.HasValue)
            query = query.Where(o => o.User.IsActive == isActive.Value);

        if (eventId.HasValue)
            query = query.Where(o => o.EventId == eventId.Value);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim().ToLower();
            query = query.Where(o =>
                o.User.Email.ToLower().Contains(s) ||
                o.User.FirstName.ToLower().Contains(s) ||
                o.User.LastName.ToLower().Contains(s) ||
                o.Organizer.Name.ToLower().Contains(s) ||
                o.Event.Name.ToLower().Contains(s));
        }

        var now = DateTime.UtcNow;
        var operators = await query
            .OrderByDescending(o => o.CreatedAt)
            .ToListAsync();

        return operators.Select(o => MapOperator(o, now)).ToList();
    }

    public async Task<ScannerOperatorDto> SetOperatorStatusAsync(Guid operatorId, Guid adminUserId, bool isActive)
    {
        var op = await _context.ScannerOperators
            .Include(o => o.User)
            .Include(o => o.Organizer)
            .Include(o => o.Event)
            .FirstOrDefaultAsync(o => o.Id == operatorId)
            ?? throw new NotFoundException("Cuenta de operador no encontrada.");

        op.User.IsActive = isActive;
        op.User.UpdatedAt = DateTime.UtcNow;
        op.UpdatedAt = DateTime.UtcNow;

        if (!isActive)
        {
            op.DeactivatedAt = DateTime.UtcNow;
            op.DeactivatedByUserId = adminUserId;
        }
        else
        {
            op.DeactivatedAt = null;
            op.DeactivatedByUserId = null;
        }

        await _context.SaveChangesAsync();

        await _audit.LogAsync(
            action: isActive ? AuditActions.ScannerOperatorActivated : AuditActions.ScannerOperatorDeactivated,
            entityType: "ScannerOperator",
            entityId: op.Id,
            userId: adminUserId,
            details: $"Operador {op.User.Email} {(isActive ? "reactivado" : "desactivado")} por Venú Admin.",
            httpContext: _httpContextAccessor.HttpContext);

        return MapOperator(op, DateTime.UtcNow);
    }

    public async Task<GeneratedScannerCredentialDto> ResetOperatorPasswordAsync(Guid operatorId, Guid adminUserId)
    {
        var op = await _context.ScannerOperators
            .Include(o => o.User)
            .Include(o => o.Organizer)
            .Include(o => o.Event)
            .FirstOrDefaultAsync(o => o.Id == operatorId)
            ?? throw new NotFoundException("Cuenta de operador no encontrada.");

        var plainPassword = GenerateSecurePassword(12);
        op.User.PasswordHash = BCrypt.Net.BCrypt.HashPassword(plainPassword);
        op.User.UpdatedAt = DateTime.UtcNow;
        op.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        await _audit.LogAsync(
            action: AuditActions.ScannerPasswordReset,
            entityType: "ScannerOperator",
            entityId: op.Id,
            userId: adminUserId,
            details: $"Contraseña regenerada para operador {op.User.Email} por Venú Admin.",
            httpContext: _httpContextAccessor.HttpContext);

        return new GeneratedScannerCredentialDto(
            op.Id,
            op.UserId,
            op.User.FirstName,
            op.User.LastName,
            op.User.Email,
            plainPassword,
            op.AccountType,
            op.Event.Name,
            op.Organizer.Name,
            op.ExpiresAt
        );
    }

    private static ScannerRequestDto MapRequest(ScannerAccessRequest r, int createdOperatorsCount)
    {
        return new ScannerRequestDto(
            r.Id,
            r.OrganizerId,
            r.Organizer?.Name ?? "Organizador",
            r.Organizer?.User?.Email ?? string.Empty,
            r.EventId,
            r.Event?.Name ?? "Evento",
            r.Event?.StartDate ?? DateTime.MinValue,
            r.Event?.EndDate ?? DateTime.MinValue,
            r.AccountType,
            r.RequestedCount,
            r.LabelPrefix,
            ParseRequestedOperators(r.RequestedOperatorsJson),
            r.Notes,
            r.Status,
            r.ReviewNotes,
            r.RejectionReason,
            r.ReviewedAt,
            r.CreatedAt,
            createdOperatorsCount
        );
    }

    private static ScannerOperatorDto MapOperator(ScannerOperator o, DateTime now)
    {
        var isExpired = o.ExpiresAt.HasValue && o.ExpiresAt.Value < now;
        return new ScannerOperatorDto(
            o.Id,
            o.UserId,
            o.User.FirstName,
            o.User.LastName,
            o.User.Email,
            o.OrganizerId,
            o.Organizer.Name,
            o.EventId,
            o.Event.Name,
            o.AccountType,
            o.User.IsActive,
            isExpired,
            o.ExpiresAt,
            o.DeactivatedAt,
            o.CreatedAt
        );
    }

    private static List<RequestedOperatorItemDto> ParseRequestedOperators(string? json)
    {
        if (string.IsNullOrWhiteSpace(json))
            return new List<RequestedOperatorItemDto>();

        try
        {
            return JsonSerializer.Deserialize<List<RequestedOperatorItemDto>>(json, JsonOpts)
                ?? new List<RequestedOperatorItemDto>();
        }
        catch
        {
            return new List<RequestedOperatorItemDto>();
        }
    }

    private static string GenerateSecurePassword(int length)
    {
        var bytes = RandomNumberGenerator.GetBytes(length);
        var sb = new StringBuilder(length);
        for (var i = 0; i < length; i++)
        {
            sb.Append(PasswordAlphabet[bytes[i] % PasswordAlphabet.Length]);
        }
        return sb.ToString();
    }

    private static string GenerateRandomToken(int length)
    {
        const string chars = "abcdefghjkmnpqrstuvwxyz23456789";
        var bytes = RandomNumberGenerator.GetBytes(length);
        var sb = new StringBuilder(length);
        for (var i = 0; i < length; i++)
        {
            sb.Append(chars[bytes[i] % chars.Length]);
        }
        return sb.ToString();
    }

    private static string Slugify(string input, int maxLength)
    {
        var normalized = input.Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder();
        foreach (var ch in normalized)
        {
            var cat = System.Globalization.CharUnicodeInfo.GetUnicodeCategory(ch);
            if (cat != System.Globalization.UnicodeCategory.NonSpacingMark)
                sb.Append(ch);
        }

        var clean = Regex.Replace(sb.ToString().ToLowerInvariant(), @"[^a-z0-9]+", "-").Trim('-');
        if (string.IsNullOrWhiteSpace(clean))
            clean = "evento";

        return clean.Length > maxLength ? clean[..maxLength].Trim('-') : clean;
    }
}
