import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/app_alert.dart';
import '../../../../core/widgets/app_button.dart';

/// Lector que entrega el texto de cada QR detectado.
typedef EscanerBuilder = Widget Function(
  BuildContext context,
  ValueChanged<String> onCodigo,
);

/// Lector con la cámara trasera.
Widget escanerCamara(BuildContext context, ValueChanged<String> onCodigo) {
  return ClipRRect(
    borderRadius: BorderRadius.circular(AppRadii.md),
    child: SizedBox(
      height: 280,
      child: MobileScanner(
        onDetect: (captura) {
          for (final codigo in captura.barcodes) {
            final texto = codigo.rawValue;
            if (texto != null) {
              onCodigo(texto);
              return;
            }
          }
        },
        errorBuilder: (context, error) => const Center(
          child: AppAlert(
            tone: AppAlertTone.danger,
            title: 'No podemos usar la cámara',
            message:
                'Concede el permiso de cámara en los ajustes del teléfono.',
          ),
        ),
      ),
    ),
  );
}

/// Lector de demostración, sin cámara (Firebase desactivado).
Widget escanerSimulado(BuildContext context, ValueChanged<String> onCodigo) {
  return Column(
    children: [
      const Icon(Icons.qr_code_2, size: 140, color: AppColors.ink),
      const Text('Lectura simulada · Sin acceso a cámara'),
      const SizedBox(height: AppSpacing.sm),
      AppButton(
        label: 'Leer QR',
        icon: Icons.qr_code_scanner,
        expand: true,
        onPressed: () => onCodigo('demo'),
      ),
    ],
  );
}
