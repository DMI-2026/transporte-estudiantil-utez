import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:cloud_functions/cloud_functions.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_storage/firebase_storage.dart';
import 'package:get_it/get_it.dart';

import '../../features/boarding/data/pase_gateway.dart';
import '../../features/boarding/data/pase_respaldo.dart';
import '../../features/auth/data/datasources/cuenta_gateway.dart';
import '../../features/auth/data/datasources/firebase_auth_gateway.dart';
import '../../features/auth/data/datasources/firestore_user_remote_datasource.dart';
import '../../features/auth/data/repositories/auth_repository_impl.dart';
import '../../features/auth/data/repositories/unavailable_auth_repository.dart';
import '../../features/auth/domain/repositories/auth_repository.dart';
import '../../features/auth/presentation/session/auth_session_cubit.dart';
import '../../features/routes_map/data/datasources/firestore_routes_remote_datasource.dart';
import '../../features/routes_map/data/repositories/routes_repository_impl.dart';
import '../../features/routes_map/domain/repositories/routes_repository.dart';
import '../../features/expediente/data/expediente_gateway.dart';
import '../../features/incidents/data/datasources/demo_incidents_datasource.dart';
import '../../features/incidents/data/datasources/reporte_rapido_gateway.dart';
import '../../features/admin/data/admin_resumen_gateway.dart';
import '../../features/soporte/data/soporte_gateway.dart';
import '../../features/operator/data/datasources/demo_operator_datasource.dart';
import '../../features/operator/data/datasources/firestore_operator_datasource.dart';
import '../../features/operator/data/datasources/ganancias_gateway.dart';
import '../../features/operator/data/datasources/llegada_gateway.dart';
import '../../features/operator/data/datasources/pasajeros_gateway.dart';
import '../../features/operator/data/datasources/qr_salida_gateway.dart';
import '../../features/operator/data/datasources/validador_qr_gateway.dart';
import '../../features/operator/data/repositories/operator_repository_impl.dart';
import '../../features/operator/domain/repositories/operator_repository.dart';
import '../../features/incidents/data/datasources/firestore_incidents_datasource.dart';
import '../../features/incidents/data/datasources/incidents_datasource.dart';
import '../../features/incidents/data/repositories/incidents_repository_impl.dart';
import '../../features/incidents/domain/repositories/incidents_repository.dart';
import '../../features/profile/data/datasources/demo_profile_datasource.dart';
import '../../features/profile/data/datasources/firestore_profile_datasource.dart';
import '../../features/profile/data/datasources/profile_datasource.dart';
import '../../features/profile/data/repositories/profile_repository_impl.dart';
import '../../features/profile/domain/repositories/profile_repository.dart';
import '../../features/reservations/data/datasources/callable_pagos_gateway.dart';
import '../../features/reservations/data/datasources/demo_reservations_datasource.dart';
import '../../features/reservations/data/datasources/firestore_reservations_datasource.dart';
import '../../features/reservations/data/datasources/pagos_gateway.dart';
import '../../features/reservations/data/datasources/reservations_datasource.dart';
import '../../features/reservations/data/repositories/reservations_repository_impl.dart';
import '../../features/reservations/domain/repositories/reservations_repository.dart';
import '../../features/trip/data/datasources/callable_eta_gateway.dart';
import '../../features/trip/data/datasources/eta_gateway.dart';
import '../../features/trip/data/repositories/demo_trip_repository.dart';
import '../../features/trip/data/repositories/firestore_trip_repository.dart';
import '../../features/trip/domain/repositories/trip_repository.dart';
import '../firebase/firebase_bootstrap.dart';
import '../router/app_router.dart';
import '../services/camara_service.dart';
import '../services/compartir_viaje_service.dart';
import '../services/conectividad_service.dart';
import '../services/connectivity_plus_service.dart';
import '../services/flutter_local_notificaciones_service.dart';
import '../services/notificaciones_service.dart';
import '../services/impacto_service.dart';
import '../services/sensores_impacto_service.dart';
import '../services/panico_service.dart';
import '../services/fcm_token_service.dart';
import '../services/geolocator_ubicacion_service.dart';
import '../services/image_picker_camara_service.dart';
import '../services/recordatorio_salida_scheduler.dart';
import '../services/ubicacion_service.dart';
import '../../features/operator/data/offline/cola_qr_offline.dart';

final getIt = GetIt.instance;

Future<void> configureDependencies() async {
  await FirebaseBootstrap.initialize();

  _configureCore();
  _configureRoutes();
  _configureEstudiante();
  _configureOperador();
  await _configureAuth();
  _configureRouter();
}

