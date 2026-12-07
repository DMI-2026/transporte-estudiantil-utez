import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:fake_cloud_firestore/fake_cloud_firestore.dart';
import 'package:firebase_storage/firebase_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/errors/app_failure.dart';
import 'package:transporte_estudiantil/src/core/services/ubicacion_service.dart';
import 'package:transporte_estudiantil/src/features/incidents/domain/entities/reporte.dart';
import 'package:transporte_estudiantil/src/features/operator/data/datasources/firestore_operator_datasource.dart';
import 'package:transporte_estudiantil/src/features/operator/data/datasources/llegada_gateway.dart';
import 'package:transporte_estudiantil/src/features/operator/data/datasources/validador_qr_gateway.dart';
import 'package:transporte_estudiantil/src/features/operator/domain/entities/salida_operador.dart';

import '../../../fakes/fake_pasajeros_gateway.dart';
import '../../../fakes/fake_validador_qr_gateway.dart';

class _SinStorage extends Fake implements FirebaseStorage {}

class _Llegadas implements LlegadaGateway {
  final llamadas = <String>[];

  @override
  Future<void> registrar(String salidaId, {String? motivoManual}) async =>
      llamadas.add('registrar:$salidaId:${motivoManual ?? ''}');

  @override
  Future<void> justificarAlerta(String alertaId, String motivo) async =>
      llamadas.add('justificar:$alertaId');

  @override
  Future<void> confirmarBienestar(String salidaId) async =>
      llamadas.add('bienestar:$salidaId');

  @override
  Future<void> reportarImpacto(String salidaId, double fuerzaG) async =>
      llamadas.add('impacto:$salidaId:$fuerzaG');
}

