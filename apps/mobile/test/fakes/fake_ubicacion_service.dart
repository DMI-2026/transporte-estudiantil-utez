import 'package:transporte_estudiantil/src/core/services/ubicacion_service.dart';

class FakeUbicacionService implements UbicacionService {
  FakeUbicacionService({this.permiso = PermisoUbicacion.concedido});

  PermisoUbicacion permiso;
  bool falla = false;
  int lecturas = 0;
  Coordenada posicion = const Coordenada(latitud: 18.85, longitud: -99.2);

  @override
  Future<PermisoUbicacion> solicitarPermiso() async => permiso;

  @override
  Future<Coordenada> posicionActual() async {
    lecturas++;
    if (falla) throw Exception('sin señal');
    return posicion;
  }
}
