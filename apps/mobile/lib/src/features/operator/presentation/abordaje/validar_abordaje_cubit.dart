import 'dart:async';

import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../../core/errors/app_failure.dart';
import '../../../../core/services/conectividad_service.dart';
import '../../../../core/widgets/ui_state.dart';
import '../../data/offline/cola_qr_offline.dart';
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
    this.pendientesOffline = 0,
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

  /// Escaneos en cola por falta de red (aún no validados en Functions).
  final int pendientesOffline;

  @override
  List<Object?> get props => [
    salida,
    leyendo,
    ultimaValida,
    invalida,
    error,
    pendientesOffline,
  ];
}

/// Pantalla 06 · Validar abordaje.
class ValidarAbordajeCubit extends Cubit<ValidarAbordajeState> {
  ValidarAbordajeCubit(
    this._repository, {
    this.salidaId,
    this._cola,
    this._conectividad,
  }) : super(const ValidarAbordajeState());

  final OperatorRepository _repository;
  final ColaQrOffline? _cola;
  final ConectividadService? _conectividad;
  StreamSubscription<EstadoConectividad>? _subRed;

  /// Si es nulo se usa la salida activa (pestaña Abordaje).
  final String? salidaId;

  Future<void> load() async {
    emit(const ValidarAbordajeState());
    await _cola?.cargar();
    _escucharRed();
    final result = salidaId == null
        ? await _repository.fetchSalidaActiva()
        : await _repository.fetchSalida(salidaId!);
    if (result.failure != null) {
      emit(
        ValidarAbordajeState(
          salida: UiError(message: result.failure!.userMessage, onRetry: load),
          pendientesOffline: _cola?.pendientes.length ?? 0,
        ),
      );
      return;
    }
    emit(
      ValidarAbordajeState(
        salida: UiData(result.value!),
        pendientesOffline: _cola?.pendientes.length ?? 0,
      ),
    );
    await sincronizarCola();
  }

  void _escucharRed() {
    _subRed?.cancel();
    final red = _conectividad;
    if (red == null) return;
    _subRed = red.cambios.listen((estado) {
      if (estado == EstadoConectividad.online) {
        unawaited(sincronizarCola());
      }
    });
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
    emit(
      ValidarAbordajeState(
        salida: actual,
        leyendo: true,
        pendientesOffline: state.pendientesOffline,
      ),
    );
    final result = await _repository.validarQr(actual.value.id, contenido);
    if (isClosed) return;
    if (result.failure != null) {
      if (result.failure is NetworkFailure && _cola != null) {
        await _cola.encolar(
          salidaId: actual.value.id,
          contenido: contenido,
        );
        emit(
          ValidarAbordajeState(
            salida: actual,
            error:
                'Sin conexión: el pase quedó en cola y se validará al recuperar red.',
            pendientesOffline: _cola.pendientes.length,
          ),
        );
        return;
      }
      emit(
        ValidarAbordajeState(
          salida: actual,
          error: result.failure!.userMessage,
          pendientesOffline: state.pendientesOffline,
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
        pendientesOffline: state.pendientesOffline,
      ),
    );
  }

  /// Reenvía la cola al callable; no marca abordaje en el cliente.
  Future<void> sincronizarCola() async {
    final cola = _cola;
    if (cola == null || cola.pendientes.isEmpty) return;
    final copia = List<EscaneoQrPendiente>.from(cola.pendientes);
    for (final item in copia) {
      final result = await _repository.validarQr(item.salidaId, item.contenido);
      if (result.failure is NetworkFailure) break;
      await cola.quitar(item);
    }
    if (!isClosed) {
      emit(
        ValidarAbordajeState(
          salida: state.salida,
          ultimaValida: state.ultimaValida,
          invalida: state.invalida,
          error: state.error,
          pendientesOffline: cola.pendientes.length,
        ),
      );
    }
  }

  void siguiente() {
    if (state.leyendo) return;
    emit(
      ValidarAbordajeState(
        salida: state.salida,
        pendientesOffline: state.pendientesOffline,
      ),
    );
  }

  @override
  Future<void> close() {
    _subRed?.cancel();
    return super.close();
  }
}
