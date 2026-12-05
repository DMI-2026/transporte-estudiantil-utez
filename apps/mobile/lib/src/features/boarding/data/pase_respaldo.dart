import 'package:shared_preferences/shared_preferences.dart';

import '../../../core/errors/app_failure.dart';
import 'pase_gateway.dart';

/// Guarda el último pase de cada reserva en el teléfono (#142).
abstract interface class PaseCacheStore {
  Future<String?> leer(String reservaId);
  Future<void> guardar(String reservaId, String payload);
}

class MemoriaPaseCache implements PaseCacheStore {
  final _pases = <String, String>{};

  @override
  Future<String?> leer(String reservaId) async => _pases[reservaId];

  @override
  Future<void> guardar(String reservaId, String payload) async =>
      _pases[reservaId] = payload;
}

class PreferenciasPaseCache implements PaseCacheStore {
  const PreferenciasPaseCache();

  static String _clave(String reservaId) => 'pase_abordaje_$reservaId';

  @override
  Future<String?> leer(String reservaId) async =>
      (await SharedPreferences.getInstance()).getString(_clave(reservaId));

  @override
  Future<void> guardar(String reservaId, String payload) async =>
      (await SharedPreferences.getInstance()).setString(
        _clave(reservaId),
        payload,
      );
}

/// Pide el pase al servidor y lo guarda; si no hay conexión, devuelve el
/// último guardado para que el estudiante pueda abordar sin señal (#142).
class PaseConRespaldo implements PaseGateway {
  PaseConRespaldo(this.servidor, {PaseCacheStore? cache})
    : cache = cache ?? const PreferenciasPaseCache();

  final PaseGateway servidor;
  final PaseCacheStore cache;

  /// true si el último pase entregado vino del teléfono y no del servidor.
  bool ultimoFueGuardado = false;

  @override
  Future<String> obtenerPayload(String reservaId) async {
    try {
      final payload = await servidor.obtenerPayload(reservaId);
      ultimoFueGuardado = false;
      try {
        await cache.guardar(reservaId, payload);
      } catch (_) {
        // Si no se puede guardar, el pase igual se muestra.
      }
      return payload;
    } on AppFailure {
      final guardado = await _leerGuardado(reservaId);
      if (guardado == null) rethrow;
      ultimoFueGuardado = true;
      return guardado;
    }
  }

  Future<String?> _leerGuardado(String reservaId) async {
    try {
      return await cache.leer(reservaId);
    } catch (_) {
      return null;
    }
  }
}
