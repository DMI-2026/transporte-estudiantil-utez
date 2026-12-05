import 'package:cloud_functions/cloud_functions.dart';
import 'package:equatable/equatable.dart';

import '../../../../core/errors/app_failure.dart';
import '../../../../core/logging/app_logger.dart';

/// Lo que gana el operador en los últimos 7 días (tarifa × su porcentaje).
class GananciasSemana extends Equatable {
  const GananciasSemana({required this.total, required this.salidas});

  final double total;
  final int salidas;

  @override
  List<Object?> get props => [total, salidas];
}

/// El cálculo vive en Cloud Functions: el operador no puede leer `pagos`.
abstract interface class GananciasGateway {
  Future<GananciasSemana> semana();
}

class DemoGananciasGateway implements GananciasGateway {
  const DemoGananciasGateway();

  @override
  Future<GananciasSemana> semana() async =>
      const GananciasSemana(total: 350, salidas: 2);
}

class CallableGananciasGateway implements GananciasGateway {
  CallableGananciasGateway(this.functions);

  final FirebaseFunctions functions;

  @override
  Future<GananciasSemana> semana() async {
    try {
      final result = await functions
          .httpsCallable('gananciasOperador')
          .call<Object?>();
      final data = result.data;
      final total = data is Map ? data['total'] : null;
      final porSalida = data is Map ? data['porSalida'] : null;
      if (total is! num || porSalida is! List) {
        throw const GenericFailure('No se pudieron leer tus ganancias.');
      }
      return GananciasSemana(
        total: total.toDouble(),
        salidas: porSalida.length,
      );
    } on FirebaseFunctionsException catch (e) {
      throw switch (e.code) {
        'unavailable' || 'deadline-exceeded' => const NetworkFailure(),
        _ => const GenericFailure('No se pudieron leer tus ganancias.'),
      };
    } on AppFailure {
      rethrow;
    } catch (e, st) {
      AppLogger.error('ganancias_gateway.dart: $e\n$st');
      throw const GenericFailure('No se pudieron leer tus ganancias.');
    }
  }
}
