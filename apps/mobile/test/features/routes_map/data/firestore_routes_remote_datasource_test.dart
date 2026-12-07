import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:fake_cloud_firestore/fake_cloud_firestore.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/features/routes_map/data/datasources/firestore_routes_remote_datasource.dart';

void main() {
  late FakeFirebaseFirestore db;
  final ahora = DateTime(2030, 1, 1, 6);

  FirestoreRoutesRemoteDataSource crear() =>
      FirestoreRoutesRemoteDataSource(db, ahora: () => ahora);

  Future<void> salida(
    String id,
    DateTime fecha, {
    String estado = 'programada',
  }) => db.collection('salidas').doc(id).set({
    'rutaId': 'r1',
    'estado': estado,
    'fechaHoraSalida': Timestamp.fromDate(fecha),
  });

  setUp(() async {
    db = FakeFirebaseFirestore();
    await db.collection('rutas').doc('r1').set({
      'nombre': ' Zona Norte ',
      'descripcion': ' Por el centro ',
      'activa': true,
    });
    await db.collection('rutas').doc('r0').set({
      'nombre': 'Alfa',
      'activa': true,
    });
  });

  test('solo trae rutas activas, ordenadas por nombre', () async {
    await db.collection('rutas').doc('r2').set({
      'nombre': 'Inactiva',
      'activa': false,
    });
    final rutas = await crear().fetchRoutes();
    expect(rutas.map((r) => r.nombre), ['Alfa', 'Zona Norte']);
  });

  test('descarta rutas sin nombre', () async {
    await db.collection('rutas').doc('r3').set({
      'nombre': '  ',
      'activa': true,
    });
    final rutas = await crear().fetchRoutes();
    expect(rutas.length, 2);
  });

  test('las paradas salen ordenadas y sin las desactivadas', () async {
    await db.collection('paradas').doc('b').set({
      'rutaId': 'r1',
      'orden': 2,
      'nombre': 'UTEZ',
      'ubicacion': const GeoPoint(18.8, -99.2),
    });
    await db.collection('paradas').doc('a').set({
      'rutaId': 'r1',
      'orden': 1,
      'nombre': 'Centro',
    });
    await db.collection('paradas').doc('c').set({
      'rutaId': 'r1',
      'orden': 3,
      'nombre': 'Cerrada',
      'activa': false,
    });
    final ruta = (await crear().fetchRoutes()).firstWhere((r) => r.id == 'r1');
    expect(ruta.descripcion, 'Por el centro');
    expect(ruta.paradas.map((p) => p.nombre), ['Centro', 'UTEZ']);
    expect(ruta.paradas.first.ubicacion, isNull);
    expect(ruta.paradas.last.ubicacion!.latitud, 18.8);
  });

  test('solo cuenta salidas programadas y futuras, máximo seis', () async {
    await salida('pasada', DateTime(2029, 12, 31));
    await salida('cancelada', DateTime(2030, 1, 2), estado: 'cancelada');
    for (var i = 0; i < 9; i++) {
      await salida('f$i', DateTime(2030, 1, 2, 7 + i));
    }
    final ruta = (await crear().fetchRoutes()).firstWhere((r) => r.id == 'r1');
    expect(ruta.salidas.length, FirestoreRoutesRemoteDataSource.salidasPorRuta);
    expect(ruta.salidas.first, DateTime(2030, 1, 2, 7));
    expect(ruta.salidas, isNot(contains(DateTime(2029, 12, 31))));
  });

  test('sin trazo guardado devuelve el trazo vacío', () async {
    final ruta = (await crear().fetchRoutes()).firstWhere((r) => r.id == 'r1');
    expect(ruta.trazo, isEmpty);
  });
}
