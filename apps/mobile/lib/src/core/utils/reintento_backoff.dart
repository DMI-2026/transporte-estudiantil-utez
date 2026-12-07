/// Ejecuta [accion] con reintentos y espera exponencial.
///
/// [intentos] incluye el primer intento. [inicial] es la primera espera.
Future<T> conBackoffExponencial<T>(
  Future<T> Function() accion, {
  int intentos = 3,
  Duration inicial = const Duration(milliseconds: 400),
  bool Function(Object error)? reintentarSi,
}) async {
  Object? ultimo;
  var espera = inicial;
  for (var i = 0; i < intentos; i++) {
    try {
      return await accion();
    } catch (e) {
      ultimo = e;
      final reintentar = reintentarSi?.call(e) ?? true;
      if (!reintentar || i == intentos - 1) rethrow;
      await Future<void>.delayed(espera);
      espera *= 2;
    }
  }
  throw ultimo!;
}
