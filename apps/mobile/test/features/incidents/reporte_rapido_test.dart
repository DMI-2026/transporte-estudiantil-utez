import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/services/ubicacion_service.dart';
import 'package:transporte_estudiantil/src/features/incidents/data/datasources/reporte_rapido_gateway.dart';
import 'package:transporte_estudiantil/src/features/incidents/domain/entities/tipo_reporte_viaje.dart';
import 'package:transporte_estudiantil/src/features/incidents/presentation/reporte_rapido/reporte_rapido_bar.dart';

class _Gateway implements ReporteRapidoGateway {
  final enviados = <(String, TipoReporteViaje)>[];

  @override
  Future<void> reportar({
    required String salidaId,
    required TipoReporteViaje tipo,
    Coordenada? ubicacion,
  }) async => enviados.add((salidaId, tipo));
}

void main() {
  Future<_Gateway> montar(WidgetTester tester) async {
    final g = _Gateway();
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: ReporteRapidoBar(salidaId: 'S1', gateway: g),
        ),
      ),
    );
    return g;
  }

  testWidgets('reporta tráfico tras confirmar', (tester) async {
    final g = await montar(tester);
    await tester.tap(find.text('Tráfico'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Reportar'));
    await tester.pumpAndSettle();

    expect(g.enviados, [('S1', TipoReporteViaje.trafico)]);
    expect(find.text('Tráfico reportado. Gracias.'), findsOneWidget);
  });

  testWidgets('cancelar no envía nada', (tester) async {
    final g = await montar(tester);
    await tester.tap(find.text('Accidente'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Cancelar'));
    await tester.pumpAndSettle();
    expect(g.enviados, isEmpty);
  });
}
