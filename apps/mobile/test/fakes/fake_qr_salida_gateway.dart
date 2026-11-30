import 'package:transporte_estudiantil/src/core/errors/app_failure.dart';
import 'package:transporte_estudiantil/src/features/operator/data/datasources/qr_salida_gateway.dart';

class FakeQrSalidaGateway implements QrSalidaGateway {
  AppFailure? failure;

  @override
  Future<String> generar(String salidaId) async {
    if (failure != null) throw failure!;
    return '$salidaId|secreto-de-prueba';
  }
}
