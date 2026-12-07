import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/services/ubicacion_service.dart';
import 'package:transporte_estudiantil/src/features/routes_map/domain/entities/bus_route.dart';

import '../../../fakes/fake_routes_repository.dart';

void main() {
  final ruta = FixturesRutas.ruta;

  test('cada parada suma 12 minutos por parada a cada salida', () {
    expect(ruta.horariosDe(FixturesRutas.centro), [
      DateTime(2026, 12, 8, 6, 30),
      DateTime(2026, 12, 8, 13),
    ]);
    expect(
      ruta.horariosDe(FixturesRutas.utez).first,
      DateTime(2026, 12, 8, 6, 54),
    );
  });

  test('sin trazo, la línea del mapa une las paradas', () {
    expect(ruta.linea, hasLength(3));
    final conTrazo = BusRoute(
      id: 'x',
      nombre: 'x',
      paradas: ruta.paradas,
      trazo: const [Coordenada(latitud: 1, longitud: 2)],
    );
    expect(conTrazo.linea, hasLength(1));
  });

  test('encuentra la parada más cercana entre todas las rutas', () {
    // ~60 m de Jardines.
    const yo = Coordenada(latitud: 18.8605, longitud: -99.2102);
    final cercana = paradaMasCercana([ruta, FixturesRutas.otra], yo)!;
    expect(cercana.parada, FixturesRutas.jardines);
    expect(cercana.ruta.id, 'r1');
    expect(cercana.metros, closeTo(60, 15));
  });

  test('sin paradas ubicadas no hay parada cercana', () {
    const sinUbicacion = BusRoute(
      id: 'z',
      nombre: 'z',
      paradas: [ParadaRuta(id: 'a', nombre: 'A', orden: 1)],
    );
    expect(
      paradaMasCercana([
        sinUbicacion,
      ], const Coordenada(latitud: 1, longitud: 1)),
      isNull,
    );
  });
}
