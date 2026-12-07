import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/features/operator/domain/entities/salida_operador.dart';
import 'package:transporte_estudiantil/src/features/operator/presentation/recorrido/recorrido_page.dart';

import '../../../fakes/fake_operator_repository.dart';
import '../../../fakes/fake_impacto_service.dart';
import '../../../fakes/fake_ubicacion_service.dart';

void main() {
  testWidgets('en curso pide permiso always, comparte y para al salir', (
    tester,
  ) async {
    final repo = FakeOperatorRepository(
      salidas: [FixturesOperador.salida.copyWith(estado: EstadoSalida.enCurso)],
    );
    final gps = FakeUbicacionService();
    await tester.pumpWidget(
      MaterialApp(
        home: RecorridoPage(
          salidaId: 'SAL-001',
          repository: repo,
          ubicacion: gps,
          impacto: FakeImpactoService(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Ubicación durante el viaje'), findsOneWidget);
    await tester.tap(find.text('Continuar'));
    await tester.pumpAndSettle();

    expect(find.text('Compartiendo ubicación'), findsOneWidget);
    expect(gps.ultimoEnSegundoPlano, isTrue);
    expect(gps.activacionesSegundoPlano, 1);
    expect(repo.ubicaciones, hasLength(1));

    await tester.pumpWidget(const SizedBox());
    await tester.pump(const Duration(minutes: 1));
    expect(repo.ubicaciones, hasLength(1));
  });

  testWidgets('programada no comparte ubicación', (tester) async {
    final repo = FakeOperatorRepository();
    await tester.pumpWidget(
      MaterialApp(
        home: RecorridoPage(
          salidaId: 'SAL-001',
          repository: repo,
          ubicacion: FakeUbicacionService(),
          impacto: FakeImpactoService(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(repo.ubicaciones, isEmpty);
    expect(find.text('Ubicación durante el viaje'), findsNothing);
  });
}
