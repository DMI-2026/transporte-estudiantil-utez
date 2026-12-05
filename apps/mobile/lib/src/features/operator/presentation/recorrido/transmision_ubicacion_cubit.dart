import 'dart:async';

import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../../core/services/ubicacion_service.dart';
import '../../../../core/utils/geo.dart';
import '../../domain/repositories/operator_repository.dart';
import '../../../../core/logging/app_logger.dart';

enum EstadoTransmision { detenida, compartiendo, sinPermiso, conError }

class TransmisionUbicacionState extends Equatable {
  const TransmisionUbicacionState({
    this.estado = EstadoTransmision.detenida,
    this.mensaje,
    this.posicion,
  });

  final EstadoTransmision estado;
  final String? mensaje;

  /// Última lectura del GPS; la usa la geocerca de llegada.
  final Coordenada? posicion;

  @override
  List<Object?> get props => [estado, mensaje, posicion];
}

/// Comparte la posición de la combi mientras la salida está en curso y la
/// app en primer plano. Lee el GPS cada [intervalo] (sin datos), pero solo
/// envía si se movió [distanciaMinima] o pasó [esperaMaxima] desde el último
/// envío, para gastar menos datos.
class TransmisionUbicacionCubit extends Cubit<TransmisionUbicacionState> {
  TransmisionUbicacionCubit(
    this._repository,
    this._ubicacion,
    this.salidaId, {
    this.intervalo = const Duration(seconds: 10),
    this.distanciaMinima = 30,
    this.esperaMaxima = const Duration(seconds: 30),
  }) : super(const TransmisionUbicacionState());

  final OperatorRepository _repository;
  final UbicacionService _ubicacion;
  final String salidaId;

  /// Cada cuánto se lee el GPS.
  final Duration intervalo;
  final double distanciaMinima;
  final Duration esperaMaxima;

  Coordenada? _ultimaEnviada;
  Duration _desdeEnvio = Duration.zero;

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
      final anterior = _ultimaEnviada;
      final toca =
          anterior == null ||
          _desdeEnvio >= esperaMaxima ||
          distanciaMetros(anterior, posicion) >= distanciaMinima;
      if (!toca) {
        _desdeEnvio += intervalo;
        emit(
          TransmisionUbicacionState(
            estado: state.estado,
            mensaje: state.mensaje,
            posicion: posicion,
          ),
        );
        return;
      }
      final result = await _repository.enviarUbicacion(salidaId, posicion);
      if (sesion != _sesion || isClosed) return;
      if (result.failure == null) {
        _ultimaEnviada = posicion;
        _desdeEnvio = intervalo;
      }
      emit(
        result.failure == null
            ? TransmisionUbicacionState(
                estado: EstadoTransmision.compartiendo,
                posicion: posicion,
              )
            : TransmisionUbicacionState(
                estado: EstadoTransmision.conError,
                mensaje: result.failure!.userMessage,
                posicion: posicion,
              ),
      );
    } catch (e) {
      AppLogger.error('GPS: $e');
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
    _ultimaEnviada = null;
    _desdeEnvio = Duration.zero;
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
