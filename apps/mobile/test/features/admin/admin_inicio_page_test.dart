import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/errors/app_failure.dart';
import 'package:transporte_estudiantil/src/features/admin/data/admin_resumen_gateway.dart';
import 'package:transporte_estudiantil/src/features/admin/domain/resumen_admin.dart';
import 'package:transporte_estudiantil/src/features/admin/presentation/admin_inicio_page.dart';

class _Falla implements AdminResumenGateway {
  @override
  Future<ResumenAdmin> resumen() async => throw const NetworkFailure();
}

void main() {
  Future<int> montar(WidgetTester tester, AdminResumenGateway gateway) async {
    var abiertos = 0;
    await tester.pumpWidget(
      MaterialApp(
        home: AdminInicioPage(
          gateway: gateway,
          abrirPanel: () async => abiertos++,
          onSalir: () {},
        ),
      ),
    );
    await tester.pumpAndSettle();
    return abiertos;
  }

  testWidgets('muestra lo pendiente y abre el panel web', (tester) async {
    var abiertos = 0;
    await tester.pumpWidget(
      MaterialApp(
        home: AdminInicioPage(
          gateway: const DemoAdminResumenGateway(),
          abrirPanel: () async => abiertos++,
          onSalir: () {},
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Verificaciones pendientes'), findsOneWidget);
    expect(find.text('2'), findsOneWidget);
    expect(find.textContaining('En construcción'), findsNothing);
    await tester.tap(find.text('Abrir panel web'));
    expect(abiertos, 1);
  });

  testWidgets('un fallo se muestra con reintento', (tester) async {
    await montar(tester, _Falla());
    expect(find.textContaining('conexión'), findsWidgets);
  });

  test('suma lo que requiere atención', () {
    const r = ResumenAdmin(
      verificacionesPendientes: 2,
      alertasAbiertas: 1,
      casosAbiertos: 3,
      salidasHoy: 9,
    );
    expect(r.pendientesTotales, 6);
  });
}
