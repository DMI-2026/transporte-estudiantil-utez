import 'dart:async';

import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../errors/app_failure.dart';
import '../services/panico_service.dart';
import '../services/ubicacion_service.dart';

enum FasePanico { inactivo, contando, enviando, enviada, cancelada, error }

class PanicoState extends Equatable {
  const PanicoState({
    this.fase = FasePanico.inactivo,
    this.segundos = 0,
    this.alertaId,
    this.mensaje,
  });

  final FasePanico fase;

  /// Segundos que faltan para enviar mientras [fase] es `contando`.
  final int segundos;
  final String? alertaId;
  final String? mensaje;

  @override
  List<Object?> get props => [fase, segundos, alertaId, mensaje];
}

/// Cuenta 5 s antes de enviar la alerta; se puede cancelar mientras cuenta.
class PanicoCubit extends Cubit<PanicoState> {
  PanicoCubit({
    required this.servicio,
    required this.salidaId,
    this.ubicacion,
    this.espera = 5,
  }) : super(const PanicoState());

  final PanicoService servicio;
  final String salidaId;
  final UbicacionService? ubicacion;
  final int espera;
  Timer? _timer;

  void activar() {
    if (state.fase == FasePanico.contando ||
        state.fase == FasePanico.enviando) {
      return;
    }
    emit(PanicoState(fase: FasePanico.contando, segundos: espera));
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      final quedan = state.segundos - 1;
      if (quedan > 0) {
        emit(PanicoState(fase: FasePanico.contando, segundos: quedan));
      } else {
        _timer?.cancel();
        _enviar();
      }
    });
  }

  void cancelarCuenta() {
    if (state.fase != FasePanico.contando) return;
    _timer?.cancel();
    emit(const PanicoState(fase: FasePanico.cancelada));
  }

  Future<void> _enviar() async {
    emit(const PanicoState(fase: FasePanico.enviando));
    Coordenada? posicion;
    try {
      posicion = await ubicacion?.posicionActual().timeout(
        const Duration(seconds: 3),
      );
    } catch (_) {
      posicion = null; // Usa la última ubicación de la salida.
    }
    try {
      final id = await servicio.activar(salidaId, ubicacion: posicion);
      if (!isClosed) emit(PanicoState(fase: FasePanico.enviada, alertaId: id));
    } on AppFailure catch (e) {
      if (!isClosed) {
        emit(PanicoState(fase: FasePanico.error, mensaje: e.userMessage));
      }
    }
  }

  /// Ya enviada: la cierra como falsa alarma.
  Future<void> fueUnError() async {
    final id = state.alertaId;
    if (state.fase != FasePanico.enviada || id == null) return;
    try {
      await servicio.cancelar(id, 'Activado por error');
      emit(const PanicoState(fase: FasePanico.cancelada));
    } on AppFailure catch (e) {
      emit(
        PanicoState(
          fase: FasePanico.enviada,
          alertaId: id,
          mensaje: e.userMessage,
        ),
      );
    }
  }

  @override
  Future<void> close() {
    _timer?.cancel();
    return super.close();
  }
}
