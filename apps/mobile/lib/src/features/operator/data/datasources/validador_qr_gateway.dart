import 'package:cloud_functions/cloud_functions.dart';

import '../../../../core/errors/app_failure.dart';
import '../../../../core/logging/app_logger.dart';
import '../../domain/entities/pasajero.dart';
import '../../domain/entities/salida_operador.dart';

/// Pase que muestra el estudiante: `{reservaId}|{salidaId}|{secreto}`.
class PaseEscaneado {
  const PaseEscaneado._(this.reservaId, this.contenido);

  final String reservaId;
  final String contenido;

  /// Null si el código leído no tiene forma de pase.
  static PaseEscaneado? desde(String contenido) {
    final partes = contenido.split('|');
    if (partes.length != 3 ||
        partes.any((p) => p.isEmpty) ||
        partes.first.contains('/')) {
      return null;
    }
    return PaseEscaneado._(partes.first, contenido);
  }
}

/// Respuesta de la validación en el servidor.
class RespuestaQr {
  const RespuestaQr.valida({required String this.pasajero, this.paradaId})
    : motivo = null;

  const RespuestaQr.invalida(String this.motivo)
    : pasajero = null,
      paradaId = null;

  final String? pasajero;
  final String? paradaId;
  final String? motivo;
}

/// La validación y el cambio a `abordada` ocurren solo en el servidor (D-06).
abstract interface class ValidadorQrGateway {
  Future<RespuestaQr> validar(String salidaId, PaseEscaneado pase);
}

Future<LecturaQr> validarPase({
  required ValidadorQrGateway gateway,
  required String contenido,
  required String salidaId,
  required Future<SalidaOperador> Function() salidaActual,
  required Future<String> Function(String paradaId) nombreParada,
}) async {
  final pase = PaseEscaneado.desde(contenido);
  if (pase == null) {
    return LecturaQr.invalida(
      motivo: 'Este código no es un pase de abordaje.',
      salida: await salidaActual(),
    );
  }
  final respuesta = await gateway.validar(salidaId, pase);
  final salida = await salidaActual();
  final nombre = respuesta.pasajero;
  if (nombre == null) {
    return LecturaQr.invalida(motivo: respuesta.motivo!, salida: salida);
  }
  final paradaId = respuesta.paradaId;
  return LecturaQr.valida(
    pasajero: Pasajero(
      folio: pase.reservaId,
      nombre: nombre,
      parada: paradaId == null ? 'Parada' : await nombreParada(paradaId),
      estado: EstadoAbordaje.abordada,
    ),
    salida: salida,
  );
}

class CallableValidadorQrGateway implements ValidadorQrGateway {
  CallableValidadorQrGateway(this.functions);

  final FirebaseFunctions functions;

  @override
  Future<RespuestaQr> validar(String salidaId, PaseEscaneado pase) async {
    try {
      final result = await functions
          .httpsCallable(
            'validarQrAbordaje',
            options: HttpsCallableOptions(timeout: const Duration(seconds: 10)),
          )
          .call({
            'salidaId': salidaId,
            'reservaId': pase.reservaId,
            'qrScaneado': pase.contenido,
          });
      final data = result.data as Map;
      if (data['valido'] == true) {
        return RespuestaQr.valida(
          pasajero: data['pasajero'] as String? ?? 'Estudiante',
          paradaId: data['paradaId'] as String?,
        );
      }
      return RespuestaQr.invalida(data['motivo'] as String? ?? 'QR no válido.');
    } on FirebaseFunctionsException catch (e) {
      throw switch (e.code) {
        'permission-denied' => const GenericFailure(
          'Solo el operador asignado puede validar abordajes.',
        ),
        'failed-precondition' => const GenericFailure(
          'Inicia el recorrido y muestra el QR de abordaje antes de escanear.',
        ),
        'unavailable' || 'deadline-exceeded' => const NetworkFailure(),
        _ => const GenericFailure('No se pudo validar el QR.'),
      };
    } catch (e, st) {
      AppLogger.error('validador_qr_gateway.dart: $e\n$st');
      throw const GenericFailure('No se pudo validar el QR.');
    }
  }
}
