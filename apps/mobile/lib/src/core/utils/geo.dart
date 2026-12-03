import 'dart:math' as math;

import '../services/ubicacion_service.dart';

/// Distancia en metros entre dos coordenadas (haversine). Se calcula en el
/// teléfono, sin internet.
double distanciaMetros(Coordenada a, Coordenada b) {
  const radioTierra = 6371000.0;
  double rad(double g) => g * math.pi / 180;
  final dLat = rad(b.latitud - a.latitud);
  final dLon = rad(b.longitud - a.longitud);
  final h =
      math.pow(math.sin(dLat / 2), 2) +
      math.cos(rad(a.latitud)) *
          math.cos(rad(b.latitud)) *
          math.pow(math.sin(dLon / 2), 2);
  return radioTierra * 2 * math.atan2(math.sqrt(h), math.sqrt(1 - h));
}
