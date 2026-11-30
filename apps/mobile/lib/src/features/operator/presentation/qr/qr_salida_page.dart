import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:qr_flutter/qr_flutter.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/app_alert.dart';
import '../../../../core/widgets/operator_bottom_nav.dart';
import '../../../../core/widgets/ui_state.dart';
import '../../../../core/widgets/ui_state_view.dart';
import '../../data/datasources/qr_salida_gateway.dart';
import 'qr_salida_cubit.dart';

/// QR de abordaje que muestra el operador con el recorrido en curso.
class QrSalidaPage extends StatelessWidget {
  const QrSalidaPage({super.key, required this.salidaId, this.gateway});

  final String salidaId;
  final QrSalidaGateway? gateway;

  @override
  Widget build(BuildContext context) {
    final qr = gateway ?? context.read<QrSalidaGateway>();
    return BlocProvider(
      create: (_) => QrSalidaCubit(qr, salidaId)..load(),
      child: Scaffold(
        appBar: AppBar(title: const Text('QR de abordaje')),
        body: BlocBuilder<QrSalidaCubit, UiState<String>>(
          builder: (context, state) => UiStateView<String>(
            state: state,
            dataBuilder: (context, contenido) => ListView(
              padding: const EdgeInsets.all(AppSpacing.lg),
              children: [
                Center(
                  child: Semantics(
                    label: 'Código QR de abordaje',
                    // Negro sobre blanco para que la cámara lo lea bien.
                    child: QrImageView(
                      data: contenido,
                      size: 280,
                      backgroundColor: Colors.white,
                    ),
                  ),
                ),
                const SizedBox(height: AppSpacing.md),
                const AppAlert(
                  title: 'Abordaje habilitado',
                  message: 'Los estudiantes ya pueden abrir su pase. Escanéalo en la pestaña Abordaje.',
                ),
              ],
            ),
          ),
        ),
        bottomNavigationBar: const OperatorBottomNav(currentIndex: 0),
      ),
    );
  }
}
