using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using MercadoPago.Config;
using EventTicketing.Api.Application.Pagos;
using EventTicketing.Api.Common.Helpers;
using EventTicketing.Api.Domain.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EventTicketing.Api.Controllers;

[ApiController]
[Route("pagos")]
[Route("api/pagos")]
public class PagosController : ControllerBase
{
    private readonly IProcesadorPago _procesadorPago;
    private readonly ConfirmarPagoCommand _confirmarPago;
    private readonly AppDbContext _db;
    private readonly IConfiguration _config;
    private readonly ILogger<PagosController> _logger;

    public PagosController(
        IProcesadorPago procesadorPago,
        ConfirmarPagoCommand confirmarPago,
        AppDbContext db,
        IConfiguration config,
        ILogger<PagosController> logger)
    {
        _procesadorPago = procesadorPago;
        _confirmarPago = confirmarPago;
        _db = db;
        _config = config;
        _logger = logger;
    }

    [HttpPost("preferencia")]
    [Authorize]
    public async Task<IActionResult> CrearPreferencia([FromBody] CrearPreferenciaRequest req)
    {
        var usuarioId = User.GetUserId();
        if (usuarioId is null) return Unauthorized();

        var orden = await _db.Ordenes
            .Include(o => o.User)
            .Include(o => o.Detalles).ThenInclude(d => d.TipoBoleto)
            .FirstOrDefaultAsync(o => o.Id == req.OrdenId);

        // Solo el dueño de la orden puede iniciar su pago
        if (orden is null || orden.UsuarioId != usuarioId.Value) return NotFound();
        if (orden.Estado != EstadoOrden.Pendiente) return BadRequest("La orden ya no está pendiente de pago.");

        var checkoutUrl = await _procesadorPago.CrearPreferenciaAsync(orden);
        return Ok(new { checkoutUrl });
    }

