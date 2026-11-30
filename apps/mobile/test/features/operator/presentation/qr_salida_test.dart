import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:transporte_estudiantil/src/core/errors/app_failure.dart';
import 'package:transporte_estudiantil/src/core/widgets/ui_state.dart';
import 'package:transporte_estudiantil/src/features/operator/presentation/qr/qr_salida_cubit.dart';
import 'package:transporte_estudiantil/src/features/operator/presentation/qr/qr_salida_page.dart';

import '../../../fakes/fake_qr_salida_gateway.dart';

void main() {
  test('genera el contenido del QR con el gateway', () async {
    final cubit = QrSalidaCubit(FakeQrSalidaGateway(), 'SAL-001');

    await cubit.load();

    expect((cubit.state as UiData<String>).value, 'SAL-001|secreto-de-prueba');
  });

  test('muestra el mensaje de usuario si no se puede generar', () async {
    final gateway = FakeQrSalidaGateway()
      ..failure = const GenericFailure('Inicia el recorrido.');
    final cubit = QrSalidaCubit(gateway, 'SAL-001');

    await cubit.load();

    expect((cubit.state as UiError<String>).message, 'Inicia el recorrido.');
  });

  testWidgets('la pantalla dibuja el QR sin imprimir el secreto', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        home: QrSalidaPage(salidaId: 'SAL-001', gateway: FakeQrSalidaGateway()),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.byType(QrImageView), findsOneWidget);
    expect(find.textContaining('secreto'), findsNothing);
  });
}
