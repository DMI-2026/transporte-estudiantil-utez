import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/features/operator/data/datasources/pasajeros_gateway.dart';
import 'package:transporte_estudiantil/src/features/operator/domain/entities/pasajero.dart';

import '../../../fakes/fake_pasajeros_gateway.dart';

void main() {
  test('muestra solo reservadas y abordadas con sus datos', () async {
    final lista = ListaPasajeros(FakePasajerosGateway(), 's1');

    final pasajeros = await lista.desde({
      'r1': 'reservada',
      'r2': 'abordada',
      'r3': 'cancelada',
      'r4': 'pendientePago',
    });

    expect(pasajeros.map((p) => p.folio), ['r1', 'r2']);
    expect(pasajeros.first.nombre, 'Ana');
    expect(pasajeros.last.estado, EstadoAbordaje.abordada);
  });

  test('no vuelve a consultar si solo cambia el estado', () async {
    final gateway = FakePasajerosGateway();
    final lista = ListaPasajeros(gateway, 's1');

    await lista.desde({'r1': 'reservada'});
    await lista.desde({'r1': 'abordada'});

    expect(gateway.consultas, 1);
  });

  test('si faltan los datos conserva la lista', () async {
    final gateway = FakePasajerosGateway()..falla = true;

    final pasajeros = await ListaPasajeros(
      gateway,
      's1',
    ).desde({'r1': 'reservada'});

    expect(pasajeros.single.nombre, 'Estudiante');
  });
}
