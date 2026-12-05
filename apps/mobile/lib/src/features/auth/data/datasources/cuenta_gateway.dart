import 'package:cloud_functions/cloud_functions.dart';

import '../../../../core/errors/app_failure.dart';
import '../../../../core/logging/app_logger.dart';

/// Baja de cuenta vía Cloud Functions (Admin SDK).
abstract interface class CuentaGateway {
  Future<void> eliminarCuenta();
}

class DemoCuentaGateway implements CuentaGateway {
  const DemoCuentaGateway();

  @override
  Future<void> eliminarCuenta() async {}
}

class CallableCuentaGateway implements CuentaGateway {
  CallableCuentaGateway(this.functions);

  final FirebaseFunctions functions;

  @override
  Future<void> eliminarCuenta() async {
    try {
      await functions.httpsCallable('eliminarCuenta').call(<String, dynamic>{});
    } on FirebaseFunctionsException catch (e) {
      throw GenericFailure(
        e.message ?? 'No se pudo eliminar la cuenta. Inténtalo de nuevo.',
      );
    } on AppFailure {
      rethrow;
    } catch (e, st) {
      AppLogger.error('cuenta_gateway.dart: $e\n$st');
      throw const GenericFailure(
        'No se pudo eliminar la cuenta. Revisa tu conexión e inténtalo de nuevo.',
      );
    }
  }
}
