import 'package:geolocator/geolocator.dart';

import 'ubicacion_service.dart';

class GeolocatorUbicacionService implements UbicacionService {
  const GeolocatorUbicacionService();

  @override
  Future<PermisoUbicacion> solicitarPermiso() async {
    if (!await Geolocator.isLocationServiceEnabled()) {
      return PermisoUbicacion.servicioApagado;
    }
    var permiso = await Geolocator.checkPermission();
    if (permiso == LocationPermission.denied) {
      permiso = await Geolocator.requestPermission();
    }
    return switch (permiso) {
      LocationPermission.always ||
      LocationPermission.whileInUse => PermisoUbicacion.concedido,
      _ => PermisoUbicacion.denegado,
    };
  }

  @override
  Future<Coordenada> posicionActual() async {
    final posicion = await Geolocator.getCurrentPosition(
      locationSettings: const LocationSettings(
        accuracy: LocationAccuracy.high,
        timeLimit: Duration(seconds: 8),
      ),
    );
    return Coordenada(
      latitud: posicion.latitude,
      longitud: posicion.longitude,
      // El GPS da m/s; negativo significa que no la conoce.
      velocidadKmh: posicion.speed >= 0 ? posicion.speed * 3.6 : null,
    );
  }
}
