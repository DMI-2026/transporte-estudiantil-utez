import 'package:flutter/material.dart';

import '../theme/app_colors.dart';

/// Contenedor base de la app: blanco, esquinas redondeadas y sin borde; solo una
/// sombra muy suave. Si se pasa [borderColor] se dibuja un borde (p. ej. para
/// marcar una selección).
class AppCard extends StatelessWidget {
  const AppCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(AppSpacing.md),
    this.onTap,
    this.color = AppColors.onPrimary,
    this.borderColor,
    this.radius = AppRadii.md,
  });

  final Widget child;
  final EdgeInsetsGeometry padding;
  final VoidCallback? onTap;
  final Color color;
  final Color? borderColor;
  final double radius;

  @override
  Widget build(BuildContext context) {
    final forma = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(radius),
      side: borderColor == null
          ? BorderSide.none
          : BorderSide(color: borderColor!, width: 1.5),
    );
    return DecoratedBox(
      decoration: ShapeDecoration(
        shape: forma,
        shadows: const [
          BoxShadow(
            color: Color(0x0A000000),
            blurRadius: 8,
            offset: Offset(0, 1),
          ),
        ],
      ),
      child: Material(
        color: color,
        clipBehavior: Clip.antiAlias,
        shape: forma,
        child: InkWell(
          onTap: onTap,
          child: Padding(padding: padding, child: child),
        ),
      ),
    );
  }
}
