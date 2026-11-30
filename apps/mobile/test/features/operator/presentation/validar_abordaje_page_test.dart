import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/features/operator/domain/entities/salida_operador.dart';
import 'package:transporte_estudiantil/src/features/operator/presentation/abordaje/validar_abordaje_page.dart';

import '../../../fakes/fake_operator_repository.dart';

void main() {
  Widget escanerFalso(BuildContext context, ValueChanged<String> onCodigo) =>
      TextButton(
        onPressed: () => onCodigo('r1|SAL-001|s'),
        child: const Text('detectar'),
      );

  Future<void> abrir(WidgetTester tester, FakeOperatorRepository repo) async {
    tester.view.physicalSize = const Size(1080, 3200);
    tester.view.devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      MaterialApp(
        home: ValidarAbordajePage(repository: repo, escaner: escanerFalso),
      ),
    );
    await tester.pumpAndSettle();
  }

  testWidgets('tras una lectura válida pausa el lector hasta la siguiente', (
    tester,
  ) async {
    final repo = FakeOperatorRepository(
      salidas: [FixturesOperador.salida.copyWith(estado: EstadoSalida.enCurso)],
    );
    await abrir(tester, repo);

    await tester.tap(find.text('detectar'));
    await tester.pumpAndSettle();

    expect(repo.codigosLeidos, ['r1|SAL-001|s']);
    expect(find.text('QR válido · Reserva abordada'), findsOneWidget);
    expect(find.text('detectar'), findsNothing);

    await tester.tap(find.text('Leer siguiente QR'));
    await tester.pumpAndSettle();
    expect(find.text('detectar'), findsOneWidget);
  });

  testWidgets('sin recorrido en curso no abre el lector', (tester) async {
    await abrir(tester, FakeOperatorRepository());

    expect(find.text('detectar'), findsNothing);
    expect(find.text('Inicia el recorrido'), findsOneWidget);
  });
}
