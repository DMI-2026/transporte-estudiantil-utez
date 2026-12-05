import '../../../core/services/ubicacion_service.dart';
import '../../../core/utils/geo.dart';
import 'entities/parada_ruta.dart';

typedef ResultadoParadaCercana = ({ParadaRuta parada, double metros});

/// Devuelve la parada con coordenadas más próxima a [posicion].
ResultadoParadaCercana? paradaMasCercana(
  Coordenada posicion,
  List<ParadaRuta> paradas,
) {
  ResultadoParadaCercana? mejor;
  for (final parada in paradas) {
    if (!parada.tieneCoordenadas) continue;
    final metros = distanciaMetros(
      posicion,
      Coordenada(latitud: parada.latitud!, longitud: parada.longitud!),
    );
    if (mejor == null || metros < mejor.metros) {
      mejor = (parada: parada, metros: metros);
    }
  }
  return mejor;
}

String distanciaLegible(double metros) {
  if (metros < 1000) return '${metros.round()} m';
  return '${(metros / 1000).toStringAsFixed(1)} km';
}