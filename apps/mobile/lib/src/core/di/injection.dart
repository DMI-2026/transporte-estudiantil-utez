import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:cloud_functions/cloud_functions.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_storage/firebase_storage.dart';
import 'package:get_it/get_it.dart';

import '../../features/admin/data/admin_resumen_gateway.dart';
import '../../features/auth/data/datasources/cuenta_gateway.dart';
import '../../features/auth/data/datasources/firebase_auth_gateway.dart';
import '../../features/auth/data/datasources/firestore_user_remote_datasource.dart';
import '../../features/auth/data/repositories/auth_repository_impl.dart';
import '../../features/auth/data/repositories/unavailable_auth_repository.dart';
import '../../features/auth/domain/repositories/auth_repository.dart';
import '../../features/auth/presentation/session/auth_session_cubit.dart';
import '../../features/boarding/data/pase_gateway.dart';
import '../../features/boarding/data/pase_respaldo.dart';
import '../../features/expediente/data/expediente_gateway.dart';
import '../../features/incidents/data/datasources/demo_incidents_datasource.dart';
import '../../features/incidents/data/datasources/firestore_incidents_datasource.dart';
import '../../features/incidents/data/datasources/incidents_datasource.dart';
import '../../features/incidents/data/datasources/reporte_rapido_gateway.dart';
import '../../features/incidents/data/repositories/incidents_repository_impl.dart';
import '../../features/incidents/domain/repositories/incidents_repository.dart';
import '../../features/operator/data/datasources/demo_operator_datasource.dart';
import '../../features/operator/data/datasources/firestore_operator_datasource.dart';
import '../../features/operator/data/datasources/ganancias_gateway.dart';
import '../../features/operator/data/datasources/llegada_gateway.dart';
import '../../features/operator/data/datasources/pasajeros_gateway.dart';
import '../../features/operator/data/datasources/qr_salida_gateway.dart';
import '../../features/operator/data/datasources/validador_qr_gateway.dart';
import '../../features/operator/data/offline/cola_qr_offline.dart';
import '../../features/operator/data/repositories/operator_repository_impl.dart';
import '../../features/operator/domain/repositories/operator_repository.dart';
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
import '../../features/routes_map/data/datasources/firestore_routes_remote_datasource.dart';
import '../../features/routes_map/data/repositories/routes_repository_impl.dart';
import '../../features/routes_map/domain/repositories/routes_repository.dart';
import '../../features/soporte/data/soporte_gateway.dart';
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
import '../services/fcm_token_service.dart';
import '../services/flutter_local_notificaciones_service.dart';
import '../services/geolocator_ubicacion_service.dart';
import '../services/image_picker_camara_service.dart';
import '../services/impacto_service.dart';
import '../services/notificaciones_service.dart';
import '../services/panico_service.dart';
import '../services/recordatorio_salida_scheduler.dart';
import '../services/sensores_impacto_service.dart';
import '../services/ubicacion_service.dart';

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
  _segunFirebase<FirebaseFirestore>(
    demo: () => UnavailableFirestore(),
    real: () => FirebaseFirestore.instance,
  );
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
  _segunFirebase<ReservationsDataSource>(
    demo: () => DemoReservationsDataSource(),
    real: () => FirestoreReservationsDataSource(
      firestore: getIt<FirebaseFirestore>(),
      currentUid: () => FirebaseAuth.instance.currentUser?.uid,
    ),
  );
  _segunFirebase<PagosGateway>(
    demo: () => const DemoPagosGateway(),
    real: () => CallablePagosGateway(FirebaseFunctions.instance),
  );
  _segunFirebase<PaseGateway>(
    demo: () => const DemoPaseGateway(),
    // Guarda el último pase para mostrarlo sin conexión (#142).
    real: () =>
        PaseConRespaldo(CallablePaseGateway(FirebaseFunctions.instance)),
  );
  getIt.registerLazySingleton<ReservationsRepository>(
    () => ReservationsRepositoryImpl(getIt<ReservationsDataSource>()),
  );
  _segunFirebase<EtaGateway>(
    demo: () => const DemoEtaGateway(),
    real: () => CallableEtaGateway(FirebaseFunctions.instance),
  );
  _segunFirebase<TripRepository>(
    demo: () => DemoTripRepository(getIt<ReservationsDataSource>()),
    real: () => FirestoreTripRepository(
      firestore: getIt<FirebaseFirestore>(),
      reservas: getIt<ReservationsDataSource>(),
      eta: getIt<EtaGateway>(),
      currentUid: () => FirebaseAuth.instance.currentUser?.uid,
    ),
  );
  _segunFirebase<IncidentsDataSource>(
    demo: () => DemoIncidentsDataSource(),
    real: () => FirestoreIncidentsDataSource(
      firestore: getIt<FirebaseFirestore>(),
      storage: FirebaseStorage.instance,
      currentUid: () => FirebaseAuth.instance.currentUser?.uid,
    ),
  );
  getIt.registerLazySingleton<IncidentsRepository>(
    () => IncidentsRepositoryImpl(getIt<IncidentsDataSource>()),
  );
  _segunFirebase<ProfileDataSource>(
    demo: () => DemoProfileDataSource(),
    real: () => FirestoreProfileDataSource(
      firestore: getIt<FirebaseFirestore>(),
      currentUid: () => FirebaseAuth.instance.currentUser?.uid,
    ),
  );
  getIt.registerLazySingleton<ProfileRepository>(
    () => ProfileRepositoryImpl(getIt<ProfileDataSource>()),
  );
}

