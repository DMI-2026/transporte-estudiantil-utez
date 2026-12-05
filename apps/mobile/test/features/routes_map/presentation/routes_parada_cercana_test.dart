import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/services/ubicacion_service.dart';
import 'package:transporte_estudiantil/src/core/widgets/ui_state.dart';
import 'package:transporte_estudiantil/src/features/routes_map/domain/entities/bus_route.dart';
import 'package:transporte_estudiantil/src/features/routes_map/domain/entities/parada_ruta.dart';
import 'package:transporte_estudiantil/src/features/routes_map/presentation/routes_cubit.dart';

import '../../../fakes/fake_routes_repository.dart';
import '../../../fakes/fake_ubicacion_service.dart';

void main() {
  const ruta = BusRoute(
    id: 'r1',
    nombre: 'UTEZ — Centro',
    paradas: [
      ParadaRuta(
        nombre: 'Entrada UTEZ',
        latitud: 18.8523,
        longitud: -99.2001,
      ),
      ParadaRuta(
        nombre: 'Centro Cuautla',
        latitud: 18.8778,
        longitud: -99.2194,
      ),
    ],
  );

  test('con GPS encuentra la parada más cercana', () async {
    final gps = FakeUbicacionService()
      ..posicion = const Coordenada(latitud: 18.853, longitud: -99.2005);
    final cubit = RoutesCubit(FakeRoutesRepository(routes: const [ruta]));
    await cubit.load();

    await cubit.buscarParadaMasCercana(gps);

    expect(cubit.state.paradaCercana?.parada.nombre, 'Entrada UTEZ');
    expect(cubit.state.mostrarSeleccionManual, isFalse);
    expect(gps.lecturas, 1);
    await cubit.close();
  });

  test('si niega el permiso abre selección manual', () async {
    final gps = FakeUbicacionService(permiso: PermisoUbicacion.denegado);
    final cubit = RoutesCubit(FakeRoutesRepository(routes: const [ruta]));
    await cubit.load();

    await cubit.buscarParadaMasCercana(gps);

    expect(cubit.state.paradaCercana, isNull);
    expect(cubit.state.mostrarSeleccionManual, isTrue);
    expect(gps.lecturas, 0);
    await cubit.close();
  });

  test('la selección manual no requiere GPS', () async {
    final cubit = RoutesCubit(FakeRoutesRepository(routes: const [ruta]));
    await cubit.load();

    cubit.elegirParadaManual(ruta.paradas.last);

    expect(cubit.state.paradaCercana?.parada.nombre, 'Centro Cuautla');
    expect(cubit.state.routes, isA<UiData<List<BusRoute>>>());
    await cubit.close();
  });
}