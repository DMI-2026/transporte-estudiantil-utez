import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/app_alert.dart';
import '../../../../core/widgets/app_button.dart';
import 'transmision_ubicacion_cubit.dart';

/// Aviso del estado de la transmisión GPS del operador.
///
/// La inicia al mostrarse (solo con salida en curso) y **no** la detiene al
/// minimizar la app: el rastreo sigue en segundo plano (#31).
class TransmisionUbicacionView extends StatefulWidget {
  const TransmisionUbicacionView({super.key});

  @override
  State<TransmisionUbicacionView> createState() =>
      _TransmisionUbicacionViewState();
}

class _TransmisionUbicacionViewState extends State<TransmisionUbicacionView>
    with AutomaticKeepAliveClientMixin {
  late final TransmisionUbicacionCubit _cubit;
  var _explicacionMostrada = false;

  @override
  void initState() {
    super.initState();
    _cubit = context.read<TransmisionUbicacionCubit>();
    WidgetsBinding.instance.addPostFrameCallback((_) => _iniciarConAviso());
  }

  Future<void> _iniciarConAviso() async {
    if (!mounted || _explicacionMostrada) return;
    _explicacionMostrada = true;
    final seguir = await showDialog<bool>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => AlertDialog(
        title: const Text('Ubicación durante el viaje'),
        content: const Text(
          'Para que estudiantes y administración vean la combi en el mapa '
          'aunque minimices la app, necesitamos el permiso de ubicación '
          '“siempre” mientras el recorrido esté en curso. '
          'Verás una notificación persistente; se apaga al finalizar el viaje.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Ahora no'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Continuar'),
          ),
        ],
      ),
    );
    if (!mounted) return;
    if (seguir == true) {
      await _cubit.iniciar();
    } else {
      // Deja el estado sin permiso para que pueda reintentar.
      await _cubit.detener();
    }
  }

  @override
  bool get wantKeepAlive => true;

  @override
  Widget build(BuildContext context) {
    super.build(context);
    return BlocBuilder<TransmisionUbicacionCubit, TransmisionUbicacionState>(
      builder: (context, state) => switch (state.estado) {
        EstadoTransmision.compartiendo => const AppAlert(
          tone: AppAlertTone.success,
          title: 'Compartiendo ubicación',
          message:
              'Sigue activa en segundo plano (notificación persistente).',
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
              onPressed: () {
                _explicacionMostrada = false;
                _iniciarConAviso();
              },
            ),
          ],
        ),
      },
    );
  }
}