void _configureCore() {
  getIt.registerLazySingleton<FirebaseFirestore>(() {
    if (!FirebaseBootstrap.isReady) {
      return UnavailableFirestore();
    }
    return FirebaseFirestore.instance;
  });
}

void _configureRoutes() {
  getIt.registerLazySingleton<RoutesRepository>(
    () => RoutesRepositoryImpl(
      FirestoreRoutesRemoteDataSource(getIt<FirebaseFirestore>()),
    ),
  );
}

/// Módulo estudiante: reservas usan Firestore si Firebase está listo;
/// el resto sigue en fuentes de demostración hasta su issue de backend.
void _configureEstudiante() {
  getIt.registerLazySingleton<ReservationsDataSource>(() {
    if (!FirebaseBootstrap.isReady) {
      return DemoReservationsDataSource();
    }
    return FirestoreReservationsDataSource(
      firestore: getIt<FirebaseFirestore>(),
      currentUid: () => FirebaseAuth.instance.currentUser?.uid,
    );
  });
  getIt.registerLazySingleton<PagosGateway>(() {
    if (!FirebaseBootstrap.isReady) {
      return const DemoPagosGateway();
    }
    return CallablePagosGateway(FirebaseFunctions.instance);
  });
  getIt.registerLazySingleton<PaseGateway>(() {
    if (!FirebaseBootstrap.isReady) {
      return const DemoPaseGateway();
    }
    // Guarda el último pase para mostrarlo sin conexión (#142).
    return PaseConRespaldo(CallablePaseGateway(FirebaseFunctions.instance));
  });
  getIt.registerLazySingleton<ReservationsRepository>(
    () => ReservationsRepositoryImpl(getIt<ReservationsDataSource>()),
  );
  getIt.registerLazySingleton<EtaGateway>(() {
    if (!FirebaseBootstrap.isReady) {
      return const DemoEtaGateway();
    }
    return CallableEtaGateway(FirebaseFunctions.instance);
  });
  getIt.registerLazySingleton<TripRepository>(() {
    if (!FirebaseBootstrap.isReady) {
      return DemoTripRepository(getIt<ReservationsDataSource>());
    }
    return FirestoreTripRepository(
      firestore: getIt<FirebaseFirestore>(),
      reservas: getIt<ReservationsDataSource>(),
      eta: getIt<EtaGateway>(),
      currentUid: () => FirebaseAuth.instance.currentUser?.uid,
    );
  });
  getIt.registerLazySingleton<IncidentsDataSource>(() {
    if (!FirebaseBootstrap.isReady) {
      return DemoIncidentsDataSource();
    }
    return FirestoreIncidentsDataSource(
      firestore: getIt<FirebaseFirestore>(),
      storage: FirebaseStorage.instance,
      currentUid: () => FirebaseAuth.instance.currentUser?.uid,
    );
  });
  getIt.registerLazySingleton<IncidentsRepository>(
    () => IncidentsRepositoryImpl(getIt<IncidentsDataSource>()),
  );
  getIt.registerLazySingleton<ProfileDataSource>(() {
    if (!FirebaseBootstrap.isReady) {
      return DemoProfileDataSource();
    }
    return FirestoreProfileDataSource(
      firestore: getIt<FirebaseFirestore>(),
      currentUid: () => FirebaseAuth.instance.currentUser?.uid,
    );
  });
  getIt.registerLazySingleton<ProfileRepository>(
    () => ProfileRepositoryImpl(getIt<ProfileDataSource>()),
  );
}

/// Módulo operador: salidas en Firestore si Firebase está listo.
void _configureOperador() {
  getIt.registerLazySingleton<QrSalidaGateway>(() {
    if (!FirebaseBootstrap.isReady) {
      return const DemoQrSalidaGateway();
    }
    return CallableQrSalidaGateway(FirebaseFunctions.instance);
  });
  getIt.registerLazySingleton<GananciasGateway>(() {
    if (!FirebaseBootstrap.isReady) {
      return const DemoGananciasGateway();
    }
    return CallableGananciasGateway(FirebaseFunctions.instance);
  });
  getIt.registerLazySingleton<ImpactoService>(
    () => const SensoresImpactoService(),
  );
  getIt.registerLazySingleton<UbicacionService>(GeolocatorUbicacionService.new);
  getIt.registerLazySingleton<ConectividadService>(ConnectivityPlusService.new);
  getIt.registerLazySingleton<ColaQrOffline>(ColaQrOffline.new);
  getIt.registerLazySingleton<OperatorRepository>(() {
    final demo = DemoOperatorDataSource();
    if (!FirebaseBootstrap.isReady) {
      return OperatorRepositoryImpl(demo);
    }
    return OperatorRepositoryImpl(
      FirestoreOperatorDataSource(
        firestore: getIt<FirebaseFirestore>(),
        storage: FirebaseStorage.instance,
        currentUid: () => FirebaseAuth.instance.currentUser?.uid,
        validador: CallableValidadorQrGateway(FirebaseFunctions.instance),
        pasajeros: CallablePasajerosGateway(FirebaseFunctions.instance),
        llegadas: CallableLlegadaGateway(FirebaseFunctions.instance),
      ),
    );
  });
}

