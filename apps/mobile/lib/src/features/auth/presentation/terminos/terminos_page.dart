import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/app_alert.dart';
import '../../../../core/widgets/app_button.dart';
import '../../domain/entities/terminos.dart';
import '../session/auth_session_cubit.dart';

/// Términos y condiciones y aviso de privacidad (#123). Si la sesión aceptó
/// una versión anterior, muestra el botón para aceptar la vigente.
class TerminosPage extends StatefulWidget {
  const TerminosPage({super.key});

  @override
  State<TerminosPage> createState() => _TerminosPageState();
}

class _TerminosPageState extends State<TerminosPage> {
  bool _guardando = false;
  String? _error;

  Future<void> _aceptar() async {
    setState(() {
      _guardando = true;
      _error = null;
    });
    final result = await context.read<AuthSessionCubit>().aceptarTerminos();
    if (!mounted) return;
    setState(() {
      _guardando = false;
      _error = result.failure?.userMessage;
    });
    // Aceptados los términos vigentes, sigue a su pantalla de inicio (el router
    // la ajusta según el rol); sin esto se quedaba en esta página.
    if (result.failure == null) context.go(AppRoutes.home);
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final debeAceptar = context.select<AuthSessionCubit?, bool>(
      (c) => c?.state.user?.debeAceptarTerminos ?? false,
    );
    return Scaffold(
      appBar: AppBar(
        title: const Text('Términos y condiciones'),
        automaticallyImplyLeading: !debeAceptar,
        leading: !debeAceptar && context.canPop()
            ? BackButton(onPressed: () => context.pop())
            : null,
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(AppSpacing.lg),
          children: [
            if (debeAceptar) ...[
              const AppAlert(
                tone: AppAlertTone.info,
                title: 'Actualizamos los términos',
                message: 'Léelos y acéptalos para seguir usando la app.',
              ),
              const SizedBox(height: AppSpacing.md),
            ],
            Text(
              'Versión ${Terminos.version}',
              style: theme.textTheme.bodySmall?.copyWith(
                color: AppColors.muted,
              ),
            ),
            for (final s in Terminos.secciones) ...[
              const SizedBox(height: AppSpacing.md),
              Text(s.titulo, style: theme.textTheme.titleMedium),
              const SizedBox(height: AppSpacing.xs),
              Text(s.texto),
            ],
            if (debeAceptar) ...[
              const SizedBox(height: AppSpacing.lg),
              if (_error != null) ...[
                AppAlert(
                  tone: AppAlertTone.danger,
                  title: 'No se pudo guardar',
                  message: _error!,
                ),
                const SizedBox(height: AppSpacing.sm),
              ],
              AppButton(
                label: 'Acepto los términos',
                expand: true,
                loading: _guardando,
                onPressed: _guardando ? null : _aceptar,
              ),
            ],
          ],
        ),
      ),
    );
  }
}
