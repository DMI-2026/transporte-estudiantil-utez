import 'package:flutter/material.dart';

/// Colores tomados del logotipo público 2026 de la UTEZ (C-11).
///
/// `muted`, `warning` e `info` se oscurecieron para llegar a 4.5:1 (WCAG AA)
/// como texto sobre blanco, `surface` y sus fondos suaves (#170).
abstract final class AppColors {
  static const primary = Color(0xFF007A62);
  static const primarySoft = Color(0xFFE8F4F0);
  static const ink = Color(0xFF1B2F52);
  static const muted = Color(0xFF636366);

  /// Fondo gris claro de las pantallas, como el de iOS.
  static const surface = Color(0xFFF2F2F7);

  /// Relleno de campos de texto y controles secundarios.
  static const field = Color(0xFFECECF1);
  static const error = Color(0xFFB3261E);
  static const onPrimary = Color(0xFFFFFFFF);
  static const outline = Color(0xFFE5E5EA);
  static const warning = Color(0xFF8A5700);
  static const warningSoft = Color(0xFFFFF3D6);
  static const errorSoft = Color(0xFFFBE9E7);
  static const info = Color(0xFF1D5BD0);
  static const infoSoft = Color(0xFFEAF2FE);
}

/// Espaciados base (múltiplos de 4).
abstract final class AppSpacing {
  static const xs = 4.0;
  static const sm = 8.0;
  static const md = 16.0;
  static const lg = 24.0;
  static const xl = 32.0;
}

/// Radios de esquina.
abstract final class AppRadii {
  static const sm = 12.0;
  static const md = 16.0;
  static const lg = 22.0;
}
