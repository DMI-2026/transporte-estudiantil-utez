import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:timezone/data/latest.dart' as tzdata;
import 'package:timezone/timezone.dart' as tz;

import 'notificaciones_service.dart';

/// Implementación con `flutter_local_notifications` (sin alarma exacta).
class FlutterLocalNotificacionesService implements NotificacionesService {
  FlutterLocalNotificacionesService({
    FlutterLocalNotificationsPlugin? plugin,
  }) : _plugin = plugin ?? FlutterLocalNotificationsPlugin();

  final FlutterLocalNotificationsPlugin _plugin;
  bool _listo = false;

  static const _canalId = 'recordatorios_salida';
  static const _canalNombre = 'Recordatorios de salida';
  static const _canalDesc =
      'Avisos locales 15 minutos antes de tu combi reservada';

  @override
  Future<void> inicializar() async {
    if (_listo) return;
    try {
      tzdata.initializeTimeZones();
      const android = AndroidInitializationSettings('@mipmap/ic_launcher');
      const ios = DarwinInitializationSettings(
        requestAlertPermission: false,
        requestBadgePermission: false,
        requestSoundPermission: false,
      );
      await _plugin.initialize(
        settings: const InitializationSettings(android: android, iOS: ios),
      );
      final androidPlugin = _plugin
          .resolvePlatformSpecificImplementation<
            AndroidFlutterLocalNotificationsPlugin
          >();
      await androidPlugin?.createNotificationChannel(
        const AndroidNotificationChannel(
          _canalId,
          _canalNombre,
          description: _canalDesc,
          importance: Importance.high,
        ),
      );
    } on Object {
      // En tests / plataformas sin plugin nativo no bloqueamos el arranque.
    }
    _listo = true;
  }

  @override
  Future<PermisoNotificacion> solicitarPermiso() async {
    await inicializar();
    final android = _plugin
        .resolvePlatformSpecificImplementation<
          AndroidFlutterLocalNotificationsPlugin
        >();
    if (android != null) {
      final ok = await android.requestNotificationsPermission();
      if (ok == true) return PermisoNotificacion.concedido;
      final status = await Permission.notification.request();
      return status.isGranted
          ? PermisoNotificacion.concedido
          : PermisoNotificacion.denegado;
    }
    final ios = _plugin
        .resolvePlatformSpecificImplementation<
          IOSFlutterLocalNotificationsPlugin
        >();
    if (ios != null) {
      final ok = await ios.requestPermissions(
        alert: true,
        badge: true,
        sound: true,
      );
      return ok == true
          ? PermisoNotificacion.concedido
          : PermisoNotificacion.denegado;
    }
    return PermisoNotificacion.concedido;
  }

  @override
  Future<void> programar({
    required int id,
    required DateTime cuando,
    required String titulo,
    required String cuerpo,
  }) async {
    await inicializar();
    if (!cuando.isAfter(DateTime.now())) return;
    final tzCuando = tz.TZDateTime.from(cuando, tz.local);
    await _plugin.zonedSchedule(
      id: id,
      title: titulo,
      body: cuerpo,
      scheduledDate: tzCuando,
      notificationDetails: const NotificationDetails(
        android: AndroidNotificationDetails(
          _canalId,
          _canalNombre,
          channelDescription: _canalDesc,
          importance: Importance.high,
          priority: Priority.high,
        ),
        iOS: DarwinNotificationDetails(),
      ),
      androidScheduleMode: AndroidScheduleMode.inexactAllowWhileIdle,
    );
  }

  @override
  Future<void> cancelar(int id) async {
    await inicializar();
    await _plugin.cancel(id: id);
  }
}
