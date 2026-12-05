import 'dart:async';
import 'package:app_links/app_links.dart';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:webview_flutter/webview_flutter.dart';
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

  WebViewController? _controller;
  StreamSubscription<Uri>? _deepLinkSub;
  bool _isLoading = true;
  bool _verificandoRetorno = false;
  String? _ultimoFallbackUrl;
  bool _navegado = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _escucharDeepLinks();

    if (kIsWeb) {
      _isLoading = false;
      _abrirEnNavegadorExterno();
    } else {
      _inicializarWebView();
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _deepLinkSub?.cancel();
    super.dispose();
  }

  /// Escucha el deep link miapp://pago-resultado cuando el usuario paga desde Chrome externo.
  void _escucharDeepLinks() {
    if (kIsWeb) return;
    try {
      _deepLinkSub = AppLinks().uriLinkStream.listen((Uri uri) {
        _evaluarUrl(uri.toString());
      });
    } catch (_) {}
  }

  /// Si el usuario salió a Chrome externo o a la app de su banco y regresa manualmente a Venú,
  /// consultamos de inmediato al servidor si la orden ya quedó pagada para avanzar automáticamente.
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed && !_navegado && mounted) {
      _verificarEstadoOrdenAlRegresar();
    }
  }

  Future<void> _verificarEstadoOrdenAlRegresar() async {
    if (_verificandoRetorno || _navegado || !mounted) return;
    _verificandoRetorno = true;
    try {
      await _pagosRepo.confirmarPago(ordenId: widget.ordenId);
      final orden = await _ordenesRepo.getOrden(widget.ordenId);
      if (orden.estaPagada && !_navegado && mounted) {
        _irAResultado('approved');
      }
    } catch (_) {
      // Si aún sigue pendiente, el usuario puede continuar pagando normalmente.
    } finally {
      _verificandoRetorno = false;
    }
  }

  Future<void> _abrirEnNavegadorExterno() async {
    final uri = Uri.parse(widget.checkoutUrl);
    if (await canLaunchUrl(uri)) {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    }
  }

  void _inicializarWebView() {
    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      // User-Agent de Chrome Android móvil (sin '; wv') para que Mercado Pago sí muestre
      // "Ingresar con mi cuenta de Mercado Pago" dentro del WebView, sin fingir iOS.
      ..setUserAgent(
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 '
        '(KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
      )
      ..setNavigationDelegate(
        NavigationDelegate(
          onPageStarted: (String url) {
            _evaluarUrl(url);
          },
          onPageFinished: (String url) {
            if (mounted) {
              setState(() {
                _isLoading = false;
              });
            }
            _evaluarUrl(url);
          },
          onNavigationRequest: (NavigationRequest request) {
            if (_esUrlDeRetorno(request.url)) {
              _evaluarUrl(request.url);
              return NavigationDecision.prevent;
            }

            final uri = Uri.tryParse(request.url);
            if (uri == null) {
              return NavigationDecision.prevent;
            }

            // Mercado Pago intenta abrir deep links nativos (mercadopago://, meli://, intent://).
            // El WebView de Android solo soporta http/https; si no se interceptan lanza
            // net::ERR_UNKNOWN_URL_SCHEME. Extraemos la URL web embebida o el fallback HTTPS.
            if (uri.scheme != 'http' && uri.scheme != 'https') {
              String? fallbackHttps = uri.queryParameters['url'];
              if (fallbackHttps == null && uri.scheme == 'intent') {
                final match = RegExp(r'S\.browser_fallback_url=([^;]+)')
                    .firstMatch(request.url);
                if (match != null) {
                  fallbackHttps = Uri.decodeComponent(match.group(1)!);
                }
              }

              if (fallbackHttps != null && _ultimoFallbackUrl != fallbackHttps) {
                final fallbackUri = Uri.tryParse(fallbackHttps);
                if (fallbackUri != null &&
                    fallbackUri.scheme == 'https' &&
                    _esHostMercadoPago(fallbackUri)) {
                  _ultimoFallbackUrl = fallbackHttps;
                  Future.microtask(() => _controller?.loadRequest(fallbackUri));
                }
              }
              return NavigationDecision.prevent;
            }

            return NavigationDecision.navigate;
          },
        ),
      )
      ..loadRequest(Uri.parse(widget.checkoutUrl));
  }

  static const _hostsMercadoPago = [
    'mercadopago.com',
    'mercadopago.com.mx',
    'mercadolibre.com',
    'mercadolibre.com.mx',
  ];

  bool _esHostMercadoPago(Uri uri) =>
      _hostsMercadoPago.any((h) => uri.host == h || uri.host.endsWith('.$h'));

  /// Solo se considera "retorno" el esquema propio de la app, o una redirección
  /// fuera de Mercado Pago que traiga los parámetros de resultado.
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
    if (!kIsWeb && _controller != null && await _controller!.canGoBack()) {
      await _controller!.goBack();
      return;
    }
    if (!mounted || _navegado) return;

    // Antes de mostrar diálogo de cancelar, revisar por si el pago ya se acreditó externamente
    await _verificarEstadoOrdenAlRegresar();
    if (_navegado || !mounted) return;

    final salir = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('¿Cancelar la compra?'),
        content: const Text(
            'Si sales ahora, los boletos reservados se liberarán y tendrás que iniciar la compra de nuevo.'),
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
      child: _construirPantalla(context),
    );
  }

  Widget _construirPantalla(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.white,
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
        actions: [
          IconButton(
            tooltip: 'Abrir en navegador externo',
            icon: const Icon(Icons.open_in_browser_rounded, size: 20),
            onPressed: _abrirEnNavegadorExterno,
          ),
          const SizedBox(width: 8),
        ],
      ),
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 480),
            child: kIsWeb
                ? Padding(
                    padding: const EdgeInsets.all(24),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const Icon(
                          Icons.open_in_new_rounded,
                          size: 56,
                          color: BroncosColors.sunsetOrange,
                        ),
                        const SizedBox(height: 16),
                        Text(
                          'Completa tu pago en Mercado Pago',
                          textAlign: TextAlign.center,
                          style: GoogleFonts.plusJakartaSans(
                            fontSize: 20,
                            fontWeight: FontWeight.w700,
                            color: BroncosColors.textPrimary,
                          ),
                        ),
                        const SizedBox(height: 8),
                        Text(
                          'Se abrió Mercado Pago en una pestaña nueva. Cuando termines el pago, regresa aquí y presiona "Verificar estado del pago".',
                          textAlign: TextAlign.center,
                          style: GoogleFonts.plusJakartaSans(
                            fontSize: 13.5,
                            height: 1.5,
                            color: BroncosColors.textSecondary,
                          ),
                        ),
                        const SizedBox(height: 24),
                        ElevatedButton.icon(
                          onPressed: _abrirEnNavegadorExterno,
                          icon: const Icon(Icons.payment_rounded, size: 18),
                          label: const Text('Abrir Mercado Pago'),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: BroncosColors.sunsetOrange,
                            foregroundColor: Colors.white,
                            padding: const EdgeInsets.symmetric(vertical: 14),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(12),
                            ),
                          ),
                        ),
                        const SizedBox(height: 12),
                        OutlinedButton.icon(
                          onPressed: () => _irAResultado('pending'),
                          icon: const Icon(Icons.verified_rounded, size: 18),
                          label: const Text('Ya completé mi pago — Verificar estado'),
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
                  )
                : Stack(
                    children: [
                      if (_controller != null) WebViewWidget(controller: _controller!),
                      if (_isLoading)
                        const Center(
                          child: LoadingIndicator(message: 'Cargando Mercado Pago...'),
                        ),
                    ],
                  ),
          ),
        ),
      ),
    );
  }
}
