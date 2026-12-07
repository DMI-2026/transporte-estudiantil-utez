import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/errors/app_failure.dart';
import 'package:transporte_estudiantil/src/core/utils/reintento_backoff.dart';

void main() {
  test('reintenta con backoff y termina OK', () async {
    var intentos = 0;
    final valor = await conBackoffExponencial(
      () async {
        intentos++;
        if (intentos < 3) throw const NetworkFailure();
        return 42;
      },
      intentos: 3,
      inicial: Duration.zero,
      reintentarSi: (e) => e is NetworkFailure,
    );
    expect(valor, 42);
    expect(intentos, 3);
  });

  test('no reintenta si el error no califica', () async {
    var intentos = 0;
    await expectLater(
      () => conBackoffExponencial(
        () async {
          intentos++;
          throw const GenericFailure('x');
        },
        intentos: 3,
        inicial: Duration.zero,
        reintentarSi: (e) => e is NetworkFailure,
      ),
      throwsA(isA<GenericFailure>()),
    );
    expect(intentos, 1);
  });
}
