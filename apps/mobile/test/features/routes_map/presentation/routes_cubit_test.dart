import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/errors/app_failure.dart';
import 'package:transporte_estudiantil/src/core/services/ubicacion_service.dart';
import 'package:transporte_estudiantil/src/core/widgets/ui_state.dart';
import 'package:transporte_estudiantil/src/features/routes_map/domain/entities/bus_route.dart';
import 'package:transporte_estudiantil/src/features/routes_map/presentation/routes_cubit.dart';

import '../../../fakes/fake_routes_repository.dart';
import '../../../fakes/fake_ubicacion_service.dart';

void main() {
  final rutas = [FixturesRutas.ruta, FixturesRutas.otra];

  test('carga las rutas y elige la primera', () async {
    final cubit = RoutesCubit(FakeRoutesRepository(routes: rutas));
    await cubit.load();

    expect((cubit.state.routes as UiData<List<BusRoute>>).value, rutas);
    expect(cubit.state.rutaSeleccionada?.id, 'r1');
    cubit.seleccionar('r2');
    expect(cubit.state.rutaSeleccionada?.id, 'r2');
  });

  test('un fallo al cargar se muestra con reintento', () async {
    final cubit = RoutesCubit(
      FakeRoutesRepository(fetchFailure: const NetworkFailure()),
    );
    await cubit.load();
    expect(cubit.state.routes, isA<UiError<List<BusRoute>>>());
  });

  test('con permiso encuentra la parada más cercana y elige su ruta', () async {
    final gps = FakeUbicacionService()
      ..posicion = const Coordenada(latitud: 18.8531, longitud: -99.2261);
    final cubit = RoutesCubit(
      FakeRoutesRepository(routes: rutas),
      ubicacion: gps,
    );
    await cubit.load();

    await cubit.buscarParadaCercana();

    expect(cubit.state.cercana?.parada.nombre, 'Temixco');
    expect(cubit.state.rutaSeleccionada?.id, 'r2');
    expect(cubit.state.mostrarLista, isFalse);
  });

  test('sin permiso ofrece elegir la parada de la lista', () async {
    final gps = FakeUbicacionService(permiso: PermisoUbicacion.denegado);
    final cubit = RoutesCubit(
      FakeRoutesRepository(routes: rutas),
      ubicacion: gps,
    );
    await cubit.load();

    await cubit.buscarParadaCercana();

    expect(cubit.state.cercana, isNull);
    expect(cubit.state.mostrarLista, isTrue);
    expect(cubit.state.mensajeCercana, contains('permiso'));
    expect(gps.lecturas, 0);
  });
}
