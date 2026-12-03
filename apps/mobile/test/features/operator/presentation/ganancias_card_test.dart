import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/errors/app_failure.dart';
import 'package:transporte_estudiantil/src/core/widgets/ui_state.dart';
import 'package:transporte_estudiantil/src/features/operator/data/datasources/ganancias_gateway.dart';
import 'package:transporte_estudiantil/src/features/operator/presentation/salidas/ganancias_card.dart';

class _FakeGanancias implements GananciasGateway {
  _FakeGanancias({this.failure});

  final AppFailure? failure;

  @override
  Future<GananciasSemana> semana() async {
    if (failure != null) throw failure!;
    return const GananciasSemana(total: 412.5, salidas: 3);
  }
}

void main() {
  test('el cubit carga las ganancias de la semana', () async {
    final cubit = GananciasCubit(_FakeGanancias());
    await cubit.load();
    expect(
      cubit.state,
      const UiData(GananciasSemana(total: 412.5, salidas: 3)),
    );
    await cubit.close();
  });

  test('un fallo queda como error con reintento', () async {
    final cubit = GananciasCubit(
      _FakeGanancias(failure: const NetworkFailure()),
    );
    await cubit.load();
    expect(cubit.state, isA<UiError<GananciasSemana>>());
    await cubit.close();
  });

  testWidgets('la tarjeta muestra el total y las salidas', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(body: GananciasCard(gateway: _FakeGanancias())),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text(r'Esta semana: $412.50 MXN'), findsOneWidget);
    expect(find.textContaining('3 salidas'), findsOneWidget);
  });

  testWidgets('si falla no muestra nada', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: GananciasCard(
            gateway: _FakeGanancias(failure: const NetworkFailure()),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.textContaining('Esta semana'), findsNothing);
  });
}
