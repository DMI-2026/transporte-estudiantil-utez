import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/features/operator/presentation/widgets/operador_widgets.dart';

import '../../../fakes/fake_operator_repository.dart';

Future<void> _mostrar(WidgetTester tester, int abordados, int reservas) {
  final salida = FixturesOperador.salida.copyWith(
    abordados: abordados,
    reservas: reservas,
  );
  return tester.pumpWidget(
    MaterialApp(home: Scaffold(body: ContadorAbordaje(salida: salida))),
  );
}

void main() {
  testWidgets('muestra abordados/reservas y cuántos faltan', (tester) async {
    await _mostrar(tester, 10, 20);
    expect(find.text('10/20'), findsOneWidget);
    expect(find.textContaining('Faltan 10 por abordar'), findsOneWidget);
  });

  testWidgets('avisa cuando ya abordaron todos', (tester) async {
    await _mostrar(tester, 20, 20);
    expect(find.text('20/20'), findsOneWidget);
    expect(find.textContaining('Todos abordaron'), findsOneWidget);
  });

  testWidgets('sin reservas lo dice en lugar de "Faltan 0"', (tester) async {
    await _mostrar(tester, 0, 0);
    expect(find.text('0/0'), findsOneWidget);
    expect(find.textContaining('Aún no hay reservas'), findsOneWidget);
  });

  testWidgets('singular cuando falta uno', (tester) async {
    await _mostrar(tester, 4, 5);
    expect(find.textContaining('Falta 1 por abordar'), findsOneWidget);
  });
}
