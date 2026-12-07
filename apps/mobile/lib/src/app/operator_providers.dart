import 'package:flutter/widgets.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../core/di/injection.dart';
import '../core/services/impacto_service.dart';
import '../core/services/conectividad_service.dart';
import '../core/services/ubicacion_service.dart';
import '../features/operator/data/datasources/ganancias_gateway.dart';
import '../features/operator/data/datasources/qr_salida_gateway.dart';
import '../features/operator/data/offline/cola_qr_offline.dart';
import '../features/operator/domain/repositories/operator_repository.dart';

/// Expone al árbol el repositorio del módulo operador (registrado en
/// `get_it`) para que las pantallas usen `context.read`.
class OperatorProviders extends StatelessWidget {
  const OperatorProviders({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    return MultiRepositoryProvider(
      providers: [
        RepositoryProvider<OperatorRepository>.value(
          value: getIt<OperatorRepository>(),
        ),
        RepositoryProvider<QrSalidaGateway>.value(
          value: getIt<QrSalidaGateway>(),
        ),
        RepositoryProvider<GananciasGateway>.value(
          value: getIt<GananciasGateway>(),
        ),
        RepositoryProvider<ImpactoService>.value(
          value: getIt<ImpactoService>(),
        ),
        RepositoryProvider<UbicacionService>.value(
          value: getIt<UbicacionService>(),
        ),
        RepositoryProvider<ConectividadService>.value(
          value: getIt<ConectividadService>(),
        ),
        RepositoryProvider<ColaQrOffline>.value(
          value: getIt<ColaQrOffline>(),
        ),
      ],
      child: child,
    );
  }
}
