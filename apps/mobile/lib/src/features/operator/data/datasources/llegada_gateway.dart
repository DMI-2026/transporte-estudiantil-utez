import 'package:cloud_functions/cloud_functions.dart';

import '../../../../core/errors/app_failure.dart';

/// Registra la llegada a la siguiente parada en Cloud Functions, que compara
/// la última ubicación recibida con la parada (#115).
abstract interface class LlegadaGateway {
  Future<void> registrar(String salidaId, {String? motivoManual});
}

class CallableLlegadaGateway implements LlegadaGateway {
  CallableLlegadaGateway(this.functions);

  final FirebaseFunctions functions;

  @override
  Future<void> registrar(String salidaId, {String? motivoManual}) async {
    try {
      await functions
          .httpsCallable('registrarLlegada')
          .call<Object?>({
            'salidaId': salidaId,
            'motivoManual': ?motivoManual,
          })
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
    } catch (_) {
      throw const NetworkFailure();
    }
  }
}
