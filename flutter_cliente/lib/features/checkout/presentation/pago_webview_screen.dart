import 'dart:async';
import 'package:app_links/app_links.dart';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../core/theme/broncos_theme.dart';
import '../../../shared/widgets/loading_indicator.dart';
import '../data/ordenes_repository.dart';
import '../data/pagos_repository.dart';

class PagoWebviewScreen extends StatefulWidget {
  final String checkoutUrl;
  final String ordenId;

  const PagoWebviewScreen({
    super.key,
    required this.checkoutUrl,
    required this.ordenId,
  });

  @override
  State<PagoWebviewScreen> createState() => _PagoWebviewScreenState();
}

class _PagoWebviewScreenState extends State<PagoWebviewScreen>
    with WidgetsBindingObserver {
  final OrdenesRepository _ordenesRepo = OrdenesRepository();
  final PagosRepository _pagosRepo = PagosRepository();

  StreamSubscription<Uri>? _deepLinkSub;
  bool _verificandoRetorno = false;
  bool _navegado = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _escucharDeepLinks();

    // Abrir la pasarela con Chrome Custom Tabs (Android) / SFSafariViewController (iOS),
    // que es el método oficial exigido por Mercado Pago: evita bloqueos WAF 403,
    // habilita "Ingresar con mi cuenta de Mercado Pago" y soporta retorno miapp://.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _abrirPasarelaSegura();
    });
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _deepLinkSub?.cancel();
    super.dispose();
  }

  void _escucharDeepLinks() {
    if (kIsWeb) return;
    try {
      _deepLinkSub = AppLinks().uriLinkStream.listen((Uri uri) {
        _evaluarUrl(uri.toString());
      });
    } catch (_) {}
  }

  /// Cuando el usuario cierra la pestaña integrada (Custom Tab) o regresa desde Mercado Pago,
  /// verificamos automáticamente contra el servidor si la orden ya quedó pagada.
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed && !_navegado && mounted) {
      _verificarEstadoOrdenAlRegresar();
    }
  }

  Future<void> _verificarEstadoOrdenAlRegresar() async {
    if (_verificandoRetorno || _navegado || !mounted) return;
    setState(() => _verificandoRetorno = true);
    try {
      await _pagosRepo.confirmarPago(ordenId: widget.ordenId);
      final orden = await _ordenesRepo.getOrden(widget.ordenId);
      if (orden.estaPagada && !_navegado && mounted) {
        _irAResultado('approved');
        return;
      }
    } catch (_) {
      // Si aún sigue pendiente, el usuario puede reabrir la pasarela o cancelar.
    } finally {
      if (mounted && !_navegado) {
        setState(() => _verificandoRetorno = false);
      }
    }
  }

  Future<void> _abrirPasarelaSegura() async {
    final uri = Uri.parse(widget.checkoutUrl);
    try {
      if (kIsWeb) {
        await launchUrl(uri, mode: LaunchMode.externalApplication);
        return;
      }
      // Primero intentamos Chrome Custom Tabs / Safari View Controller integrado
      final openedInApp = await launchUrl(
        uri,
        mode: LaunchMode.inAppBrowserView,
        browserConfiguration: const BrowserConfiguration(showTitle: true),
      );
      if (!openedInApp) {
        await launchUrl(uri, mode: LaunchMode.externalApplication);
      }
    } catch (_) {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    }
  }

  static const _hostsMercadoPago = [
    'mercadopago.com',
    'mercadopago.com.mx',
    'mercadolibre.com',
    'mercadolibre.com.mx',
  ];

  bool _esHostMercadoPago(Uri uri) =>
      _hostsMercadoPago.any((h) => uri.host == h || uri.host.endsWith('.$h'));

  bool _esUrlDeRetorno(String url) {
    final uri = Uri.tryParse(url);
    if (uri == null) return false;
    if (uri.scheme == 'miapp' && uri.host == 'pago-resultado') return true;
    if (_esHostMercadoPago(uri)) return false;
    final q = uri.queryParameters;
    return uri.path.contains('pago-resultado') &&
        (q.containsKey('status') ||
            q.containsKey('collection_status') ||
            q.containsKey('estado'));
  }

  void _evaluarUrl(String url) {
    if (_navegado || !_esUrlDeRetorno(url)) return;
    final uri = Uri.tryParse(url);
    final estadoParam = uri?.queryParameters['status'] ??
        uri?.queryParameters['collection_status'] ??
        uri?.queryParameters['estado'] ??
        'pending';
    final paymentId = uri?.queryParameters['payment_id'] ??
        uri?.queryParameters['collection_id'];
    try {
      closeInAppWebView();
    } catch (_) {}
    _irAResultado(estadoParam, paymentId: paymentId);
  }

  void _irAResultado(String estado, {String? paymentId}) {
    if (_navegado || !mounted) return;
    _navegado = true;
    Navigator.of(context).pushReplacementNamed(
      '/pago-resultado',
      arguments: {
        'ordenId': widget.ordenId,
        'estadoInicial': estado,
        'paymentId': paymentId,
      },
    );
  }

  Future<void> _manejarRetroceso() async {
    if (!mounted || _navegado) return;

    await _verificarEstadoOrdenAlRegresar();
    if (_navegado || !mounted) return;

    final salir = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('¿Cancelar la compra?'),
        content: const Text(
          'Si sales ahora, los boletos reservados se liberarán y tendrás que iniciar la compra de nuevo.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Seguir pagando'),
          ),
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('Cancelar compra'),
          ),
        ],
      ),
    );
    if (salir != true) return;

    try {
      await _ordenesRepo.cancelarOrden(widget.ordenId);
    } catch (_) {}

    if (mounted) Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _manejarRetroceso();
      },
      child: Scaffold(
        backgroundColor: BroncosColors.background,
        appBar: AppBar(
          leading: IconButton(
            icon: const Icon(Icons.arrow_back_rounded),
            onPressed: _manejarRetroceso,
          ),
          title: Text(
            'Pasarela de pago',
            style: GoogleFonts.plusJakartaSans(
              fontSize: 17,
              fontWeight: FontWeight.w700,
              color: BroncosColors.textPrimary,
            ),
          ),
        ),
        body: SafeArea(
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 460),
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: _verificandoRetorno
                    ? const LoadingIndicator(
                        message: 'Confirmando tu pago con Mercado Pago...',
                      )
                    : Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Center(
                            child: Container(
                              width: 72,
                              height: 72,
                              decoration: BoxDecoration(
                                color: BroncosColors.sunsetOrange
                                    .withValues(alpha: 0.12),
                                shape: BoxShape.circle,
                              ),
                              child: const Icon(
                                Icons.lock_outline_rounded,
                                size: 34,
                                color: BroncosColors.sunsetOrange,
                              ),
                            ),
                          ),
                          const SizedBox(height: 20),
                          Text(
                            'Pago seguro con Mercado Pago',
                            textAlign: TextAlign.center,
                            style: GoogleFonts.plusJakartaSans(
                              fontSize: 20,
                              fontWeight: FontWeight.w800,
                              color: BroncosColors.textPrimary,
                            ),
                          ),
                          const SizedBox(height: 8),
                          Text(
                            'Completa tu compra en la ventana segura de Mercado Pago. Al finalizar, tus boletos se acreditarán automáticamente.',
                            textAlign: TextAlign.center,
                            style: GoogleFonts.plusJakartaSans(
                              fontSize: 13.5,
                              height: 1.5,
                              color: BroncosColors.textSecondary,
                            ),
                          ),
                          const SizedBox(height: 28),
                          ElevatedButton.icon(
                            onPressed: _abrirPasarelaSegura,
                            icon: const Icon(Icons.payment_rounded, size: 19),
                            label: Text(
                              'Continuar en Mercado Pago',
                              style: GoogleFonts.plusJakartaSans(
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            style: ElevatedButton.styleFrom(
                              backgroundColor: BroncosColors.sunsetOrange,
                              foregroundColor: Colors.white,
                              padding: const EdgeInsets.symmetric(vertical: 15),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(12),
                              ),
                            ),
                          ),
                          const SizedBox(height: 12),
                          OutlinedButton.icon(
                            onPressed: () => _irAResultado('pending'),
                            icon: const Icon(Icons.verified_rounded, size: 18),
                            label: Text(
                              'Ya pagué — Verificar mis boletos',
                              style: GoogleFonts.plusJakartaSans(
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            style: OutlinedButton.styleFrom(
                              foregroundColor: BroncosColors.textPrimary,
                              padding: const EdgeInsets.symmetric(vertical: 14),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(12),
                              ),
                            ),
                          ),
                        ],
                      ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
