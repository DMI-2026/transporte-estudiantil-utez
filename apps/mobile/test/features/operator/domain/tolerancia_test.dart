import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/features/operator/data/models/salida_operador_mapper.dart';
import 'package:transporte_estudiantil/src/features/operator/domain/entities/salida_operador.dart';

void main() {
  final llegada = DateTime(2026, 12, 3, 7, 10);

  SalidaOperador salida({
    Map<String, dynamic> cambios = const {},
    Map<String, dynamic> ruta = const {'nombre': 'Centro — UTEZ'},
  }) => SalidaOperadorMapper.desde(
    id: 's1',
    data: {
      'rutaId': 'r1',
      'fechaHoraSalida': DateTime(2026, 12, 3, 7),
      'estado': 'enCurso',
      'asientosTotales': 18,
      'paradaActual': 1,
      'llegadaParadaEn': llegada,
      ...cambios,
    },
    ruta: ruta,
    paradas: const [
      {'nombre': 'Centro'},
      {'nombre': 'Jardines'},
      {'nombre': 'UTEZ'},
    ],
    estadosReserva: const [],
  )!;

  test('la tolerancia es de 3 minutos si la ruta no define otra', () {
    final s = salida();
    expect(s.toleranciaMinutos, 3);
    expect(s.llegadaParadaEn, llegada);
  });

  test('la ruta puede definir su tolerancia', () {
    expect(salida(ruta: const {'toleranciaMinutos': 5}).toleranciaMinutos, 5);
    expect(salida(ruta: const {'toleranciaMinutos': -1}).toleranciaMinutos, 3);
  });

  test('esperaRestante cuenta desde la llegada a la parada', () {
    final s = salida();
    expect(
      s.esperaRestante(llegada.add(const Duration(seconds: 30))),
      const Duration(minutes: 2, seconds: 30),
    );
    expect(
      s.esperaRestante(llegada.add(const Duration(minutes: 4))),
      Duration.zero,
    );
  });

  test('lee la alerta activa de la salida', () {
    final s = salida(
      cambios: const {
        'alertaActiva': {'id': 'a1', 'tipo': 'detenido'},
      },
    );
    expect(s.alerta, const AlertaSalida(id: 'a1', tipo: 'detenido'));
    expect(s.alerta!.titulo, contains('detenido'));
    expect(salida().alerta, isNull);
  });

  test('lee si el servidor pide confirmar que todo está bien', () {
    expect(salida().verificarBienestar, isFalse);
    expect(
      salida(
        cambios: const {
          'verificacionBienestar': {'desde': null},
        },
      ).verificarBienestar,
      isTrue,
    );
  });

  test('sin hora de llegada no hay espera', () {
    final s = salida(cambios: const {'llegadaParadaEn': null});
    expect(s.esperaRestante(llegada), Duration.zero);
  });

  test('al salir no se espera en la primera parada si no hay hora', () {
    final s = salida(
      cambios: const {'estado': 'programada', 'llegadaParadaEn': null},
    );
    expect(s.esperaRestante(llegada), Duration.zero);
  });
}
