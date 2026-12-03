import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../../core/widgets/ui_state.dart';
import '../../domain/entities/salida_operador.dart';
import '../../domain/repositories/operator_repository.dart';

class RecorridoState extends Equatable {
  const RecorridoState({
    this.salida = const UiLoading(),
    this.marcando = false,
    this.error,
  });

  final UiState<SalidaOperador> salida;
  final bool marcando;
  final String? error;

  @override
  List<Object?> get props => [salida, marcando, error];
}

/// Pantalla 05 · Recorrido en curso.
class RecorridoCubit extends Cubit<RecorridoState> {
  RecorridoCubit(this._repository, this.salidaId)
    : super(const RecorridoState());

  final OperatorRepository _repository;
  final String salidaId;

  Future<void> load() async {
    emit(const RecorridoState());
    final result = await _repository.fetchSalida(salidaId);
    if (result.failure != null) {
      emit(
        RecorridoState(
          salida: UiError(message: result.failure!.userMessage, onRetry: load),
        ),
      );
      return;
    }
    emit(RecorridoState(salida: UiData(result.value!)));
  }

  /// Vuelve a leer la salida sin mostrar la carga (p. ej. para ver alertas).
  Future<void> recargar() async {
    final actual = state.salida;
    if (actual is! UiData<SalidaOperador> || state.marcando) return;
    final result = await _repository.fetchSalida(salidaId);
    if (isClosed || result.value == null || state.marcando) return;
    emit(RecorridoState(salida: UiData(result.value!), error: state.error));
  }

  Future<void> confirmarBienestar() async {
    final actual = state.salida;
    if (actual is! UiData<SalidaOperador>) return;
    final result = await _repository.confirmarBienestar(salidaId);
    if (result.failure != null) {
      emit(RecorridoState(salida: actual, error: result.failure!.userMessage));
      return;
    }
    await recargar();
  }

  Future<void> justificarAlerta(String motivo) async {
    final actual = state.salida;
    if (actual is! UiData<SalidaOperador>) return;
    final alerta = actual.value.alerta;
    if (alerta == null) return;
    final result = await _repository.justificarAlerta(alerta.id, motivo);
    if (result.failure != null) {
      emit(RecorridoState(salida: actual, error: result.failure!.userMessage));
      return;
    }
    await recargar();
  }

  Future<void> marcarLlegada({String? motivoManual}) async {
    final actual = state.salida;
    if (actual is! UiData<SalidaOperador> || state.marcando) return;
    emit(RecorridoState(salida: actual, marcando: true));
    final result = await _repository.marcarLlegada(
      salidaId,
      motivoManual: motivoManual,
    );
    if (result.failure != null) {
      emit(RecorridoState(salida: actual, error: result.failure!.userMessage));
      return;
    }
    emit(RecorridoState(salida: UiData(result.value!)));
  }
}
