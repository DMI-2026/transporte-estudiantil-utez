import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/errors/app_failure.dart';
import 'package:transporte_estudiantil/src/core/widgets/ui_state.dart';
import 'package:transporte_estudiantil/src/features/operator/domain/entities/pasajero.dart';
import 'package:transporte_estudiantil/src/features/operator/presentation/abordaje/lista_abordaje_cubit.dart';

import '../../../fakes/fake_operator_repository.dart';

void main() {
  late StreamController<List<Pasajero>> stream;
  late FakeOperatorRepository repo;
  late ListaAbordajeCubit cubit;

  Future<void> turno() => Future<void>.delayed(Duration.zero);

  setUp(() {
    stream = StreamController<List<Pasajero>>.broadcast();
    repo = FakeOperatorRepository()..flujo = stream.stream;
    cubit = ListaAbordajeCubit(repo, 'SAL-001');
  });

  tearDown(() async {
    await cubit.close();
    await stream.close();
  });

  test('se actualiza sola cuando cambia una reserva', () async {
    await cubit.load();
    stream.add(const [
      Pasajero(
        folio: 'r1',
        nombre: 'Ana',
        parada: 'Centro',
        estado: EstadoAbordaje.reservada,
      ),
    ]);
    await turno();
    expect((cubit.state.lista as UiData<ListaAbordaje>).value.porAbordar, 1);

    stream.add(const [
      Pasajero(
        folio: 'r1',
        nombre: 'Ana',
        parada: 'Centro',
        estado: EstadoAbordaje.abordada,
      ),
    ]);
    await turno();

    final data = (cubit.state.lista as UiData<ListaAbordaje>).value;
    expect(data.abordaron, 1);
    expect(data.porAbordar, 0);
  });

  test('sin reservas muestra el estado vacío', () async {
    await cubit.load();
    stream.add(const []);
    await turno();

    expect(cubit.state.lista, isA<UiEmpty<ListaAbordaje>>());
  });

  test('un error del stream permite reintentar', () async {
    await cubit.load();
    stream.addError(const NetworkFailure());
    await turno();

    final error = cubit.state.lista as UiError<ListaAbordaje>;
    expect(error.message, const NetworkFailure().userMessage);
    expect(error.onRetry, isNotNull);
  });

  test('deja de escuchar al cerrarse', () async {
    await cubit.load();
    expect(stream.hasListener, isTrue);

    await cubit.close();

    expect(stream.hasListener, isFalse);
  });
}
