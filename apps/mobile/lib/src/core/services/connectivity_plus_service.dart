import 'package:connectivity_plus/connectivity_plus.dart';

import 'conectividad_service.dart';

class ConnectivityPlusService implements ConectividadService {
  ConnectivityPlusService({Connectivity? connectivity})
    : _connectivity = connectivity ?? Connectivity();

  final Connectivity _connectivity;

  @override
  Future<EstadoConectividad> estadoActual() async {
    final lista = await _connectivity.checkConnectivity();
    return _desde(lista);
  }

  @override
  Stream<EstadoConectividad> get cambios =>
      _connectivity.onConnectivityChanged.map(_desde);

  EstadoConectividad _desde(List<ConnectivityResult> lista) {
    final offline = lista.isEmpty ||
        lista.every((r) => r == ConnectivityResult.none);
    return offline ? EstadoConectividad.offline : EstadoConectividad.online;
  }
}
