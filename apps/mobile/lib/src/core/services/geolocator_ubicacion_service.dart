import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:geolocator/geolocator.dart';
import 'package:permission_handler/permission_handler.dart';

import 'ubicacion_service.dart';

class GeolocatorUbicacionService implements UbicacionService {
  GeolocatorUbicacionService();

  static StreamSubscription<Position>? _sub;

  @override
  Future<PermisoUbicacion> solicitarPermiso({
    bool enSegundoPlano = false,
  }) async {
    if (!await Geolocator.isLocationServiceEnabled()) {
      return PermisoUbicacion.servicioApagado;
    }
    var permiso = await Geolocator.checkPermission();
    if (permiso == LocationPermission.denied) {
      permiso = await Geolocator.requestPermission();
    }
    if (permiso == LocationPermission.deniedForever) {
      return PermisoUbicacion.denegadoPermanente;
    }
    if (permiso == LocationPermission.denied) {
      return PermisoUbicacion.denegado;
    }
    if (!enSegundoPlano) {
      return PermisoUbicacion.concedido;
    }
    if (permiso == LocationPermission.always) {
      return PermisoUbicacion.concedido;
    }
    final always = await Permission.locationAlways.request();
    if (always.isGranted) return PermisoUbicacion.concedido;
    if (always.isPermanentlyDenied) {
      return PermisoUbicacion.denegadoPermanente;
    }
    permiso = await Geolocator.checkPermission();
    return permiso == LocationPermission.always
        ? PermisoUbicacion.concedido
        : PermisoUbicacion.denegado;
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
      velocidadKmh: posicion.speed >= 0 ? posicion.speed * 3.6 : null,
    );
  }

  @override
  Future<void> activarRastreoEnSegundoPlano() async {
    if (_sub != null) return;
    final settings = switch (defaultTargetPlatform) {
      TargetPlatform.android => AndroidSettings(
        accuracy: LocationAccuracy.high,
        distanceFilter: 10,
        intervalDuration: const Duration(seconds: 10),
        foregroundNotificationConfig: const ForegroundNotificationConfig(
          notificationTitle: 'Compartiendo ubicación',
          notificationText: 'Recorrido en curso · Transporte UTEZ',
          enableWakeLock: true,
        ),
      ),
      TargetPlatform.iOS || TargetPlatform.macOS => AppleSettings(
        accuracy: LocationAccuracy.high,
        distanceFilter: 10,
        allowBackgroundLocationUpdates: true,
        showBackgroundLocationIndicator: true,
        pauseLocationUpdatesAutomatically: false,
      ),
      _ => const LocationSettings(
        accuracy: LocationAccuracy.high,
        distanceFilter: 10,
      ),
    };
    _sub = Geolocator.getPositionStream(locationSettings: settings).listen((_) {});
  }

  @override
  Future<void> desactivarRastreoEnSegundoPlano() async {
    await _sub?.cancel();
    _sub = null;
  }
}
