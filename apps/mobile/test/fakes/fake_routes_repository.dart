import 'package:transporte_estudiantil/src/core/errors/app_failure.dart';
import 'package:transporte_estudiantil/src/core/services/ubicacion_service.dart';
import 'package:transporte_estudiantil/src/features/routes_map/domain/entities/bus_route.dart';
import 'package:transporte_estudiantil/src/features/routes_map/domain/repositories/routes_repository.dart';

class FakeRoutesRepository implements RoutesRepository {
  FakeRoutesRepository({this.routes = const [], this.fetchFailure});

  List<BusRoute> routes;
  AppFailure? fetchFailure;

  @override
  Future<RoutesResult<List<BusRoute>>> fetchRoutes() async {
    if (fetchFailure != null) {
      return (value: null, failure: fetchFailure);
    }
    return (value: routes, failure: null);
  }
}

/// Rutas de ejemplo con paradas ubicadas y dos salidas.
abstract final class FixturesRutas {
  static const centro = ParadaRuta(
    id: 'p1',
    nombre: 'Centro',
    orden: 1,
    ubicacion: Coordenada(latitud: 18.9220, longitud: -99.2342),
  );
  static const jardines = ParadaRuta(
    id: 'p2',
    nombre: 'Jardines',
    orden: 2,
    ubicacion: Coordenada(latitud: 18.8600, longitud: -99.2100),
  );
  static const utez = ParadaRuta(
    id: 'p3',
    nombre: 'UTEZ',
    orden: 3,
    ubicacion: Coordenada(latitud: 18.8466, longitud: -99.2006),
  );

  static final ruta = BusRoute(
    id: 'r1',
    nombre: 'Centro — UTEZ',
    paradas: const [centro, jardines, utez],
    salidas: [DateTime(2026, 12, 8, 6, 30), DateTime(2026, 12, 8, 13)],
  );

  static const otra = BusRoute(
    id: 'r2',
    nombre: 'Temixco — UTEZ',
    paradas: [
      ParadaRuta(
        id: 'q1',
        nombre: 'Temixco',
        orden: 1,
        ubicacion: Coordenada(latitud: 18.8530, longitud: -99.2260),
      ),
    ],
  );
}
