import 'package:flutter/material.dart';

/// Colores tomados del logotipo público 2026 de la UTEZ (C-11).
///
/// `muted`, `warning` e `info` se oscurecieron para llegar a 4.5:1 (WCAG AA)
/// como texto sobre blanco, `surface` y sus fondos suaves (#170).
abstract final class AppColors {
  static const primary = Color(0xFF008070);
  static const primarySoft = Color(0xFFD6EDE9);
  static const ink = Color(0xFF183050);
  static const muted = Color(0xFF556575);
  static const surface = Color(0xFFF4F7F6);
  static const error = Color(0xFFB3261E);
  static const onPrimary = Color(0xFFFFFFFF);
  static const outline = Color(0xFFE2E8E6);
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
  static const md = 18.0;
  static const lg = 22.0;
}
