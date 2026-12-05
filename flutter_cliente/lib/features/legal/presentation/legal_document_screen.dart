import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../core/theme/broncos_theme.dart';

enum LegalDocumentType {
  terms,
  privacy,
  deleteAccount,
}

class LegalDocumentScreen extends StatelessWidget {
  final LegalDocumentType type;

  const LegalDocumentScreen({
    super.key,
    required this.type,
  });

  static const String _webBaseUrl = 'https://venu-taupe.vercel.app';
  static const String _supportEmail = 'soporte@venu.mx';

  String get _title {
    switch (type) {
      case LegalDocumentType.terms:
        return 'Términos y Condiciones';
      case LegalDocumentType.privacy:
        return 'Aviso de Privacidad';
      case LegalDocumentType.deleteAccount:
        return 'Eliminación de Cuenta';
    }
  }

  String get _webUrl {
    switch (type) {
      case LegalDocumentType.terms:
        return '$_webBaseUrl/terminos';
      case LegalDocumentType.privacy:
        return '$_webBaseUrl/privacidad';
      case LegalDocumentType.deleteAccount:
        return '$_webBaseUrl/eliminar-cuenta';
    }
  }

  List<_LegalSection> get _sections {
    switch (type) {
      case LegalDocumentType.terms:
        return const [
          _LegalSection(
            title: '1. Aceptación de los Términos',
            body:
                'Al descargar, registrarse o utilizar la aplicación móvil Venú, usted acepta estos Términos y Condiciones de Uso y nuestro Aviso de Privacidad. Si no está de acuerdo con alguna disposición, debe abstenerse de utilizar la aplicación.',
          ),
          _LegalSection(
            title: '2. Naturaleza del Servicio',
            body:
                'Venú es una plataforma tecnológica de intermediación para la búsqueda, compra y presentación de boletos digitales. El Organizador de cada evento es el único responsable de la planeación, producción, aforo, horarios, seguridad, reprogramación o cancelación del evento.',
          ),
          _LegalSection(
            title: '3. Registro y Verificación de Cuenta',
            body:
                'Para comprar boletos debe crear una cuenta con datos verídicos y verificar su correo electrónico como medida anti-reventa y antifraude. Usted es responsable de mantener la confidencialidad de su contraseña y de toda actividad realizada en su cuenta.',
          ),
          _LegalSection(
            title: '4. Compras, Reserva y Pagos',
            body:
                'Al iniciar el proceso de pago, los boletos se reservan durante un máximo de 15 minutos. Todos los precios se muestran en Pesos Mexicanos (MXN). Los pagos se procesan mediante Mercado Pago; Venú no almacena números completos de tarjeta, CVV ni credenciales bancarias.',
          ),
          _LegalSection(
            title: '5. Boletos Digitales y Código QR Dinámico',
            body:
                'Sus boletos cuentan con un código QR dinámico que se renueva cada 20 segundos mediante firma criptográfica para evitar falsificaciones. Las capturas de pantalla o impresiones del QR dinámico no son válidas. Cada boleto otorga un único acceso y pasa a estado Utilizado al escanearse con Venú Scanner.',
          ),
          _LegalSection(
            title: '6. Cancelaciones, Reprogramaciones y Reembolsos',
            body:
                'Las compras confirmadas son firmes y no admiten cambios ni cancelaciones voluntarias. Si un evento es cancelado o reprogramado por el Organizador, usted podrá solicitar el reembolso del boleto no utilizado directamente desde la sección "Mis Boletos". Los reembolsos aprobados se procesan al método de pago original (Mercado Pago) conforme a la Ley Federal de Protección al Consumidor (PROFECO).',
          ),
          _LegalSection(
            title: '7. Conductas Prohibidas',
            body:
                'Está prohibida la reventa no autorizada, la alteración o duplicación de códigos QR, el uso de bots o scripts automatizados y la suplantación de identidad. Venú podrá suspender cuentas e invalidar boletos adquiridos de forma fraudulenta.',
          ),
          _LegalSection(
            title: '8. Legislación Aplicable y Contacto',
            body:
                'Estos Términos se rigen por las leyes federales de los Estados Unidos Mexicanos, sin perjuicio de los derechos del consumidor ante PROFECO. Para dudas o aclaraciones contáctenos en $_supportEmail.',
          ),
        ];

      case LegalDocumentType.privacy:
        return const [
          _LegalSection(
            title: '1. Responsable y Marco Legal',
            body:
                'En cumplimiento con la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP) de México y las políticas de Google Play, Venú protege sus datos personales y explica de forma transparente cómo se recaban y utilizan.',
          ),
          _LegalSection(
            title: '2. Datos Personales que Recabamos',
            body:
                'Recabamos únicamente: nombre, apellido, correo electrónico, contraseña (cifrada con hash seguro), historial de órdenes/boletos y estado de verificación de correo. Los pagos se procesan en Mercado Pago; Venú nunca almacena datos completos de tarjeta ni CVV.',
          ),
          _LegalSection(
            title: '3. Finalidades del Tratamiento',
            body:
                'Sus datos se utilizan exclusivamente para crear y autenticar su cuenta, verificar su correo anti-reventa, emitir boletos digitales con QR dinámico, validar su acceso al evento, procesar solicitudes de reembolso y brindar soporte técnico. Venú NO vende sus datos ni utiliza redes publicitarias de terceros.',
          ),
          _LegalSection(
            title: '4. Seguridad y Almacenamiento',
            body:
                'Toda comunicación con nuestros servidores en Microsoft Azure viaja cifrada mediante HTTPS/TLS. Sus tokens de sesión se resguardan en el almacenamiento cifrado nativo del dispositivo (Android Keystore / iOS Keychain).',
          ),
          _LegalSection(
            title: '5. Derechos ARCO y Eliminación de Cuenta',
            body:
                'Usted puede ejercer sus derechos de Acceso, Rectificación, Cancelación y Oposición (ARCO) o solicitar la eliminación permanente de su cuenta desde Mi Perfil → Solicitar eliminación de cuenta, en $_webBaseUrl/eliminar-cuenta o escribiendo a $_supportEmail.',
          ),
        ];

      case LegalDocumentType.deleteAccount:
        return const [
          _LegalSection(
            title: 'Cómo eliminar tu cuenta de Venú',
            body:
                'Puedes solicitar la eliminación permanente de tu cuenta y datos personales en cualquier momento enviando una solicitud por correo desde tu dirección registrada o a través de nuestro portal web.',
          ),
          _LegalSection(
            title: 'Datos que se eliminan de forma permanente',
            body:
                '• Nombre, apellido y datos de perfil.\n'
                '• Correo electrónico y credenciales de acceso.\n'
                '• Tokens de sesión y estado de verificación.',
          ),
          _LegalSection(
            title: 'Datos que pueden conservarse por ley',
            body:
                'Los registros financieros anonimizados o bloqueados de órdenes pagadas y reembolsos podrán conservarse hasta por 5 años únicamente para cumplimiento fiscal, contable y prevención de contracargos, conforme a la legislación mexicana.',
          ),
          _LegalSection(
            title: 'Importante antes de continuar',
            body:
                'Esta acción es irreversible. Si tienes boletos vigentes para eventos próximos o reembolsos en proceso, te recomendamos esperar a que concluyan antes de eliminar tu cuenta, ya que perderás el acceso a tus boletos digitales.',
          ),
        ];
    }
  }

