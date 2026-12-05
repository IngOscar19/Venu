import 'dart:async';
import 'dart:io' show Platform;
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:screen_brightness/screen_brightness.dart';
import '../../../core/theme/broncos_theme.dart';
import '../../../models/boleto.dart';
import '../../../shared/utils/dynamic_qr_helper.dart';
import '../../../shared/utils/formatters.dart';
import '../../../shared/widgets/custom_button.dart';
import '../data/boletos_repository.dart';

class BoletoDetalleScreen extends StatefulWidget {
  final Boleto boleto;

  const BoletoDetalleScreen({
    super.key,
    required this.boleto,
  });

  @override
  State<BoletoDetalleScreen> createState() => _BoletoDetalleScreenState();
}

class _BoletoDetalleScreenState extends State<BoletoDetalleScreen> {
  final BoletosRepository _repository = BoletosRepository();

  late Boleto _boleto;
  Timer? _qrTimer;
  Timer? _syncTimer;
  String _dynamicPayload = '';
  double? _brilloOriginal;
  bool _isProcessingAction = false;

  @override
  void initState() {
    super.initState();
    _boleto = widget.boleto;
    _actualizarPayload();
    _iniciarTemporizadorQr();
    _iniciarSincronizacionEnVivo();
    if (_boleto.esValido) {
      _maximizarBrillo();
    }
  }

  void _actualizarPayload() {
    final payload = DynamicQrHelper.generarPayload(
      ticketCode: _boleto.codigoQr,
      seedHex: _boleto.qrSeed ?? '',
    );
    if (mounted) {
      if (_dynamicPayload != payload) {
        setState(() {
          _dynamicPayload = payload;
        });
      }
    } else {
      _dynamicPayload = payload;
    }
  }

