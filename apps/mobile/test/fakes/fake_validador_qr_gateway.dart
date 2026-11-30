import 'package:transporte_estudiantil/src/features/operator/data/datasources/validador_qr_gateway.dart';

class FakeValidadorQrGateway implements ValidadorQrGateway {
  FakeValidadorQrGateway(this.respuesta);

  RespuestaQr respuesta;
  final enviados = <(String, PaseEscaneado)>[];

  @override
  Future<RespuestaQr> validar(String salidaId, PaseEscaneado pase) async {
    enviados.add((salidaId, pase));
    return respuesta;
  }
}
