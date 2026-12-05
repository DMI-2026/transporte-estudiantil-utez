import 'package:cloud_functions/cloud_functions.dart';

import '../../../../core/errors/app_failure.dart';
import '../../../../core/logging/app_logger.dart';

/// Contenido del QR de abordaje de una salida. El secreto solo lo genera
/// Cloud Functions (D-06); la app no lo guarda ni lo registra.
abstract interface class QrSalidaGateway {
  Future<String> generar(String salidaId);
}

class DemoQrSalidaGateway implements QrSalidaGateway {
  const DemoQrSalidaGateway();

  @override
  Future<String> generar(String salidaId) async => '$salidaId|demo-secret';
}

class CallableQrSalidaGateway implements QrSalidaGateway {
  CallableQrSalidaGateway(this.functions);

  final FirebaseFunctions functions;

  @override
  Future<String> generar(String salidaId) async {
    try {
      final result = await functions.httpsCallable('generarQrSalida').call({
        'salidaId': salidaId,
      });
      final secreto = (result.data as Map)['qrSecret'];
      if (secreto is! String || secreto.isEmpty) {
        throw const GenericFailure('No se pudo generar el QR.');
      }
      return '$salidaId|$secreto';
    } on FirebaseFunctionsException catch (e) {
      throw switch (e.code) {
        'permission-denied' => const GenericFailure(
          'Solo el operador asignado puede generar el QR.',
        ),
        'failed-precondition' => const GenericFailure(
          'El QR solo se genera con el recorrido en curso.',
        ),
        'unavailable' || 'deadline-exceeded' => const NetworkFailure(),
        _ => const GenericFailure('No se pudo generar el QR.'),
      };
    } on AppFailure {
      rethrow;
    } catch (e, st) {
      AppLogger.error('qr_salida_gateway.dart: $e\n$st');
      throw const GenericFailure('No se pudo generar el QR.');
    }
  }
}
