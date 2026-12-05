import '../core/config/env.dart';

class Boleto {
  final String id;
  final String? ordenDetalleId;
  final String? eventoId;
  final String eventoNombre;
  final String? usuarioId;
  final String? tipoBoletoNombre;
  final String codigoQr;
  final String? qrImageUrl;
  final String estado; // VALID, USED, CANCELLED
  final DateTime? usedAt;
  final DateTime fechaEmision;
  final String? asistenteNombre;
  final double precio;
  final String? venueName;
  final DateTime? eventStartDate;
  final String? qrSeed;
  final String eventStatus; // PUBLISHED, RESCHEDULED, CANCELLED, FINISHED
  final String? refundStatus; // PENDING, REFUNDED, REJECTED, KEPT
  final DateTime? refundRequestedAt;
  final DateTime? refundResolvedAt;

  Boleto({
    required this.id,
    this.ordenDetalleId,
    this.eventoId,
    required this.eventoNombre,
    this.usuarioId,
    this.tipoBoletoNombre,
    required this.codigoQr,
    this.qrImageUrl,
    required this.estado,
    this.usedAt,
    required this.fechaEmision,
    this.asistenteNombre,
    this.precio = 0.0,
    this.venueName,
    this.eventStartDate,
    this.qrSeed,
    this.eventStatus = 'PUBLISHED',
    this.refundStatus,
    this.refundRequestedAt,
    this.refundResolvedAt,
  });

  bool get esUsado =>
      estado.toUpperCase() == 'USED' || estado.toLowerCase() == 'usado';

  bool get esCancelado =>
      estado.toUpperCase() == 'CANCELLED' || estado.toLowerCase() == 'cancelado';

  bool get esEventoCancelado {
    final s = eventStatus.toUpperCase();
    return s == 'CANCELLED' || s == '2';
  }

  bool get esEventoReprogramado {
    final s = eventStatus.toUpperCase();
    return s == 'RESCHEDULED' || s == '4';
  }

  bool get tieneReembolsoPendiente =>
      refundStatus?.toUpperCase() == 'PENDING';

  bool get fueReembolsado =>
      refundStatus?.toUpperCase() == 'REFUNDED';

  bool get conservoBoleto =>
      refundStatus?.toUpperCase() == 'KEPT';

  bool get esValido =>
      (estado.toLowerCase() == 'valido' || estado.toLowerCase() == 'valid') &&
      !esEventoCancelado &&
      !tieneReembolsoPendiente &&
      !fueReembolsado;

  String get etiquetaEstado {
    if (fueReembolsado) return 'REEMBOLSADO';
    if (tieneReembolsoPendiente) return 'REEMBOLSO EN PROCESO';
    if (esUsado) return 'USADO';
    if (esEventoCancelado) return 'EVENTO CANCELADO';
    if (esCancelado) return 'CANCELADO';
    if (esEventoReprogramado) return 'REPROGRAMADO • VÁLIDO';
    return 'VÁLIDO';
  }

  factory Boleto.fromJson(Map<String, dynamic> json) {
    String? parsedQrImage = json['qrImageUrl'] ?? json['qrImage'];
    if (parsedQrImage != null && parsedQrImage.startsWith('/')) {
      parsedQrImage = '${Env.apiBaseUrl}$parsedQrImage';
    }

    return Boleto(
      id: (json['id'] ?? '').toString(),
      ordenDetalleId: json['ordenDetalleId']?.toString() ?? json['orderId']?.toString(),
      eventoId: json['eventoId']?.toString(),
      eventoNombre: (json['eventoNombre'] ?? json['eventName'] ?? 'Evento').toString(),
      usuarioId: json['usuarioId']?.toString(),
      tipoBoletoNombre: json['tipoBoletoNombre'] ?? json['sectionName'] ?? 'General',
      codigoQr: (json['codigoQr'] ?? json['ticketCode'] ?? json['id'] ?? '').toString(),
      qrImageUrl: parsedQrImage,
      estado: (json['estado'] ?? json['status'] ?? 'Valido').toString(),
      usedAt: json['usedAt'] != null ? DateTime.tryParse(json['usedAt'].toString()) : null,
      fechaEmision: json['fechaEmision'] != null
          ? DateTime.tryParse(json['fechaEmision'].toString()) ?? DateTime.now()
          : (json['createdAt'] != null
              ? DateTime.tryParse(json['createdAt'].toString()) ?? DateTime.now()
              : DateTime.now()),
      asistenteNombre: json['asistenteNombre'] ?? json['attendeeName'],
      precio: (json['precio'] ?? json['price'] ?? 0).toDouble(),
      venueName: json['venueName'] ?? json['lugar'],
      eventStartDate: json['eventStartDate'] != null
          ? DateTime.tryParse(json['eventStartDate'].toString())
          : null,
      qrSeed: json['qrSeed']?.toString(),
      eventStatus: (json['eventStatus'] ?? 'PUBLISHED').toString(),
      refundStatus: json['refundStatus']?.toString(),
      refundRequestedAt: json['refundRequestedAt'] != null
          ? DateTime.tryParse(json['refundRequestedAt'].toString())
          : null,
      refundResolvedAt: json['refundResolvedAt'] != null
          ? DateTime.tryParse(json['refundResolvedAt'].toString())
          : null,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'ordenDetalleId': ordenDetalleId,
      'eventoId': eventoId,
      'eventoNombre': eventoNombre,
      'usuarioId': usuarioId,
      'tipoBoletoNombre': tipoBoletoNombre,
      'codigoQr': codigoQr,
      'qrImageUrl': qrImageUrl,
      'estado': estado,
      'usedAt': usedAt?.toIso8601String(),
      'fechaEmision': fechaEmision.toIso8601String(),
      'asistenteNombre': asistenteNombre,
      'precio': precio,
      'venueName': venueName,
      'eventStartDate': eventStartDate?.toIso8601String(),
      'qrSeed': qrSeed,
      'eventStatus': eventStatus,
      'refundStatus': refundStatus,
      'refundRequestedAt': refundRequestedAt?.toIso8601String(),
      'refundResolvedAt': refundResolvedAt?.toIso8601String(),
    };
  }
}
