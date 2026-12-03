import 'dart:math' as math;

import 'package:equatable/equatable.dart';

/// Coordenada de una parada; null si la parada no tiene ubicación.
typedef Coordenadas = ({double lat, double lon});

/// Fórmula de tarifas que define el administrador en `config/tarifas`.
///
/// `precio = redondear(base + km × costoKm)`, donde km es la distancia en
/// línea recta de la parada a la última parada de la ruta (UTEZ). La misma
/// fórmula vive en Cloud Functions (`utils/cobro.ts`), que es la que cobra.
class ReglaTarifa extends Equatable {
  const ReglaTarifa({
    required this.base,
    required this.costoKm,
    required this.porcentajeOperador,
  });

  final double base;
  final double costoKm;

  /// Parte de la tarifa para el operador, de 0 a 1.
  final double porcentajeOperador;

  static ReglaTarifa? desde(Map<String, dynamic>? data) {
    final base = data?['base'];
    final costoKm = data?['costoKm'];
    final porcentaje = data?['porcentajeOperador'];
    if (base is! num || costoKm is! num || porcentaje is! num) return null;
    if (base < 0 || costoKm < 0 || porcentaje < 0 || porcentaje > 1) {
      return null;
    }
    return ReglaTarifa(
      base: base.toDouble(),
      costoKm: costoKm.toDouble(),
      porcentajeOperador: porcentaje.toDouble(),
    );
  }

  double precio(double km) => (base + km * costoKm).roundToDouble();

  double pagoOperador(double precio) =>
      (precio * porcentajeOperador * 100).round() / 100;

  double comision(double precio) => precio - pagoOperador(precio);

  /// Precio de cada parada hacia la última (destino); null sin ubicación.
  List<double?> preciosPorParada(List<Coordenadas?> paradas) {
    final destino = paradas.isEmpty ? null : paradas.last;
    return [
      for (final p in paradas)
        p == null || destino == null
            ? null
            : precio(distanciaKm(p.lat, p.lon, destino.lat, destino.lon)),
    ];
  }

  @override
  List<Object?> get props => [base, costoKm, porcentajeOperador];
}

/// Distancia en km entre dos coordenadas (fórmula de haversine).
double distanciaKm(double lat1, double lon1, double lat2, double lon2) {
  const radioTierraKm = 6371.0;
  double rad(double g) => g * math.pi / 180;
  final dLat = rad(lat2 - lat1);
  final dLon = rad(lon2 - lon1);
  final a =
      math.pow(math.sin(dLat / 2), 2) +
      math.cos(rad(lat1)) *
          math.cos(rad(lat2)) *
          math.pow(math.sin(dLon / 2), 2);
  return radioTierraKm * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a));
}
