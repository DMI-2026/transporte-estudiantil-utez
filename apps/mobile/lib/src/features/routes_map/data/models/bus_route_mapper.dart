import 'package:cloud_firestore/cloud_firestore.dart';

import '../../../../core/services/ubicacion_service.dart';
import '../../../../core/utils/formatos.dart';
import '../../../trip/data/polyline_decoder.dart';
import '../../domain/entities/bus_route.dart';
import '../../domain/entities/parada_ruta.dart';

/// Traduce documentos `rutas` + `paradas` + horarios de `salidas`.
abstract final class BusRouteMapper {
  static const _minutosEntreParadas = 12;

  static DateTime? _fecha(Object? raw) => switch (raw) {
    Timestamp t => t.toDate(),
    DateTime d => d,
    _ => null,
  };

  static List<Coordenada> polylineDesde(Object? encoded) {
    if (encoded is! String || encoded.trim().isEmpty) return const [];
    return [
      for (final p in PolylineDecoder.decode(encoded))
        Coordenada(latitud: p.latitud, longitud: p.longitud),
    ];
  }

  static BusRoute desde({
    required String id,
    required Map<String, dynamic> data,
    required List<Map<String, dynamic>> paradasDocs,
    required List<Map<String, dynamic>> salidasDocs,
  }) {
    final nombre = data['nombre'];
    if (nombre is! String || nombre.trim().isEmpty) {
      throw StateError('ruta sin nombre');
    }
    final descripcion = data['descripcion'];
    final paradasOrdenadas = [...paradasDocs]
    ..sort((a, b) {
      final oa = a['orden'];
      final ob = b['orden'];
      if (oa is num && ob is num) return oa.compareTo(ob);
      return 0;
    });

    final salidasUtiles = [
      for (final s in salidasDocs)
        if (_fecha(s['fechaHoraSalida']) case final DateTime fecha)
          if (s['estado'] == 'programada' || s['estado'] == 'enCurso') fecha,
    ]..sort();

    final paradas = <ParadaRuta>[];
    for (var i = 0; i < paradasOrdenadas.length; i++) {
      final doc = paradasOrdenadas[i];
      final nombreParada = doc['nombre'];
      if (nombreParada is! String || nombreParada.trim().isEmpty) continue;
      final horarios = <String>{
        for (final fecha in salidasUtiles)
          Formatos.hora(
            fecha.add(Duration(minutes: i * _minutosEntreParadas)),
          ),
      }.toList()
        ..sort();
      final ubicacion = doc['ubicacion'];
      paradas.add(
        ParadaRuta(
          nombre: nombreParada.trim(),
          latitud: ubicacion is GeoPoint ? ubicacion.latitude : null,
          longitud: ubicacion is GeoPoint ? ubicacion.longitude : null,
          horarios: horarios,
        ),
      );
    }

    return BusRoute(
      id: id,
      nombre: nombre.trim(),
      descripcion: descripcion is String ? descripcion : null,
      polyline: polylineDesde(data['polyline']),
      paradas: paradas,
    );
  }
}