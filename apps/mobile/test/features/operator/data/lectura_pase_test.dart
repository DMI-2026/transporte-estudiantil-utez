import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/features/operator/data/datasources/validador_qr_gateway.dart';
import 'package:transporte_estudiantil/src/features/operator/domain/entities/pasajero.dart';

import '../../../fakes/fake_operator_repository.dart';
import '../../../fakes/fake_validador_qr_gateway.dart';

void main() {
  final salida = FixturesOperador.salida;
  Future<String> parada(String id) async => 'Centro';

  Future<LecturaQr> leer(FakeValidadorQrGateway gateway, String contenido) =>
      validarPase(
        gateway: gateway,
        contenido: contenido,
        salidaId: salida.id,
        salidaActual: () async => salida,
        nombreParada: parada,
      );

  test('un pase aceptado por el servidor devuelve al pasajero', () async {
    final gateway = FakeValidadorQrGateway(
      const RespuestaQr.valida(pasajero: 'Mariana L.', paradaId: 'p1'),
    );

    final lectura = await leer(gateway, 'r1|SAL-001|secreto');

    expect(lectura.valida, isTrue);
    expect(lectura.pasajero!.nombre, 'Mariana L.');
    expect(lectura.pasajero!.parada, 'Centro');
    expect(lectura.pasajero!.folio, 'r1');
    expect(gateway.enviados.single.$1, 'SAL-001');
    expect(gateway.enviados.single.$2.contenido, 'r1|SAL-001|secreto');
  });

  test('un rechazo del servidor conserva su motivo', () async {
    final gateway = FakeValidadorQrGateway(
      const RespuestaQr.invalida('QR expirado'),
    );

    final lectura = await leer(gateway, 'r1|SAL-001|secreto');

    expect(lectura.valida, isFalse);
    expect(lectura.motivo, 'QR expirado');
  });

  test('un código que no es un pase no llega al servidor', () async {
    final gateway = FakeValidadorQrGateway(const RespuestaQr.invalida('x'));

    for (final contenido in ['https://example.com', 'a|b', '||', 'a/b|s|c']) {
      expect((await leer(gateway, contenido)).valida, isFalse);
    }
    expect(gateway.enviados, isEmpty);
  });
}
