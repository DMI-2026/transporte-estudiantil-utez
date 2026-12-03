import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../core/services/camara_service.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/utils/formatos.dart';
import '../../../core/widgets/app_alert.dart';
import '../domain/entities/documento_expediente.dart';
import 'expediente_cubit.dart';

/// "Completa tu expediente": lista de documentos del operador con su estado.
class ExpedienteSection extends StatelessWidget {
  const ExpedienteSection({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocBuilder<ExpedienteCubit, ExpedienteState>(
      builder: (context, state) {
        final expediente = state.expediente;
        if (expediente == null) {
          return const Center(child: CircularProgressIndicator());
        }
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (expediente.enviado)
              const AppAlert(
                tone: AppAlertTone.success,
                title: 'Expediente enviado',
                message: 'El administrador revisará tus documentos. Podrás recibir salidas cuando los apruebe.',
              )
            else
              AppAlert(
                tone: AppAlertTone.warning,
                title: 'Completa tu expediente',
                message:
                    'Te faltan ${expediente.pendientes.length} documentos obligatorios para que el administrador revise tu cuenta.',
              ),
            if (state.error != null) ...[
              const SizedBox(height: AppSpacing.sm),
              AppAlert(
                tone: AppAlertTone.danger,
                title: 'No se pudo subir',
                message: state.error!,
              ),
            ],
            const SizedBox(height: AppSpacing.md),
            for (final d in expediente.documentos)
              _DocumentoTile(
                documento: d,
                subiendo: state.subiendo == d.tipo,
                bloqueado: state.subiendo != null,
              ),
          ],
        );
      },
    );
  }
}

class _DocumentoTile extends StatelessWidget {
  const _DocumentoTile({
    required this.documento,
    required this.subiendo,
    required this.bloqueado,
  });

  final DocumentoExpediente documento;
  final bool subiendo;
  final bool bloqueado;

  Future<void> _subir(BuildContext context) async {
    final cubit = context.read<ExpedienteCubit>();
    final tipo = documento.tipo;
    DateTime? vence;
    if (tipo.pideVencimiento) {
      final hoy = DateTime.now();
      vence = await showDatePicker(
        context: context,
        helpText: 'Vencimiento de la licencia',
        firstDate: hoy,
        lastDate: DateTime(hoy.year + 15),
        initialDate: documento.vence ?? DateTime(hoy.year + 1, hoy.month),
      );
      if (vence == null) return;
    }
    var origen = OrigenFoto.camara;
    if (!tipo.soloCamara && context.mounted) {
      final elegido = await showModalBottomSheet<OrigenFoto>(
        context: context,
        builder: (context) => SafeArea(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              ListTile(
                leading: const Icon(Icons.photo_camera_outlined),
                title: const Text('Tomar foto'),
                onTap: () => Navigator.pop(context, OrigenFoto.camara),
              ),
              ListTile(
                leading: const Icon(Icons.photo_library_outlined),
                title: const Text('Elegir de galería'),
                onTap: () => Navigator.pop(context, OrigenFoto.galeria),
              ),
            ],
          ),
        ),
      );
      if (elegido == null) return;
      origen = elegido;
    }
    await cubit.subir(tipo, origen: origen, vence: vence);
  }

  @override
  Widget build(BuildContext context) {
    final d = documento;
    final theme = Theme.of(context);
    final (icono, color) = switch (d.estado) {
      EstadoDocumento.aprobado => (Icons.check_circle, AppColors.primary),
      EstadoDocumento.enRevision => (Icons.hourglass_top, AppColors.muted),
      EstadoDocumento.rechazado => (Icons.error, AppColors.error),
      EstadoDocumento.faltante => (
        Icons.radio_button_unchecked,
        AppColors.muted,
      ),
    };
    final detalle = [
      d.estado.etiqueta,
      if (d.vence != null) 'Vence ${Formatos.fechaCortaAnio(d.vence!)}',
      if (d.estado == EstadoDocumento.rechazado && d.motivo != null) d.motivo!,
      if (d.estado == EstadoDocumento.faltante) d.tipo.ayuda,
    ].join(' · ');
    return Card(
      child: ListTile(
        leading: Icon(icono, color: color),
        title: Text(
          d.tipo.obligatorio
              ? d.tipo.etiqueta
              : '${d.tipo.etiqueta} (opcional)',
        ),
        subtitle: Text(
          detalle,
          style: theme.textTheme.bodySmall?.copyWith(
            color: d.estado == EstadoDocumento.rechazado
                ? AppColors.error
                : AppColors.muted,
          ),
        ),
        trailing: subiendo
            ? const SizedBox(
                width: 24,
                height: 24,
                child: CircularProgressIndicator(strokeWidth: 2),
              )
            : d.editable
            ? TextButton(
                onPressed: bloqueado ? null : () => _subir(context),
                child: Text(
                  d.estado == EstadoDocumento.faltante ? 'Subir' : 'Cambiar',
                ),
              )
            : null,
      ),
    );
  }
}
