import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/services/ubicacion_service.dart';
import 'package:transporte_estudiantil/src/features/routes_map/presentation/routes_page.dart';

import '../../../fakes/fake_routes_repository.dart';
import '../../../fakes/fake_ubicacion_service.dart';

void main() {
  Future<void> montar(WidgetTester tester, {UbicacionService? gps}) async {
    tester.view.physicalSize = const Size(480, 1800);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpWidget(
      MaterialApp(
        home: RoutesPage(
          repository: FakeRoutesRepository(
            routes: [FixturesRutas.ruta, FixturesRutas.otra],
          ),
          ubicacion: gps ?? FakeUbicacionService(),
          mapaBuilder: (context, ruta, resaltada, onParada) =>
              Text('Mapa de ${ruta.nombre}'),
        ),
      ),
    );
    await tester.pumpAndSettle();
  }

  testWidgets('muestra la ruta, sus paradas y próximos horarios', (
    tester,
  ) async {
    await montar(tester);

    expect(find.text('Mapa de Centro — UTEZ'), findsOneWidget);
    expect(find.text('Jardines'), findsOneWidget);
    expect(find.text('Próximas: 06:42 · 13:12'), findsOneWidget);
    expect(find.text('Agregar ruta de prueba'), findsNothing);
  });

  testWidgets('tocar una parada muestra sus horarios', (tester) async {
    await montar(tester);
    await tester.tap(find.text('Jardines'));
    await tester.pumpAndSettle();
    expect(find.textContaining('06:42 (aprox.)'), findsOneWidget);
  });

  testWidgets('cambiar de ruta cambia el mapa', (tester) async {
    await montar(tester);
    await tester.tap(find.text('Temixco — UTEZ'));
    await tester.pumpAndSettle();
    expect(find.text('Mapa de Temixco — UTEZ'), findsOneWidget);
  });

  testWidgets('parada más cercana muestra el nombre y la distancia', (
    tester,
  ) async {
    final gps = FakeUbicacionService()
      ..posicion = const Coordenada(latitud: 18.8605, longitud: -99.2102);
    await montar(tester, gps: gps);

    await tester.tap(find.text('Parada más cercana'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Jardines ('), findsOneWidget);
  });
}
