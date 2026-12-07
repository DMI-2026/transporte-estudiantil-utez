import '../../../../core/errors/app_failure.dart';
import '../../../../core/services/ubicacion_service.dart';
import '../../../incidents/domain/entities/reporte.dart';
import '../entities/pasajero.dart';
import '../entities/perfil_operador.dart';
import '../entities/salida_operador.dart';

typedef OperatorResult<T> = ({T? value, AppFailure? failure});

/// Contrato del módulo operador. Hoy lo implementa una fuente de
/// demostración; Firestore y las Cloud Functions de QR (D-06) lo
/// reemplazan en `injection.dart` (issues #83 a #87).
abstract interface class OperatorRepository {
  Future<OperatorResult<List<SalidaOperador>>> fetchSalidas();

  Future<OperatorResult<SalidaOperador>> fetchSalida(String id);

  /// Salida en curso o, si no hay, la siguiente programada.
  Future<OperatorResult<SalidaOperador>> fetchSalidaActiva();

  Future<OperatorResult<SalidaOperador>> iniciarRecorrido(String id);

  /// "Estoy bien" tras una parada brusca (#120).
  Future<OperatorResult<bool>> confirmarBienestar(String salidaId);

  /// Avisa de un golpe fuerte detectado por el acelerómetro (#120).
  Future<OperatorResult<bool>> reportarImpacto(String salidaId, double fuerzaG);

  /// El operador explica una alerta de desvío o detención (#116).
  Future<OperatorResult<bool>> justificarAlerta(String alertaId, String motivo);

  /// Registra la llegada a la siguiente parada. El servidor valida que el
  /// GPS esté en la parada; con [motivoManual] se registra sin GPS.
  Future<OperatorResult<SalidaOperador>> marcarLlegada(
    String id, {
    String? motivoManual,
  });

  Future<OperatorResult<SalidaOperador>> finalizarRecorrido(String id);

  /// Posición de la combi para el mapa del estudiante.
  Future<OperatorResult<Coordenada>> enviarUbicacion(
    String salidaId,
    Coordenada posicion,
  );

  /// Reservas de la salida en vivo. Sus errores son [AppFailure].
  Stream<List<Pasajero>> observarPasajeros(String salidaId);

  /// Valida el pase escaneado. La reserva la cambia el servidor (D-06).
  Future<OperatorResult<LecturaQr>> validarQr(
    String salidaId,
    String contenido,
  );

  Future<OperatorResult<List<Reporte>>> fetchMisReportes();

  Future<OperatorResult<Reporte>> enviarReporte(NuevoReporte reporte);

  Future<OperatorResult<PerfilOperador>> fetchPerfil();
}
