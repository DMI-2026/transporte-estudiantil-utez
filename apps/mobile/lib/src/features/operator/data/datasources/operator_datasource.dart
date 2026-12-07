import '../../../../core/services/ubicacion_service.dart';
import '../../../incidents/domain/entities/reporte.dart';
import '../../domain/entities/pasajero.dart';
import '../../domain/entities/perfil_operador.dart';
import '../../domain/entities/salida_operador.dart';

/// Fuente de datos del operador. Lanza [AppFailure] con mensajes de usuario.
abstract interface class OperatorDataSource {
  Future<List<SalidaOperador>> fetchSalidas();

  Future<SalidaOperador> fetchSalida(String id);

  Future<SalidaOperador> fetchSalidaActiva();

  Future<SalidaOperador> iniciarRecorrido(String id);

  Future<SalidaOperador> marcarLlegada(String id, {String? motivoManual});

  Future<void> justificarAlerta(String alertaId, String motivo);

  Future<void> confirmarBienestar(String salidaId);
  Future<void> reportarImpacto(String salidaId, double fuerzaG);

  Future<SalidaOperador> finalizarRecorrido(String id);

  Future<void> enviarUbicacion(String salidaId, Coordenada posicion);

  Stream<List<Pasajero>> observarPasajeros(String salidaId);

  Future<LecturaQr> validarQr(String salidaId, String contenido);

  Future<List<Reporte>> fetchMisReportes();

  Future<Reporte> enviarReporte(NuevoReporte reporte);

  Future<PerfilOperador> fetchPerfil();
}
