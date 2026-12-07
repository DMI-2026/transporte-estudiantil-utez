import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/errors/app_failure.dart';
import 'package:transporte_estudiantil/src/features/boarding/data/pase_gateway.dart';
import 'package:transporte_estudiantil/src/features/boarding/data/pase_respaldo.dart';

class _Servidor implements PaseGateway {
  AppFailure? falla;
  int llamadas = 0;

  @override
  Future<String> obtenerPayload(String reservaId) async {
    llamadas++;
    if (falla != null) throw falla!;
    return '$reservaId|S1|secreto-$llamadas';
  }
}

void main() {
  test('guarda el pase y lo usa si después no hay conexión', () async {
    final servidor = _Servidor();
    final pase = PaseConRespaldo(servidor, cache: MemoriaPaseCache());

    expect(await pase.obtenerPayload('R1'), 'R1|S1|secreto-1');
    expect(pase.ultimoFueGuardado, isFalse);

    servidor.falla = const NetworkFailure();
    expect(await pase.obtenerPayload('R1'), 'R1|S1|secreto-1');
    expect(pase.ultimoFueGuardado, isTrue);
  });

  test(
    'sin conexión y sin pase guardado, el error llega a la pantalla',
    () async {
      final servidor = _Servidor()..falla = const NetworkFailure();
      final pase = PaseConRespaldo(servidor, cache: MemoriaPaseCache());

      expect(() => pase.obtenerPayload('R2'), throwsA(isA<NetworkFailure>()));
    },
  );

  test('cada reserva guarda su propio pase', () async {
    final servidor = _Servidor();
    final pase = PaseConRespaldo(servidor, cache: MemoriaPaseCache());
    await pase.obtenerPayload('R1');
    servidor.falla = const NetworkFailure();
    expect(() => pase.obtenerPayload('R3'), throwsA(isA<NetworkFailure>()));
  });
}
