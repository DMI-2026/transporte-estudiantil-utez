import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/features/operator/data/models/salida_operador_mapper.dart';
import 'package:transporte_estudiantil/src/features/operator/domain/entities/salida_operador.dart';

void main() {
  final fecha = DateTime(2026, 11, 30, 7);

  SalidaOperador? mapear({
    Map<String, dynamic> cambios = const {},
    List<String> paradas = const ['Centro', 'UTEZ'],
    List<String> reservas = const [],
    String id = 's1',
  }) => SalidaOperadorMapper.desde(
    id: id,
    data: {
      'rutaId': 'ruta-demo',
      'operadorId': 'op',
      'fechaHoraSalida': fecha,
      'estado': 'programada',
      'asientosTotales': 18,
      'asientosDisponibles': 16,
      ...cambios,
    },
    ruta: const {'nombre': 'Centro — UTEZ'},
    paradas: [
      for (final n in paradas) {'nombre': n},
    ],
    estadosReserva: reservas,
  );

  test('traduce la salida con su ruta, paradas y horas', () {
    final s = mapear()!;

    expect(s.rutaNombre, 'Centro — UTEZ');
    expect(s.estado, EstadoSalida.programada);
    expect(s.cupoTotal, 18);
    expect(s.horaSalida, '07:00');
    expect(s.horaLlegada, '07:12');
    expect(s.origen, 'Centro');
    expect(s.destino, 'UTEZ');
  });

  test('cuenta solo reservas confirmadas y abordadas', () {
    final s = mapear(
      reservas: ['reservada', 'abordada', 'cancelada', 'pendientePago'],
    )!;

    expect(s.reservas, 2);
    expect(s.abordados, 1);
  });

  test('lee parada actual y horas registradas', () {
    final s = mapear(
      cambios: {
        'estado': 'enCurso',
        'paradaActual': 9,
        'iniciadaEn': DateTime(2026, 11, 30, 7, 3),
      },
    )!;

    expect(s.indiceParadaActual, 1);
    expect(s.iniciadaA, '07:03');
    expect(s.finalizadaA, isNull);
  });

  test('omite salidas canceladas o incompletas', () {
    expect(mapear(cambios: {'estado': 'cancelada'}), isNull);
    expect(mapear(cambios: {'fechaHoraSalida': null}), isNull);
    expect(mapear(cambios: {'asientosTotales': null}), isNull);
  });

  test('sin paradas conserva un recorrido mostrable', () {
    expect(mapear(paradas: [])!.origen, 'Parada');
  });

  test('ordena: en curso, programadas y finalizadas de hoy', () {
    SalidaOperador salida(String id, String estado, DateTime cuando) =>
        mapear(id: id, cambios: {'estado': estado, 'fechaHoraSalida': cuando})!;

    final ordenadas = SalidaOperadorMapper.ordenar([
      salida('ayer', 'finalizada', DateTime(2026, 11, 29, 7)),
      salida('hoy', 'finalizada', DateTime(2026, 11, 30, 6)),
      salida('tarde', 'programada', DateTime(2026, 11, 30, 14)),
      salida('manana', 'programada', DateTime(2026, 11, 30, 9)),
      salida('curso', 'enCurso', DateTime(2026, 11, 30, 10)),
    ], hoy: DateTime(2026, 11, 30, 12));

    expect(ordenadas.map((s) => s.id), ['curso', 'manana', 'tarde', 'hoy']);
  });
}
