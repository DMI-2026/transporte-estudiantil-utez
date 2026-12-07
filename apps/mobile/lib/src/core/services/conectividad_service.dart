/// Estado de red del dispositivo.
enum EstadoConectividad { online, offline }

/// Observa si hay red (para reintentar colas offline).
abstract interface class ConectividadService {
  Future<EstadoConectividad> estadoActual();

  Stream<EstadoConectividad> get cambios;
}
