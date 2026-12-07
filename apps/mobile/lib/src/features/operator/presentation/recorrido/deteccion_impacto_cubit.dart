import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../../core/logging/app_logger.dart';
import '../../../../core/services/impacto_service.dart';
import '../../domain/detector_impacto.dart';
import '../../domain/repositories/operator_repository.dart';

/// Escucha el acelerómetro durante el recorrido. Ante un golpe fuerte con la
/// unidad en movimiento avisa al servidor, que pregunta "¿Todo bien?" y, sin
/// respuesta en un minuto, alerta al administrador (#120). El estado es el
/// número de impactos reportados.
class DeteccionImpactoCubit extends Cubit<int> {
  DeteccionImpactoCubit(
    this._repository,
    this._sensor,
    this.salidaId, {
    required this.velocidadKmh,
    this.alReportar,
    DetectorImpacto? detector,
    DateTime Function()? reloj,
  }) : _detector = detector ?? DetectorImpacto(),
       _reloj = reloj ?? DateTime.now,
       super(0);

  final OperatorRepository _repository;
  final ImpactoService _sensor;
  final String salidaId;

  /// Última velocidad conocida del GPS.
  final double? Function() velocidadKmh;

  /// Se llama tras reportar, para refrescar la pantalla.
  final void Function()? alReportar;
  final DetectorImpacto _detector;
  final DateTime Function() _reloj;

  StreamSubscription<double>? _suscripcion;

  void iniciar() {
    if (_suscripcion != null) return;
    _suscripcion = _sensor.fuerzasG.listen(
      _alLeer,
      onError: (Object e) => AppLogger.error('Acelerómetro: $e'),
    );
  }

  Future<void> detener() async {
    await _suscripcion?.cancel();
    _suscripcion = null;
  }

  Future<void> _alLeer(double fuerzaG) async {
    final golpe = _detector.evaluar(
      fuerzaG: fuerzaG,
      velocidadKmh: velocidadKmh(),
      ahora: _reloj(),
    );
    if (!golpe) return;
    final result = await _repository.reportarImpacto(salidaId, fuerzaG);
    if (isClosed) return;
    if (result.failure != null) {
      AppLogger.error('No se pudo reportar el impacto');
      return;
    }
    emit(state + 1);
    alReportar?.call();
  }

  @override
  Future<void> close() async {
    await detener();
    return super.close();
  }
}
