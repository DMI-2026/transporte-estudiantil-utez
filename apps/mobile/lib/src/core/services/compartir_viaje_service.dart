import 'package:cloud_functions/cloud_functions.dart';
import 'package:share_plus/share_plus.dart';

import '../errors/app_failure.dart';

/// Enlace público de un viaje en curso (#117). Lo crea Cloud Functions y
/// caduca al terminar la salida.
abstract interface class CompartirViajeService {
  Future<({String token, String url})> crearEnlace(String salidaId);

  Future<void> dejarDeCompartir(String token);
}

/// Abre el menú nativo de compartir del teléfono.
abstract interface class Compartidor {
  /// true si el usuario eligió una app para compartir.
  Future<bool> compartir(String texto);
}

class SharePlusCompartidor implements Compartidor {
  const SharePlusCompartidor();

  @override
  Future<bool> compartir(String texto) async {
    final r = await SharePlus.instance.share(
      ShareParams(text: texto, subject: 'Mi viaje en Transporte UTEZ'),
    );
    return r.status != ShareResultStatus.dismissed;
  }
}

class DemoCompartirViajeService implements CompartirViajeService {
  const DemoCompartirViajeService();

  @override
  Future<({String token, String url})> crearEnlace(String salidaId) async =>
      (token: 'demo', url: 'https://example.com/viaje-demo');

  @override
  Future<void> dejarDeCompartir(String token) async {}
}

class CallableCompartirViajeService implements CompartirViajeService {
  CallableCompartirViajeService(this.functions);

  final FirebaseFunctions functions;

  @override
  Future<({String token, String url})> crearEnlace(String salidaId) async {
    try {
      final r = await functions
          .httpsCallable('compartirViaje')
          .call<Object?>({'salidaId': salidaId})
          .timeout(const Duration(seconds: 10));
      final data = r.data;
      final token = data is Map ? data['token'] : null;
      final url = data is Map ? data['url'] : null;
      if (token is! String || url is! String) {
        throw const GenericFailure('No se pudo crear el enlace.');
      }
      return (token: token, url: url);
    } on FirebaseFunctionsException catch (e) {
      throw switch (e.code) {
        'failed-precondition' => const GenericFailure(
          'Solo puedes compartir un viaje en curso.',
        ),
        'unavailable' || 'deadline-exceeded' => const NetworkFailure(),
        _ => const GenericFailure('No se pudo crear el enlace.'),
      };
    } on AppFailure {
      rethrow;
    } catch (_) {
      throw const NetworkFailure();
    }
  }

  @override
  Future<void> dejarDeCompartir(String token) async {
    try {
      await functions
          .httpsCallable('dejarDeCompartir')
          .call<Object?>({'token': token})
          .timeout(const Duration(seconds: 10));
    } on FirebaseFunctionsException {
      throw const GenericFailure('No se pudo dejar de compartir.');
    } catch (_) {
      throw const NetworkFailure();
    }
  }
}
