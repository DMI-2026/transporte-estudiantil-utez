import 'package:screen_brightness/screen_brightness.dart';
import 'package:wakelock_plus/wakelock_plus.dart';

/// Mientras se muestra el pase QR: brillo al máximo y pantalla encendida
/// para que el operador lo escanee (#142).
abstract interface class PantallaPase {
  Future<void> resaltar();
  Future<void> restaurar();
}

class PantallaPaseSistema implements PantallaPase {
  const PantallaPaseSistema();

  @override
  Future<void> resaltar() async {
    // En plataformas sin soporte (por ejemplo, web) simplemente no hace nada.
    try {
      await ScreenBrightness.instance.setApplicationScreenBrightness(1.0);
    } catch (_) {}
    try {
      await WakelockPlus.enable();
    } catch (_) {}
  }

  @override
  Future<void> restaurar() async {
    try {
      await ScreenBrightness.instance.resetApplicationScreenBrightness();
    } catch (_) {}
    try {
      await WakelockPlus.disable();
    } catch (_) {}
  }
}