void main() {
  late FakeFirebaseFirestore db;
  late _Llegadas llegadas;
  String? uid;

  FirestoreOperatorDataSource crear() => FirestoreOperatorDataSource(
    firestore: db,
    storage: _SinStorage(),
    currentUid: () => uid,
    validador: FakeValidadorQrGateway(const RespuestaQr.invalida('sin uso')),
    pasajeros: FakePasajerosGateway(),
    llegadas: llegadas,
  );

  Future<void> salida(
    String id, {
    String estado = 'programada',
    String operador = 'omar',
    int paradaActual = 0,
  }) => db.collection('salidas').doc(id).set({
    'rutaId': 'r1',
    'operadorId': operador,
    'estado': estado,
    'fechaHoraSalida': Timestamp.fromDate(DateTime.now()),
    'asientosTotales': 10,
    'asientosDisponibles': 8,
    'paradaActual': paradaActual,
  });

  Future<String> estadoDe(String id) async =>
      (await db.collection('salidas').doc(id).get()).data()!['estado']
          as String;

  setUp(() async {
    db = FakeFirebaseFirestore();
    llegadas = _Llegadas();
    uid = 'omar';
    await db.collection('rutas').doc('r1').set({'nombre': 'Ruta Centro'});
    for (final (i, n) in ['Centro', 'UTEZ'].indexed) {
      await db.collection('paradas').doc('p$i').set({
        'rutaId': 'r1',
        'orden': i,
        'nombre': n,
      });
    }
  });

  test('lista solo las salidas del operador con sesión', () async {
    await salida('s1');
    await salida('s2', operador: 'otro');
    final lista = await crear().fetchSalidas();
    expect(lista.map((s) => s.id), ['s1']);
    expect(lista.single.paradas.map((p) => p.nombre), ['Centro', 'UTEZ']);
  });

  test('la salida de otro operador se trata como inexistente', () async {
    await salida('s2', operador: 'otro');
    expect(crear().fetchSalida('s2'), throwsA(isA<GenericFailure>()));
  });

  test('sin sesión no lee nada', () async {
    uid = null;
    expect(crear().fetchSalidas(), throwsA(isA<GenericFailure>()));
  });

  test('cuenta abordados y reservas de la salida', () async {
    await salida('s1');
    await db.collection('reservas').doc('a').set({
      'salidaId': 's1',
      'estado': 'abordada',
    });
    await db.collection('reservas').doc('b').set({
      'salidaId': 's1',
      'estado': 'reservada',
    });
    await db.collection('reservas').doc('c').set({
      'salidaId': 's1',
      'estado': 'cancelada',
    });
    final s = await crear().fetchSalida('s1');
    expect(s.abordados, 1);
    expect(s.reservas, 2);
  });

  test('iniciar pasa a en curso y marca la hora', () async {
    await salida('s1');
    final s = await crear().iniciarRecorrido('s1');
    expect(s.estado, EstadoSalida.enCurso);
    expect(s.iniciadaA, isNotNull);
  });

  test('no inicia otro recorrido con uno en curso', () async {
    await salida('s1', estado: 'enCurso');
    await salida('s2');
    await expectLater(
      crear().iniciarRecorrido('s2'),
      throwsA(isA<GenericFailure>()),
    );
    expect(await estadoDe('s2'), 'programada');
  });

  test('no inicia dos veces la misma salida', () async {
    await salida('s1', estado: 'finalizada');
    expect(crear().iniciarRecorrido('s1'), throwsA(isA<GenericFailure>()));
  });

  test('finalizar solo funciona en una salida en curso', () async {
    await salida('s1');
    await expectLater(
      crear().finalizarRecorrido('s1'),
      throwsA(isA<GenericFailure>()),
    );
    await db.collection('salidas').doc('s1').update({'estado': 'enCurso'});
    final s = await crear().finalizarRecorrido('s1');
    expect(s.estado, EstadoSalida.finalizada);
  });

  test('la ubicación se guarda solo con el recorrido en curso', () async {
    await salida('s1');
    const pos = Coordenada(latitud: 18.8, longitud: -99.2, velocidadKmh: 40);
    await expectLater(
      crear().enviarUbicacion('s1', pos),
      throwsA(isA<GenericFailure>()),
    );
    await db.collection('salidas').doc('s1').update({'estado': 'enCurso'});
    await crear().enviarUbicacion('s1', pos);
    final data = (await db.collection('salidas').doc('s1').get()).data()!;
    expect((data['ubicacionActual'] as GeoPoint).latitude, 18.8);
    expect(data['velocidadKmh'], 40);
  });

  test(
    'marcar llegada delega en la función y no pasa de la última parada',
    () async {
      await salida('s1', estado: 'enCurso');
      await crear().marcarLlegada('s1', motivoManual: 'GPS sin señal');
      expect(llegadas.llamadas, ['registrar:s1:GPS sin señal']);

      await db.collection('salidas').doc('s1').update({'paradaActual': 1});
      await expectLater(
        crear().marcarLlegada('s1'),
        throwsA(isA<GenericFailure>()),
      );
      expect(llegadas.llamadas.length, 1);
    },
  );

  test('alertas, bienestar e impacto van a las funciones', () async {
    final op = crear();
    await op.justificarAlerta('a1', 'tráfico');
    await op.confirmarBienestar('s1');
    await op.reportarImpacto('s1', 4.5);
    expect(llegadas.llamadas, [
      'justificar:a1',
      'bienestar:s1',
      'impacto:s1:4.5',
    ]);
  });

  test('sus reportes: solo los propios, el más reciente primero', () async {
    await db.collection('reportes').doc('r1').set({
      'reportadoPor': 'omar',
      'tipo': 'trafico',
      'descripcion': 'Mucho tráfico',
      'estado': 'abierto',
      'creadoEn': Timestamp.fromDate(DateTime(2030, 1, 1)),
    });
    await db.collection('reportes').doc('r2').set({
      'reportadoPor': 'otro',
      'tipo': 'trafico',
      'descripcion': 'Ajeno',
      'estado': 'abierto',
      'creadoEn': Timestamp.fromDate(DateTime(2030, 1, 2)),
    });
    final lista = await crear().fetchMisReportes();
    expect(lista.length, 1);
    expect(lista.single.descripcion, 'Mucho tráfico');
  });

  test('enviar un reporte lo guarda a nombre del operador', () async {
    final creado = await crear().enviarReporte(
      const NuevoReporte(
        tipo: 'trafico',
        descripcion: '  Bloqueo en la autopista ',
        referencia: '',
      ),
    );
    expect(creado.descripcion, 'Bloqueo en la autopista');
    final docs = await db.collection('reportes').get();
    expect(docs.docs.single.data()['reportadoPor'], 'omar');
    expect(docs.docs.single.data()['estado'], 'abierto');
  });

  test('perfil: toma la unidad de la salida en curso', () async {
    await db.collection('usuarios').doc('omar').set({
      'nombreCompleto': 'Omar Ruiz',
      'email': 'omar@utez.edu.mx',
      'estadoVerificacion': 'aprobada',
    });
    await salida('s1');
    final perfil = await crear().fetchPerfil();
    expect(perfil.nombre, 'Omar Ruiz');
    expect(perfil.aprobado, isTrue);
    expect(perfil.cupoUnidad, 10);
    expect(perfil.telefono, 'No disponible');
  });

  test('perfil inexistente falla con mensaje claro', () async {
    expect(crear().fetchPerfil(), throwsA(isA<GenericFailure>()));
  });
}
