import 'package:flutter/material.dart';

import '../../../../core/theme/app_colors.dart';

/// Encabezado de las pantallas de sesión: logo de la UTEZ, título y subtítulo,
/// centrados, igual que en el inicio de sesión del panel web.
class AuthScreenHeader extends StatelessWidget {
  const AuthScreenHeader({
    super.key,
    required this.title,
    this.heroHeadline,
    this.showBrand = true,
  });

  final String title;

  /// Subtítulo bajo el título (p. ej. "Estamos revisando tu solicitud.").
  final String? heroHeadline;
  final bool showBrand;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Column(
      children: [
        if (showBrand) ...[
          Image.asset(
            'assets/images/logo_utez.png',
            width: 168,
            semanticLabel: 'UTEZ, Universidad Tecnológica Emiliano Zapata del Estado de Morelos',
          ),
          const SizedBox(height: AppSpacing.lg),
        ],
        Text(
          title,
          textAlign: TextAlign.center,
          style: theme.textTheme.headlineSmall?.copyWith(
            color: AppColors.ink,
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: AppSpacing.xs),
        Text(
          heroHeadline ?? 'Transporte estudiantil',
          textAlign: TextAlign.center,
          style: theme.textTheme.bodyMedium?.copyWith(color: AppColors.muted),
        ),
      ],
    );
  }
}

/// Fondo de las pantallas de sesión: gris claro con dos halos suaves (verde y
/// azul marino), como el del panel web. Los halos van en una capa detrás del
/// contenido para no tapar el efecto táctil de los controles.
class AuthBackground extends StatelessWidget {
  const AuthBackground({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Stack(
      children: [
        const Positioned.fill(child: ColoredBox(color: AppColors.surface)),
        Positioned.fill(
          child: DecoratedBox(
            decoration: BoxDecoration(
              gradient: RadialGradient(
                center: const Alignment(-1, -1.1),
                radius: 1.1,
                colors: [
                  AppColors.primary.withValues(alpha: 0.14),
                  Colors.transparent,
                ],
              ),
            ),
          ),
        ),
        Positioned.fill(
          child: DecoratedBox(
            decoration: BoxDecoration(
              gradient: RadialGradient(
                center: const Alignment(1, 1.1),
                radius: 1.0,
                colors: [
                  AppColors.ink.withValues(alpha: 0.10),
                  Colors.transparent,
                ],
              ),
            ),
          ),
        ),
        child,
      ],
    );
  }
}

/// Tarjeta blanca con esquinas muy redondeadas que contiene el formulario.
class AuthCard extends StatelessWidget {
  const AuthCard({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.94),
        borderRadius: BorderRadius.circular(22),
        boxShadow: const [
          BoxShadow(
            color: Color(0x1A1B2F52),
            blurRadius: 36,
            offset: Offset(0, 14),
          ),
        ],
      ),
      child: Padding(
        padding: const EdgeInsets.all(AppSpacing.lg),
        child: child,
      ),
    );
  }
}
