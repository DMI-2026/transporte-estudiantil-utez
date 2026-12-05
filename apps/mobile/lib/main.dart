import 'dart:async';
import 'dart:ui';

import 'package:flutter/widgets.dart';

import 'src/app/app.dart';
import 'src/app/error_arranque_app.dart';
import 'src/core/di/injection.dart';
import 'src/core/logging/app_logger.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  // Errores no controlados: se registran en lugar de dejar la app colgada (#139).
  FlutterError.onError = (detalle) {
    FlutterError.presentError(detalle);
    AppLogger.error('Error de Flutter: ${detalle.exceptionAsString()}');
  };
  PlatformDispatcher.instance.onError = (error, pila) {
    AppLogger.error('Error no controlado: $error');
    return true;
  };
  await arrancarConRespaldo(
    configurar: configureDependencies,
    limpiar: getIt.reset,
    mostrar: runApp,
    app: () => const TransporteApp(),
  );
}
