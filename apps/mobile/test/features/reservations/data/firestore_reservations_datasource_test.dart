import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:fake_cloud_firestore/fake_cloud_firestore.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/errors/app_failure.dart';
import 'package:transporte_estudiantil/src/features/reservations/data/datasources/firestore_reservations_datasource.dart';
import 'package:transporte_estudiantil/src/features/reservations/domain/entities/reserva.dart';

void main() {
  late FakeFirebaseFirestore db;
  String? uid;

  FirestoreReservationsDataSource crear() =>
      FirestoreReservationsDataSource(firestore: db, currentUid: () => uid);

  Future<void> sembrarSalida({
    String estado = 'programada',
    int disponibles = 5,
  }) async {
    await db.collection('rutas').doc('r1').set({'nombre': 'Cuernavaca Centro'});
    await db.collection('paradas').doc('p1').set({
      'rutaId': 'r1',
      'orden': 1,
      'nombre': 'Centro',
    });
    await db.collection('paradas').doc('p2').set({
      'rutaId': 'r1',
      'orden': 2,
      'nombre': 'UTEZ',
    });
    await db.collection('salidas').doc('s1').set({
      'rutaId': 'r1',
      'estado': estado,
      'fechaHoraSalida': Timestamp.fromDate(DateTime(2030, 1, 1, 7)),
      'asientosTotales': 10,
      'asientosDisponibles': disponibles,
    });
  }

  Future<int> cupo() async =>
      (await db.collection('salidas').doc('s1').get())
              .data()!['asientosDisponibles']
          as int;

  setUp(() {
    db = FakeFirebaseFirestore();
    uid = 'ana';
  });

  test('lista solo las salidas programadas', () async {
    await sembrarSalida();
    await db.collection('salidas').doc('s2').set({
      'rutaId': 'r1',
      'estado': 'finalizada',
      'fechaHoraSalida': Timestamp.fromDate(DateTime(2030, 1, 2, 7)),
      'asientosTotales': 10,
      'asientosDisponibles': 0,
    });
    final salidas = await crear().fetchSalidas();
    expect(salidas.map((s) => s.id), ['s1']);
    expect(salidas.single.rutaNombre, 'Cuernavaca Centro');
    expect(salidas.single.paradas.map((p) => p.nombre), ['Centro', 'UTEZ']);
  });

  test(
    'el nombre del operador sale de la salida, sin leer su perfil',
    () async {
      await sembrarSalida();
      await db.collection('salidas').doc('s1').update({
        'operadorId': 'op1',
        'operadorNombre': 'Luis Ramírez',
      });
      // Las reglas no dejan a un estudiante leer usuarios/op1: aquí ni existe.
      final salidas = await crear().fetchSalidas();
      expect(salidas.single.operador, 'Luis Ramírez');
    },
  );

  test('sin nombre guardado la salida muestra "Operador"', () async {
    await sembrarSalida();
    final salidas = await crear().fetchSalidas();
    expect(salidas.single.operador, 'Operador');
  });

  test(
    'reservar crea la reserva pendiente de pago y descuenta un lugar',
    () async {
      await sembrarSalida();
      final reserva = await crear().reservar(salidaId: 's1', parada: 'UTEZ');
      expect(reserva.folio, 's1_ana');
      expect(reserva.estado, EstadoReserva.pendientePago);
      expect(reserva.parada.nombre, 'UTEZ');
      expect(await cupo(), 4);
      final doc = await db.collection('reservas').doc('s1_ana').get();
      expect(doc.data()!['estudianteId'], 'ana');
      expect(doc.data()!['paradaId'], 'p2');
    },
  );

  test('no se puede reservar dos veces la misma salida', () async {
    await sembrarSalida();
    await crear().reservar(salidaId: 's1', parada: 'UTEZ');
    expect(
      crear().reservar(salidaId: 's1', parada: 'UTEZ'),
      throwsA(isA<GenericFailure>()),
    );
    expect(await cupo(), 4);
  });

  test('sin lugares no reserva', () async {
    await sembrarSalida(disponibles: 0);
    await expectLater(
      crear().reservar(salidaId: 's1', parada: 'UTEZ'),
      throwsA(isA<GenericFailure>()),
    );
    expect(
      (await db.collection('reservas').doc('s1_ana').get()).exists,
      isFalse,
    );
  });

  test('una salida que ya no está programada no admite reservas', () async {
    await sembrarSalida(estado: 'enCurso');
    expect(
      crear().reservar(salidaId: 's1', parada: 'UTEZ'),
      throwsA(isA<GenericFailure>()),
    );
  });

  test('una salida inexistente falla con mensaje claro', () async {
    expect(
      crear().reservar(salidaId: 'nada', parada: 'UTEZ'),
      throwsA(isA<GenericFailure>()),
    );
  });

  test('sin sesión no reserva ni lista reservas', () async {
    await sembrarSalida();
    uid = null;
    expect(
      crear().reservar(salidaId: 's1', parada: 'UTEZ'),
      throwsA(isA<GenericFailure>()),
    );
    expect(crear().fetchMisReservas(), throwsA(isA<GenericFailure>()));
  });

  test('cancelar libera el lugar y guarda el motivo', () async {
    await sembrarSalida();
    await crear().reservar(salidaId: 's1', parada: 'UTEZ');
    final cancelada = await crear().cancelar(
      folio: 's1_ana',
      motivo: '  Cambio de horario ',
    );
    expect(cancelada.estado, EstadoReserva.cancelada);
    expect(await cupo(), 5);
    final doc = await db.collection('reservas').doc('s1_ana').get();
    expect(doc.data()!['motivoCancelacion'], 'Cambio de horario');
  });

  test('no se cancela dos veces ni la reserva de otra persona', () async {
    await sembrarSalida();
    await crear().reservar(salidaId: 's1', parada: 'UTEZ');
    await crear().cancelar(folio: 's1_ana', motivo: 'x');
    await expectLater(
      crear().cancelar(folio: 's1_ana', motivo: 'x'),
      throwsA(isA<GenericFailure>()),
    );
    expect(await cupo(), 5);

    await db.collection('reservas').doc('s1_beto').set({
      'salidaId': 's1',
      'estudianteId': 'beto',
      'estado': 'reservada',
    });
    await expectLater(
      crear().cancelar(folio: 's1_beto', motivo: 'x'),
      throwsA(isA<GenericFailure>()),
    );
  });

  test('mis reservas solo trae las propias, la más reciente primero', () async {
    await sembrarSalida();
    await db.collection('reservas').doc('s1_ana').set({
      'salidaId': 's1',
      'estudianteId': 'ana',
      'paradaId': 'p1',
      'estado': 'reservada',
      'creadaEn': Timestamp.fromDate(DateTime(2029, 12, 1)),
    });
    await db.collection('reservas').doc('s1_beto').set({
      'salidaId': 's1',
      'estudianteId': 'beto',
      'paradaId': 'p1',
      'estado': 'reservada',
      'creadaEn': Timestamp.fromDate(DateTime(2029, 12, 2)),
    });
    final mias = await crear().fetchMisReservas();
    expect(mias.map((r) => r.folio), ['s1_ana']);
  });

  test('ver la reserva de otra persona se trata como inexistente', () async {
    await sembrarSalida();
    await db.collection('reservas').doc('s1_beto').set({
      'salidaId': 's1',
      'estudianteId': 'beto',
      'estado': 'reservada',
    });
    expect(crear().fetchReserva('s1_beto'), throwsA(isA<GenericFailure>()));
  });
}
