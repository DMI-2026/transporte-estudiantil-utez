import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/app_alert.dart';
import '../../../../core/widgets/app_button.dart';
import 'transmision_ubicacion_cubit.dart';

/// Aviso del estado de la transmisión. La inicia al mostrarse (solo se
/// muestra con la salida en curso) y la pausa si la app pasa a segundo plano.
class TransmisionUbicacionView extends StatefulWidget {
  const TransmisionUbicacionView({super.key});

  @override
  State<TransmisionUbicacionView> createState() =>
      _TransmisionUbicacionViewState();
}

class _TransmisionUbicacionViewState extends State<TransmisionUbicacionView>
    with AutomaticKeepAliveClientMixin {
  late final TransmisionUbicacionCubit _cubit;
  late final AppLifecycleListener _ciclo;

  @override
  void initState() {
    super.initState();
    _cubit = context.read<TransmisionUbicacionCubit>()..iniciar();
    _ciclo = AppLifecycleListener(
      onHide: _cubit.detener,
      onShow: _cubit.iniciar,
    );
  }

  /// Sigue escuchando el ciclo de vida aunque salga de la vista al desplazar.
  @override
  bool get wantKeepAlive => true;

  @override
  void dispose() {
    _ciclo.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    super.build(context);
    return BlocBuilder<TransmisionUbicacionCubit, TransmisionUbicacionState>(
      builder: (context, state) => switch (state.estado) {
        EstadoTransmision.compartiendo => const AppAlert(
          tone: AppAlertTone.success,
          title: 'Compartiendo ubicación',
          message: 'Mantén esta pantalla abierta durante el recorrido.',
        ),
        EstadoTransmision.detenida => const AppAlert(
          title: 'Preparando ubicación…',
        ),
        EstadoTransmision.conError => AppAlert(
          tone: AppAlertTone.warning,
          title: 'No se actualizó la ubicación',
          message: state.mensaje,
        ),
        EstadoTransmision.sinPermiso => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            AppAlert(
              tone: AppAlertTone.danger,
              title: 'No estás compartiendo ubicación',
              message: state.mensaje,
            ),
            const SizedBox(height: AppSpacing.sm),
            AppButton(
              label: 'Reintentar ubicación',
              variant: AppButtonVariant.secondary,
              expand: true,
              onPressed: _cubit.iniciar,
            ),
          ],
        ),
      },
    );
  }
}
