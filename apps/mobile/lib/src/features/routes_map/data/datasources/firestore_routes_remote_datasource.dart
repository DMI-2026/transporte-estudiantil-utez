import 'package:cloud_firestore/cloud_firestore.dart';

import '../../../../core/errors/app_failure.dart';
import '../../../auth/data/datasources/firestore_failures.dart';
import '../../domain/entities/bus_route.dart';
import '../models/bus_route_mapper.dart';
import 'routes_remote_datasource.dart';

class FirestoreRoutesRemoteDataSource implements RoutesRemoteDataSource {
  FirestoreRoutesRemoteDataSource(this.firestore);

  final FirebaseFirestore firestore;

  static const demoNombre = 'Ruta de prueba';
  static const demoDescripcion = 'Creada desde la app para comprobar permisos';

  CollectionReference<Map<String, dynamic>> get _rutas =>
      firestore.collection('rutas');

  CollectionReference<Map<String, dynamic>> get _paradas =>
      firestore.collection('paradas');

  CollectionReference<Map<String, dynamic>> get _salidas =>
      firestore.collection('salidas');

  @override
  Future<List<BusRoute>> fetchRoutes() async {
    try {
      final snap = await _rutas.get();
      final routes = <BusRoute>[];
      for (final doc in snap.docs) {
        final route = await _routeFrom(doc);
        if (route != null) routes.add(route);
      }
      return routes;
    } on FirebaseException catch (e) {
      throw firestoreFailureDesde(e.code);
    } catch (e) {
      if (e is AppFailure) rethrow;
      throw const FirestoreFailure();
    }
  }

  @override
  Future<BusRoute> createDemoRoute() async {
    try {
      final ref = _rutas.doc();
      await ref.set({
        'nombre': demoNombre,
        'descripcion': demoDescripcion,
        'activa': true,
        'creadoEn': FieldValue.serverTimestamp(),
        'actualizadoEn': FieldValue.serverTimestamp(),
      });
      return BusRoute(
        id: ref.id,
        nombre: demoNombre,
        descripcion: demoDescripcion,
      );
    } on FirebaseException catch (e) {
      throw firestoreFailureDesde(e.code);
    } catch (_) {
      throw const FirestoreFailure();
    }
  }

  Future<BusRoute?> _routeFrom(
    QueryDocumentSnapshot<Map<String, dynamic>> doc,
  ) async {
    try {
      final paradasSnap = await _paradas
          .where('rutaId', isEqualTo: doc.id)
          .orderBy('orden')
          .get();
      final salidasSnap =
          await _salidas.where('rutaId', isEqualTo: doc.id).get();
      return BusRouteMapper.desde(
        id: doc.id,
        data: doc.data(),
        paradasDocs: [for (final p in paradasSnap.docs) p.data()],
        salidasDocs: [for (final s in salidasSnap.docs) s.data()],
      );
    } on StateError {
      return null;
    }
  }
}