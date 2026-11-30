import 'package:equatable/equatable.dart';

class Coordenada extends Equatable {
  const Coordenada({required this.latitud, required this.longitud});

  final double latitud;
  final double longitud;

  @override
  List<Object?> get props => [latitud, longitud];
}

enum PermisoUbicacion { concedido, denegado, servicioApagado }

/// Ubicación del dispositivo en primer plano.
abstract interface class UbicacionService {
  /// Pide el permiso "mientras se usa la app" si todavía no se concedió.
  Future<PermisoUbicacion> solicitarPermiso();

  Future<Coordenada> posicionActual();
}
