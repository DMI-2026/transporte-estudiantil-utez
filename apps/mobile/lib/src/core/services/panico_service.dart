import 'package:cloud_functions/cloud_functions.dart';

import '../errors/app_failure.dart';
import 'ubicacion_service.dart';

/// Botón de pánico (#118): crea una alerta de máxima prioridad para el
/// administrador. La llamada al 911 la hace el usuario con un toque.
abstract interface class PanicoService {
  /// Devuelve el id de la alerta.
  Future<String> activar(String salidaId, {Coordenada? ubicacion});

  /// Cierra la alerta como falsa alarma.
  Future<void> cancelar(String alertaId, String motivo);
}

class DemoPanicoService implements PanicoService {
  const DemoPanicoService();

  @override
  Future<String> activar(String salidaId, {Coordenada? ubicacion}) async =>
      'demo-alerta';

  @override
  Future<void> cancelar(String alertaId, String motivo) async {}
}

class CallablePanicoService implements PanicoService {
  CallablePanicoService(this.functions);

  final FirebaseFunctions functions;

  @override
  Future<String> activar(String salidaId, {Coordenada? ubicacion}) async {
    try {
      final r = await functions
          .httpsCallable('activarPanico')
          .call<Object?>({
            'salidaId': salidaId,
            if (ubicacion != null)
              'ubicacion': {
                'lat': ubicacion.latitud,
                'lng': ubicacion.longitud,
              },
          })
          .timeout(const Duration(seconds: 15));
      final id = r.data is Map ? (r.data as Map)['alertaId'] : null;
      if (id is! String) {
        throw const GenericFailure('No se pudo enviar la alerta.');
      }
      return id;
    } on FirebaseFunctionsException catch (e) {
      throw switch (e.code) {
        'failed-precondition' => const GenericFailure(
          'El botón de pánico funciona durante un viaje en curso.',
        ),
        'unavailable' || 'deadline-exceeded' => const NetworkFailure(),
        _ => const GenericFailure('No se pudo enviar la alerta.'),
      };
    } on AppFailure {
      rethrow;
    } catch (_) {
      throw const NetworkFailure();
    }
  }

  @override
  Future<void> cancelar(String alertaId, String motivo) async {
    try {
      await functions
          .httpsCallable('justificarAlerta')
          .call<Object?>({'alertaId': alertaId, 'motivo': motivo})
          .timeout(const Duration(seconds: 10));
    } catch (_) {
      throw const GenericFailure('No se pudo cancelar la alerta.');
    }
  }
}
