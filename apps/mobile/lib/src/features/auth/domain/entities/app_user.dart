import 'terminos.dart';
import 'user_role.dart';
import 'verification_status.dart';

class AppUser {
  const AppUser({
    required this.uid,
    required this.email,
    required this.role,
    required this.verificationStatus,
    this.displayName,
    this.fotoCredencialUrl,
    this.terminosVersion,
  });

  final String uid;
  final String email;
  final UserRole role;
  final VerificationStatus verificationStatus;
  final String? displayName;
  final String? fotoCredencialUrl;

  /// Versión de [Terminos] que aceptó; null en cuentas anteriores a #123.
  final String? terminosVersion;

  /// Aceptó una versión anterior: debe aceptar la vigente para seguir.
  bool get debeAceptarTerminos =>
      terminosVersion != null && terminosVersion != Terminos.version;

  bool get isApproved => verificationStatus.canUseApp;

  bool get tieneCredencial =>
      fotoCredencialUrl != null && fotoCredencialUrl!.isNotEmpty;
}
