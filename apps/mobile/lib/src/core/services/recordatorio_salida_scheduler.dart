import '../../features/profile/domain/repositories/profile_repository.dart';
import '../../features/reservations/domain/entities/reserva.dart';
import 'notificaciones_service.dart';

/// Programa o cancela el aviso local 15 min antes de `salida.fecha`.
///
/// Respeta `PreferenciasNotificacion.recordatoriosSalida` y pide permiso
/// solo al intentar programar (NFR-03 / issue #90).
class RecordatorioSalidaScheduler {
  RecordatorioSalidaScheduler(this._notifs, this._perfil);

  final NotificacionesService _notifs;
  final ProfileRepository _perfil;

  static const anticipacion = Duration(minutes: 15);

  /// Id estable y positivo a partir del folio (límite de 32 bits).
  static int idDe(String folio) => folio.hashCode & 0x7fffffff;

  /// Si la reserva está `reservada` y el perfil permite avisos, programa.
  Future<void> sincronizar(Reserva reserva) async {
    if (reserva.estado != EstadoReserva.reservada) return;

    final prefs = await _perfil.fetchPreferencias();
    if (prefs.failure != null ||
        prefs.value == null ||
        !prefs.value!.recordatoriosSalida) {
      return;
    }

    final permiso = await _notifs.solicitarPermiso();
    if (permiso != PermisoNotificacion.concedido) return;

    final cuando = reserva.salida.fecha.subtract(anticipacion);
    await _notifs.programar(
      id: idDe(reserva.folio),
      cuando: cuando,
      titulo: 'Tu combi sale en 15 minutos',
      cuerpo:
          '${reserva.salida.rutaNombre} · ${reserva.parada.nombre}',
    );
  }

  Future<void> cancelar(String folio) => _notifs.cancelar(idDe(folio));
}
