import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/errors/app_failure.dart';
import 'package:transporte_estudiantil/src/core/services/ubicacion_service.dart';
import 'package:transporte_estudiantil/src/features/operator/presentation/recorrido/transmision_ubicacion_cubit.dart';

import '../../../fakes/fake_operator_repository.dart';
import '../../../fakes/fake_ubicacion_service.dart';

void main() {
  late FakeOperatorRepository repo;
  late FakeUbicacionService gps;

  TransmisionUbicacionCubit crear() =>
      TransmisionUbicacionCubit(repo, gps, 'SAL-001');

  setUp(() {
    repo = FakeOperatorRepository();
    gps = FakeUbicacionService();
  });

  testWidgets('envía al iniciar y al menos cada 15 s', (tester) async {
    final cubit = crear();
    cubit.iniciar();
    await tester.pump();
    expect(repo.ubicaciones, hasLength(1));
    expect(cubit.state.estado, EstadoTransmision.compartiendo);

    await tester.pump(const Duration(seconds: 15));
    expect(repo.ubicaciones.length, greaterThanOrEqualTo(2));
    await cubit.close();
  });

  testWidgets('iniciar dos veces no duplica envíos', (tester) async {
    final cubit = crear();
    cubit.iniciar();
    cubit.iniciar();
    await tester.pump();

    expect(repo.ubicaciones, hasLength(1));
    await cubit.close();
  });

  testWidgets('deja de enviar al detener', (tester) async {
    final cubit = crear();
    cubit.iniciar();
    await tester.pump();
    cubit.detener();
    await tester.pump(const Duration(minutes: 1));

    expect(repo.ubicaciones, hasLength(1));
    expect(cubit.state.estado, EstadoTransmision.detenida);
    await cubit.close();
  });

  testWidgets('sin permiso no envía y lo explica', (tester) async {
    gps.permiso = PermisoUbicacion.denegado;
    final cubit = crear();
    cubit.iniciar();
    await tester.pump(const Duration(minutes: 1));

    expect(repo.ubicaciones, isEmpty);
    expect(cubit.state.estado, EstadoTransmision.sinPermiso);
    expect(cubit.state.mensaje, contains('permiso'));
    await cubit.close();
  });

  testWidgets('se detiene si retiran el permiso a medio recorrido', (
    tester,
  ) async {
    final cubit = crear();
    cubit.iniciar();
    await tester.pump();
    gps
      ..falla = true
      ..permiso = PermisoUbicacion.denegado;
    await tester.pump(const Duration(seconds: 15));
    await tester.pump(const Duration(minutes: 1));

    expect(cubit.state.estado, EstadoTransmision.sinPermiso);
    expect(gps.lecturas, 2);
    await cubit.close();
  });

  testWidgets('un fallo de red se informa sin detalle técnico y reintenta', (
    tester,
  ) async {
    repo.actionFailure = const NetworkFailure();
    final cubit = crear();
    cubit.iniciar();
    await tester.pump();
    expect(cubit.state.estado, EstadoTransmision.conError);
    expect(cubit.state.mensaje, const NetworkFailure().userMessage);

    repo.actionFailure = null;
    await tester.pump(const Duration(seconds: 15));
    expect(cubit.state.estado, EstadoTransmision.compartiendo);
    await cubit.close();
  });
}
