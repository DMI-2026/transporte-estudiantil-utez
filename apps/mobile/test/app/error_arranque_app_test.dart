import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/app/error_arranque_app.dart';

void main() {
  testWidgets('si falla el arranque explica el problema y permite reintentar', (
    tester,
  ) async {
    var intentos = 0;
    await tester.pumpWidget(
      ErrorArranqueApp(onReintentar: () async => intentos++),
    );

    expect(find.text('No pudimos iniciar la app'), findsOneWidget);
    await tester.tap(find.text('Reintentar'));
    await tester.pump();
    expect(intentos, 1);
  });

  test('arrancarConRespaldo muestra la pantalla de error si la configuración falla', () async {
    Widget? mostrada;
    var limpiezas = 0;
    await arrancarConRespaldo(
      configurar: () async => throw StateError('sin red'),
      limpiar: () async => limpiezas++,
      mostrar: (w) => mostrada = w,
      app: () => const SizedBox(),
    );
    expect(mostrada, isA<ErrorArranqueApp>());
    expect(limpiezas, 1);

    await arrancarConRespaldo(
      configurar: () async {},
      limpiar: () async => limpiezas++,
      mostrar: (w) => mostrada = w,
      app: () => const SizedBox(key: Key('app')),
    );
    expect((mostrada! as SizedBox).key, const Key('app'));
    expect(limpiezas, 1);
  });

  test(
    'si la configuración no responde a tiempo también muestra el error',
    () async {
      Widget? mostrada;
      await arrancarConRespaldo(
        configurar: () => Future<void>.delayed(const Duration(seconds: 5)),
        limpiar: () async {},
        mostrar: (w) => mostrada = w,
        app: () => const SizedBox(),
        limite: const Duration(milliseconds: 50),
      );
      expect(mostrada, isA<ErrorArranqueApp>());
    },
  );
}
