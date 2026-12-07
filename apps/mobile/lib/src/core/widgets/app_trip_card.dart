import 'package:flutter/material.dart';

import '../theme/app_colors.dart';
import 'app_card.dart';
import 'app_status_chip.dart';

/// Tarjeta de salida o reserva: estado, trayecto, hora y una línea de detalle.
class AppTripCard extends StatelessWidget {
  const AppTripCard({
    super.key,
    required this.statusLabel,
    required this.origin,
    required this.destination,
    required this.departureTime,
    required this.arrivalTime,
    this.statusTone = AppStatusTone.success,
    this.dateLabel,
    this.unitLabel,
    this.trailing,
    this.onTap,
  });

  final String statusLabel;
  final String origin;
  final String destination;
  final String departureTime;
  final String arrivalTime;
  final AppStatusTone statusTone;
  final String? dateLabel;
  final String? unitLabel;
  final Widget? trailing;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final footer = [
      dateLabel,
      unitLabel,
    ].whereType<String>().where((t) => t.trim().isNotEmpty).join(' · ');

    return AppCard(
      onTap: onTap,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              AppStatusChip(label: statusLabel, tone: statusTone),
              const Spacer(),
              ?trailing,
            ],
          ),
          const SizedBox(height: AppSpacing.md),
          Text(
            '$origin → $destination',
            style: theme.textTheme.titleMedium?.copyWith(
              color: AppColors.ink,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: AppSpacing.xs),
          Row(
            crossAxisAlignment: CrossAxisAlignment.baseline,
            textBaseline: TextBaseline.alphabetic,
            children: [
              Text(
                departureTime,
                style: theme.textTheme.headlineSmall?.copyWith(
                  color: AppColors.ink,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(width: AppSpacing.sm),
              Text(
                'llega $arrivalTime',
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: AppColors.muted,
                ),
              ),
            ],
          ),
          if (footer.isNotEmpty) ...[
            const SizedBox(height: AppSpacing.sm),
            Text(
              footer,
              style: theme.textTheme.bodySmall?.copyWith(
                color: AppColors.muted,
              ),
            ),
          ],
        ],
      ),
    );
  }
}
