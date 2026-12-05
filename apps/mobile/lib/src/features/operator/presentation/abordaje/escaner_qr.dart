import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:permission_handler/permission_handler.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/app_alert.dart';
import '../../../../core/widgets/app_button.dart';

/// Lector que entrega el texto de cada QR detectado.
typedef EscanerBuilder = Widget Function(
  BuildContext context,
  ValueChanged<String> onCodigo,
);

/// Lector con la cámara trasera, con linterna y salida si falla (#162).
Widget escanerCamara(BuildContext context, ValueChanged<String> onCodigo) =>
    _EscanerCamara(onCodigo: onCodigo);

class _EscanerCamara extends StatefulWidget {
  const _EscanerCamara({required this.onCodigo});

  final ValueChanged<String> onCodigo;

  @override
  State<_EscanerCamara> createState() => _EscanerCamaraState();
}

class _EscanerCamaraState extends State<_EscanerCamara> {
  final _controller = MobileScannerController();

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(AppRadii.md),
      child: SizedBox(
        height: 280,
        child: Stack(
          children: [
            MobileScanner(
              controller: _controller,
              onDetect: (captura) {
                for (final codigo in captura.barcodes) {
                  final texto = codigo.rawValue;
                  if (texto != null) {
                    widget.onCodigo(texto);
                    return;
                  }
                }
              },
              errorBuilder: (context, error) => Center(
                child: SingleChildScrollView(
                  padding: const EdgeInsets.all(AppSpacing.md),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      AppAlert(
                        tone: AppAlertTone.danger,
                        title: 'No podemos usar la cámara',
                        message:
                            error.errorCode ==
                                MobileScannerErrorCode.permissionDenied
                            ? 'Concede el permiso de cámara en los ajustes del teléfono.'
                            : 'La cámara no respondió. Intenta de nuevo.',
                      ),
                      const SizedBox(height: AppSpacing.sm),
                      AppButton(
                        label: 'Reintentar',
                        icon: Icons.refresh,
                        expand: true,
                        onPressed: () => _controller.start(),
                      ),
                      if (error.errorCode ==
                          MobileScannerErrorCode.permissionDenied) ...[
                        const SizedBox(height: AppSpacing.xs),
                        AppButton(
                          label: 'Abrir ajustes',
                          variant: AppButtonVariant.secondary,
                          expand: true,
                          onPressed: openAppSettings,
                        ),
                      ],
                    ],
                  ),
                ),
              ),
            ),
            Positioned(
              right: AppSpacing.sm,
              top: AppSpacing.sm,
              child: ValueListenableBuilder<MobileScannerState>(
                valueListenable: _controller,
                builder: (context, estado, _) {
                  if (estado.torchState == TorchState.unavailable) {
                    return const SizedBox.shrink();
                  }
                  final encendida = estado.torchState == TorchState.on;
                  return IconButton.filled(
                    tooltip: encendida
                        ? 'Apagar linterna'
                        : 'Encender linterna',
                    icon: Icon(encendida ? Icons.flash_off : Icons.flash_on),
                    onPressed: () => _controller.toggleTorch(),
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Lector de demostración, sin cámara (Firebase desactivado).
Widget escanerSimulado(BuildContext context, ValueChanged<String> onCodigo) {
  return Column(
    children: [
      const Icon(Icons.qr_code_2, size: 140, color: AppColors.ink),
      const Text('Modo demostración · sin cámara'),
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
