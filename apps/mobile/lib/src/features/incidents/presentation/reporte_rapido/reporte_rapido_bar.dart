import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../../core/errors/app_failure.dart';
import '../../../../core/services/ubicacion_service.dart';
import '../../../../core/theme/app_colors.dart';
import '../../data/datasources/reporte_rapido_gateway.dart';
import '../../domain/entities/tipo_reporte_viaje.dart';

/// Botones para reportar accidente, tráfico, calle cerrada o unidad
/// descompuesta con un toque; la ubicación y la hora van solas.
class ReporteRapidoBar extends StatefulWidget {
  const ReporteRapidoBar({super.key, required this.salidaId, this.gateway});

  final String salidaId;

  /// Solo para pruebas; si es null se toma del árbol.
  final ReporteRapidoGateway? gateway;

  @override
  State<ReporteRapidoBar> createState() => _ReporteRapidoBarState();
}

class _ReporteRapidoBarState extends State<ReporteRapidoBar> {
  bool _enviando = false;

  Future<void> _reportar(TipoReporteViaje tipo) async {
    final gateway = widget.gateway ?? context.read<ReporteRapidoGateway>();
    UbicacionService? gps;
    try {
      gps = context.read<UbicacionService>();
    } on ProviderNotFoundException {
      gps = null;
    }
    final avisos = ScaffoldMessenger.of(context);
    final confirmar = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text('¿Reportar ${tipo.etiqueta.toLowerCase()}?'),
        content: const Text('Se envía con tu ubicación y la hora actual.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Cancelar'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Reportar'),
          ),
        ],
      ),
    );
    if (confirmar != true || !mounted) return;
    setState(() => _enviando = true);
    Coordenada? posicion;
    try {
      posicion = await gps?.posicionActual().timeout(
        const Duration(seconds: 3),
      );
    } catch (_) {
      posicion = null;
    }
    try {
      await gateway.reportar(
        salidaId: widget.salidaId,
        tipo: tipo,
        ubicacion: posicion,
      );
      avisos.showSnackBar(
        SnackBar(content: Text('${tipo.etiqueta} reportado. Gracias.')),
      );
    } on AppFailure catch (e) {
      avisos.showSnackBar(SnackBar(content: Text(e.userMessage)));
    } finally {
      if (mounted) setState(() => _enviando = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Reportar durante el viaje',
          style: Theme.of(context).textTheme.bodySmall
              ?.copyWith(color: AppColors.muted),
        ),
        const SizedBox(height: AppSpacing.xs),
        Wrap(
          spacing: AppSpacing.sm,
          runSpacing: AppSpacing.xs,
          children: [
            for (final t in TipoReporteViaje.values)
              ActionChip(
                label: Text(t.etiqueta),
                onPressed: _enviando ? null : () => _reportar(t),
              ),
          ],
        ),
      ],
    );
  }
}
