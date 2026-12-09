class ApiEndpoints {
  // Auth (AuthController.cs / PasswordResetController.cs)
  static const String login = '/api/auth/login';
  static const String register = '/api/auth/register';
  static const String me = '/api/auth/me';
  static const String forgotPassword = '/api/auth/forgot-password';
  static const String verifyResetCode = '/api/auth/verify-reset-code';
  static const String resetPassword = '/api/auth/reset-password';

  // Eventos (EventsController.cs)
  static const String eventos = '/api/events';
  static String eventoDetalle(String id) => '/api/events/$id';
  static String tiposBoleto(String eventoId) => '/api/eventos/$eventoId/tipos-boleto';

  // Tickets y Órdenes en Backend .NET (TicketsController.cs)
  static const String purchaseTickets = '/api/tickets/purchase';
  static const String myTickets = '/api/tickets/my-tickets';
  static const String myOrders = '/api/tickets/my-orders';
  static String ticketDetalle(String id) => '/api/tickets/$id';
  static String orderDetalleNet(String id) => '/api/tickets/orders/$id';

  // Endpoints Entrega 2 (Órdenes y Pagos / Mercado Pago)
  static const String ordenes = '/api/ordenes';
  static String ordenDetalle(String id) => '/api/ordenes/$id';
  static String pagarOrden(String id) => '/api/ordenes/$id/pagar';
  static String cancelarOrden(String id) => '/api/ordenes/$id/cancelar';
  static const String preferenciaPago = '/api/pagos/preferencia';
  static const String confirmarPago = '/api/pagos/confirmar';
  static const String misBoletos = '/api/usuarios/me/boletos';
  static String boletoDetalle(String id) => '/api/boletos/$id';

  // Reembolsos y Decisiones por Reprogramación / Cancelación
  static String solicitarReembolso(String ticketId) => '/api/refunds/tickets/$ticketId/request';
  static String mantenerBoleto(String ticketId) => '/api/refunds/tickets/$ticketId/keep';
  static const String misReembolsos = '/api/refunds/mine';

  // Verificación por Correo Electrónico (Código de 6 dígitos - 3 min)
  static const String emailSendVerification = '/api/email-verification/send';
  static const String emailVerifyCode = '/api/email-verification/verify-code';
  static const String emailVerificationStatus = '/api/email-verification/status';

  // Verificación Telefónica SMS (Anti-reventa / Identidad)
  static const String phoneSendCode = '/api/phone-verification/send-code';
  static const String phoneVerifyCode = '/api/phone-verification/verify-code';
  static const String phoneStatus = '/api/phone-verification/status';

  // Esquema de redirección para la pasarela de pagos
  static const String returnUrlScheme = 'miapp://pago-resultado';
}
