import 'package:cloud_firestore/cloud_firestore.dart';

import '../../domain/entities/bus_route.dart';
import '../models/bus_route_mapper.dart';
import 'routes_remote_datasource.dart';

/// Datos de demostración alineados con `apps/firebase/tools/seed-demo-data.mjs`.
class DemoRoutesRemoteDataSource implements RoutesRemoteDataSource {
  static final _rutaDemo = BusRouteMapper.desde(
    id: 'demo-ruta-utez-centro',
    data: const {
      'nombre': 'UTEZ — Centro Cuautla',
      'descripcion': 'Ruta de ejemplo para revisar el modelo en consola',
      'polyline': '_p~iF~ps|U_ulLnnqC_mqNvxq`@',
    },
    paradasDocs: [
      {
        'nombre': 'Entrada UTEZ',
        'orden': 1,
        'ubicacion': GeoPoint(18.8523, -99.2001),
      },
      {
        'nombre': 'Centro Cuautla',
        'orden': 2,
        'ubicacion': GeoPoint(18.8778, -99.2194),
      },
    ],
    salidasDocs: [
      {
        'estado': 'programada',
        'fechaHoraSalida': DateTime(2026, 12, 6, 6, 38),
      },
      {
        'estado': 'programada',
        'fechaHoraSalida': DateTime(2026, 12, 6, 13, 0),
      },
    ],
  );

  @override
  Future<List<BusRoute>> fetchRoutes() async => [_rutaDemo];

  @override
  Future<BusRoute> createDemoRoute() async {
    throw UnsupportedError('La demo no escribe rutas en Firestore.');
  }
}