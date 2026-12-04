import 'package:transporte_estudiantil/src/core/services/ubicacion_service.dart';

class FakeUbicacionService implements UbicacionService {
  FakeUbicacionService({this.permiso = PermisoUbicacion.concedido});

  PermisoUbicacion permiso;
  bool falla = false;
  int lecturas = 0;
  int activacionesSegundoPlano = 0;
  int desactivacionesSegundoPlano = 0;
  bool? ultimoEnSegundoPlano;
  Coordenada posicion = const Coordenada(latitud: 18.85, longitud: -99.2);

  @override
  Future<PermisoUbicacion> solicitarPermiso({
    bool enSegundoPlano = false,
  }) async {
    ultimoEnSegundoPlano = enSegundoPlano;
    return permiso;
  }

  @override
  Future<Coordenada> posicionActual() async {
    lecturas++;
    if (falla) throw Exception('sin señal');
    return posicion;
  }

  @override
  Future<void> activarRastreoEnSegundoPlano() async {
    activacionesSegundoPlano++;
  }

  @override
  Future<void> desactivarRastreoEnSegundoPlano() async {
    desactivacionesSegundoPlano++;
  }
}
