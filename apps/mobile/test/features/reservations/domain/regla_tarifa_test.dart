import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/features/reservations/domain/entities/regla_tarifa.dart';

void main() {
  const regla = ReglaTarifa(base: 10, costoKm: 1.5, porcentajeOperador: 0.7);

  test('la tarifa suma base y kilómetros, redondeada al peso', () {
    expect(regla.precio(10), 25);
    expect(regla.precio(0), 10);
    expect(regla.precio(3.3), 15);
  });

  test('reparte la tarifa entre operador y comisión', () {
    expect(regla.pagoOperador(25), 17.5);
    expect(regla.comision(25), 7.5);
  });

  test('distanciaKm mide en línea recta entre dos coordenadas', () {
    // Centro de Cuernavaca → UTEZ (Emiliano Zapata), unos 10 km.
    final km = distanciaKm(18.9220, -99.2342, 18.8466, -99.2006);
    expect(km, closeTo(9.1, 0.3));
    expect(distanciaKm(18.9, -99.2, 18.9, -99.2), 0);
  });

  test('una configuración incompleta o inválida no se usa', () {
    expect(ReglaTarifa.desde(null), isNull);
    expect(ReglaTarifa.desde({'base': 10}), isNull);
    expect(
      ReglaTarifa.desde({'base': -1, 'costoKm': 1, 'porcentajeOperador': 0.7}),
      isNull,
    );
    expect(
      ReglaTarifa.desde({
        'base': 10,
        'costoKm': 1.5,
        'porcentajeOperador': 0.7,
      }),
      regla,
    );
  });

  test('precios por parada: distancia hasta la última parada (UTEZ)', () {
    final precios = regla.preciosPorParada([
      (lat: 18.9220, lon: -99.2342),
      null,
      (lat: 18.8466, lon: -99.2006),
    ]);
    expect(precios, [24, null, 10]);
  });
}
