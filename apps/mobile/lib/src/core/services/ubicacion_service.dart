import 'package:equatable/equatable.dart';

class Coordenada extends Equatable {
  const Coordenada({
    required this.latitud,
    required this.longitud,
    this.velocidadKmh,
  });

  final double latitud;
  final double longitud;

  /// Velocidad que reporta el GPS; null si no la conoce.
  final double? velocidadKmh;

  @override
  List<Object?> get props => [latitud, longitud, velocidadKmh];
}

enum PermisoUbicacion {
  concedido,
  denegado,
  denegadoPermanente,
  servicioApagado,
}

/// Ubicación del dispositivo (primer plano y segundo plano del operador).
abstract interface class UbicacionService {
  /// Pide permiso. Con [enSegundoPlano] intenta "siempre" (Always).
  Future<PermisoUbicacion> solicitarPermiso({bool enSegundoPlano = false});

  Future<Coordenada> posicionActual();

  /// Activa el servicio en primer plano (notificación persistente en Android)
  /// para seguir leyendo GPS con la app minimizada.
  Future<void> activarRastreoEnSegundoPlano();

  Future<void> desactivarRastreoEnSegundoPlano();
}
