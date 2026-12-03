import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/widgets/ui_state.dart';
import 'package:transporte_estudiantil/src/features/soporte/data/soporte_gateway.dart';
import 'package:transporte_estudiantil/src/features/soporte/domain/entities/caso.dart';
import 'package:transporte_estudiantil/src/features/soporte/presentation/soporte_cubits.dart';
import 'package:transporte_estudiantil/src/features/soporte/presentation/soporte_pages.dart';

void main() {
  test('sin casos muestra vacío; al crear uno aparece en la lista', () async {
    final g = DemoSoporteGateway();
    final cubit = CasosCubit(g, 'u1')..escuchar();
    await Future<void>.delayed(Duration.zero);
    expect(cubit.state, isA<UiEmpty<List<Caso>>>());

    await g.crearCaso(
      uid: 'u1',
      tipo: TipoCaso.unidadDescompuesta,
      asunto: 'Se ponchó una llanta',
      mensaje: 'Estamos en Jardines',
      salidaId: 'S1',
    );
    await Future<void>.delayed(Duration.zero);
    final casos = (cubit.state as UiData<List<Caso>>).value;
    expect(casos.single.asunto, 'Se ponchó una llanta');
    expect(casos.single.tipo, TipoCaso.unidadDescompuesta);
    await cubit.close();
  });

  test('el chat envía mensajes y no manda vacíos ni muy largos', () async {
    final g = DemoSoporteGateway();
    final id = await g.crearCaso(
      uid: 'u1',
      tipo: TipoCaso.ayuda,
      asunto: 'Duda',
      mensaje: 'Hola',
    );
    final chat = ChatCubit(g, id, 'u1')..escuchar();
    await Future<void>.delayed(Duration.zero);
    expect(chat.state.mensajes, hasLength(2));

    expect(await chat.enviar('   '), isFalse);
    expect(await chat.enviar('x' * 1001), isFalse);
    expect(chat.state.error, contains('1000'));
    expect(await chat.enviar('¿Me ayudan?'), isTrue);
    await Future<void>.delayed(Duration.zero);
    expect(chat.state.mensajes.last.texto, '¿Me ayudan?');
    expect(chat.state.mensajes.last.propio, isTrue);
    await chat.close();
  });

  testWidgets('el chat muestra los mensajes del caso', (tester) async {
    final g = DemoSoporteGateway();
    final id = await g.crearCaso(
      uid: 'u1',
      tipo: TipoCaso.ayuda,
      asunto: 'Duda',
      mensaje: 'No veo mi pase',
    );
    await tester.pumpWidget(
      MaterialApp(
        home: ChatCasoPage(casoId: id, gateway: g, uid: 'u1'),
      ),
    );
    await tester.pump();
    expect(find.text('No veo mi pase'), findsOneWidget);
    expect(find.textContaining('Soporte te responderá'), findsOneWidget);
  });
}
