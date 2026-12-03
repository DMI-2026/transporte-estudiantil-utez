import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/errors/app_failure.dart';
import 'package:transporte_estudiantil/src/core/services/camara_service.dart';
import 'package:transporte_estudiantil/src/features/auth/presentation/verification/verification_page.dart';
import 'package:transporte_estudiantil/src/features/expediente/data/expediente_gateway.dart';
import 'package:transporte_estudiantil/src/features/expediente/domain/entities/documento_expediente.dart';
import 'package:transporte_estudiantil/src/features/expediente/presentation/expediente_cubit.dart';

import '../../fakes/fake_camara_service.dart';

class _GatewayQueFalla extends DemoExpedienteGateway {
  @override
  Future<void> subir({
    required String uid,
    required TipoDocumento tipo,
    required String localPath,
    DateTime? vence,
  }) async => throw const GenericFailure('Sin espacio.');
}

void main() {
  final enUnAnio = DateTime.now().add(const Duration(days: 365));

  group('Expediente', () {
    test('sin documentos le faltan los 4 obligatorios', () {
      final e = Expediente(const {});
      expect(e.documentos, hasLength(TipoDocumento.values.length));
      expect(e.pendientes.map((d) => d.tipo), [
        TipoDocumento.licencia,
        TipoDocumento.ine,
        TipoDocumento.selfie,
        TipoDocumento.psicometrico,
      ]);
      expect(e.enviado, isFalse);
    });

    test(
      'un rechazado vuelve a quedar pendiente; los opcionales no cuentan',
      () {
        DocumentoExpediente doc(TipoDocumento t, EstadoDocumento e) =>
            DocumentoExpediente(tipo: t, estado: e);
        final e = Expediente({
          TipoDocumento.licencia: doc(
            TipoDocumento.licencia,
            EstadoDocumento.aprobado,
          ),
          TipoDocumento.ine: doc(TipoDocumento.ine, EstadoDocumento.enRevision),
          TipoDocumento.selfie: doc(
            TipoDocumento.selfie,
            EstadoDocumento.rechazado,
          ),
          TipoDocumento.psicometrico: doc(
            TipoDocumento.psicometrico,
            EstadoDocumento.enRevision,
          ),
        });
        expect(e.pendientes.single.tipo, TipoDocumento.selfie);

        final completo = Expediente({
          ...{for (final d in e.documentos) d.tipo: d},
          TipoDocumento.selfie: doc(
            TipoDocumento.selfie,
            EstadoDocumento.enRevision,
          ),
        });
        expect(completo.enviado, isTrue);
        expect(completo.documentos.first.editable, isFalse);
      },
    );
  });

  group('ExpedienteCubit', () {
    late FakeCamaraService camara;
    late ExpedienteCubit cubit;

    setUp(() {
      camara = FakeCamaraService();
      cubit = ExpedienteCubit(
        gateway: DemoExpedienteGateway(),
        camara: camara,
        uid: 'op-1',
      )..escuchar();
    });

    tearDown(() => cubit.close());

    test('subir deja el documento en revisión', () async {
      await cubit.subir(TipoDocumento.ine, origen: OrigenFoto.galeria);
      await Future<void>.delayed(Duration.zero);
      final ine = cubit.state.expediente!.documentos[1];
      expect(ine.tipo, TipoDocumento.ine);
      expect(ine.estado, EstadoDocumento.enRevision);
      expect(camara.ultimoOrigen, OrigenFoto.galeria);
      expect(cubit.state.subiendo, isNull);
    });

    test('la foto de frente siempre se toma con la cámara', () async {
      await cubit.subir(TipoDocumento.selfie, origen: OrigenFoto.galeria);
      expect(camara.ultimoOrigen, OrigenFoto.camara);
    });

    test(
      'la licencia pide un vencimiento vigente antes de abrir la cámara',
      () async {
        await cubit.subir(TipoDocumento.licencia, origen: OrigenFoto.camara);
        expect(cubit.state.error, contains('vencimiento'));

        await cubit.subir(
          TipoDocumento.licencia,
          origen: OrigenFoto.camara,
          vence: DateTime(2020),
        );
        expect(cubit.state.error, contains('vencida'));
        expect(camara.llamadas, 0);

        await cubit.subir(
          TipoDocumento.licencia,
          origen: OrigenFoto.camara,
          vence: enUnAnio,
        );
        await Future<void>.delayed(Duration.zero);
        expect(cubit.state.error, isNull);
        expect(cubit.state.expediente!.documentos.first.vence, enUnAnio);
      },
    );

    test('cancelar la cámara no cambia nada; un fallo se muestra', () async {
      camara.resultado = ResultadoCamara.cancelado;
      await cubit.subir(TipoDocumento.ine, origen: OrigenFoto.camara);
      expect(cubit.state.error, isNull);

      final falla = ExpedienteCubit(
        gateway: _GatewayQueFalla(),
        camara: FakeCamaraService(),
        uid: 'op-1',
      )..escuchar();
      await falla.subir(TipoDocumento.ine, origen: OrigenFoto.camara);
      expect(falla.state.error, 'Sin espacio.');
      await falla.close();
    });
  });

  testWidgets('el operador pendiente ve su lista de documentos', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        home: VerificationPage(
          rejected: false,
          onSignOut: () {},
          operadorUid: 'op-1',
          expediente: DemoExpedienteGateway(),
          camara: FakeCamaraService(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Completa tu expediente'), findsOneWidget);
    expect(find.text('Licencia de conducir'), findsOneWidget);
    expect(find.text('Examen médico (opcional)'), findsOneWidget);
    expect(find.textContaining('credencial'), findsNothing);
  });
}