/// Módulo operador: salidas en Firestore si Firebase está listo.
void _configureOperador() {
  _segunFirebase<QrSalidaGateway>(
    demo: () => const DemoQrSalidaGateway(),
    real: () => CallableQrSalidaGateway(FirebaseFunctions.instance),
  );
  _segunFirebase<GananciasGateway>(
    demo: () => const DemoGananciasGateway(),
    real: () => CallableGananciasGateway(FirebaseFunctions.instance),
  );
  getIt.registerLazySingleton<ImpactoService>(
    () => const SensoresImpactoService(),
  );
  getIt.registerLazySingleton<UbicacionService>(GeolocatorUbicacionService.new);
  getIt.registerLazySingleton<ConectividadService>(ConnectivityPlusService.new);
  getIt.registerLazySingleton<ColaQrOffline>(ColaQrOffline.new);
  _segunFirebase<OperatorRepository>(
    demo: () => OperatorRepositoryImpl(DemoOperatorDataSource()),
    real: () => OperatorRepositoryImpl(
      FirestoreOperatorDataSource(
        firestore: getIt<FirebaseFirestore>(),
        storage: FirebaseStorage.instance,
        currentUid: () => FirebaseAuth.instance.currentUser?.uid,
        validador: CallableValidadorQrGateway(FirebaseFunctions.instance),
        pasajeros: CallablePasajerosGateway(FirebaseFunctions.instance),
        llegadas: CallableLlegadaGateway(FirebaseFunctions.instance),
      ),
    ),
  );
}

/// Registra [T] con la implementación real cuando Firebase está listo y con la
/// de demostración cuando no (#156): un solo lugar decide el modo.
void _segunFirebase<T extends Object>({
  required T Function() demo,
  required T Function() real,
}) => getIt.registerLazySingleton<T>(
  () => FirebaseBootstrap.isReady ? real() : demo(),
);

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
  _segunFirebase<AdminResumenGateway>(
    demo: () => const DemoAdminResumenGateway(),
    real: () => FirestoreAdminResumenGateway(getIt<FirebaseFirestore>()),
  );
  _segunFirebase<SoporteGateway>(
    demo: () => DemoSoporteGateway(),
    real: () => FirestoreSoporteGateway(getIt<FirebaseFirestore>()),
  );
  _segunFirebase<ReporteRapidoGateway>(
    demo: () => const DemoReporteRapidoGateway(),
    real: () => FirestoreReporteRapidoGateway(
      firestore: getIt<FirebaseFirestore>(),
      currentUid: () => FirebaseAuth.instance.currentUser?.uid,
    ),
  );
  _segunFirebase<PanicoService>(
    demo: () => const DemoPanicoService(),
    real: () => CallablePanicoService(FirebaseFunctions.instance),
  );
  _segunFirebase<CompartirViajeService>(
    demo: () => const DemoCompartirViajeService(),
    real: () => CallableCompartirViajeService(FirebaseFunctions.instance),
  );
  _segunFirebase<ExpedienteGateway>(
    demo: () => DemoExpedienteGateway(),
    real: () => FirebaseExpedienteGateway(
      firestore: getIt<FirebaseFirestore>(),
      storage: FirebaseStorage.instance,
    ),
  );
  _segunFirebase<AuthRepository>(
    demo: () => UnavailableAuthRepository(),
    real: () => AuthRepositoryImpl(
      authGateway: FirebaseAuthGateway(FirebaseAuth.instance),
      users: FirestoreUserRemoteDataSource(
        getIt<FirebaseFirestore>(),
        storage: FirebaseStorage.instance,
      ),
      cuenta: CallableCuentaGateway(FirebaseFunctions.instance),
    ),
  );
  _segunFirebase<FcmTokenService>(
    demo: () => const DemoFcmTokenService(),
    real: () => FirebaseFcmTokenService(getIt<FirebaseFirestore>()),
  );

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
