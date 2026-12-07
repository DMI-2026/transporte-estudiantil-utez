import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/errors/app_failure.dart';
import 'package:transporte_estudiantil/src/core/widgets/ui_state.dart';
import 'package:transporte_estudiantil/src/features/incidents/domain/entities/reporte.dart';
import 'package:transporte_estudiantil/src/features/incidents/presentation/mis_reportes/mis_reportes_cubit.dart';

import '../../../fakes/fake_incidents_repository.dart';

Reporte _reporte() => Reporte(
  folio: 'INC-001',
  tipo: 'Objeto olvidado',
  descripcion: 'Una sudadera',
  referencia: 'R01 · Combi 01',
  fecha: DateTime(2026, 12, 1, 8),
  estado: EstadoReporte.enRevision,
);

void main() {
  test('sin reportes muestra el estado vacío', () async {
    final cubit = MisReportesCubit(FakeIncidentsRepository());
    expect(cubit.state, isA<UiLoading>());
    await cubit.load();
    expect(cubit.state, isA<UiEmpty>());
  });

  test('con reportes los muestra', () async {
    final cubit = MisReportesCubit(
      FakeIncidentsRepository(reportes: [_reporte()]),
    );
    await cubit.load();
    final estado = cubit.state as UiData<List<Reporte>>;
    expect(estado.value.single.folio, 'INC-001');
  });

  test('un error permite reintentar y recupera al reintentar', () async {
    final repo = FakeIncidentsRepository(
      reportes: [_reporte()],
      failure: const NetworkFailure(),
    );
    final cubit = MisReportesCubit(repo);
    await cubit.load();
    final error = cubit.state as UiError;
    expect(error.onRetry, isNotNull);

    repo.failure = null;
    error.onRetry!();
    await Future<void>.delayed(Duration.zero);
    expect(cubit.state, isA<UiData<List<Reporte>>>());
  });
}
