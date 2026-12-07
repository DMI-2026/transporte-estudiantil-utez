import 'package:flutter/material.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/utils/formatos.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/app_status_chip.dart';
import '../../../../core/widgets/app_trip_card.dart';
import '../../domain/entities/salida_operador.dart';

AppStatusTone toneDeSalida(EstadoSalida estado) => switch (estado) {
  EstadoSalida.programada => AppStatusTone.success,
  EstadoSalida.enCurso => AppStatusTone.warning,
  EstadoSalida.finalizada => AppStatusTone.neutral,
};

/// "26 oct · 06:40 · UT-01".
String resumenSalida(SalidaOperador s) => [
  Formatos.fechaCorta(s.fecha),
  s.horaSalida,
  s.unidad,
].where((t) => t.trim().isNotEmpty).join(' · ');

/// "UI / Card / Salida" para la salida principal del operador.
class SalidaOperadorCard extends StatelessWidget {
  const SalidaOperadorCard({super.key, required this.salida, this.onTap});

  final SalidaOperador salida;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return AppTripCard(
      statusLabel: salida.estado.texto,
      statusTone: toneDeSalida(salida.estado),
      origin: salida.origen,
      destination: salida.destino,
      departureTime: salida.horaSalida,
      arrivalTime: salida.horaLlegada,
      dateLabel: [
        Formatos.fechaCorta(salida.fecha),
        salida.unidad,
      ].where((t) => t.trim().isNotEmpty).join(' · '),
      unitLabel:
          '${salida.reservas} de ${salida.cupoTotal} reservados · ${salida.disponibles} libres',
      onTap: onTap,
    );
  }
}

/// Tarjeta compacta de una salida posterior ("Siguiente salida").
class SiguienteSalidaCard extends StatelessWidget {
  const SiguienteSalidaCard({super.key, required this.salida});

  final SalidaOperador salida;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final detalle = [
      salida.horaSalida,
      salida.unidad,
      '${salida.reservas} de ${salida.cupoTotal} reservados',
    ].where((t) => t.trim().isNotEmpty).join(' · ');
    return AppCard(
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '${salida.origen} → ${salida.destino}',
                  style: theme.textTheme.titleSmall?.copyWith(
                    color: AppColors.ink,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: AppSpacing.xs),
                Text(
                  detalle,
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: AppColors.muted,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: AppSpacing.sm),
          AppStatusChip(
            label: salida.estado.texto,
            tone: toneDeSalida(salida.estado),
          ),
        ],
      ),
    );
  }
}

/// Contador grande de la lista de abordaje (Reservas, Abordaron, Por abordar).
class ContadorCard extends StatelessWidget {
  const ContadorCard({super.key, required this.valor, required this.etiqueta});

  final int valor;
  final String etiqueta;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Semantics(
      label: '$valor $etiqueta',
      excludeSemantics: true,
      child: AppCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              '$valor',
              style: theme.textTheme.headlineSmall?.copyWith(
                color: AppColors.ink,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: AppSpacing.sm),
            Text(
              etiqueta,
              style: theme.textTheme.bodySmall?.copyWith(
                color: AppColors.muted,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Progreso por paradas del recorrido (pantalla 05).
class ProgresoParadas extends StatelessWidget {
  const ProgresoParadas({super.key, required this.salida});

  final SalidaOperador salida;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (var i = 0; i < salida.paradas.length; i++)
          Builder(
            builder: (context) {
              final parada = salida.paradas[i];
              final actual = i == salida.indiceParadaActual;
              final pasada = i < salida.indiceParadaActual;
              final detalle = i == 0
                  ? 'Salida'
                  : actual
                  ? 'Parada actual'
                  : pasada
                  ? 'Llegada registrada'
                  : 'Próxima';
              return Semantics(
                label: '${parada.nombre}, ${parada.hora}, $detalle',
                excludeSemantics: true,
                child: Padding(
                  padding: const EdgeInsets.only(bottom: AppSpacing.md),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Icon(
                        pasada
                            ? Icons.check
                            : actual
                            ? Icons.circle
                            : Icons.circle_outlined,
                        size: actual ? 14 : 18,
                        color: pasada || actual
                            ? AppColors.primary
                            : AppColors.muted,
                      ),
                      const SizedBox(width: AppSpacing.sm),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              actual
                                  ? '${parada.nombre} · Actual'
                                  : parada.nombre,
                              style: theme.textTheme.bodyLarge?.copyWith(
                                color: pasada || actual
                                    ? AppColors.primary
                                    : AppColors.ink,
                                fontWeight: actual
                                    ? FontWeight.w600
                                    : FontWeight.w500,
                              ),
                            ),
                            Text(
                              '${parada.hora} · $detalle',
                              style: theme.textTheme.bodySmall?.copyWith(
                                color: AppColors.muted,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              );
            },
          ),
      ],
    );
  }
}

/// Cuántos han abordado de los que apartaron: "10/20" y cuántos faltan.
class ContadorAbordaje extends StatelessWidget {
  const ContadorAbordaje({super.key, required this.salida});

  final SalidaOperador salida;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final faltan = salida.porAbordar < 0 ? 0 : salida.porAbordar;
    final leyenda = salida.reservas == 0
        ? 'Aún no hay reservas confirmadas'
        : faltan == 0
        ? 'Todos abordaron'
        : faltan == 1
        ? 'Falta 1 por abordar'
        : 'Faltan $faltan por abordar';
    return Semantics(
      label: '${salida.abordados} de ${salida.reservas} abordaron. $leyenda.',
      excludeSemantics: true,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          Text(
            '${salida.abordados}/${salida.reservas}',
            style: theme.textTheme.headlineMedium?.copyWith(
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(width: AppSpacing.sm),
          Expanded(
            child: Text(
              'abordaron · $leyenda',
              style: theme.textTheme.bodyMedium?.copyWith(
                color: AppColors.muted,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