  Future<void> _openExternalUrl(BuildContext context, Uri uri) async {
    try {
      final launched = await launchUrl(uri, mode: LaunchMode.externalApplication);
      if (!launched && context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('No se pudo abrir el enlace externo.'),
            behavior: SnackBarBehavior.floating,
          ),
        );
      }
    } catch (_) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('No se pudo abrir el enlace en este dispositivo.'),
            behavior: SnackBarBehavior.floating,
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      appBar: AppBar(
        backgroundColor: Colors.white,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(
            Icons.arrow_back_ios_new_rounded,
            size: 18,
            color: BroncosColors.textPrimary,
          ),
          onPressed: () => Navigator.of(context).pop(),
        ),
        title: Text(
          _title,
          style: GoogleFonts.plusJakartaSans(
            fontSize: 18,
            fontWeight: FontWeight.w700,
            color: BroncosColors.textPrimary,
          ),
        ),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 20),
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 680),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: const Color(0xFFE2E8F0)),
                  ),
                  child: Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: BroncosColors.sunsetOrange.withValues(alpha: 0.12),
                          borderRadius: BorderRadius.circular(10),
                        ),
                        child: Icon(
                          type == LegalDocumentType.deleteAccount
                              ? Icons.person_remove_outlined
                              : type == LegalDocumentType.privacy
                                  ? Icons.privacy_tip_outlined
                                  : Icons.gavel_rounded,
                          color: BroncosColors.sunsetOrange,
                          size: 22,
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Venú — Documentación Legal',
                              style: GoogleFonts.plusJakartaSans(
                                fontSize: 14,
                                fontWeight: FontWeight.w700,
                                color: BroncosColors.textPrimary,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              'Versión 1.0 · Última actualización: 2 de diciembre de 2026',
                              style: GoogleFonts.plusJakartaSans(
                                fontSize: 12,
                                color: BroncosColors.textMuted,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 16),
                ..._sections.map(
                  (section) => Container(
                    margin: const EdgeInsets.only(bottom: 12),
                    padding: const EdgeInsets.all(18),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: const Color(0xFFE2E8F0)),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          section.title,
                          style: GoogleFonts.plusJakartaSans(
                            fontSize: 14.5,
                            fontWeight: FontWeight.w700,
                            color: BroncosColors.textPrimary,
                          ),
                        ),
                        const SizedBox(height: 8),
                        Text(
                          section.body,
                          style: GoogleFonts.plusJakartaSans(
                            fontSize: 13.5,
                            height: 1.55,
                            color: BroncosColors.textSecondary,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 8),
                if (type == LegalDocumentType.deleteAccount) ...[
                  ElevatedButton.icon(
                    onPressed: () {
                      final mailUri = Uri(
                        scheme: 'mailto',
                        path: _supportEmail,
                        queryParameters: {
                          'subject': 'Solicitud de eliminación de cuenta Venú',
                          'body':
                              'Hola equipo de Venú,\n\nSolicito la eliminación permanente de mi cuenta asociada a este correo electrónico.\n\nGracias.',
                        },
                      );
                      _openExternalUrl(context, mailUri);
                    },
                    icon: const Icon(Icons.mail_outline_rounded, size: 18),
                    label: Text(
                      'Solicitar eliminación por correo',
                      style: GoogleFonts.plusJakartaSans(
                        fontSize: 14,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: BroncosColors.error,
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(vertical: 14),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                  ),
                  const SizedBox(height: 10),
                ],
                OutlinedButton.icon(
                  onPressed: () => _openExternalUrl(context, Uri.parse(_webUrl)),
                  icon: const Icon(Icons.open_in_new_rounded, size: 17),
                  label: Text(
                    'Ver versión completa en la web',
                    style: GoogleFonts.plusJakartaSans(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: BroncosColors.textPrimary,
                    side: const BorderSide(color: Color(0xFFCBD5E1)),
                    backgroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 13),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                ),
                const SizedBox(height: 24),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _LegalSection {
  final String title;
  final String body;

  const _LegalSection({required this.title, required this.body});
}
