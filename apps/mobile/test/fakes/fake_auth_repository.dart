import 'package:transporte_estudiantil/src/features/auth/domain/entities/app_user.dart';
import 'package:transporte_estudiantil/src/features/auth/domain/entities/terminos.dart';
import 'package:transporte_estudiantil/src/features/auth/domain/entities/user_role.dart';
import 'package:transporte_estudiantil/src/features/auth/domain/entities/verification_status.dart';
import 'package:transporte_estudiantil/src/features/auth/domain/failures/auth_failure.dart';
import 'package:transporte_estudiantil/src/features/auth/domain/repositories/auth_repository.dart';

class FakeAuthRepository implements AuthRepository {
  FakeAuthRepository({
    this.session,
    this.signInFailure,
    this.signUpFailure,
    this.isAvailable = true,
  });

  @override
  final bool isAvailable;
  AppUser? session;
  int signOutCalls = 0;
  AuthFailure? signInFailure;
  AuthFailure? signUpFailure;
  AuthFailure? deleteAccountFailure;
  int signInCalls = 0;
  int signUpCalls = 0;
  int deleteAccountCalls = 0;
  int uploadCredentialCalls = 0;

  static const demoEstudiante = AppUser(
    uid: 'uid-1',
    email: 'a@utez.edu.mx',
    role: UserRole.estudiante,
    verificationStatus: VerificationStatus.aprobada,
    displayName: 'Ana Demo',
  );

  static const demoOperador = AppUser(
    uid: 'uid-op-1',
    email: 'operador@utez.edu.mx',
    role: UserRole.operador,
    verificationStatus: VerificationStatus.aprobada,
    displayName: 'Luis Operador',
  );

  @override
  Stream<AppUser?> watchSessionUser() async* {
    yield session;
  }

  @override
  Future<AuthResult<AppUser>> signIn({
    required String email,
    required String password,
  }) async {
    signInCalls++;
    if (signInFailure != null) {
      return (value: null, failure: signInFailure);
    }
    session = demoEstudiante;
    return (value: session, failure: null);
  }

  @override
  Future<AuthResult<AppUser>> signUp({
    required String email,
    required String password,
    required String displayName,
    required UserRole role,
  }) async {
    signUpCalls++;
    if (signUpFailure != null) {
      return (value: null, failure: signUpFailure);
    }
    session = AppUser(
      uid: 'uid-nuevo',
      email: email,
      role: role,
      verificationStatus: VerificationStatus.pendiente,
      displayName: displayName,
    );
    return (value: session, failure: null);
  }

  int aceptarTerminosCalls = 0;

  @override
  Future<AuthResult<AppUser>> aceptarTerminos() async {
    aceptarTerminosCalls++;
    final actual = session;
    if (actual == null) {
      return (value: null, failure: const AuthGenericFailure());
    }
    session = AppUser(
      uid: actual.uid,
      email: actual.email,
      role: actual.role,
      verificationStatus: actual.verificationStatus,
      displayName: actual.displayName,
      fotoCredencialUrl: actual.fotoCredencialUrl,
      terminosVersion: Terminos.version,
    );
    return (value: session, failure: null);
  }

  @override
  Future<AuthResult<AppUser>> uploadCredential({
    required String localPath,
  }) async {
    uploadCredentialCalls++;
    if (session == null) {
      return (value: null, failure: const AuthGenericFailure());
    }
    session = AppUser(
      uid: session!.uid,
      email: session!.email,
      role: session!.role,
      verificationStatus: session!.verificationStatus,
      displayName: session!.displayName,
      fotoCredencialUrl: 'https://example.com/credencial.jpg',
    );
    return (value: session, failure: null);
  }

  @override
  Future<AuthResult<bool>> deleteAccount() async {
    deleteAccountCalls++;
    if (deleteAccountFailure != null) {
      return (value: null, failure: deleteAccountFailure);
    }
    session = null;
    return (value: true, failure: null);
  }

  final restablecimientos = <String>[];

  @override
  Future<AuthResult<bool>> enviarRestablecimiento(String email) async {
    restablecimientos.add(email);
    return (value: true, failure: null);
  }

  @override
  Future<void> signOut() async {
    signOutCalls++;
    session = null;
  }
}
