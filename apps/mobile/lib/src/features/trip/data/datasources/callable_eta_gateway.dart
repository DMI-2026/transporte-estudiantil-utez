import 'package:cloud_functions/cloud_functions.dart';

import '../../../../core/errors/app_failure.dart';
import '../../../../core/utils/reintento_backoff.dart';
import 'eta_gateway.dart';
import '../../../../core/logging/app_logger.dart';

/// Llama `obtenerEtaViaje` en Cloud Functions con backoff ante fallos de red.
class CallableEtaGateway implements EtaGateway {
  CallableEtaGateway(this.functions, {this.intentos = 3});

  final FirebaseFunctions functions;
  final int intentos;

  @override
  Future<({int minutos, String actualizadoA})> obtenerEta({
    required String salidaId,
    required String reservaId,
  }) {
    return conBackoffExponencial(
      () => _unaVez(salidaId: salidaId, reservaId: reservaId),
      intentos: intentos,
      reintentarSi: (e) => e is NetworkFailure,
    );
  }

  Future<({int minutos, String actualizadoA})> _unaVez({
    required String salidaId,
    required String reservaId,
  }) async {
    try {
      final result = await functions
          .httpsCallable(
            'obtenerEtaViaje',
            options: HttpsCallableOptions(timeout: const Duration(seconds: 12)),
          )
          .call({
            'salidaId': salidaId,
            'reservaId': reservaId,
          });
      final data = Map<String, dynamic>.from(result.data as Map);
      final minutos = data['minutos'];
      final actualizado = data['actualizadoEn'];
      if (minutos is! num) {
        throw const GenericFailure('No se pudo obtener el ETA.');
      }
      final iso = actualizado is String ? actualizado : '';
      final hora = iso.length >= 16 ? iso.substring(11, 16) : '--:--';
      return (minutos: minutos.round(), actualizadoA: hora);
    } on FirebaseFunctionsException catch (e) {
      throw switch (e.code) {
        'unavailable' || 'deadline-exceeded' => const NetworkFailure(),
        _ => GenericFailure(e.message ?? 'No se pudo obtener el ETA.'),
      };
    } on AppFailure {
      rethrow;
    } catch (e, st) {
      AppLogger.error('callable_eta_gateway.dart: $e\n$st');
      throw const GenericFailure('No se pudo obtener el ETA.');
    }
  }
}
