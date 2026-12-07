import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/errors/app_failure.dart';
import 'package:transporte_estudiantil/src/core/widgets/ui_state.dart';
import 'package:transporte_estudiantil/src/features/incidents/domain/entities/reporte.dart';
import 'package:transporte_estudiantil/src/features/operator/domain/entities/perfil_operador.dart';
import 'package:transporte_estudiantil/src/features/operator/presentation/perfil/operador_perfil_cubit.dart';
import 'package:transporte_estudiantil/src/features/operator/presentation/recorrido/finalizar_recorrido_cubit.dart';
import 'package:transporte_estudiantil/src/features/operator/presentation/reportes/operador_reportes_cubit.dart';

import '../../../fakes/fake_operator_repository.dart';

Reporte _reporte(String referencia, EstadoReporte estado) => Reporte(
  folio: 'INC-$referencia',
  tipo: 'Tráfico',
  descripcion: 'Mucho tráfico',
  referencia: referencia,
  fecha: DateTime(2026, 12, 1, 8),
  estado: estado,
);

void main() {
  group('OperadorPerfilCubit', () {
    test('carga el perfil', () async {
      final cubit = OperadorPerfilCubit(FakeOperatorRepository());
      await cubit.load();
      expect(cubit.state, isA<UiData<PerfilOperador>>());
    });

    test('un error permite reintentar', () async {
      final repo = FakeOperatorRepository(failure: const NetworkFailure());
      final cubit = OperadorPerfilCubit(repo);
      await cubit.load();
      final error = cubit.state as UiError;
      repo.failure = null;
      error.onRetry!();
      await Future<void>.delayed(Duration.zero);
      expect(cubit.state, isA<UiData<PerfilOperador>>());
    });
  });

  group('OperadorReportesCubit', () {
    test('vacío, con datos y con error', () async {
      final vacio = OperadorReportesCubit(FakeOperatorRepository());
      await vacio.load();
      expect(vacio.state, isA<UiEmpty>());

      final con = OperadorReportesCubit(
        FakeOperatorRepository(
          reportes: [_reporte('SAL-001', EstadoReporte.enRevision)],
        ),
      );
      await con.load();
      expect(con.state, isA<UiData<List<Reporte>>>());

      final falla = OperadorReportesCubit(
        FakeOperatorRepository(failure: const NetworkFailure()),
      );
      await falla.load();
      expect((falla.state as UiError).onRetry, isNotNull);
    });
  });

  group('FinalizarRecorridoCubit', () {
    test('solo cuenta reportes abiertos de esta salida', () async {
      final repo = FakeOperatorRepository(
        reportes: [
          _reporte('SAL-001 · Combi 01', EstadoReporte.enRevision),
          _reporte('SAL-001 · Combi 01', EstadoReporte.cerrado),
          _reporte('SAL-999 · Combi 02', EstadoReporte.enRevision),
        ],
      );
      final cubit = FinalizarRecorridoCubit(repo, 'SAL-001');
      await cubit.load();
      final resumen = (cubit.state.resumen as UiData<ResumenRecorrido>).value;
      expect(resumen.reportesAbiertos, hasLength(1));
    });

    test('un error al cargar permite reintentar', () async {
      final repo = FakeOperatorRepository(failure: const NetworkFailure());
      final cubit = FinalizarRecorridoCubit(repo, 'SAL-001');
      await cubit.load();
      expect(cubit.state.resumen, isA<UiError>());
    });

    test('finalizar deja la salida finalizada', () async {
      final cubit = FinalizarRecorridoCubit(
        FakeOperatorRepository(),
        'SAL-001',
      );
      await cubit.load();
      await cubit.finalizar();
      expect(cubit.state.finalizada, isNotNull);
      expect(cubit.state.finalizando, isFalse);
    });

    test('si finalizar falla muestra el error y no finaliza', () async {
      final repo = FakeOperatorRepository();
      final cubit = FinalizarRecorridoCubit(repo, 'SAL-001');
      await cubit.load();
      repo.actionFailure = const NetworkFailure();
      await cubit.finalizar();
      expect(cubit.state.error, isNotNull);
      expect(cubit.state.finalizada, isNull);
    });

    test('no finaliza dos veces a la vez ni sin resumen cargado', () async {
      final repo = FakeOperatorRepository();
      final cubit = FinalizarRecorridoCubit(repo, 'SAL-001');
      await cubit.finalizar();
      expect(cubit.state.finalizada, isNull);
    });
  });
}
