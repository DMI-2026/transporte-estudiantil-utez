import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/features/routes_map/data/models/bus_route_mapper.dart';

void main() {
  test('mapea polilínea, paradas y horarios desde el seed', () {
    final ruta = BusRouteMapper.desde(
      id: 'r1',
      data: const {
        'nombre': 'UTEZ — Centro Cuautla',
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
      ],
    );

    expect(ruta.polyline, isNotEmpty);
    expect(ruta.paradas, hasLength(2));
    expect(ruta.paradas.first.horarios, ['06:38']);
    expect(ruta.paradas.last.horarios, ['06:50']);
  });
}