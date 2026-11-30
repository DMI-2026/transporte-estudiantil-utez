import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../../core/widgets/ui_state.dart';
import '../../domain/entities/pasajero.dart';
import '../../domain/entities/salida_operador.dart';
import '../../domain/repositories/operator_repository.dart';

class ValidarAbordajeState extends Equatable {
  const ValidarAbordajeState({
    this.salida = const UiLoading(),
    this.leyendo = false,
    this.ultimaValida,
    this.invalida,
    this.error,
  });

  final UiState<SalidaOperador> salida;
  final bool leyendo;

  bool get hayResultado =>
      ultimaValida != null || invalida != null || error != null;

  /// Última lectura válida, para mostrar el resumen del abordaje.
  final LecturaQr? ultimaValida;

  /// Lectura no válida; la vista abre la pantalla 12.
  final LecturaQr? invalida;
  final String? error;

  @override
  List<Object?> get props => [salida, leyendo, ultimaValida, invalida, error];
}

/// Pantalla 06 · Validar abordaje.
class ValidarAbordajeCubit extends Cubit<ValidarAbordajeState> {
  ValidarAbordajeCubit(this._repository, {this.salidaId})
    : super(const ValidarAbordajeState());

  final OperatorRepository _repository;

  /// Si es nulo se usa la salida activa (pestaña Abordaje).
  final String? salidaId;

  Future<void> load() async {
    emit(const ValidarAbordajeState());
    final result = salidaId == null
        ? await _repository.fetchSalidaActiva()
        : await _repository.fetchSalida(salidaId!);
    if (result.failure != null) {
      emit(
        ValidarAbordajeState(
          salida: UiError(message: result.failure!.userMessage, onRetry: load),
        ),
      );
      return;
    }
    emit(ValidarAbordajeState(salida: UiData(result.value!)));
  }

  /// La cámara detecta el mismo código muchas veces: tras un resultado no
  /// se lee otro hasta llamar a [siguiente].
  Future<void> leer(String contenido) async {
    final actual = state.salida;
    if (actual is! UiData<SalidaOperador> ||
        state.leyendo ||
        state.hayResultado) {
      return;
    }
    emit(ValidarAbordajeState(salida: actual, leyendo: true));
    final result = await _repository.validarQr(actual.value.id, contenido);
    if (isClosed) return;
    if (result.failure != null) {
      emit(
        ValidarAbordajeState(
          salida: actual,
          error: result.failure!.userMessage,
        ),
      );
      return;
    }
    final lectura = result.value!;
    emit(
      ValidarAbordajeState(
        salida: UiData(lectura.salida),
        ultimaValida: lectura.valida ? lectura : null,
        invalida: lectura.valida ? null : lectura,
      ),
    );
  }

  void siguiente() {
    if (state.leyendo) return;
    emit(ValidarAbordajeState(salida: state.salida));
  }
}
