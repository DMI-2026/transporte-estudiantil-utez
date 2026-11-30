import 'package:cloud_functions/cloud_functions.dart';

import '../../domain/entities/pasajero.dart';

typedef DatosPasajero = ({String nombre, String parada});

/// Nombre y parada por reserva. El operador no puede leer `usuarios`, así que
/// los entrega una Cloud Function.
abstract interface class PasajerosGateway {
  Future<Map<String, DatosPasajero>> datos(String salidaId);
}

class CallablePasajerosGateway implements PasajerosGateway {
  CallablePasajerosGateway(this.functions);

  final FirebaseFunctions functions;

  @override
  Future<Map<String, DatosPasajero>> datos(String salidaId) async {
    final result = await functions.httpsCallable('listarPasajerosSalida').call({
      'salidaId': salidaId,
    });
    return {
      for (final p in (result.data as Map)['pasajeros'] as List)
        (p as Map)['reservaId'] as String: (
          nombre: p['nombre'] as String,
          parada: p['parada'] as String,
        ),
    };
  }
}

/// Convierte las reservas en vivo en la lista de abordaje. Consulta los datos
/// solo cuando aparece una reserva nueva; si fallan, la lista sigue visible.
class ListaPasajeros {
  ListaPasajeros(this._gateway, this.salidaId);

  final PasajerosGateway _gateway;
  final String salidaId;
  final _datos = <String, DatosPasajero>{};

  Future<List<Pasajero>> desde(Map<String, Object?> estadoPorReserva) async {
    final estados = {
      for (final MapEntry(:key, :value) in estadoPorReserva.entries)
        if (value == 'reservada')
          key: EstadoAbordaje.reservada
        else if (value == 'abordada')
          key: EstadoAbordaje.abordada,
    };
    if (estados.keys.any((id) => !_datos.containsKey(id))) {
      try {
        _datos.addAll(await _gateway.datos(salidaId));
      } catch (_) {
        // Se reintenta con el siguiente cambio.
      }
    }
    return [
      for (final MapEntry(key: id, value: estado) in estados.entries)
        Pasajero(
          folio: id,
          nombre: _datos[id]?.nombre ?? 'Estudiante',
          parada: _datos[id]?.parada ?? 'Parada no disponible',
          estado: estado,
        ),
    ]..sort((a, b) => a.nombre.compareTo(b.nombre));
  }
}
