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

enum PermisoUbicacion { concedido, denegado, servicioApagado }

/// Ubicación del dispositivo en primer plano.
abstract interface class UbicacionService {
  /// Pide el permiso "mientras se usa la app" si todavía no se concedió.
  Future<PermisoUbicacion> solicitarPermiso();

  Future<Coordenada> posicionActual();
}
