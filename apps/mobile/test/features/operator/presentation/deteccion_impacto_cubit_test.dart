import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/errors/app_failure.dart';
import 'package:transporte_estudiantil/src/features/operator/presentation/recorrido/deteccion_impacto_cubit.dart';

import '../../../fakes/fake_impacto_service.dart';
import '../../../fakes/fake_operator_repository.dart';

void main() {
  late FakeOperatorRepository repo;
  late FakeImpactoService sensor;
  var recargas = 0;

  DeteccionImpactoCubit crear(double? velocidad) => DeteccionImpactoCubit(
    repo,
    sensor,
    'SAL-001',
    velocidadKmh: () => velocidad,
    alReportar: () => recargas++,
  )..iniciar();

  setUp(() {
    repo = FakeOperatorRepository();
    sensor = FakeImpactoService();
    recargas = 0;
  });

  test(
    'reporta un golpe fuerte en movimiento y refresca la pantalla',
    () async {
      final cubit = crear(50);
      sensor.controlador.add(5.2);
      await Future<void>.delayed(Duration.zero);
      expect(repo.impactos, [('SAL-001', 5.2)]);
      expect(cubit.state, 1);
      expect(recargas, 1);
      await cubit.close();
    },
  );

  test('ignora golpes con la unidad detenida', () async {
    final cubit = crear(0);
    sensor.controlador.add(8);
    await Future<void>.delayed(Duration.zero);
    expect(repo.impactos, isEmpty);
    await cubit.close();
  });

  test('si el servidor falla no cuenta el impacto', () async {
    repo.actionFailure = const NetworkFailure();
    final cubit = crear(50);
    sensor.controlador.add(6);
    await Future<void>.delayed(Duration.zero);
    expect(cubit.state, 0);
    expect(recargas, 0);
    await cubit.close();
  });

  test('tras detener ya no escucha', () async {
    final cubit = crear(50);
    await cubit.detener();
    sensor.controlador.add(9);
    await Future<void>.delayed(Duration.zero);
    expect(repo.impactos, isEmpty);
    await cubit.close();
  });
}
