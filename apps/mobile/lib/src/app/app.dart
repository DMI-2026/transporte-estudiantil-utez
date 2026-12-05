import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../core/di/injection.dart';
import '../core/firebase/firebase_bootstrap.dart';
import '../core/router/app_router.dart';
import '../core/services/camara_service.dart';
import '../core/services/compartir_viaje_service.dart';
import '../core/services/panico_service.dart';
import '../features/expediente/data/expediente_gateway.dart';
import '../features/incidents/data/datasources/reporte_rapido_gateway.dart';
import '../features/admin/data/admin_resumen_gateway.dart';
import '../features/soporte/data/soporte_gateway.dart';
import '../core/theme/app_theme.dart';
import '../features/auth/domain/repositories/auth_repository.dart';
import '../features/auth/presentation/session/auth_session_cubit.dart';
import '../features/routes_map/domain/repositories/routes_repository.dart';
import 'operator_providers.dart';
import 'student_providers.dart';

class TransporteApp extends StatelessWidget {
  const TransporteApp({super.key});

  @override
  Widget build(BuildContext context) {
    final router = getIt<AppRouter>().router;

    // La sesión y el repositorio viven en get_it (el router necesita la
    // sesión); aquí se exponen al árbol para que las pantallas usen context.read.
    return RepositoryProvider<AuthRepository>.value(
      value: getIt<AuthRepository>(),
      child: RepositoryProvider<RoutesRepository>.value(
        value: getIt<RoutesRepository>(),
        child: RepositoryProvider<CamaraService>.value(
          value: getIt<CamaraService>(),
          child: MultiRepositoryProvider(
            providers: [
              RepositoryProvider<ExpedienteGateway>.value(
                value: getIt<ExpedienteGateway>(),
              ),
              RepositoryProvider<CompartirViajeService>.value(
                value: getIt<CompartirViajeService>(),
              ),
              RepositoryProvider<Compartidor>.value(
                value: getIt<Compartidor>(),
              ),
              RepositoryProvider<PanicoService>.value(
                value: getIt<PanicoService>(),
              ),
              RepositoryProvider<ReporteRapidoGateway>.value(
                value: getIt<ReporteRapidoGateway>(),
              ),
              RepositoryProvider<SoporteGateway>.value(
                value: getIt<SoporteGateway>(),
              ),
              RepositoryProvider<AdminResumenGateway>.value(
                value: getIt<AdminResumenGateway>(),
              ),
            ],
            child: BlocProvider.value(
              value: getIt<AuthSessionCubit>(),
              child: StudentProviders(
                child: OperatorProviders(
                  child: MaterialApp.router(
                    title: 'Transporte Estudiantil UTEZ',
                    theme: AppTheme.light(),
                    routerConfig: router,
                    // Sin Firebase todo son datos ficticios: se marca (#148).
                    builder: (context, child) => FirebaseBootstrap.isReady
                        ? child!
                        : Banner(
                            message: 'DEMO',
                            location: BannerLocation.topEnd,
                            child: child!,
                          ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
