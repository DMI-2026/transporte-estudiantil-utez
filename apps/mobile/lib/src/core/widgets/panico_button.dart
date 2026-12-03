import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:url_launcher/url_launcher.dart';

import '../services/panico_service.dart';
import '../services/ubicacion_service.dart';
import '../theme/app_colors.dart';
import 'panico_cubit.dart';

/// Botón de pánico del viaje (#118): 5 s para cancelar; luego avisa al
/// administrador y ofrece llamar al 911.
class PanicoButton extends StatelessWidget {
  const PanicoButton({super.key, required this.salidaId, this.servicio});

  final String salidaId;

  /// Solo para pruebas; si es null se toma del árbol.
  final PanicoService? servicio;

  UbicacionService? _ubicacion(BuildContext context) {
    try {
      return context.read<UbicacionService>();
    } on ProviderNotFoundException {
      return null;
    }
  }

  Future<void> _abrir(BuildContext context) async {
    final cubit = PanicoCubit(
      servicio: servicio ?? context.read<PanicoService>(),
      salidaId: salidaId,
      ubicacion: _ubicacion(context),
    )..activar();
    await showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (_) => BlocProvider.value(value: cubit, child: const _Dialogo()),
    );
    await cubit.close();
  }

  @override
  Widget build(BuildContext context) => FilledButton.icon(
    style: FilledButton.styleFrom(
      backgroundColor: AppColors.error,
      minimumSize: const Size.fromHeight(52),
    ),
    onPressed: () => _abrir(context),
    icon: const Icon(Icons.sos),
    label: const Text('Botón de pánico'),
  );
}

class _Dialogo extends StatelessWidget {
  const _Dialogo();

  Future<void> _llamar911() => launchUrl(Uri(scheme: 'tel', path: '911'));

  @override
  Widget build(BuildContext context) {
    return BlocConsumer<PanicoCubit, PanicoState>(
      listenWhen: (a, b) => b.fase == FasePanico.cancelada,
      listener: (context, _) => Navigator.of(context).pop(),
      builder: (context, state) {
        final cubit = context.read<PanicoCubit>();
        final cerrar = TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: const Text('Cerrar'),
        );
        final llamar = FilledButton.icon(
          style: FilledButton.styleFrom(backgroundColor: AppColors.error),
          onPressed: _llamar911,
          icon: const Icon(Icons.call),
          label: const Text('Llamar al 911'),
        );
        return switch (state.fase) {
          FasePanico.contando || FasePanico.inactivo => AlertDialog(
            title: const Text('Enviando alerta'),
            content: Text(
              'Se avisará al administrador en ${state.segundos} s.',
              style: Theme.of(context).textTheme.titleMedium,
            ),
            actions: [
              FilledButton(
                style: FilledButton.styleFrom(
                  minimumSize: const Size.fromHeight(56),
                ),
                onPressed: cubit.cancelarCuenta,
                child: const Text('Cancelar'),
              ),
            ],
          ),
          FasePanico.enviando => const AlertDialog(
            title: Text('Enviando alerta…'),
            content: LinearProgressIndicator(),
          ),
          FasePanico.enviada => AlertDialog(
            title: const Text('Alerta enviada'),
            content: Text(
              state.mensaje ?? 'El administrador recibió tu ubicación. Si es una emergencia, llama al 911.',
            ),
            actions: [
              TextButton(
                onPressed: cubit.fueUnError,
                child: const Text('Fue un error'),
              ),
              cerrar,
              llamar,
            ],
          ),
          FasePanico.error || FasePanico.cancelada => AlertDialog(
            title: const Text('No se pudo enviar la alerta'),
            content: Text(
              '${state.mensaje ?? ''} Si es una emergencia, llama al 911.',
            ),
            actions: [cerrar, llamar],
          ),
        };
      },
    );
  }
}
