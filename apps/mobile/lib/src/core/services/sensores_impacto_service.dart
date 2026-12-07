import 'dart:math' as math;

import 'package:sensors_plus/sensors_plus.dart';

import 'impacto_service.dart';

/// Lee el acelerómetro (sin gravedad) y entrega la magnitud en g.
class SensoresImpactoService implements ImpactoService {
  const SensoresImpactoService();

  static const _g = 9.80665;

  @override
  Stream<double> get fuerzasG =>
      userAccelerometerEventStream(samplingPeriod: SensorInterval.gameInterval)
          .map((e) => math.sqrt(e.x * e.x + e.y * e.y + e.z * e.z) / _g);
}
