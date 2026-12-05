import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/services/ubicacion_service.dart';
import 'package:transporte_estudiantil/src/features/routes_map/domain/entities/parada_ruta.dart';
import 'package:transporte_estudiantil/src/features/routes_map/domain/parada_mas_cercana.dart';

void main() {
  const utez = ParadaRuta(
    nombre: 'Entrada UTEZ',
    latitud: 18.8523,
    longitud: -99.2001,
  );
  const centro = ParadaRuta(
    nombre: 'Centro Cuautla',
    latitud: 18.8778,
    longitud: -99.2194,
  );
  const sinCoords = ParadaRuta(nombre: 'Sin mapa');

  test('elige la parada con menor distancia', () {
    const posicion = Coordenada(latitud: 18.854, longitud: -99.201);

    final resultado = paradaMasCercana(
      posicion,
      const [centro, utez, sinCoords],
    );

    expect(resultado?.parada.nombre, 'Entrada UTEZ');
    expect(resultado!.metros, greaterThan(0));
    expect(resultado.metros, lessThan(5000));
  });

  test('sin paradas con coordenadas devuelve null', () {
    expect(
      paradaMasCercana(
        const Coordenada(latitud: 0, longitud: 0),
        const [sinCoords],
      ),
      isNull,
    );
  });
}