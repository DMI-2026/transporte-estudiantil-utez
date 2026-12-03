import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../../core/errors/app_failure.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/utils/formatos.dart';
import '../../../../core/widgets/ui_state.dart';
import '../../data/datasources/ganancias_gateway.dart';

/// Ganancias del operador en los últimos 7 días.
class GananciasCubit extends Cubit<UiState<GananciasSemana>> {
  GananciasCubit(this._gateway) : super(const UiLoading());

  final GananciasGateway _gateway;

  Future<void> load() async {
    emit(const UiLoading());
    try {
      final ganancias = await _gateway.semana();
      if (!isClosed) emit(UiData(ganancias));
    } on AppFailure catch (e) {
      if (!isClosed) emit(UiError(message: e.userMessage, onRetry: load));
    }
  }
}

/// Tarjeta "Esta semana" de la pantalla Mis salidas. No se muestra mientras
/// carga ni si falla, para no estorbar el recorrido.
class GananciasCard extends StatelessWidget {
  const GananciasCard({super.key, required this.gateway});

  final GananciasGateway gateway;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (_) => GananciasCubit(gateway)..load(),
      child: BlocBuilder<GananciasCubit, UiState<GananciasSemana>>(
        builder: (context, state) {
          if (state is! UiData<GananciasSemana>) {
            return const SizedBox.shrink();
          }
          final g = state.value;
          final theme = Theme.of(context);
          return Card(
            child: ListTile(
              leading: const Icon(Icons.payments_outlined),
              title: Text('Esta semana: ${Formatos.dinero(g.total)}'),
              subtitle: Text(
                '${g.salidas} ${g.salidas == 1 ? 'salida' : 'salidas'} · tu parte de la tarifa',
                style: theme.textTheme.bodySmall?.copyWith(
                  color: AppColors.muted,
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}
