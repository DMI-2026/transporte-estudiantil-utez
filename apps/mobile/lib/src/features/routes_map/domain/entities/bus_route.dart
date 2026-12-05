import 'package:equatable/equatable.dart';

import '../../../../core/services/ubicacion_service.dart';
import '../../../../core/utils/geo.dart';

/// Minutos estimados entre paradas (igual que reservas y operador).
const minutosEntreParadas = 12;

class ParadaRuta extends Equatable {
  const ParadaRuta({
    required this.id,
    required this.nombre,
    required this.orden,
    this.ubicacion,
  });

  final String id;
  final String nombre;
  final int orden;
  final Coordenada? ubicacion;

  @override
  List<Object?> get props => [id, nombre, orden, ubicacion];
}

/// Ruta publicada con su trazo, paradas y próximas salidas (#92).
class BusRoute extends Equatable {
  const BusRoute({
    required this.id,
    required this.nombre,
    this.descripcion,
    this.paradas = const [],
    this.trazo = const [],
    this.salidas = const [],
  });

  final String id;
  final String nombre;
  final String? descripcion;

  /// En orden de recorrido.
  final List<ParadaRuta> paradas;

  /// Trazo de la ruta; vacío si no tiene `polyline`.
  final List<Coordenada> trazo;

  /// Próximas salidas programadas, de la más cercana a la más lejana.
  final List<DateTime> salidas;

  /// Línea a dibujar: el trazo o, sin él, la línea entre paradas.
  List<Coordenada> get linea => trazo.isNotEmpty
      ? trazo
      : [for (final p in paradas) ?p.ubicacion];

  /// Hora estimada en [parada] de cada próxima salida.
  List<DateTime> horariosDe(ParadaRuta parada) {
    final i = paradas.indexOf(parada);
    if (i < 0) return const [];
    return [
      for (final s in salidas)
        s.add(Duration(minutes: i * minutosEntreParadas)),
    ];
  }

  @override
  List<Object?> get props => [id, nombre, descripcion, paradas, trazo, salidas];
}

typedef ParadaCercana = ({BusRoute ruta, ParadaRuta parada, double metros});

/// La parada con ubicación más cercana a [posicion] entre todas las rutas.
/// La posición no se guarda: solo se usa para este cálculo.
ParadaCercana? paradaMasCercana(List<BusRoute> rutas, Coordenada posicion) {
  ParadaCercana? mejor;
  for (final r in rutas) {
    for (final p in r.paradas) {
      final ubicacion = p.ubicacion;
      if (ubicacion == null) continue;
      final metros = distanciaMetros(posicion, ubicacion);
      if (mejor == null || metros < mejor.metros) {
        mejor = (ruta: r, parada: p, metros: metros);
      }
    }
  }
  return mejor;
}
