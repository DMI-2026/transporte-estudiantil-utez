import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:transporte_estudiantil/src/core/errors/app_failure.dart';
import 'package:transporte_estudiantil/src/core/services/pantalla_pase.dart';
import 'package:transporte_estudiantil/src/features/boarding/data/pase_gateway.dart';
import 'package:transporte_estudiantil/src/features/boarding/data/pase_respaldo.dart';
import 'package:transporte_estudiantil/src/features/boarding/presentation/qr_abordaje_page.dart';

import '../../../fakes/fake_reservations_repository.dart';

class _Pantalla implements PantallaPase {
  final eventos = <String>[];

  @override
  Future<void> resaltar() async => eventos.add('resaltar');

  @override
  Future<void> restaurar() async => eventos.add('restaurar');
}

class _ServidorIntermitente implements PaseGateway {
  bool falla = true;

  @override
  Future<String> obtenerPayload(String reservaId) async {
    if (falla) throw const NetworkFailure();
    return '$reservaId|S1|secreto';
  }
}

void main() {
  testWidgets('una reserva pagada muestra el QR', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: QrAbordajePage(
          folio: 'UTEZ-1048',
          repository: FakeReservationsRepository(),
          pase: const DemoPaseGateway(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.byType(QrImageView), findsOneWidget);
    expect(find.text('Presenta este código al operador'), findsOneWidget);
  });

  testWidgets('una reserva cancelada no muestra QR', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: QrAbordajePage(
          folio: 'UTEZ-1022',
          repository: FakeReservationsRepository(
            reservas: [FixturesEstudiante.cancelada],
          ),
          pase: const DemoPaseGateway(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.byType(QrImageView), findsNothing);
    expect(find.text('Este QR ya no es válido'), findsOneWidget);
  });

  testWidgets('sube el brillo al mostrar el pase y lo restaura al salir', (
    tester,
  ) async {
    final pantalla = _Pantalla();
    await tester.pumpWidget(
      MaterialApp(
        home: QrAbordajePage(
          folio: 'UTEZ-1048',
          repository: FakeReservationsRepository(),
          pase: const DemoPaseGateway(),
          pantalla: pantalla,
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(pantalla.eventos, ['resaltar']);

    await tester.pumpWidget(const MaterialApp(home: SizedBox()));
    expect(pantalla.eventos, ['resaltar', 'restaurar']);
  });

  testWidgets('si falla, "Reintentar" vuelve a pedir el pase', (tester) async {
    final servidor = _ServidorIntermitente();
    await tester.pumpWidget(
      MaterialApp(
        home: QrAbordajePage(
          folio: 'UTEZ-1048',
          repository: FakeReservationsRepository(),
          pase: servidor,
          pantalla: _Pantalla(),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Pase no disponible'), findsOneWidget);

    servidor.falla = false;
    await tester.tap(find.text('Reintentar'));
    await tester.pumpAndSettle();
    expect(find.byType(QrImageView), findsOneWidget);
  });

  testWidgets('sin conexión muestra el pase guardado y lo avisa', (
    tester,
  ) async {
    final servidor = _ServidorIntermitente()..falla = false;
    final pase = PaseConRespaldo(servidor, cache: MemoriaPaseCache());
    await pase.obtenerPayload('UTEZ-1048');
    servidor.falla = true;

    await tester.pumpWidget(
      MaterialApp(
        home: QrAbordajePage(
          folio: 'UTEZ-1048',
          repository: FakeReservationsRepository(),
          pase: pase,
          pantalla: _Pantalla(),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.byType(QrImageView), findsOneWidget);
    expect(find.text('Sin conexión: es tu pase guardado.'), findsOneWidget);
  });
}
