import '../../domain/entities/bus_route.dart';

abstract interface class RoutesRemoteDataSource {
  /// Rutas activas con paradas, trazo y próximas salidas.
  Future<List<BusRoute>> fetchRoutes();
}