Future<void> _configureAuth() async {
  getIt.registerLazySingleton<CamaraService>(ImagePickerCamaraService.new);
  getIt.registerLazySingleton<NotificacionesService>(
    FlutterLocalNotificacionesService.new,
  );
  getIt.registerLazySingleton<RecordatorioSalidaScheduler>(
    () => RecordatorioSalidaScheduler(
      getIt<NotificacionesService>(),
      getIt<ProfileRepository>(),
    ),
  );
  getIt.registerLazySingleton<Compartidor>(() => const SharePlusCompartidor());
  getIt.registerLazySingleton<AdminResumenGateway>(() {
    if (!FirebaseBootstrap.isReady) return const DemoAdminResumenGateway();
    return FirestoreAdminResumenGateway(getIt<FirebaseFirestore>());
  });
  getIt.registerLazySingleton<SoporteGateway>(() {
    if (!FirebaseBootstrap.isReady) return DemoSoporteGateway();
    return FirestoreSoporteGateway(getIt<FirebaseFirestore>());
  });
  getIt.registerLazySingleton<ReporteRapidoGateway>(() {
    if (!FirebaseBootstrap.isReady) return const DemoReporteRapidoGateway();
    return FirestoreReporteRapidoGateway(
      firestore: getIt<FirebaseFirestore>(),
      currentUid: () => FirebaseAuth.instance.currentUser?.uid,
    );
  });
  getIt.registerLazySingleton<PanicoService>(() {
    if (!FirebaseBootstrap.isReady) return const DemoPanicoService();
    return CallablePanicoService(FirebaseFunctions.instance);
  });
  getIt.registerLazySingleton<CompartirViajeService>(() {
    if (!FirebaseBootstrap.isReady) return const DemoCompartirViajeService();
    return CallableCompartirViajeService(FirebaseFunctions.instance);
  });
  getIt.registerLazySingleton<ExpedienteGateway>(() {
    if (!FirebaseBootstrap.isReady) return DemoExpedienteGateway();
    return FirebaseExpedienteGateway(
      firestore: getIt<FirebaseFirestore>(),
      storage: FirebaseStorage.instance,
    );
  });
  getIt.registerLazySingleton<AuthRepository>(() {
    if (!FirebaseBootstrap.isReady) {
      return UnavailableAuthRepository();
    }
    return AuthRepositoryImpl(
      authGateway: FirebaseAuthGateway(FirebaseAuth.instance),
      users: FirestoreUserRemoteDataSource(
        getIt<FirebaseFirestore>(),
        storage: FirebaseStorage.instance,
      ),
      cuenta: CallableCuentaGateway(FirebaseFunctions.instance),
    );
  });
  getIt.registerLazySingleton<FcmTokenService>(() {
    if (!FirebaseBootstrap.isReady) {
      return const DemoFcmTokenService();
    }
    return FirebaseFcmTokenService(getIt<FirebaseFirestore>());
  });

  final session = AuthSessionCubit(
    getIt<AuthRepository>(),
    fcmTokens: getIt<FcmTokenService>(),
  )..start();
  getIt.registerSingleton<AuthSessionCubit>(session);
}

void _configureRouter() {
  getIt.registerLazySingleton<AppRouter>(
    () => AppRouter(getIt<AuthSessionCubit>()),
  );
}

/// Firestore no disponible cuando USE_FIREBASE=false.
/// Evita runtime error en _configureAuth al inyectar en FirestoreUserRemoteDataSource.
class UnavailableFirestore implements FirebaseFirestore {
  @override
  noSuchMethod(Invocation invocation) => throw StateError(
    'Firestore no disponible. Activa USE_FIREBASE con google-services.json / GoogleService-Info.plist.',
  );
}
