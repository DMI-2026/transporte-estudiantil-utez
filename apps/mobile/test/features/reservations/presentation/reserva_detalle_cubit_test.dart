import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/errors/app_failure.dart';
import 'package:transporte_estudiantil/src/core/widgets/ui_state.dart';
import 'package:transporte_estudiantil/src/features/reservations/domain/entities/reserva.dart';
import 'package:transporte_estudiantil/src/features/reservations/presentation/detalle/reserva_detalle_cubit.dart';

import '../../../fakes/fake_reservations_repository.dart';

void main() {
  final folio = FixturesEstudiante.activa.folio;

  test('carga la reserva por folio', () async {
    final cubit = ReservaDetalleCubit(FakeReservationsRepository(), folio);
    expect(cubit.state, isA<UiLoading>());
    await cubit.load();
    expect((cubit.state as UiData<Reserva>).value.folio, folio);
  });

  test('un folio inexistente muestra error con reintento', () async {
    final cubit = ReservaDetalleCubit(
      FakeReservationsRepository(),
      'NO-EXISTE',
    );
    await cubit.load();
    final error = cubit.state as UiError;
    expect(error.message, contains('No encontramos'));
    expect(error.onRetry, isNotNull);
  });

  test('un fallo de red se recupera al reintentar', () async {
    final repo = FakeReservationsRepository(failure: const NetworkFailure());
    final cubit = ReservaDetalleCubit(repo, folio);
    await cubit.load();
    final error = cubit.state as UiError;
    repo.failure = null;
    error.onRetry!();
    await Future<void>.delayed(Duration.zero);
    expect(cubit.state, isA<UiData<Reserva>>());
  });
}
