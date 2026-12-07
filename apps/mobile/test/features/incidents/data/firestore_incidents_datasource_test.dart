import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:fake_cloud_firestore/fake_cloud_firestore.dart';
import 'package:firebase_storage/firebase_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/errors/app_failure.dart';
import 'package:transporte_estudiantil/src/features/incidents/data/datasources/firestore_incidents_datasource.dart';
import 'package:transporte_estudiantil/src/features/incidents/data/repositories/incidents_repository_impl.dart';
import 'package:transporte_estudiantil/src/features/incidents/domain/entities/reporte.dart';

/// Storage que no se usa en estos casos (reportes sin foto).
class _SinStorage extends Fake implements FirebaseStorage {}

void main() {
  late FakeFirebaseFirestore db;
  String? uid;

  FirestoreIncidentsDataSource crear() => FirestoreIncidentsDataSource(
    firestore: db,
    storage: _SinStorage(),
    currentUid: () => uid,
  );

  setUp(() {
    db = FakeFirebaseFirestore();
    uid = 'ana';
  });

  Future<void> sembrar(String id, String reportadoPor, DateTime fecha) =>
      db.collection('reportes').doc(id).set({
        'reportadoPor': reportadoPor,
        'tipo': 'Tráfico',
        'descripcion': 'Mucho tráfico',
        'estado': 'abierto',
        'creadoEn': Timestamp.fromDate(fecha),
        'salidaId': 'SAL-1',
      });

  test('lista solo los reportes propios, del más nuevo al más viejo', () async {
    await sembrar('viejo', 'ana', DateTime(2026, 12, 1));
    await sembrar('nuevo', 'ana', DateTime(2026, 12, 5));
    await sembrar('ajeno', 'beto', DateTime(2026, 12, 6));

    final lista = await crear().fetchMisReportes();

    expect(lista.map((r) => r.folio), ['nuevo', 'viejo']);
  });

  test('omite documentos con datos inválidos en vez de fallar', () async {
    await sembrar('bueno', 'ana', DateTime(2026, 12, 1));
    await db.collection('reportes').doc('roto').set({
      'reportadoPor': 'ana',
      'tipo': '',
      'estado': 'abierto',
      'creadoEn': Timestamp.fromDate(DateTime(2026, 12, 2)),
    });

    final lista = await crear().fetchMisReportes();

    expect(lista.map((r) => r.folio), ['bueno']);
  });

  test('sin sesión pide iniciar sesión', () async {
    uid = null;
    expect(crear().fetchMisReportes(), throwsA(isA<GenericFailure>()));
  });

  test('enviar guarda el reporte abierto con la salida y el autor', () async {
    final creado = await crear().enviar(
      const NuevoReporte(
        tipo: 'Accidente',
        referencia: 'SAL-7 · Combi 02',
        descripcion: '  Choque leve  ',
      ),
    );

    expect(creado.estado, EstadoReporte.abierto);
    expect(creado.descripcion, 'Choque leve');
    final doc = await db.collection('reportes').doc(creado.folio).get();
    expect(doc['reportadoPor'], 'ana');
    expect(doc['salidaId'], 'SAL-7');
    expect(doc['estado'], 'abierto');
  });

  test(
    'el repositorio convierte excepciones en un resultado con falla',
    () async {
      uid = null;
      final repo = IncidentsRepositoryImpl(crear());

      final resultado = await repo.fetchMisReportes();

      expect(resultado.value, isNull);
      expect(resultado.failure, isA<GenericFailure>());
    },
  );

  test('el repositorio devuelve el valor cuando todo sale bien', () async {
    await sembrar('r1', 'ana', DateTime(2026, 12, 1));
    final repo = IncidentsRepositoryImpl(crear());

    final resultado = await repo.fetchMisReportes();

    expect(resultado.failure, isNull);
    expect(resultado.value, hasLength(1));
  });
}
