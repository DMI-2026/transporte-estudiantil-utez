/// Resultado al pedir permiso de notificaciones (NFR-03).
enum PermisoNotificacion { concedido, denegado }

/// Avisos locales del dispositivo (recordatorio de salida, etc.).
abstract interface class NotificacionesService {
  /// Inicializa el plugin; seguro llamar más de una vez.
  Future<void> inicializar();

  /// Pide el permiso en el momento de uso (Android 13+ / iOS).
  Future<PermisoNotificacion> solicitarPermiso();

  /// Programa un aviso en [cuando]. Si la fecha ya pasó, no hace nada.
  Future<void> programar({
    required int id,
    required DateTime cuando,
    required String titulo,
    required String cuerpo,
  });

  Future<void> cancelar(int id);
}
