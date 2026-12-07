import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/services/ubicacion_service.dart';
import 'package:transporte_estudiantil/src/core/utils/geo.dart';
import 'package:transporte_estudiantil/src/features/operator/data/models/salida_operador_mapper.dart';
import 'package:transporte_estudiantil/src/features/operator/domain/entities/salida_operador.dart';

void main() {
  const jardines = Coordenada(latitud: 18.8600, longitud: -99.2100);

  SalidaOperador salida({bool conUbicacion = true}) =>
      SalidaOperadorMapper.desde(
        id: 's1',
        data: {
          'rutaId': 'r1',
          'fechaHoraSalida': DateTime(2026, 12, 3, 7),
          'estado': 'enCurso',
          'asientosTotales': 18,
          'paradaActual': 0,
        },
        ruta: const {'nombre': 'Centro — UTEZ'},
        paradas: [
          {'nombre': 'Centro', 'ubicacion': const GeoPoint(18.9220, -99.2342)},
          {
            'nombre': 'Jardines',
            if (conUbicacion) 'ubicacion': const GeoPoint(18.8600, -99.2100),
          },
          {'nombre': 'UTEZ', 'ubicacion': const GeoPoint(18.8466, -99.2006)},
        ],
        estadosReserva: const [],
      )!;

  test('distanciaMetros mide en metros', () {
    expect(distanciaMetros(jardines, jardines), 0);
    // 0.001° de latitud ≈ 111 m.
    expect(
      distanciaMetros(
        jardines,
        const Coordenada(latitud: 18.8610, longitud: -99.2100),
      ),
      closeTo(111, 2),
    );
  });

  test('las paradas guardan su ubicación', () {
    expect(salida().paradas[1].ubicacion, jardines);
  });

  test('solo se marca llegada dentro de 100 m de la siguiente parada', () {
    final s = salida();
    const cerca = Coordenada(latitud: 18.8605, longitud: -99.2100); // ~55 m
    const lejos = Coordenada(latitud: 18.8640, longitud: -99.2100); // ~445 m

    expect(s.distanciaASiguiente(cerca), closeTo(55, 3));
    expect(s.puedeMarcarLlegada(cerca), isTrue);
    expect(s.puedeMarcarLlegada(lejos), isFalse);
    expect(s.puedeMarcarLlegada(null), isFalse);
  });

  test('una parada sin ubicación no bloquea la llegada', () {
    final s = salida(conUbicacion: false);
    expect(s.distanciaASiguiente(null), isNull);
    expect(s.puedeMarcarLlegada(null), isTrue);
  });
}
