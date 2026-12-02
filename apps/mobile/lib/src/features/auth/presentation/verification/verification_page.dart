import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../../core/services/camara_service.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/app_alert.dart';
import '../../../../core/widgets/app_button.dart';
import '../../../../core/widgets/mensaje_estado.dart';
import '../session/auth_session_cubit.dart';
import '../widgets/auth_screen_footer.dart';
import '../widgets/auth_screen_header.dart';
import 'verification_cubit.dart';

class VerificationPage extends StatelessWidget {
  const VerificationPage({
    super.key,
    this.rejected,
    this.onSignOut,
    this.camara,
  });

  /// Solo para tests: fuerza el estado sin depender de [AuthSessionCubit].
  final bool? rejected;
  final VoidCallback? onSignOut;

  /// Solo para tests: inyecta un [CamaraService] sin get_it.
  final CamaraService? camara;

  @override
  Widget build(BuildContext context) {
    final isRejected =
        rejected ?? context.watch<AuthSessionCubit>().state.isRejected;

    if (rejected != null && camara == null) {
      return _VerificationBody(
        isRejected: isRejected,
        onSignOut: onSignOut,
        mostrarCredencial: false,
      );
    }

    return BlocProvider(
      create: (context) => VerificationCubit(
        session: context.read<AuthSessionCubit>(),
        camara: camara ?? context.read<CamaraService>(),
      ),
      child: _VerificationBody(
        isRejected: isRejected,
        onSignOut: onSignOut,
        mostrarCredencial: true,
      ),
    );
  }
}

class _VerificationBody extends StatelessWidget {
  const _VerificationBody({
    required this.isRejected,
    required this.mostrarCredencial,
    this.onSignOut,
  });

  final bool isRejected;
  final bool mostrarCredencial;
  final VoidCallback? onSignOut;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(AppSpacing.lg),
          children: [
            const AuthScreenHeader(
              title: 'Verifica tu cuenta',
              heroHeadline: 'Estamos revisando tu solicitud.',
              trailing: AuthScreenHeaderTrailing(),
            ),
            const SizedBox(height: AppSpacing.lg),
            AppAlert(
              tone: isRejected ? AppAlertTone.danger : AppAlertTone.info,
              title: isRejected ? 'Cuenta no aprobada' : 'Cuenta en revisión',
              message: isRejected
                  ? 'Tu solicitud fue rechazada. Contacta al administrador del transporte.'
                  : 'Estamos verificando tu credencial. Recibirás acceso cuando un administrador apruebe tu cuenta.',
            ),
            if (!isRejected && mostrarCredencial) ...[
              const SizedBox(height: AppSpacing.lg),
              BlocBuilder<VerificationCubit, VerificationState>(
                builder: (context, state) => _CredencialSection(state: state),
              ),
            ],
            const SizedBox(height: AppSpacing.lg),
            SizedBox(
              height: 180,
              child: MensajeEstado(
                icono: isRejected
                    ? Icons.block_outlined
                    : Icons.hourglass_empty_outlined,
                titulo:
                    isRejected ? 'Acceso pendiente' : 'Gracias por registrarte',
                detalle: isRejected
                    ? 'Puedes cerrar sesión e intentar con otra cuenta o contactar soporte.'
                    : 'Te avisaremos cuando tu cuenta quede habilitada para reservar.',
              ),
            ),
            AppButton(
              label: 'Cerrar sesión',
              variant: AppButtonVariant.secondary,
              expand: true,
              onPressed:
                  onSignOut ?? () => context.read<AuthSessionCubit>().signOut(),
            ),
            const SizedBox(height: AppSpacing.xl),
            const AuthScreenFooter(),
          ],
        ),
      ),
    );
  }
}

class _CredencialSection extends StatelessWidget {
  const _CredencialSection({required this.state});

  final VerificationState state;

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<VerificationCubit>();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (state.tieneCredencial)
          const AppAlert(
            tone: AppAlertTone.success,
            title: 'Credencial enviada',
            message:
                'Tu foto ya está en revisión. Si necesitas reemplazarla, súbela de nuevo.',
          )
        else
          const AppAlert(
            tone: AppAlertTone.warning,
            title: 'Credencial obligatoria',
            message:
                'Sube una foto de tu credencial institucional para que el administrador pueda aprobar tu cuenta.',
          ),
        if (state.previewPath != null) ...[
          const SizedBox(height: AppSpacing.md),
          ClipRRect(
            borderRadius: BorderRadius.circular(AppRadii.md),
            child: Image.file(
              File(state.previewPath!),
              height: 160,
              fit: BoxFit.cover,
              errorBuilder: (_, _, _) => const SizedBox(
                height: 160,
                child: ColoredBox(
                  color: AppColors.primarySoft,
                  child: Icon(Icons.badge_outlined, size: 48),
                ),
              ),
            ),
          ),
        ],
        if (state.error != null) ...[
          const SizedBox(height: AppSpacing.sm),
          AppAlert(
            tone: AppAlertTone.danger,
            title: 'No se pudo subir',
            message: state.error!,
          ),
        ],
        if (state.exito != null) ...[
          const SizedBox(height: AppSpacing.sm),
          AppAlert(
            tone: AppAlertTone.success,
            title: 'Listo',
            message: state.exito!,
          ),
        ],
        const SizedBox(height: AppSpacing.md),
        if (state.subiendo)
          const Center(child: CircularProgressIndicator())
        else ...[
          AppButton(
            label: state.tieneCredencial
                ? 'Reemplazar con cámara'
                : 'Subir credencial (cámara)',
            expand: true,
            onPressed: () => cubit.elegirYSubir(origen: OrigenFoto.camara),
          ),
          const SizedBox(height: AppSpacing.sm),
          AppButton(
            label: 'Elegir de galería',
            variant: AppButtonVariant.secondary,
            expand: true,
            onPressed: () => cubit.elegirYSubir(origen: OrigenFoto.galeria),
          ),
        ],
      ],
    );
  }
}
