import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/services/notificaciones_service.dart';
import 'package:transporte_estudiantil/src/core/services/recordatorio_salida_scheduler.dart';
import 'package:transporte_estudiantil/src/features/profile/domain/entities/perfil_estudiante.dart';
import 'package:transporte_estudiantil/src/features/reservations/domain/entities/reserva.dart';
import 'package:transporte_estudiantil/src/features/reservations/domain/entities/salida.dart';

import '../../fakes/fake_notificaciones_service.dart';
import '../../fakes/fake_profile_repository.dart';

void main() {
  late FakeNotificacionesService notifs;
  late FakeProfileRepository perfil;
  late RecordatorioSalidaScheduler scheduler;

  Reserva reservaFutura() {
    final fecha = DateTime.now().add(const Duration(hours: 2));
    final salida = Salida(
      id: 'SAL-FUT',
      rutaCodigo: 'R01',
      rutaNombre: 'Centro — UTEZ',
      fecha: fecha,
      horaSalida: '06:40',
      horaLlegada: '07:25',
      unidad: 'Combi 01',
      operador: 'Carlos M.',
      cupoTotal: 16,
      reservados: 1,
      paradas: const [
        Parada(nombre: 'Centro', hora: '06:40'),
        Parada(nombre: 'UTEZ', hora: '07:25'),
      ],
    );
    return Reserva(
      folio: 'UTEZ-TEST-1',
      salida: salida,
      parada: salida.paradas.first,
      estado: EstadoReserva.reservada,
      pago: const Pago(
        monto: 20,
        referencia: 'demo',
        metodo: 'demo',
        estado: EstadoPago.aprobado,
      ),
    );
  }

  setUp(() {
    notifs = FakeNotificacionesService();
    perfil = FakeProfileRepository();
    scheduler = RecordatorioSalidaScheduler(notifs, perfil);
  });

  test('programa 15 min antes si preferencias y permiso lo permiten', () async {
    final reserva = reservaFutura();

    await scheduler.sincronizar(reserva);

    expect(notifs.solicitudesPermiso, 1);
    expect(notifs.programadas, hasLength(1));
    final aviso = notifs.programadas.single;
    expect(aviso.id, RecordatorioSalidaScheduler.idDe(reserva.folio));
    expect(
      aviso.cuando,
      reserva.salida.fecha.subtract(RecordatorioSalidaScheduler.anticipacion),
    );
    expect(aviso.titulo, contains('15 minutos'));
  });

  test('no programa si el perfil desactivó recordatorios', () async {
    perfil.preferencias = const PreferenciasNotificacion(
      recordatoriosSalida: false,
    );

    await scheduler.sincronizar(reservaFutura());

    expect(notifs.programadas, isEmpty);
    expect(notifs.solicitudesPermiso, 0);
  });

  test('no programa si el permiso se niega', () async {
    notifs.permiso = PermisoNotificacion.denegado;

    await scheduler.sincronizar(reservaFutura());

    expect(notifs.programadas, isEmpty);
  });

  test('no programa si la reserva aún no está pagada', () async {
    final pendiente = reservaFutura().copyWith(
      estado: EstadoReserva.pendientePago,
    );

    await scheduler.sincronizar(pendiente);

    expect(notifs.programadas, isEmpty);
  });

  test('cancelar elimina el aviso del folio', () async {
    final reserva = reservaFutura();
    await scheduler.sincronizar(reserva);

    await scheduler.cancelar(reserva.folio);

    expect(notifs.canceladas, [RecordatorioSalidaScheduler.idDe(reserva.folio)]);
    expect(notifs.programadas, isEmpty);
  });
}
