import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/errors/app_failure.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/app_alert.dart';
import '../../../core/widgets/app_button.dart';
import '../../../core/widgets/ui_state.dart';
import '../../../core/widgets/ui_state_view.dart';
import '../../auth/presentation/session/auth_session_cubit.dart';
import '../data/admin_resumen_gateway.dart';
import '../domain/resumen_admin.dart';

class AdminInicioCubit extends Cubit<UiState<ResumenAdmin>> {
  AdminInicioCubit(this._gateway) : super(const UiLoading());

  final AdminResumenGateway _gateway;

  Future<void> load() async {
    emit(const UiLoading());
    try {
      final r = await _gateway.resumen();
      if (!isClosed) emit(UiData(r));
    } on AppFailure catch (e) {
      if (!isClosed) emit(UiError(message: e.userMessage, onRetry: load));
    }
  }
}

/// Inicio del administrador en la app: lo pendiente y acceso al panel web,
/// donde están verificaciones, monitoreo, tarifas, unidades, soporte y
/// auditoría.
class AdminInicioPage extends StatelessWidget {
  const AdminInicioPage({
    super.key,
    this.gateway,
    this.abrirPanel = _abrirPanel,
    this.onSalir,
  });

  final AdminResumenGateway? gateway;
  final Future<void> Function() abrirPanel;
  final VoidCallback? onSalir;

  static Future<void> _abrirPanel() =>
      launchUrl(Uri.parse(urlPanelAdmin), mode: LaunchMode.externalApplication);

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) =>
          AdminInicioCubit(gateway ?? context.read<AdminResumenGateway>())
            ..load(),
      child: Scaffold(
        appBar: AppBar(title: const Text('Administración')),
        body: BlocBuilder<AdminInicioCubit, UiState<ResumenAdmin>>(
          builder: (context, state) => RefreshIndicator(
            onRefresh: context.read<AdminInicioCubit>().load,
            child: ListView(
              padding: const EdgeInsets.all(AppSpacing.lg),
              children: [
                SizedBox(
                  height: 260,
                  child: UiStateView<ResumenAdmin>(
                    state: state,
                    dataBuilder: (context, r) => _Resumen(resumen: r),
                  ),
                ),
                const SizedBox(height: AppSpacing.md),
                const AppAlert(
                  title: 'El trabajo de administración está en el panel web',
                  message: 'Verificaciones y expedientes, monitoreo con mapa y KPIs, rutas y salidas, tarifas, unidades, soporte y auditoría.',
                ),
                const SizedBox(height: AppSpacing.md),
                AppButton(
                  label: 'Abrir panel web',
                  icon: Icons.open_in_new,
                  expand: true,
                  onPressed: abrirPanel,
                ),
                const SizedBox(height: AppSpacing.sm),
                AppButton(
                  label: 'Cerrar sesión',
                  variant: AppButtonVariant.secondary,
                  expand: true,
                  onPressed:
                      onSalir ??
                      () => context.read<AuthSessionCubit>().signOut(),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _Resumen extends StatelessWidget {
  const _Resumen({required this.resumen});

  final ResumenAdmin resumen;

  @override
  Widget build(BuildContext context) {
    final r = resumen;
    final tarjetas = [
      (
        'Verificaciones pendientes',
        r.verificacionesPendientes,
        Icons.verified_user_outlined,
      ),
      ('Alertas abiertas', r.alertasAbiertas, Icons.warning_amber_outlined),
      ('Casos de soporte', r.casosAbiertos, Icons.support_agent_outlined),
      ('Salidas de hoy', r.salidasHoy, Icons.directions_bus_outlined),
    ];
    return GridView.count(
      crossAxisCount: 2,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      mainAxisSpacing: AppSpacing.sm,
      crossAxisSpacing: AppSpacing.sm,
      childAspectRatio: 1.5,
      children: [
        for (final (titulo, valor, icono) in tarjetas)
          Card(
            child: Padding(
              padding: const EdgeInsets.all(AppSpacing.md),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(icono, color: AppColors.primary),
                  const Spacer(),
                  Text(
                    '$valor',
                    style: Theme.of(context).textTheme.headlineSmall,
                  ),
                  Text(titulo, style: Theme.of(context).textTheme.bodySmall),
                ],
              ),
            ),
          ),
      ],
    );
  }
}
