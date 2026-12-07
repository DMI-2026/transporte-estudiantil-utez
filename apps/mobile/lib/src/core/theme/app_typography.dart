import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

/// Tipografía del sistema de Apple: en iOS se usa SF del propio teléfono y en
/// el resto de plataformas Inter, la más parecida. Títulos con un poco menos de
/// espacio entre letras, como en iOS.
abstract final class AppTypography {
  static TextTheme textTheme(TextTheme base) {
    final themed = !kIsWeb && defaultTargetPlatform == TargetPlatform.iOS
        ? base
        : GoogleFonts.interTextTheme(base);
    TextStyle? titulo(TextStyle? s, double spacing) =>
        s?.copyWith(letterSpacing: spacing);
    return themed.copyWith(
      headlineLarge: titulo(themed.headlineLarge, -0.8),
      headlineMedium: titulo(themed.headlineMedium, -0.6),
      headlineSmall: titulo(themed.headlineSmall, -0.5),
      titleLarge: titulo(themed.titleLarge, -0.4),
      titleMedium: titulo(themed.titleMedium, -0.2),
    );
  }
}
