import 'package:cloud_functions/cloud_functions.dart';

import '../../../../core/errors/app_failure.dart';
import '../../../../core/logging/app_logger.dart';

/// Registra la llegada a la siguiente parada en Cloud Functions, que compara
/// la última ubicación recibida con la parada (#115).
abstract interface class LlegadaGateway {
  Future<void> registrar(String salidaId, {String? motivoManual});

  /// Explica una alerta de desvío o detención (`justificarAlerta`).
  Future<void> justificarAlerta(String alertaId, String motivo);

  /// Responde "Estoy bien" tras una parada brusca (`confirmarBienestar`).
  Future<void> confirmarBienestar(String salidaId);

  /// Reporta un golpe fuerte del acelerómetro (`reportarImpacto`).
  Future<void> reportarImpacto(String salidaId, double fuerzaG);
}

class CallableLlegadaGateway implements LlegadaGateway {
  CallableLlegadaGateway(this.functions);

  final FirebaseFunctions functions;

  @override
  Future<void> reportarImpacto(String salidaId, double fuerzaG) async {
    try {
      await functions
          .httpsCallable('reportarImpacto')
          .call<Object?>({'salidaId': salidaId, 'fuerzaG': fuerzaG})
          .timeout(const Duration(seconds: 10));
    } catch (e, st) {
      AppLogger.error('llegada_gateway.dart: $e\n$st');
      throw const NetworkFailure();
    }
  }

  @override
  Future<void> confirmarBienestar(String salidaId) async {
    try {
      await functions
          .httpsCallable('confirmarBienestar')
          .call<Object?>({'salidaId': salidaId})
          .timeout(const Duration(seconds: 10));
    } catch (e, st) {
      AppLogger.error('llegada_gateway.dart: $e\n$st');
      throw const NetworkFailure();
    }
  }

  @override
  Future<void> justificarAlerta(String alertaId, String motivo) async {
    try {
      await functions
          .httpsCallable('justificarAlerta')
          .call<Object?>({'alertaId': alertaId, 'motivo': motivo})
          .timeout(const Duration(seconds: 10));
    } on FirebaseFunctionsException catch (e) {
      throw switch (e.code) {
        'invalid-argument' => GenericFailure(e.message ?? 'Escribe el motivo.'),
        'failed-precondition' => const GenericFailure(
          'Esta alerta ya se atendió.',
        ),
        'unavailable' || 'deadline-exceeded' => const NetworkFailure(),
        _ => const GenericFailure('No se pudo enviar el motivo.'),
      };
    } on AppFailure {
      rethrow;
    } catch (e, st) {
      AppLogger.error('llegada_gateway.dart: $e\n$st');
      throw const NetworkFailure();
    }
  }

  @override
  Future<void> registrar(String salidaId, {String? motivoManual}) async {
    try {
      await functions
          .httpsCallable('registrarLlegada')
          .call<Object?>({'salidaId': salidaId, 'motivoManual': ?motivoManual})
          .timeout(const Duration(seconds: 10));
    } on FirebaseFunctionsException catch (e) {
      throw switch (e.code) {
        'failed-precondition' => GenericFailure(
          e.message ?? 'Todavía no estás en la parada.',
        ),
        'permission-denied' => const GenericFailure(
          'Solo el operador asignado registra llegadas.',
        ),
        'unavailable' || 'deadline-exceeded' => const NetworkFailure(),
        _ => const GenericFailure('No se pudo registrar la llegada.'),
      };
    } on AppFailure {
      rethrow;
    } catch (e, st) {
      AppLogger.error('llegada_gateway.dart: $e\n$st');
      throw const NetworkFailure();
    }
  }
}