  void _iniciarTemporizadorQr() {
    _qrTimer?.cancel();
    _dynamicPayload = DynamicQrHelper.generarPayload(
      ticketCode: _boleto.codigoQr,
      seedHex: _boleto.qrSeed ?? '',
    );
    _qrTimer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (_boleto.esValido) {
        _actualizarPayload();
      }
    });
  }

  /// Sincroniza el boleto cada 3 segundos para reflejar casi al instante cuando
  /// el escáner en puerta marca el boleto como USADO o cuando se aprueba un reembolso.
  void _iniciarSincronizacionEnVivo() {
    _syncTimer?.cancel();
    _refrescarEstadoSilencioso();
    _syncTimer = Timer.periodic(const Duration(seconds: 3), (_) {
      if (_boleto.esUsado || _boleto.fueReembolsado) {
        _syncTimer?.cancel();
        return;
      }
      _refrescarEstadoSilencioso();
    });
  }

  Future<void> _refrescarEstadoSilencioso() async {
    try {
      final actualizado = await _repository.getBoletoDetalle(_boleto.id);
      if (!mounted) return;

      final cambioImportante = actualizado.estado != _boleto.estado ||
          actualizado.eventStatus != _boleto.eventStatus ||
          actualizado.refundStatus != _boleto.refundStatus ||
          actualizado.eventStartDate != _boleto.eventStartDate;

      if (cambioImportante) {
        final eraValido = _boleto.esValido;
        setState(() {
          _boleto = actualizado;
        });
        _actualizarPayload();
        if (eraValido && !_boleto.esValido) {
          await _restaurarBrillo();
        }
      }
    } catch (_) {
      // Sin red: conserva el pase offline en memoria
    }
  }

  Future<void> _maximizarBrillo() async {
    if (kIsWeb || (!Platform.isAndroid && !Platform.isIOS)) return;
    try {
      _brilloOriginal = await ScreenBrightness().application;
      await ScreenBrightness().setApplicationScreenBrightness(1.0);
    } catch (_) {}
  }

  Future<void> _restaurarBrillo() async {
    if (kIsWeb || (!Platform.isAndroid && !Platform.isIOS)) return;
    try {
      if (_brilloOriginal != null) {
        await ScreenBrightness().setApplicationScreenBrightness(_brilloOriginal!);
      } else {
        await ScreenBrightness().resetApplicationScreenBrightness();
      }
    } catch (_) {}
  }

  @override
  void dispose() {
    _qrTimer?.cancel();
    _syncTimer?.cancel();
    _restaurarBrillo();
    super.dispose();
  }

  Future<void> _confirmarSolicitudReembolso() async {
    final motivoController = TextEditingController();
    final confirmar = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
        title: Text(
          'Solicitar reembolso',
          style: GoogleFonts.plusJakartaSans(fontWeight: FontWeight.w800, fontSize: 18),
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              _boleto.esEventoCancelado
                  ? 'El evento fue cancelado. Se registrará tu solicitud de devolución por ${Formatters.formatCurrency(_boleto.precio)} MXN.'
                  : 'Al solicitar el reembolso (${Formatters.formatCurrency(_boleto.precio)} MXN), este boleto dejará de estar habilitado para ingresar en la nueva fecha.',
              style: GoogleFonts.plusJakartaSans(
                fontSize: 13.5,
                color: BroncosColors.textSecondary,
                height: 1.45,
              ),
            ),
            const SizedBox(height: 14),
            TextField(
              controller: motivoController,
              maxLines: 2,
              decoration: InputDecoration(
                labelText: 'Motivo (opcional)',
                hintText: _boleto.esEventoCancelado
                    ? 'Evento cancelado'
                    : 'Ej. No puedo asistir en la nueva fecha',
                border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                isDense: true,
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Volver'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: BroncosColors.sunsetOrange,
              foregroundColor: Colors.white,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
            ),
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('Confirmar reembolso'),
          ),
        ],
      ),
    );

    final motivo = motivoController.text.trim();
    motivoController.dispose();

    if (confirmar != true || !mounted) return;

    setState(() => _isProcessingAction = true);
    try {
      final msg = await _repository.solicitarReembolso(
        _boleto.id,
        reason: motivo.isEmpty ? null : motivo,
      );
      await _refrescarEstadoSilencioso();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(msg),
            backgroundColor: BroncosColors.success,
            behavior: SnackBarBehavior.floating,
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(e.toString().replaceFirst('Exception: ', '')),
            backgroundColor: BroncosColors.error,
            behavior: SnackBarBehavior.floating,
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _isProcessingAction = false);
    }
  }

  Future<void> _confirmarMantenerBoleto() async {
    setState(() => _isProcessingAction = true);
    try {
      final msg = await _repository.mantenerBoleto(_boleto.id);
      await _refrescarEstadoSilencioso();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(msg),
            backgroundColor: BroncosColors.success,
            behavior: SnackBarBehavior.floating,
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(e.toString().replaceFirst('Exception: ', '')),
            backgroundColor: BroncosColors.error,
            behavior: SnackBarBehavior.floating,
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _isProcessingAction = false);
    }
  }

  void _volver() {
    final navigator = Navigator.of(context);
    if (navigator.canPop()) {
      navigator.pop(_boleto);
    } else {
      navigator.pushNamedAndRemoveUntil('/eventos', (route) => false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final bool esValido = _boleto.esValido;

    Color statusBg = BroncosColors.successContainer;
    Color statusTextColor = BroncosColors.successText;
    Color statusIconColor = BroncosColors.success;
    IconData statusIcon = Icons.check_circle_rounded;
    String statusLabel = 'Boleto válido y activo';

    if (_boleto.fueReembolsado) {
      statusBg = const Color(0xFFEFF6FF);
      statusTextColor = const Color(0xFF1D4ED8);
      statusIconColor = const Color(0xFF2563EB);
      statusIcon = Icons.currency_exchange_rounded;
      statusLabel = 'Boleto reembolsado';
    } else if (_boleto.tieneReembolsoPendiente) {
      statusBg = const Color(0xFFFEF3C7);
      statusTextColor = const Color(0xFFB45309);
      statusIconColor = const Color(0xFFD97706);
      statusIcon = Icons.hourglass_top_rounded;
      statusLabel = 'Reembolso en proceso';
    } else if (_boleto.esUsado) {
      statusBg = const Color(0xFFF1F5F9);
      statusTextColor = const Color(0xFF334155);
      statusIconColor = const Color(0xFF475569);
      statusIcon = Icons.verified_rounded;
      statusLabel = 'Boleto ya utilizado';
    } else if (_boleto.esEventoCancelado) {
      statusBg = BroncosColors.errorContainer;
      statusTextColor = BroncosColors.errorText;
      statusIconColor = BroncosColors.error;
      statusIcon = Icons.event_busy_rounded;
      statusLabel = 'Evento cancelado';
    } else if (!esValido) {
      statusBg = BroncosColors.errorContainer;
      statusTextColor = BroncosColors.errorText;
      statusIconColor = BroncosColors.error;
      statusIcon = Icons.cancel_rounded;
      statusLabel = _boleto.etiquetaEstado;
    }

    return Scaffold(
      backgroundColor: BroncosColors.background,
      appBar: AppBar(
        title: Text(
          'Pase digital',
          style: GoogleFonts.plusJakartaSans(
            fontSize: 17,
            fontWeight: FontWeight.w700,
            color: BroncosColors.textPrimary,
          ),
        ),
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_ios_new_rounded, size: 18),
          onPressed: _volver,
        ),
      ),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 480),
          child: SingleChildScrollView(
            padding: const EdgeInsets.symmetric(horizontal: 20.0, vertical: 20.0),
            child: Column(
              children: [
                // Banner de Evento Cancelado o Reprogramado (opciones de reembolso / mantener)
                if (!_boleto.esUsado &&
                    (_boleto.esEventoCancelado || _boleto.esEventoReprogramado)) ...[
                  _buildEventChangeActionCard(),
                  const SizedBox(height: 16),
                ],

                // Digital Ticket Pass Container
                Container(
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(22),
                    border: Border.all(color: BroncosColors.borderOutline),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withValues(alpha: 0.05),
                        blurRadius: 18,
                        offset: const Offset(0, 6),
                      ),
                    ],
                  ),
                  child: Column(
                    children: [
                      // Upper Section: Event Info
                      Padding(
                        padding: const EdgeInsets.fromLTRB(24, 24, 24, 18),
                        child: Column(
                          children: [
                            // Status Pill
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                              decoration: BoxDecoration(
                                color: statusBg,
                                borderRadius: BorderRadius.circular(20),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(statusIcon, size: 14, color: statusIconColor),
                                  const SizedBox(width: 6),
                                  Text(
                                    statusLabel,
                                    style: GoogleFonts.plusJakartaSans(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w700,
                                      color: statusTextColor,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(height: 14),

                            Text(
                              _boleto.eventoNombre,
                              textAlign: TextAlign.center,
                              style: GoogleFonts.plusJakartaSans(
                                fontSize: 20,
                                fontWeight: FontWeight.w800,
                                color: BroncosColors.textPrimary,
                                letterSpacing: -0.4,
                              ),
                            ),
                            const SizedBox(height: 16),

                            // Detail Grid (Fecha, Sección, Recinto)
                            Container(
                              padding: const EdgeInsets.all(14),
                              decoration: BoxDecoration(
                                color: const Color(0xFFF8FAFC),
                                borderRadius: BorderRadius.circular(14),
                                border: Border.all(color: const Color(0xFFE2E8F0)),
                              ),
                              child: Row(
                                children: [
                                  Expanded(
                                    child: _buildPassMeta(
                                      label: _boleto.esEventoReprogramado ? 'NUEVA FECHA' : 'FECHA',
                                      value: Formatters.formatDate(_boleto.eventStartDate ?? _boleto.fechaEmision),
                                    ),
                                  ),
                                  Container(height: 30, width: 1, color: const Color(0xFFE2E8F0)),
                                  Expanded(
                                    child: _buildPassMeta(
                                      label: 'TIPO',
                                      value: _boleto.tipoBoletoNombre ?? 'General',
                                    ),
                                  ),
                                  if (_boleto.venueName != null) ...[
                                    Container(height: 30, width: 1, color: const Color(0xFFE2E8F0)),
                                    Expanded(
                                      child: _buildPassMeta(
                                        label: 'RECINTO',
                                        value: _boleto.venueName!,
                                      ),
                                    ),
                                  ],
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),

                      // Ticket Tear Line with side notches
                      _buildTicketTearLine(),

                      // Lower Section: Dynamic QR Code or Used/Refunded State
                      Padding(
                        padding: const EdgeInsets.fromLTRB(24, 20, 24, 24),
                        child: Column(
                          children: [
                            if (esValido) ...[
                              // Security Badge (SafeTix Venu)
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                                decoration: BoxDecoration(
                                  color: const Color(0xFFEFF6FF),
                                  borderRadius: BorderRadius.circular(30),
                                  border: Border.all(color: const Color(0xFFBFDBFE)),
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    const Icon(Icons.verified_user_rounded, size: 14, color: Color(0xFF2563EB)),
                                    const SizedBox(width: 6),
                                    Text(
                                      'Código dinámico anticaptura',
                                      style: GoogleFonts.plusJakartaSans(
                                        fontSize: 11.5,
                                        fontWeight: FontWeight.w700,
                                        color: const Color(0xFF1D4ED8),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              const SizedBox(height: 14),

                              // QR Container (sin barra de tiempo)
                              Container(
                                padding: const EdgeInsets.all(16),
                                decoration: BoxDecoration(
                                  color: Colors.white,
                                  borderRadius: BorderRadius.circular(18),
                                  border: Border.all(color: const Color(0xFFE2E8F0)),
                                  boxShadow: [
                                    BoxShadow(
                                      color: Colors.black.withValues(alpha: 0.03),
                                      blurRadius: 10,
                                    ),
                                  ],
                                ),
                                child: QrImageView(
                                  data: _dynamicPayload.isNotEmpty ? _dynamicPayload : _boleto.id,
                                  version: QrVersions.auto,
                                  size: 190,
                                  eyeStyle: const QrEyeStyle(
                                    eyeShape: QrEyeShape.square,
                                    color: BroncosColors.navyDark,
                                  ),
                                  dataModuleStyle: const QrDataModuleStyle(
                                    dataModuleShape: QrDataModuleShape.square,
                                    color: BroncosColors.navyDark,
                                  ),
                                ),
                              ),
                              const SizedBox(height: 14),

                              Text(
                                'Presenta este código en vivo desde la app al ingresar.',
                                textAlign: TextAlign.center,
                                style: GoogleFonts.plusJakartaSans(
                                  fontSize: 12.5,
                                  fontWeight: FontWeight.w600,
                                  color: BroncosColors.textSecondary,
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                'No se admiten capturas de pantalla ni fotos impresas.',
                                textAlign: TextAlign.center,
                                style: GoogleFonts.plusJakartaSans(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w500,
                                  color: BroncosColors.textMuted,
                                ),
                              ),
                            ] else ...[
                              _buildInactiveQrNotice(),
                            ],
                            const SizedBox(height: 14),

                            // Ticket Code / ID with copy button
                            InkWell(
                              onTap: () {
                                Clipboard.setData(ClipboardData(text: _boleto.codigoQr));
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(
                                    content: Text('Código de boleto copiado al portapapeles.'),
                                    behavior: SnackBarBehavior.floating,
                                  ),
                                );
                              },
                              borderRadius: BorderRadius.circular(8),
                              child: Container(
                                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                                decoration: BoxDecoration(
                                  color: const Color(0xFFF1F5F9),
                                  borderRadius: BorderRadius.circular(8),
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Text(
                                      'Código: ${_boleto.codigoQr}',
                                      style: GoogleFonts.plusJakartaSans(
                                        fontSize: 11.5,
                                        fontWeight: FontWeight.w600,
                                        color: BroncosColors.textSecondary,
                                      ),
                                    ),
                                    const SizedBox(width: 6),
                                    const Icon(Icons.copy_rounded, size: 13, color: BroncosColors.textMuted),
                                  ],
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 24),

                // Action Buttons
                CustomButton(
                  text: 'Volver a mis boletos',
                  onPressed: _volver,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildEventChangeActionCard() {
    if (_boleto.fueReembolsado) {
      return Container(
        width: double.infinity,
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: const Color(0xFFECFDF5),
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: const Color(0xFFA7F3D0)),
        ),
        child: Row(
          children: [
            const Icon(Icons.check_circle_rounded, color: Color(0xFF059669), size: 26),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Reembolso completado',
                    style: GoogleFonts.plusJakartaSans(
                      fontWeight: FontWeight.w800,
                      fontSize: 14,
                      color: const Color(0xFF065F46),
                    ),
                  ),
                  const SizedBox(height: 3),
                  Text(
                    'Se procesó la devolución de ${Formatters.formatCurrency(_boleto.precio)} MXN por este boleto.',
                    style: GoogleFonts.plusJakartaSans(
                      fontSize: 12.5,
                      color: const Color(0xFF047857),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      );
    }

    if (_boleto.esEventoCancelado) {
      return Container(
        width: double.infinity,
        padding: const EdgeInsets.all(18),
        decoration: BoxDecoration(
          color: const Color(0xFFFEF2F2),
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: const Color(0xFFFECACA)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Icon(Icons.event_busy_rounded, color: Color(0xFFDC2626), size: 22),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'Evento cancelado',
                    style: GoogleFonts.plusJakartaSans(
                      fontWeight: FontWeight.w800,
                      fontSize: 15,
                      color: const Color(0xFF991B1B),
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 6),
            Text(
              _boleto.tieneReembolsoPendiente
                  ? 'Tu solicitud de reembolso por ${Formatters.formatCurrency(_boleto.precio)} MXN ya fue enviada y está siendo procesada.'
                  : 'Lamentamos informar que este evento fue cancelado. Puedes solicitar el reembolso íntegro de tu boleto (${Formatters.formatCurrency(_boleto.precio)} MXN).',
              style: GoogleFonts.plusJakartaSans(
                fontSize: 12.8,
                color: const Color(0xFF7F1D1D),
                height: 1.4,
              ),
            ),
            if (!_boleto.tieneReembolsoPendiente) ...[
              const SizedBox(height: 14),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  onPressed: _isProcessingAction ? null : _confirmarSolicitudReembolso,
                  icon: const Icon(Icons.currency_exchange_rounded, size: 18),
                  label: Text(
                    _isProcessingAction ? 'Procesando...' : 'Solicitar reembolso',
                    style: GoogleFonts.plusJakartaSans(fontWeight: FontWeight.w700),
                  ),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFFDC2626),
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 12),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                ),
              ),
            ],
          ],
        ),
      );
    }

    // Caso: Evento REPROGRAMADO -> Opción de Mantener Boleto o Solicitar Reembolso
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: const Color(0xFFF5F3FF),
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: const Color(0xFFDDD6FE)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(Icons.edit_calendar_rounded, color: Color(0xFF7C3AED), size: 22),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  'Evento reprogramado',
                  style: GoogleFonts.plusJakartaSans(
                    fontWeight: FontWeight.w800,
                    fontSize: 15,
                    color: const Color(0xFF5B21B6),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            _boleto.tieneReembolsoPendiente
                ? 'Solicitaste el reembolso de ${Formatters.formatCurrency(_boleto.precio)} MXN. Si cambiaste de opinión antes de que se apruebe, aún puedes conservar tu boleto.'
                : (_boleto.conservoBoleto
                    ? 'Confirmaste mantener tu boleto activo para la nueva fecha (${Formatters.formatDate(_boleto.eventStartDate ?? _boleto.fechaEmision)}). Si ya no puedes asistir, aún puedes pedir reembolso.'
                    : 'La fecha de este evento cambió al ${Formatters.formatDate(_boleto.eventStartDate ?? _boleto.fechaEmision)}. Elige si deseas mantener tu boleto válido o solicitar el reembolso de tu dinero:'),
            style: GoogleFonts.plusJakartaSans(
              fontSize: 12.8,
              color: const Color(0xFF4C1D95),
              height: 1.45,
            ),
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              if (!_boleto.conservoBoleto) ...[
                Expanded(
                  child: ElevatedButton.icon(
                    onPressed: _isProcessingAction ? null : _confirmarMantenerBoleto,
                    icon: const Icon(Icons.confirmation_number_rounded, size: 17),
                    label: Text(
                      'Mantener boleto',
                      style: GoogleFonts.plusJakartaSans(
                        fontWeight: FontWeight.w700,
                        fontSize: 12.5,
                      ),
                    ),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFF7C3AED),
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(vertical: 12),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                    ),
                  ),
                ),
                if (!_boleto.tieneReembolsoPendiente) const SizedBox(width: 10),
              ],
              if (!_boleto.tieneReembolsoPendiente)
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: _isProcessingAction ? null : _confirmarSolicitudReembolso,
                    icon: const Icon(Icons.currency_exchange_rounded, size: 17),
                    label: Text(
                      'Solicitar reembolso',
                      style: GoogleFonts.plusJakartaSans(
                        fontWeight: FontWeight.w700,
                        fontSize: 12.5,
                      ),
                    ),
                    style: OutlinedButton.styleFrom(
                      foregroundColor: const Color(0xFF6D28D9),
                      side: const BorderSide(color: Color(0xFFC4B5FD), width: 1.5),
                      backgroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(vertical: 12),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                    ),
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildInactiveQrNotice() {
    IconData icon = Icons.verified_rounded;
    Color iconColor = const Color(0xFF059669);
    Color bg = const Color(0xFFF8FAFC);
    String title = 'Acceso registrado';
    String subtitle = _boleto.usedAt != null
        ? 'Este boleto fue escaneado y validado el ${Formatters.formatDate(_boleto.usedAt!.toLocal())}.'
        : 'Este boleto ya fue utilizado en el acceso del evento.';

    if (_boleto.fueReembolsado) {
      icon = Icons.currency_exchange_rounded;
      iconColor = const Color(0xFF2563EB);
      bg = const Color(0xFFEFF6FF);
      title = 'Boleto reembolsado';
      subtitle = 'El importe de este boleto fue reembolsado y el código QR quedó desactivado.';
    } else if (_boleto.tieneReembolsoPendiente) {
      icon = Icons.hourglass_top_rounded;
      iconColor = const Color(0xFFD97706);
      bg = const Color(0xFFFFFBEB);
      title = 'Reembolso en revisión';
      subtitle = 'Mientras tu solicitud de reembolso está activa, el código QR permanece pausado.';
    } else if (_boleto.esEventoCancelado) {
      icon = Icons.event_busy_rounded;
      iconColor = BroncosColors.error;
      bg = BroncosColors.errorContainer;
      title = 'Evento cancelado';
      subtitle = 'El acceso QR está deshabilitado porque el evento fue cancelado.';
    } else if (!_boleto.esUsado) {
      icon = Icons.block_rounded;
      iconColor = BroncosColors.error;
      bg = BroncosColors.errorContainer;
      title = 'Boleto no disponible';
      subtitle = 'Este boleto se encuentra cancelado y no permite el acceso.';
    }

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 24),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Column(
        children: [
          Icon(icon, size: 46, color: iconColor),
          const SizedBox(height: 10),
          Text(
            title,
            textAlign: TextAlign.center,
            style: GoogleFonts.plusJakartaSans(
              fontSize: 16,
              fontWeight: FontWeight.w800,
              color: BroncosColors.textPrimary,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            subtitle,
            textAlign: TextAlign.center,
            style: GoogleFonts.plusJakartaSans(
              fontSize: 12.5,
              color: BroncosColors.textSecondary,
              height: 1.45,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildPassMeta({required String label, required String value}) {
    return Column(
      children: [
        Text(
          label,
          style: GoogleFonts.plusJakartaSans(
            fontSize: 10.5,
            fontWeight: FontWeight.w700,
            color: BroncosColors.textMuted,
            letterSpacing: 0.5,
          ),
        ),
        const SizedBox(height: 3),
        Text(
          value,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          textAlign: TextAlign.center,
          style: GoogleFonts.plusJakartaSans(
            fontSize: 12.5,
            fontWeight: FontWeight.w700,
            color: BroncosColors.textPrimary,
          ),
        ),
      ],
    );
  }

  Widget _buildTicketTearLine() {
    return SizedBox(
      height: 24,
      child: Stack(
        alignment: Alignment.center,
        children: [
          LayoutBuilder(
            builder: (context, constraints) {
              const dashWidth = 5.0;
              const dashSpace = 4.0;
              final dashCount = (constraints.maxWidth / (dashWidth + dashSpace)).floor();
              return Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: List.generate(dashCount, (_) {
                  return Container(
                    width: dashWidth,
                    height: 1.2,
                    margin: const EdgeInsets.symmetric(horizontal: dashSpace / 2),
                    color: const Color(0xFFCBD5E1),
                  );
                }),
              );
            },
          ),
          Positioned(
            left: -12,
            child: Container(
              width: 24,
              height: 24,
              decoration: BoxDecoration(
                color: BroncosColors.background,
                shape: BoxShape.circle,
                border: Border.all(color: BroncosColors.borderOutline),
              ),
            ),
          ),
          Positioned(
            right: -12,
            child: Container(
              width: 24,
              height: 24,
              decoration: BoxDecoration(
                color: BroncosColors.background,
                shape: BoxShape.circle,
                border: Border.all(color: BroncosColors.borderOutline),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
