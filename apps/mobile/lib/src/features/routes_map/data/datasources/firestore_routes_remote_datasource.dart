import 'package:cloud_firestore/cloud_firestore.dart';

import '../../../../core/errors/app_failure.dart';
import '../../../../core/services/ubicacion_service.dart';
import '../../../auth/data/datasources/firestore_failures.dart';
import '../../../trip/data/polyline_decoder.dart';
import '../../domain/entities/bus_route.dart';
import 'routes_remote_datasource.dart';
import '../../../../core/logging/app_logger.dart';
import '../../../../core/firestore/constantes.dart';

class FirestoreRoutesRemoteDataSource implements RoutesRemoteDataSource {
  FirestoreRoutesRemoteDataSource(this.firestore, {DateTime Function()? ahora})
    : ahora = ahora ?? DateTime.now;

  final FirebaseFirestore firestore;
  final DateTime Function() ahora;

  /// Cuántas próximas salidas se muestran por ruta.
  static const salidasPorRuta = 6;

  @override
  Future<List<BusRoute>> fetchRoutes() async {
    try {
      final snap = await firestore
          .collection(Colecciones.rutas)
          .where('activa', isEqualTo: true)
          .get();
      final rutas = await Future.wait([
        for (final doc in snap.docs) _ruta(doc),
      ]);
      return [for (final r in rutas) ?r]
        ..sort((a, b) => a.nombre.compareTo(b.nombre));
    } on FirebaseException catch (e) {
      throw firestoreFailureDesde(e.code);
    } on AppFailure {
      rethrow;
    } catch (e, st) {
      AppLogger.error('firestore_routes_remote_datasource.dart: $e\n$st');
      throw const FirestoreFailure();
    }
  }

  Future<BusRoute?> _ruta(
    QueryDocumentSnapshot<Map<String, dynamic>> doc,
  ) async {
    final data = doc.data();
    final nombre = data['nombre'];
    if (nombre is! String || nombre.trim().isEmpty) return null;

    final paradasSnap = await firestore
        .collection(Colecciones.paradas)
        .where('rutaId', isEqualTo: doc.id)
        .orderBy('orden')
        .get();
    final salidasSnap = await firestore
        .collection(Colecciones.salidas)
        .where('rutaId', isEqualTo: doc.id)
        .where(
          'fechaHoraSalida',
          isGreaterThanOrEqualTo: Timestamp.fromDate(ahora()),
        )
        .orderBy('fechaHoraSalida')
        .limit(salidasPorRuta * 2)
        .get();

    final polyline = data['polyline'];
    final descripcion = data['descripcion'];
    return BusRoute(
      id: doc.id,
      nombre: nombre.trim(),
      descripcion: descripcion is String && descripcion.trim().isNotEmpty
          ? descripcion.trim()
          : null,
      paradas: [
        for (final p in paradasSnap.docs)
          if (p.data()['activa'] != false && p.data()['nombre'] is String)
            ParadaRuta(
              id: p.id,
              nombre: (p.data()['nombre'] as String).trim(),
              orden: (p.data()['orden'] as num?)?.toInt() ?? 0,
              ubicacion: switch (p.data()['ubicacion']) {
                final GeoPoint g => Coordenada(
                  latitud: g.latitude,
                  longitud: g.longitude,
                ),
                _ => null,
              },
            ),
      ],
      trazo: polyline is String && polyline.isNotEmpty
          ? [
              for (final p in PolylineDecoder.decode(polyline))
                Coordenada(latitud: p.latitud, longitud: p.longitud),
            ]
          : const [],
      salidas: [
        for (final s in salidasSnap.docs)
          if (s.data()['estado'] == EstadosSalida.programada &&
              s.data()['fechaHoraSalida'] is Timestamp)
            (s.data()['fechaHoraSalida'] as Timestamp).toDate(),
      ].take(salidasPorRuta).toList(),
    );
  }
}
