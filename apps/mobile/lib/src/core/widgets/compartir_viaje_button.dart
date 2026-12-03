import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../errors/app_failure.dart';
import '../services/compartir_viaje_service.dart';
import 'app_button.dart';

/// "Compartir viaje": crea el enlace y abre el menú nativo de compartir.
/// Después ofrece dejar de compartir.
class CompartirViajeButton extends StatefulWidget {
  const CompartirViajeButton({
    super.key,
    required this.salidaId,
    this.servicio,
    this.compartidor,
  });

  final String salidaId;

  /// Solo para pruebas; si es null se toman del árbol.
  final CompartirViajeService? servicio;
  final Compartidor? compartidor;

  @override
  State<CompartirViajeButton> createState() => _CompartirViajeButtonState();
}

class _CompartirViajeButtonState extends State<CompartirViajeButton> {
  bool _cargando = false;

  Future<void> _compartir() async {
    final servicio = widget.servicio ?? context.read<CompartirViajeService>();
    final compartidor = widget.compartidor ?? context.read<Compartidor>();
    final avisos = ScaffoldMessenger.of(context);
    setState(() => _cargando = true);
    try {
      final enlace = await servicio.crearEnlace(widget.salidaId);
      await compartidor.compartir(
        'Sigue mi viaje en vivo en Transporte UTEZ: ${enlace.url}',
      );
      avisos.showSnackBar(
        SnackBar(
          content: const Text('Viaje compartido. El enlace caduca al llegar.'),
          action: SnackBarAction(
            label: 'Dejar de compartir',
            onPressed: () async {
              try {
                await servicio.dejarDeCompartir(enlace.token);
                avisos.showSnackBar(
                  const SnackBar(content: Text('Dejaste de compartir.')),
                );
              } on AppFailure catch (e) {
                avisos.showSnackBar(SnackBar(content: Text(e.userMessage)));
              }
            },
          ),
        ),
      );
    } on AppFailure catch (e) {
      avisos.showSnackBar(SnackBar(content: Text(e.userMessage)));
    } finally {
      if (mounted) setState(() => _cargando = false);
    }
  }

  @override
  Widget build(BuildContext context) => AppButton(
    label: 'Compartir viaje',
    icon: Icons.share_outlined,
    variant: AppButtonVariant.secondary,
    expand: true,
    loading: _cargando,
    onPressed: _cargando ? null : _compartir,
  );
}
