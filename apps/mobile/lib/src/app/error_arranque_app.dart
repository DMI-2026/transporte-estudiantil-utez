import 'dart:async';

import 'package:flutter/material.dart';

import '../core/logging/app_logger.dart';
import '../core/theme/app_colors.dart';
import '../core/theme/app_theme.dart';

/// Configura la app y la muestra; si la configuración falla (por ejemplo,
/// Firebase no responde), muestra [ErrorArranqueApp] con reintento (#139).
Future<void> arrancarConRespaldo({
  required Future<void> Function() configurar,
  required Future<void> Function() limpiar,
  required void Function(Widget) mostrar,
  required Widget Function() app,
  Duration limite = const Duration(seconds: 20),
}) async {
  try {
    await configurar().timeout(limite);
    mostrar(app());
  } catch (e) {
    AppLogger.error('No se pudo iniciar la app: $e');
    await limpiar();
    mostrar(
      ErrorArranqueApp(
        onReintentar: () => arrancarConRespaldo(
          configurar: configurar,
          limpiar: limpiar,
          mostrar: mostrar,
          app: app,
          limite: limite,
        ),
      ),
    );
  }
}

/// Pantalla cuando la app no pudo iniciar: mensaje claro y "Reintentar".
class ErrorArranqueApp extends StatefulWidget {
  const ErrorArranqueApp({super.key, required this.onReintentar});

  final Future<void> Function() onReintentar;

  @override
  State<ErrorArranqueApp> createState() => _ErrorArranqueAppState();
}

class _ErrorArranqueAppState extends State<ErrorArranqueApp> {
  bool _reintentando = false;

  Future<void> _reintentar() async {
    setState(() => _reintentando = true);
    await widget.onReintentar();
    if (mounted) setState(() => _reintentando = false);
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Transporte Estudiantil UTEZ',
      theme: AppTheme.light(),
      home: Scaffold(
        body: SafeArea(
          child: Padding(
            padding: const EdgeInsets.all(AppSpacing.lg),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(Icons.cloud_off, size: 56, color: AppColors.muted),
                const SizedBox(height: AppSpacing.md),
                Text(
                  'No pudimos iniciar la app',
                  style: Theme.of(context).textTheme.titleLarge,
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: AppSpacing.sm),
                const Text(
                  'Revisa tu conexión a internet e inténtalo de nuevo.',
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: AppSpacing.lg),
                FilledButton(
                  onPressed: _reintentando ? null : _reintentar,
                  child: Text(_reintentando ? 'Reintentando…' : 'Reintentar'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
