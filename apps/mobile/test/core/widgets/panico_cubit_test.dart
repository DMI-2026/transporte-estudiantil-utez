import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/errors/app_failure.dart';
import 'package:transporte_estudiantil/src/core/services/panico_service.dart';
import 'package:transporte_estudiantil/src/core/services/ubicacion_service.dart';
import 'package:transporte_estudiantil/src/core/widgets/panico_button.dart';
import 'package:transporte_estudiantil/src/core/widgets/panico_cubit.dart';

import '../../fakes/fake_ubicacion_service.dart';

class _Panico implements PanicoService {
  _Panico({this.falla});

  final AppFailure? falla;
  final activadas = <(String, Coordenada?)>[];
  final canceladas = <String>[];

  @override
  Future<String> activar(String salidaId, {Coordenada? ubicacion}) async {
    if (falla != null) throw falla!;
    activadas.add((salidaId, ubicacion));
    return 'a1';
  }

  @override
  Future<void> cancelar(String alertaId, String motivo) async =>
      canceladas.add(alertaId);
}

void main() {
  testWidgets('cuenta 5 s y envía con la ubicación', (tester) async {
    final s = _Panico();
    final gps = FakeUbicacionService();
    final cubit = PanicoCubit(servicio: s, salidaId: 'S1', ubicacion: gps)
      ..activar();
    expect(cubit.state.fase, FasePanico.contando);
    expect(cubit.state.segundos, 5);

    await tester.pump(const Duration(seconds: 4));
    expect(cubit.state.segundos, 1);
    expect(s.activadas, isEmpty);

    await tester.pump(const Duration(seconds: 1));
    await tester.pump();
    expect(cubit.state.fase, FasePanico.enviada);
    expect(s.activadas.single, ('S1', gps.posicion));
    await cubit.close();
  });

  testWidgets('cancelar antes de 5 s no envía nada', (tester) async {
    final s = _Panico();
    final cubit = PanicoCubit(servicio: s, salidaId: 'S1')..activar();
    await tester.pump(const Duration(seconds: 2));
    cubit.cancelarCuenta();
    await tester.pump(const Duration(seconds: 10));

    expect(cubit.state.fase, FasePanico.cancelada);
    expect(s.activadas, isEmpty);
    await cubit.close();
  });

  testWidgets('sin GPS envía de todos modos', (tester) async {
    final s = _Panico();
    final gps = FakeUbicacionService()..falla = true;
    final cubit = PanicoCubit(servicio: s, salidaId: 'S1', ubicacion: gps)
      ..activar();
    await tester.pump(const Duration(seconds: 5));
    await tester.pump();
    expect(s.activadas.single, ('S1', null));
    await cubit.close();
  });

  testWidgets('un fallo se muestra y se puede cerrar como falsa alarma', (
    tester,
  ) async {
    final falla = PanicoCubit(
      servicio: _Panico(falla: const NetworkFailure()),
      salidaId: 'S1',
    )..activar();
    await tester.pump(const Duration(seconds: 5));
    await tester.pump();
    expect(falla.state.fase, FasePanico.error);
    await falla.close();

    final s = _Panico();
    final cubit = PanicoCubit(servicio: s, salidaId: 'S1')..activar();
    await tester.pump(const Duration(seconds: 5));
    await tester.pump();
    await cubit.fueUnError();
    expect(s.canceladas, ['a1']);
    expect(cubit.state.fase, FasePanico.cancelada);
    await cubit.close();
  });

  testWidgets('el botón muestra la cuenta y Cancelar cierra sin enviar', (
    tester,
  ) async {
    final s = _Panico();
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: PanicoButton(salidaId: 'S1', servicio: s),
        ),
      ),
    );
    await tester.tap(find.text('Botón de pánico'));
    await tester.pump();
    expect(find.text('Se avisará al administrador en 5 s.'), findsOneWidget);

    await tester.tap(find.text('Cancelar'));
    await tester.pumpAndSettle();
    expect(find.text('Enviando alerta'), findsNothing);
    await tester.pump(const Duration(seconds: 10));
    expect(s.activadas, isEmpty);
  });
}
