import 'package:transporte_estudiantil/src/features/operator/data/datasources/pasajeros_gateway.dart';

class FakePasajerosGateway implements PasajerosGateway {
  int consultas = 0;
  bool falla = false;

  @override
  Future<Map<String, DatosPasajero>> datos(String salidaId) async {
    consultas++;
    if (falla) throw Exception('sin servicio');
    return const {
      'r1': (nombre: 'Ana', parada: 'Centro'),
      'r2': (nombre: 'Beto', parada: 'UTEZ'),
    };
  }
}
