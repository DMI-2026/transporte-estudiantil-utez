import 'dart:async';

import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../../core/services/ubicacion_service.dart';
import '../../domain/repositories/operator_repository.dart';

enum EstadoTransmision { detenida, compartiendo, sinPermiso, conError }

class TransmisionUbicacionState extends Equatable {
  const TransmisionUbicacionState({
    this.estado = EstadoTransmision.detenida,
    this.mensaje,
  });

  final EstadoTransmision estado;
  final String? mensaje;

  @override
  List<Object?> get props => [estado, mensaje];
}

/// Comparte la posición de la combi mientras la salida está en curso y la
/// app en primer plano.
class TransmisionUbicacionCubit extends Cubit<TransmisionUbicacionState> {
  TransmisionUbicacionCubit(
    this._repository,
    this._ubicacion,
    this.salidaId, {
    this.intervalo = const Duration(seconds: 10),
  }) : super(const TransmisionUbicacionState());

  final OperatorRepository _repository;
  final UbicacionService _ubicacion;
  final String salidaId;

  /// Menor a 15 s para cumplir aunque la lectura tarde unos segundos.
  final Duration intervalo;

  Timer? _timer;
  bool _activa = false;
  bool _enviando = false;

  /// Cambia en cada inicio o paro para descartar respuestas atrasadas.
  int _sesion = 0;

  Future<void> iniciar() async {
    if (_activa) return;
    _activa = true;
    final sesion = ++_sesion;
    final permiso = await _ubicacion.solicitarPermiso();
    if (sesion != _sesion || isClosed) return;
    if (permiso != PermisoUbicacion.concedido) {
      _sinPermiso(permiso);
      return;
    }
    _timer = Timer.periodic(intervalo, (_) => _enviar(sesion));
    await _enviar(sesion);
  }

  void detener() {
    _apagar();
    if (!isClosed) emit(const TransmisionUbicacionState());
  }

  Future<void> _enviar(int sesion) async {
    if (_enviando) return;
    _enviando = true;
    try {
      final posicion = await _ubicacion.posicionActual();
      if (sesion != _sesion || isClosed) return;
      final result = await _repository.enviarUbicacion(salidaId, posicion);
      if (sesion != _sesion || isClosed) return;
      emit(
        result.failure == null
            ? const TransmisionUbicacionState(
                estado: EstadoTransmision.compartiendo,
              )
            : TransmisionUbicacionState(
                estado: EstadoTransmision.conError,
                mensaje: result.failure!.userMessage,
              ),
      );
    } catch (_) {
      final permiso = await _ubicacion.solicitarPermiso();
      if (sesion != _sesion || isClosed) return;
      if (permiso != PermisoUbicacion.concedido) {
        _sinPermiso(permiso);
        return;
      }
      emit(
        const TransmisionUbicacionState(
          estado: EstadoTransmision.conError,
          mensaje: 'No pudimos obtener tu ubicación. Reintentaremos.',
        ),
      );
    } finally {
      _enviando = false;
    }
  }

  void _sinPermiso(PermisoUbicacion permiso) {
    _apagar();
    emit(
      TransmisionUbicacionState(
        estado: EstadoTransmision.sinPermiso,
        mensaje: permiso == PermisoUbicacion.servicioApagado
            ? 'Activa la ubicación del teléfono y vuelve a intentar.'
            : 'Concede el permiso de ubicación en los ajustes del teléfono.',
      ),
    );
  }

  void _apagar() {
    _activa = false;
    _sesion++;
    _timer?.cancel();
    _timer = null;
  }

  @override
  Future<void> close() {
    _apagar();
    return super.close();
  }
}
