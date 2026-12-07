import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/errors/app_failure.dart';
import 'package:transporte_estudiantil/src/core/services/recordatorio_salida_scheduler.dart';
import 'package:transporte_estudiantil/src/core/widgets/ui_state.dart';
import 'package:transporte_estudiantil/src/features/reservations/domain/entities/reserva.dart';
import 'package:transporte_estudiantil/src/features/reservations/domain/entities/salida.dart';
import 'package:transporte_estudiantil/src/features/reservations/presentation/salidas/salidas_cubit.dart';

import '../../../fakes/fake_notificaciones_service.dart';
import '../../../fakes/fake_profile_repository.dart';
import '../../../fakes/fake_reservations_repository.dart';

void main() {
  test('carga salidas y muestra vacío si no hay', () async {
    final repo = FakeReservationsRepository(salidas: []);
    final cubit = SalidasCubit(repo);

    await cubit.load();

    expect(cubit.state.salidas, isA<UiEmpty>());
  });

  test('error de red se muestra con reintentar', () async {
    final repo = FakeReservationsRepository(failure: const NetworkFailure());
    final cubit = SalidasCubit(repo);

    await cubit.load();

    final state = cubit.state.salidas as UiError;
    expect(state.message, contains('conexión'));
    expect(state.onRetry, isNotNull);
  });

  test('no deja seleccionar una salida llena', () async {
    final cubit = SalidasCubit(
      FakeReservationsRepository(salidas: [FixturesEstudiante.salidaLlena]),
    );
    await cubit.load();

    cubit.seleccionar(FixturesEstudiante.salidaLlena);

    expect(cubit.state.seleccionada, isNull);
    expect(cubit.state.puedeReservar, isFalse);
  });

  test('seleccionar elige la primera parada y reservar crea la reserva', () async {
    final repo = FakeReservationsRepository(reservas: []);
    final cubit = SalidasCubit(repo);
    await cubit.load();

    cubit.seleccionar(FixturesEstudiante.salida);
    expect(cubit.state.parada, 'Centro');
    cubit.elegirParada('Las Palmas');
    await cubit.reservar();

    expect(cubit.state.reservaCreada?.parada.nombre, 'Las Palmas');
    expect(cubit.state.reservando, isFalse);
  });

  test('si falla la reserva muestra el mensaje y permite reintentar', () async {
    final repo = FakeReservationsRepository(
      actionFailure: const GenericFailure('Ya no hay lugares en esta salida.'),
    );
    final cubit = SalidasCubit(repo);
    await cubit.load();
    cubit.seleccionar(FixturesEstudiante.salida);

    await cubit.reservar();

    expect(cubit.state.error, 'Ya no hay lugares en esta salida.');
    expect(cubit.state.reservaCreada, isNull);
    expect(cubit.state.puedeReservar, isTrue);
  });

  test('al quedar reservada programa el recordatorio local', () async {
    final notifs = FakeNotificacionesService();
    final scheduler = RecordatorioSalidaScheduler(
      notifs,
      FakeProfileRepository(),
    );
    final salidaFutura = Salida(
      id: 'SAL-FUT',
      rutaCodigo: 'R01',
      rutaNombre: 'Centro — UTEZ',
      fecha: DateTime.now().add(const Duration(hours: 3)),
      horaSalida: '10:00',
      horaLlegada: '10:40',
      unidad: 'Combi 01',
      operador: 'Carlos M.',
      cupoTotal: 16,
      reservados: 1,
      paradas: const [
        Parada(nombre: 'Centro', hora: '10:00'),
        Parada(nombre: 'UTEZ', hora: '10:40'),
      ],
    );
    final repo = FakeReservationsRepository(
      salidas: [salidaFutura],
      reservas: [],
    );
    final cubit = SalidasCubit(repo, recordatorio: scheduler);
    await cubit.load();
    cubit.seleccionar(salidaFutura);

    await cubit.reservar();

    expect(cubit.state.reservaCreada?.estado, EstadoReserva.reservada);
    expect(notifs.solicitudesPermiso, 1);
    expect(notifs.programadas, hasLength(1));
  });
}