    /// <summary>
    /// Confirmación directa iniciada por el cliente con el payment_id que devuelve Mercado Pago al redirigir.
    /// Resuelve el caso en que el webhook tarda o no llega: el backend consulta directo a Mercado Pago y acredita.
    /// </summary>
    [HttpPost("confirmar")]
    [Authorize]
    public async Task<IActionResult> Confirmar([FromBody] ConfirmarPagoRequest req)
    {
        var usuarioId = User.GetUserId();
        if (usuarioId is null) return Unauthorized();

        var orden = await _db.Ordenes.AsNoTracking().FirstOrDefaultAsync(o => o.Id == req.OrdenId);
        if (orden is null || (orden.UsuarioId != usuarioId.Value && !User.IsAdminUser()))
            return NotFound();

        if (orden.Estado == EstadoOrden.Pagada)
            return Ok(new { estado = "approved", mensaje = "La orden ya está pagada." });

        try
        {
            ResultadoPago? resultado = null;

            if (!string.IsNullOrWhiteSpace(req.PaymentId))
            {
                resultado = await _procesadorPago.ConsultarPagoAsync(req.PaymentId);
            }
            else
            {
                resultado = await BuscarPagoPorOrdenAsync(req.OrdenId);
            }

            if (resultado is null)
            {
                return Ok(new { estado = "pending", mensaje = "Aún no se registra el pago en Mercado Pago." });
            }

            if (resultado.OrdenId != req.OrdenId.ToString())
            {
                _logger.LogWarning("Pago {PaymentId} tiene ordenId {Ref} pero se esperaba {OrdenId}",
                    resultado.IdPagoExterno, resultado.OrdenId, req.OrdenId);
                return BadRequest(new { mensaje = "El pago no corresponde a esta orden." });
            }

            await _confirmarPago.EjecutarAsync(resultado);

            var ordenActualizada = await _db.Ordenes
                .AsNoTracking()
                .FirstOrDefaultAsync(o => o.Id == req.OrdenId);

            var pagada = ordenActualizada?.Estado == EstadoOrden.Pagada;
            return Ok(new
            {
                estado = pagada ? "approved" : (resultado.Estado ?? "pending"),
                ordenEstado = ordenActualizada?.Estado.ToString(),
                pagada = pagada
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error al confirmar pago {PaymentId} para orden {OrdenId}", req.PaymentId, req.OrdenId);
            return StatusCode(500, new
            {
                mensaje = "Error al consultar el pago con Mercado Pago.",
                detalle = ex.InnerException?.Message ?? ex.Message
            });
        }
    }

    private async Task<ResultadoPago?> BuscarPagoPorOrdenAsync(Guid ordenId)
    {
        var token = _config["MercadoPago:AccessToken"];
        if (string.IsNullOrWhiteSpace(token))
            token = Environment.GetEnvironmentVariable("MERCADOPAGO_ACCESS_TOKEN");
        if (string.IsNullOrWhiteSpace(token))
            token = Environment.GetEnvironmentVariable("MercadoPago__AccessToken");
        if (string.IsNullOrWhiteSpace(token))
            token = MercadoPagoConfig.AccessToken;

        if (string.IsNullOrWhiteSpace(token))
        {
            _logger.LogWarning("No se encontró token de Mercado Pago para buscar pagos de orden {OrdenId}", ordenId);
            return null;
        }

        try
        {
            using var client = new HttpClient();
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
            var url = $"https://api.mercadopago.com/v1/payments/search?sort=date_created&criteria=desc&external_reference={ordenId}&limit=1";

            var resp = await client.GetAsync(url);
            if (!resp.IsSuccessStatusCode)
            {
                var err = await resp.Content.ReadAsStringAsync();
                _logger.LogWarning("Búsqueda en MP falló ({Code}): {Error}", resp.StatusCode, err);
                return null;
            }

            var json = await resp.Content.ReadAsStringAsync();
            using var doc = JsonDocument.Parse(json);
            if (doc.RootElement.TryGetProperty("results", out var results) && results.GetArrayLength() > 0)
            {
                var p = results[0];
                var id = p.GetProperty("id").GetInt64().ToString();
                var status = p.GetProperty("status").GetString() ?? "pending";
                var extRef = p.TryGetProperty("external_reference", out var er) ? er.GetString() : ordenId.ToString();
                var monto = p.TryGetProperty("transaction_amount", out var ta) ? ta.GetDecimal() : (decimal?)null;
                var metodo = p.TryGetProperty("payment_method_id", out var pm) ? pm.GetString() : null;

                _logger.LogInformation("Pago encontrado en MP para orden {OrdenId}: id={PagoId}, status={Status}, monto={Monto}",
                    ordenId, id, status, monto);

                return new ResultadoPago(status, extRef ?? ordenId.ToString(), id, monto, metodo);
            }
            else
            {
                _logger.LogInformation("No se encontraron pagos en MP para external_reference={OrdenId}", ordenId);
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Error buscando pagos en Mercado Pago para orden {OrdenId}", ordenId);
        }

        return null;
    }

    /// <summary>
    /// Mercado Pago notifica en dos formatos: IPN (?topic=payment&amp;id=) y Webhooks (?type=payment&amp;data.id= con body JSON).
    /// </summary>
    [HttpPost("webhook")]
    [AllowAnonymous] // Mercado Pago llama este endpoint, no trae tu JWT
    public async Task<IActionResult> Webhook()
    {
        var tipo = Request.Query["type"].FirstOrDefault() ?? Request.Query["topic"].FirstOrDefault();
        var id = Request.Query["data.id"].FirstOrDefault() ?? Request.Query["id"].FirstOrDefault();

        if (string.IsNullOrEmpty(id) || string.IsNullOrEmpty(tipo))
        {
            try
            {
                using var doc = await JsonDocument.ParseAsync(Request.Body);
                var root = doc.RootElement;
                tipo ??= root.TryGetProperty("type", out var t) ? t.GetString() : null;
                if (string.IsNullOrEmpty(id) && root.TryGetProperty("data", out var data) && data.TryGetProperty("id", out var did))
                    id = did.ValueKind == JsonValueKind.Number ? did.GetInt64().ToString() : did.GetString();
            }
            catch (JsonException) { /* sin body válido */ }
        }

        if (tipo != "payment" || string.IsNullOrEmpty(id) || !long.TryParse(id, out _))
            return Ok();

        if (!FirmaValida(id))
        {
            _logger.LogWarning("Webhook de Mercado Pago con firma inválida (pago {Id}).", id);
            return Unauthorized();
        }

        try
        {
            // El estado y el monto siempre se consultan directo a Mercado Pago, nunca se confían del request
            var resultado = await _procesadorPago.ConsultarPagoAsync(id);
            await _confirmarPago.EjecutarAsync(resultado);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error procesando webhook de pago {Id}", id);
            return StatusCode(500); // MP reintentará
        }

        return Ok();
    }

    /// <summary>
    /// Página puente de retorno de Mercado Pago (BackUrls HTTPS).
    /// Confirma el pago contra Mercado Pago si vienen payment_id + external_reference,
    /// y redirige automáticamente al deep link miapp://pago-resultado de la app móvil.
    /// </summary>
    [HttpGet("/pago-resultado")]
    [HttpGet("resultado")]
    [AllowAnonymous]
    public async Task<IActionResult> RetornoPasarela(
        [FromQuery(Name = "status")] string? status,
        [FromQuery(Name = "collection_status")] string? collectionStatus,
        [FromQuery(Name = "estado")] string? estado,
        [FromQuery(Name = "payment_id")] string? paymentId,
        [FromQuery(Name = "collection_id")] string? collectionId,
        [FromQuery(Name = "external_reference")] string? externalReference)
    {
        var idPago = !string.IsNullOrWhiteSpace(paymentId) ? paymentId : collectionId;
        var estadoFinal = status ?? collectionStatus ?? estado ?? "pending";

        if (!string.IsNullOrWhiteSpace(idPago) && Guid.TryParse(externalReference, out var ordenId))
        {
            try
            {
                var orden = await _db.Ordenes.AsNoTracking().FirstOrDefaultAsync(o => o.Id == ordenId);
                if (orden is not null && orden.Estado == EstadoOrden.Pendiente)
                {
                    var resultado = await _procesadorPago.ConsultarPagoAsync(idPago);
                    if (resultado.OrdenId == ordenId.ToString())
                    {
                        await _confirmarPago.EjecutarAsync(resultado);
                        if (!string.IsNullOrWhiteSpace(resultado.Estado))
                        {
                            estadoFinal = resultado.Estado;
                        }
                    }
                }
                else if (orden?.Estado == EstadoOrden.Pagada)
                {
                    estadoFinal = "approved";
                }
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "No se pudo pre-confirmar el pago {PaymentId} en /pago-resultado", idPago);
            }
        }

        var qs = Request.QueryString.HasValue ? Request.QueryString.Value : $"?status={Uri.EscapeDataString(estadoFinal)}";
        var deepLink = $"miapp://pago-resultado{qs}";
        var esAprobado = string.Equals(estadoFinal, "approved", StringComparison.OrdinalIgnoreCase);

        var titulo = esAprobado ? "¡Pago completado con éxito!" : "Procesando resultado del pago";
        var mensaje = esAprobado
            ? "Tus boletos ya están listos. Te estamos regresando automáticamente a la aplicación Venú."
            : "Regresa a la aplicación Venú para consultar el estado actualizado de tu orden.";
        var badgeBg = esAprobado ? "rgba(16,185,129,0.15)" : "rgba(250,70,22,0.15)";
        var badgeColor = esAprobado ? "#10B981" : "#FA4616";
        var badgeText = esAprobado ? "PAGO APROBADO" : "VENÚ PAGOS";

        var html = $@"<!doctype html>
<html lang='es'>
<head>
  <meta charset='utf-8'>
  <meta name='viewport' content='width=device-width, initial-scale=1'>
  <title>Venú — Estado del pago</title>
  <style>
    body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; background: #0D1117; color: #F0F6FC; padding: 20px; box-sizing: border-box; }}
    .card {{ background: #161B22; border: 1px solid #30363D; border-radius: 20px; padding: 28px 24px; max-width: 400px; width: 100%; text-align: center; box-shadow: 0 12px 32px rgba(0,0,0,0.4); }}
    .badge {{ display: inline-block; background: {badgeBg}; color: {badgeColor}; border-radius: 999px; padding: 5px 12px; font-size: 11px; font-weight: 800; letter-spacing: 0.6px; margin-bottom: 14px; }}
    h1 {{ font-size: 21px; margin: 0 0 10px; line-height: 1.3; }}
    p {{ font-size: 14px; color: #8B949E; line-height: 1.55; margin: 0 0 24px; }}
    .btn {{ display: block; background: #FA4616; color: #FFFFFF; text-decoration: none; font-weight: 700; font-size: 15px; padding: 14px 18px; border-radius: 12px; }}
  </style>
  <script>
    window.onload = function() {{
      setTimeout(function() {{
        window.location.replace({JsonSerializer.Serialize(deepLink)});
      }}, 250);
    }};
  </script>
</head>
<body>
  <div class='card'>
    <span class='badge'>{badgeText}</span>
    <h1>{titulo}</h1>
    <p>{mensaje}</p>
    <a class='btn' href='{System.Net.WebUtility.HtmlEncode(deepLink)}'>Regresar a la app Venú</a>
  </div>
</body>
</html>";

        return Content(html, "text/html; charset=utf-8");
    }

    // ───────── Checkout SIMULADO (solo si Pagos:Simulado=true) ─────────

    private bool SimulacionActiva => _config.GetValue<bool>("Pagos:Simulado");

    [HttpGet("simulado/{ordenId:guid}/checkout")]
    [AllowAnonymous] // lo abre el WebView, que no lleva JWT
    public async Task<IActionResult> CheckoutSimulado(Guid ordenId)
    {
        if (!SimulacionActiva) return NotFound();

        var orden = await _db.Ordenes.AsNoTracking().FirstOrDefaultAsync(o => o.Id == ordenId);
        if (orden is null || orden.Estado != EstadoOrden.Pendiente)
            return Content(PaginaSimulada("Orden no disponible", "Esta orden ya no está pendiente de pago.", null), "text/html; charset=utf-8");

        var html = PaginaSimulada(
            "Pago de prueba",
            $"Total a pagar: <b>${orden.Total:0.00} MXN</b><br/>Entorno de pruebas: no se realiza ningún cobro real.",
            ordenId);
        return Content(html, "text/html; charset=utf-8");
    }

    [HttpGet("simulado/{ordenId:guid}/resultado")]
    [AllowAnonymous]
    public async Task<IActionResult> ResultadoSimulado(Guid ordenId, [FromQuery] string status)
    {
        if (!SimulacionActiva) return NotFound();

        var aprobado = status == "approved";
        var orden = await _db.Ordenes.AsNoTracking().FirstOrDefaultAsync(o => o.Id == ordenId);
        if (orden is null) return NotFound();

        await _confirmarPago.EjecutarAsync(new ResultadoPago(
            aprobado ? "approved" : "rejected",
            ordenId.ToString(),
            $"SIM-{ordenId}",
            orden.Total,
            "simulado"));

        return Redirect($"miapp://pago-resultado?status={(aprobado ? "approved" : "rejected")}");
    }

    private static string PaginaSimulada(string titulo, string detalle, Guid? ordenId)
    {
        var botones = ordenId is null ? "" : $@"
            <a class='btn ok' href='/api/pagos/simulado/{ordenId}/resultado?status=approved'>Pagar (simulado)</a>
            <a class='btn no' href='/api/pagos/simulado/{ordenId}/resultado?status=rejected'>Rechazar pago</a>";
        return $@"<!doctype html><html lang='es'><head><meta charset='utf-8'>
<meta name='viewport' content='width=device-width, initial-scale=1'>
<style>
body{{font-family:-apple-system,Segoe UI,Roboto,sans-serif;margin:0;padding:24px;background:#f5f5f5;color:#222}}
.card{{background:#fff;border-radius:12px;padding:24px;max-width:420px;margin:40px auto;box-shadow:0 2px 8px #0002;text-align:center}}
.tag{{display:inline-block;background:#fde68a;color:#92400e;border-radius:8px;padding:2px 10px;font-size:12px;font-weight:700}}
.btn{{display:block;margin-top:14px;padding:14px;border-radius:10px;text-decoration:none;font-weight:700;color:#fff}}
.ok{{background:#16a34a}}.no{{background:#6b7280}}
</style></head><body><div class='card'>
<span class='tag'>MODO PRUEBA</span><h2>{titulo}</h2><p>{detalle}</p>{botones}
</div></body></html>";
    }

    /// <summary>Valida x-signature (HMAC-SHA256) cuando MercadoPago:WebhookSecret está configurado.</summary>
    private bool FirmaValida(string dataId)
    {
        var secret = _config["MercadoPago:WebhookSecret"] ?? Environment.GetEnvironmentVariable("MERCADOPAGO_WEBHOOK_SECRET");
        if (string.IsNullOrWhiteSpace(secret))
        {
            _logger.LogWarning("MercadoPago:WebhookSecret no configurado: no se valida la firma del webhook.");
            return true;
        }

        var firma = Request.Headers["x-signature"].FirstOrDefault();
        var requestId = Request.Headers["x-request-id"].FirstOrDefault() ?? string.Empty;
        if (string.IsNullOrEmpty(firma)) return false;

        string? ts = null, v1 = null;
        foreach (var parte in firma.Split(','))
        {
            var kv = parte.Split('=', 2);
            if (kv.Length != 2) continue;
            if (kv[0].Trim() == "ts") ts = kv[1].Trim();
            else if (kv[0].Trim() == "v1") v1 = kv[1].Trim();
        }
        if (ts is null || v1 is null) return false;

        var manifiesto = $"id:{dataId.ToLowerInvariant()};request-id:{requestId};ts:{ts};";
        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(secret));
        var calculada = Convert.ToHexString(hmac.ComputeHash(Encoding.UTF8.GetBytes(manifiesto))).ToLowerInvariant();

        return CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(calculada), Encoding.UTF8.GetBytes(v1.ToLowerInvariant()));
    }
}

public record CrearPreferenciaRequest(Guid OrdenId);
public record ConfirmarPagoRequest(Guid OrdenId, string? PaymentId = null);
