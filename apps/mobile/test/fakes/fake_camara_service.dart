import 'package:transporte_estudiantil/src/core/services/camara_service.dart';

class FakeCamaraService implements CamaraService {
  FakeCamaraService({
    this.path = '/tmp/credencial.jpg',
    this.resultado = ResultadoCamara.ok,
  });

  String? path;
  ResultadoCamara resultado;
  OrigenFoto? ultimoOrigen;
  int llamadas = 0;

  @override
  Future<({FotoCapturada? foto, ResultadoCamara resultado})> elegirFoto({
    required OrigenFoto origen,
  }) async {
    llamadas++;
    ultimoOrigen = origen;
    if (resultado != ResultadoCamara.ok || path == null) {
      return (foto: null, resultado: resultado);
    }
    return (foto: FotoCapturada(path: path!), resultado: ResultadoCamara.ok);
  }
}
