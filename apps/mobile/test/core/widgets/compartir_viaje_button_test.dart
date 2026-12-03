import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/errors/app_failure.dart';
import 'package:transporte_estudiantil/src/core/services/compartir_viaje_service.dart';
import 'package:transporte_estudiantil/src/core/widgets/compartir_viaje_button.dart';

class _Servicio implements CompartirViajeService {
  _Servicio({this.falla});

  final AppFailure? falla;
  final pedidos = <String>[];
  final revocados = <String>[];

  @override
  Future<({String token, String url})> crearEnlace(String salidaId) async {
    if (falla != null) throw falla!;
    pedidos.add(salidaId);
    return (token: 'tok', url: 'https://ejemplo/viaje?t=tok');
  }

  @override
  Future<void> dejarDeCompartir(String token) async => revocados.add(token);
}

class _Compartidor implements Compartidor {
  final textos = <String>[];

  @override
  Future<bool> compartir(String texto) async {
    textos.add(texto);
    return true;
  }
}

void main() {
  Future<void> montar(WidgetTester tester, _Servicio s, _Compartidor c) =>
      tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: CompartirViajeButton(
              salidaId: 'S1',
              servicio: s,
              compartidor: c,
            ),
          ),
        ),
      );

  testWidgets('crea el enlace, lo comparte y permite dejar de compartir', (
    tester,
  ) async {
    final s = _Servicio();
    final c = _Compartidor();
    await montar(tester, s, c);

    await tester.tap(find.text('Compartir viaje'));
    await tester.pumpAndSettle();

    expect(s.pedidos, ['S1']);
    expect(c.textos.single, contains('https://ejemplo/viaje?t=tok'));
    await tester.tap(find.text('Dejar de compartir'));
    await tester.pumpAndSettle();
    expect(s.revocados, ['tok']);
  });

  testWidgets('si no se puede compartir lo explica', (tester) async {
    final c = _Compartidor();
    await montar(
      tester,
      _Servicio(
        falla: const GenericFailure('Solo puedes compartir un viaje en curso.'),
      ),
      c,
    );

    await tester.tap(find.text('Compartir viaje'));
    await tester.pumpAndSettle();

    expect(c.textos, isEmpty);
    expect(
      find.text('Solo puedes compartir un viaje en curso.'),
      findsOneWidget,
    );
  });
}
