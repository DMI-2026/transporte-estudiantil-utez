import 'package:flutter/material.dart';

import '../../../../core/theme/app_colors.dart';
import 'auth_brand_block.dart';

/// Encabezado de las pantallas de sesión, alineado al marco del Figma.
class AuthScreenHeader extends StatelessWidget {
  const AuthScreenHeader({
    super.key,
    required this.title,
    this.heroHeadline,
    this.trailing,
    this.showBrand = true,
  });

  final String title;
  final String? heroHeadline;
  final Widget? trailing;
  final bool showBrand;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: theme.textTheme.headlineSmall?.copyWith(
                      color: AppColors.ink,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
              ),
            ),
            ?trailing,
          ],
        ),
        if (showBrand) ...[
          const SizedBox(height: AppSpacing.lg),
          const AuthBrandBlock(),
        ],
        if (heroHeadline != null) ...[
          const SizedBox(height: AppSpacing.lg),
          Text(
            heroHeadline!,
            style: theme.textTheme.headlineSmall?.copyWith(
              color: AppColors.ink,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ],
    );
  }
}
