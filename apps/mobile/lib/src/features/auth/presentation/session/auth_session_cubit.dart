import 'dart:async';

import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../../core/services/fcm_token_service.dart';
import '../../domain/entities/app_user.dart';
import '../../domain/entities/verification_status.dart';
import '../../domain/repositories/auth_repository.dart';

part 'auth_session_state.dart';

/// Sesión global de la app (C-08: Bloc/Cubit para todo el estado de UI).
///
/// Escucha [AuthRepository.watchSessionUser] y traduce el perfil a un
/// [AuthSessionStatus] que el router usa para redirigir.
class AuthSessionCubit extends Cubit<AuthSessionState> {
  AuthSessionCubit(this._repository, {this.fcmTokens})
    : super(const AuthSessionState.loading());

  final AuthRepository _repository;
  final FcmTokenService? fcmTokens;
  StreamSubscription<AppUser?>? _subscription;
  String? _uidConTokenRegistrado;

  bool get backendAvailable => _repository.isAvailable;

  void start() {
    _subscription?.cancel();
    _subscription = _repository.watchSessionUser().listen(_onUser);
  }

  /// Vuelve a leer el perfil (por ejemplo, tras la aprobación del admin).
  void actualizarEstado() => start();

  void _onUser(AppUser? profile) {
    if (profile == null) {
      _uidConTokenRegistrado = null;
      emit(const AuthSessionState.unauthenticated());
      return;
    }
    _registrarFcmSiCorresponde(profile.uid);
    final status = switch (profile.verificationStatus) {
      VerificationStatus.aprobada => AuthSessionStatus.authenticated,
      VerificationStatus.pendiente => AuthSessionStatus.pendingVerification,
      VerificationStatus.rechazada => AuthSessionStatus.rejected,
    };
    emit(AuthSessionState(status: status, user: profile));
  }

  Future<void> signOut() async {
    await _eliminarFcmSiCorresponde();
    await _repository.signOut();
  }

  void _registrarFcmSiCorresponde(String uid) {
    final fcm = fcmTokens;
    if (fcm == null || uid.isEmpty) return;
    if (_uidConTokenRegistrado == uid) return;
    _uidConTokenRegistrado = uid;
    unawaited(fcm.register(uid));
  }

  Future<void> _eliminarFcmSiCorresponde() async {
    final fcm = fcmTokens;
    final uid = _uidConTokenRegistrado ?? state.user?.uid;
    if (fcm == null || uid == null || uid.isEmpty) return;
    _uidConTokenRegistrado = null;
    await fcm.deleteForUser(uid);
  }

  /// Sube la credencial y actualiza el estado de sesión con el perfil nuevo.
  Future<AuthResult<AppUser>> uploadCredential({
    required String localPath,
  }) async {
    final result = await _repository.uploadCredential(localPath: localPath);
    if (result.value != null) {
      _onUser(result.value);
    }
    return result;
  }

  /// Acepta la versión vigente de los términos y refresca la sesión.
  Future<AuthResult<AppUser>> aceptarTerminos() async {
    final result = await _repository.aceptarTerminos();
    if (result.value != null) {
      _onUser(result.value);
    }
    return result;
  }

  /// Baja ARCO: borra cuenta en servidor y deja la sesión en no autenticada.
  Future<AuthResult<bool>> deleteAccount() async {
    await _eliminarFcmSiCorresponde();
    final result = await _repository.deleteAccount();
    if (result.failure == null) {
      emit(const AuthSessionState.unauthenticated());
    }
    return result;
  }

  @override
  Future<void> close() {
    _subscription?.cancel();
    return super.close();
  }
}
