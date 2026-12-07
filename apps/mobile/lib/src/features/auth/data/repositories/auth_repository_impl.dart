import 'package:firebase_auth/firebase_auth.dart' show FirebaseAuthException;

import '../../domain/entities/app_user.dart';
import '../../domain/entities/terminos.dart';
import '../../domain/entities/user_role.dart';
import '../../domain/failures/auth_failure.dart';
import '../../domain/repositories/auth_repository.dart';
import '../datasources/auth_gateway.dart';
import '../datasources/cuenta_gateway.dart';
import '../datasources/user_remote_datasource.dart';
import '../models/app_user_mapper.dart';

class AuthRepositoryImpl implements AuthRepository {
  AuthRepositoryImpl({
    required this.authGateway,
    required this.users,
    this.cuenta = const DemoCuentaGateway(),
  });

  final AuthGateway authGateway;
  final UserRemoteDataSource users;
  final CuentaGateway cuenta;

  @override
  bool get isAvailable => true;

  @override
  Stream<AppUser?> watchSessionUser() {
    return authGateway.watchUid().asyncMap(_loadProfile);
  }

  Future<AppUser?> _loadProfile(String? uid) async {
    if (uid == null) {
      return null;
    }
    final data = await users.fetchProfile(uid);
    return AppUserMapper.fromFirestore(uid, data);
  }

  @override
  Future<AuthResult<AppUser>> signIn({
    required String email,
    required String password,
  }) async {
    try {
      final uid = await authGateway.signIn(email: email, password: password);
      final profile = await _loadProfile(uid);
      if (profile == null) {
        return (value: null, failure: const AuthGenericFailure());
      }
      return (value: profile, failure: null);
    } on AppFailure catch (e) {
      return (value: null, failure: e);
    } catch (_) {
      return (value: null, failure: const AuthNetworkFailure());
    }
  }

  @override
  Future<AuthResult<AppUser>> signUp({
    required String email,
    required String password,
    required String displayName,
    required UserRole role,
  }) async {
    try {
      final uid = await authGateway.signUp(email: email, password: password);
      await users.saveProfile(
        uid,
        AppUserMapper.newProfile(
          email: email,
          displayName: displayName,
          role: role,
        ),
      );
      final profile = await _loadProfile(uid);
      if (profile == null) {
        return (value: null, failure: const AuthGenericFailure());
      }
      return (value: profile, failure: null);
    } on AppFailure catch (e) {
      // Si Auth creó la cuenta pero el perfil no se guardó, no dejamos una
      // sesión huérfana (usuario autenticado sin documento en Firestore).
      await _signOutSilently();
      return (value: null, failure: e);
    } catch (_) {
      await _signOutSilently();
      return (value: null, failure: const AuthNetworkFailure());
    }
  }

  Future<void> _signOutSilently() async {
    try {
      await authGateway.signOut();
    } catch (_) {
      // Ignorar: ya estamos reportando el fallo original.
    }
  }

  @override
  Future<AuthResult<AppUser>> uploadCredential({
    required String localPath,
  }) async {
    try {
      final uid = authGateway.currentUid;
      if (uid == null || uid.isEmpty) {
        return (value: null, failure: const AuthGenericFailure());
      }
      final url = await users.uploadCredentialPhoto(
        uid: uid,
        localPath: localPath,
      );
      await users.patchProfile(uid, {'fotoCredencialUrl': url});
      final profile = await _loadProfile(uid);
      if (profile == null) {
        return (value: null, failure: const AuthGenericFailure());
      }
      return (value: profile, failure: null);
    } on AppFailure catch (e) {
      return (value: null, failure: e);
    } catch (_) {
      return (value: null, failure: const AuthNetworkFailure());
    }
  }

  @override
  Future<AuthResult<AppUser>> aceptarTerminos() async {
    try {
      final uid = authGateway.currentUid;
      if (uid == null || uid.isEmpty) {
        return (value: null, failure: const AuthGenericFailure());
      }
      await users.patchProfile(uid, {
        'terminosVersion': Terminos.version,
        'terminosAceptadosEn': DateTime.now(),
      });
      final profile = await _loadProfile(uid);
      if (profile == null) {
        return (value: null, failure: const AuthGenericFailure());
      }
      return (value: profile, failure: null);
    } on AppFailure catch (e) {
      return (value: null, failure: e);
    } catch (_) {
      return (value: null, failure: const AuthNetworkFailure());
    }
  }

  @override
  Future<AuthResult<bool>> deleteAccount() async {
    try {
      await cuenta.eliminarCuenta();
      await _signOutSilently();
      return (value: true, failure: null);
    } on AppFailure catch (e) {
      return (value: null, failure: e);
    } catch (_) {
      return (value: null, failure: const AuthNetworkFailure());
    }
  }

  @override
  Future<AuthResult<bool>> enviarRestablecimiento(String email) async {
    try {
      await authGateway.enviarRestablecimiento(email);
      return (value: true, failure: null);
    } on FirebaseAuthException catch (e) {
      // No revelar si la cuenta existe.
      if (e.code == 'user-not-found') return (value: true, failure: null);
      if (e.code == 'invalid-email') {
        return (
          value: null,
          failure: const AuthInvalidInputFailure('El correo no es válido.'),
        );
      }
      return (value: null, failure: const AuthNetworkFailure());
    } catch (_) {
      return (value: null, failure: const AuthNetworkFailure());
    }
  }

  @override
  Future<void> signOut() => authGateway.signOut();
}
