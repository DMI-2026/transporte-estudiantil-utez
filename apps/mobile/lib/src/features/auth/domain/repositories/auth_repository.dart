import '../entities/app_user.dart';
import '../entities/user_role.dart';
import '../failures/auth_failure.dart';

typedef AuthResult<T> = ({T? value, AuthFailure? failure});

abstract interface class AuthRepository {
  /// `false` cuando el backend no está configurado (por ejemplo, Firebase
  /// desactivado en local). La UI lo usa para avisar sin tocar infraestructura.
  bool get isAvailable;

  Stream<AppUser?> watchSessionUser();

  Future<AuthResult<AppUser>> signIn({
    required String email,
    required String password,
  });

  Future<AuthResult<AppUser>> signUp({
    required String email,
    required String password,
    required String displayName,
    required UserRole role,
  });

  /// Sube la foto de credencial a Storage y guarda `fotoCredencialUrl`.
  Future<AuthResult<AppUser>> uploadCredential({required String localPath});

  /// Registra que el usuario aceptó la versión vigente de los términos.
  Future<AuthResult<AppUser>> aceptarTerminos();

  /// Elimina perfil, credencial y Auth (ARCO / H-02).
  Future<AuthResult<bool>> deleteAccount();

  Future<void> signOut();

  /// Pide el correo para cambiar la contraseña. Por seguridad responde igual
  /// exista o no la cuenta (#161).
  Future<AuthResult<bool>> enviarRestablecimiento(String email);
}
