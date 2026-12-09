using System.Net;
using System.Security.Cryptography;
using EventTicketing.Api.Data;
using EventTicketing.Api.Domain.Entities;
using EventTicketing.Api.DTOs.Auth;
using EventTicketing.Api.Infrastructure.Email;
using EventTicketing.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace EventTicketing.Api.Controllers;

[ApiController]
[Route("api/auth")]
public class PasswordResetController : ControllerBase
{
    private const int DuracionCodigoMinutos = 3;
    private const int ExpiraEnSegundos = DuracionCodigoMinutos * 60; // 180 segundos
    private const int CooldownReenvioSegundos = 30;
    private const int MaxIntentos = 5;
    private const int DuracionResetTokenMinutos = 5;

    private readonly ApplicationDbContext _db;
    private readonly IEmailService _emailService;
    private readonly IAuditService _audit;
    private readonly ILogger<PasswordResetController> _logger;

    public PasswordResetController(
        ApplicationDbContext db,
        IEmailService emailService,
        IAuditService audit,
        ILogger<PasswordResetController> logger)
    {
        _db = db;
        _emailService = emailService;
        _audit = audit;
        _logger = logger;
    }

    /// <summary>
    /// Paso 1: Solicita un código de 6 dígitos (vigente 3 minutos) al correo registrado.
    /// </summary>
    [HttpPost("forgot-password")]
    [AllowAnonymous]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> ForgotPassword([FromBody] ForgotPasswordDto dto)
    {
        var email = (dto.Email ?? string.Empty).Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(email) || !email.Contains('@'))
        {
            return BadRequest(new { mensaje = "Ingresa un correo electrónico válido." });
        }

        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == email);
        if (user is null)
        {
            return NotFound(new { mensaje = "No encontramos una cuenta registrada con ese correo electrónico." });
        }

        if (!user.IsActive)
        {
            return BadRequest(new { mensaje = "Esta cuenta se encuentra desactivada. Contacta a soporte." });
        }

        var ultimoCodigo = await _db.PasswordResetCodes
            .Where(c => c.UserId == user.Id)
            .OrderByDescending(c => c.CreatedAt)
            .FirstOrDefaultAsync();

        if (ultimoCodigo != null && (DateTime.UtcNow - ultimoCodigo.CreatedAt).TotalSeconds < CooldownReenvioSegundos)
        {
            var segundosRestantes = CooldownReenvioSegundos - (int)(DateTime.UtcNow - ultimoCodigo.CreatedAt).TotalSeconds;
            return BadRequest(new { mensaje = $"Por favor espera {segundosRestantes} segundos antes de solicitar otro código." });
        }

        // Invalidar códigos previos no usados
        var previos = await _db.PasswordResetCodes
            .Where(c => c.UserId == user.Id && !c.IsUsed)
            .ToListAsync();
        foreach (var prev in previos)
        {
            prev.IsUsed = true;
        }

        var codigo = RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
        var ahora = DateTime.UtcNow;
        var expiraEn = ahora.AddMinutes(DuracionCodigoMinutos);

        var record = new PasswordResetCode
        {
            UserId = user.Id,
            Email = email,
            Code = codigo,
            Attempts = 0,
            IsVerified = false,
            IsUsed = false,
            CreatedAt = ahora,
            ExpiresAt = expiraEn
        };

        _db.PasswordResetCodes.Add(record);
        await _db.SaveChangesAsync();

        var html = GenerarPlantillaHtml(user.FirstName, codigo);
        var resultadoEnvio = await _emailService.EnviarCorreoAsync(
            user.Email,
            $"Tu código para restablecer tu contraseña es {codigo} | Venú",
            html);

        if (!resultadoEnvio.Exito && !resultadoEnvio.EsSimulado)
        {
            _logger.LogWarning("Error al enviar código de recuperación a {Email}: {Error}", user.Email, resultadoEnvio.Error);
            return StatusCode(502, new
            {
                mensaje = "No se pudo enviar el correo en este momento. Intenta nuevamente en unos segundos."
            });
        }

        return Ok(new
        {
            exito = true,
            mensaje = $"Enviamos un código de 6 dígitos a {user.Email}. Tienes 3 minutos para ingresarlo.",
            email = user.Email,
            expiraEnSegundos = ExpiraEnSegundos,
            cooldownSegundos = CooldownReenvioSegundos,
            expiresAt = expiraEn,
            esSimulado = resultadoEnvio.EsSimulado
        });
    }

    /// <summary>
    /// Paso 2: Verifica el código de 6 dígitos dentro de los 3 minutos y devuelve un resetToken de un solo uso.
    /// </summary>
    [HttpPost("verify-reset-code")]
    [AllowAnonymous]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> VerifyResetCode([FromBody] VerifyResetCodeDto dto)
    {
        var email = (dto.Email ?? string.Empty).Trim().ToLowerInvariant();
        var code = (dto.Code ?? string.Empty).Trim();

        if (string.IsNullOrWhiteSpace(email) || code.Length != 6)
        {
            return BadRequest(new { mensaje = "Ingresa el correo y el código de 6 dígitos." });
        }

        var record = await _db.PasswordResetCodes
            .Where(c => c.Email == email && !c.IsUsed)
            .OrderByDescending(c => c.CreatedAt)
            .FirstOrDefaultAsync();

        if (record is null)
        {
            return BadRequest(new { mensaje = "No hay un código activo para este correo. Solicita uno nuevo." });
        }

        if (DateTime.UtcNow > record.ExpiresAt)
        {
            record.IsUsed = true;
            await _db.SaveChangesAsync();
            return BadRequest(new { mensaje = "El código ha expirado (vigencia de 3 minutos). Solicita uno nuevo." });
        }

        if (record.Attempts >= MaxIntentos)
        {
            record.IsUsed = true;
            await _db.SaveChangesAsync();
            return BadRequest(new { mensaje = "Superaste el límite de intentos. Solicita un nuevo código." });
        }

        if (!string.Equals(record.Code, code, StringComparison.Ordinal))
        {
            record.Attempts++;
            if (record.Attempts >= MaxIntentos)
            {
                record.IsUsed = true;
            }
            await _db.SaveChangesAsync();

            var restantes = Math.Max(0, MaxIntentos - record.Attempts);
            return BadRequest(new
            {
                mensaje = restantes > 0
                    ? $"Código incorrecto. Te quedan {restantes} intento(s)."
                    : "Código incorrecto. Superaste el límite de intentos, solicita un código nuevo."
            });
        }

        var resetToken = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
        record.IsVerified = true;
        record.ResetToken = resetToken;
        record.ResetTokenExpiresAt = DateTime.UtcNow.AddMinutes(DuracionResetTokenMinutos);

        await _db.SaveChangesAsync();

        return Ok(new
        {
            exito = true,
            resetToken,
            mensaje = "Código verificado correctamente. Ahora puedes crear tu nueva contraseña."
        });
    }

    /// <summary>
    /// Paso 3: Cambia la contraseña usando el resetToken emitido tras verificar el código.
    /// </summary>
    [HttpPost("reset-password")]
    [AllowAnonymous]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordDto dto)
    {
        var email = (dto.Email ?? string.Empty).Trim().ToLowerInvariant();
        var resetToken = (dto.ResetToken ?? string.Empty).Trim();
        var newPassword = dto.NewPassword ?? string.Empty;

        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(resetToken))
        {
            return BadRequest(new { mensaje = "Solicitud de restablecimiento inválida." });
        }

        if (newPassword.Length < 6)
        {
            return BadRequest(new { mensaje = "La nueva contraseña debe tener al menos 6 caracteres." });
        }

        var record = await _db.PasswordResetCodes
            .Include(c => c.User)
            .FirstOrDefaultAsync(c =>
                c.Email == email &&
                c.ResetToken == resetToken &&
                c.IsVerified &&
                !c.IsUsed);

        if (record is null)
        {
            return BadRequest(new { mensaje = "La sesión de recuperación no es válida o ya fue utilizada. Solicita un nuevo código." });
        }

        if (!record.ResetTokenExpiresAt.HasValue || DateTime.UtcNow > record.ResetTokenExpiresAt.Value)
        {
            record.IsUsed = true;
            await _db.SaveChangesAsync();
            return BadRequest(new { mensaje = "El tiempo para cambiar la contraseña expiró. Solicita un nuevo código." });
        }

        if (BCrypt.Net.BCrypt.Verify(newPassword, record.User.PasswordHash))
        {
            return BadRequest(new { mensaje = "La nueva contraseña no puede ser igual a la actual." });
        }

        record.User.PasswordHash = BCrypt.Net.BCrypt.HashPassword(newPassword);
        record.User.UpdatedAt = DateTime.UtcNow;
        record.IsUsed = true;

        await _db.SaveChangesAsync();

        await _audit.LogAsync(
            action: AuditActions.UserPasswordChanged,
            entityType: "User",
            entityId: record.User.Id,
            userId: record.User.Id,
            details: "Contraseña restablecida mediante código de recuperación por correo.",
            httpContext: HttpContext);

        return Ok(new
        {
            exito = true,
            mensaje = "¡Contraseña actualizada correctamente! Ya puedes iniciar sesión con tu nueva contraseña."
        });
    }

    private static string GenerarPlantillaHtml(string nombre, string codigo)
    {
        var nombreSeguro = WebUtility.HtmlEncode(string.IsNullOrWhiteSpace(nombre) ? "usuario" : nombre);
        return $@"
<!DOCTYPE html>
<html lang='es'>
<body style='margin:0;padding:24px;background-color:#0D1117;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;color:#F0F6FC;'>
  <div style='max-width:520px;margin:0 auto;background:#161B22;border:1px solid #30363D;border-radius:16px;padding:28px;'>
    <h1 style='margin:0 0 8px;font-size:22px;color:#F0F6FC;'>Ven<span style='color:#FA4616;'>ú</span></h1>
    <p style='margin:0 0 18px;font-size:14px;color:#8B949E;'>Recuperación de contraseña</p>
    <p style='font-size:14px;line-height:1.6;color:#C9D1D9;'>Hola <strong>{nombreSeguro}</strong>,</p>
    <p style='font-size:14px;line-height:1.6;color:#C9D1D9;'>Recibimos una solicitud para cambiar la contraseña de tu cuenta en Venú. Ingresa el siguiente código en la aplicación:</p>
    <div style='margin:24px 0;padding:18px;background:#0D1117;border:1px solid #FA4616;border-radius:12px;text-align:center;'>
      <span style='font-size:32px;font-weight:800;letter-spacing:8px;font-family:monospace;color:#FA4616;'>{codigo}</span>
    </div>
    <p style='font-size:13px;color:#F5A894;text-align:center;margin:0 0 18px;'>⏱ Este código expira en <strong>3 minutos</strong>.</p>
    <p style='font-size:12px;line-height:1.5;color:#8B949E;margin:0;'>Si no solicitaste este cambio, puedes ignorar este correo. Tu contraseña actual seguirá intacta.</p>
  </div>
</body>
</html>";
    }
}
