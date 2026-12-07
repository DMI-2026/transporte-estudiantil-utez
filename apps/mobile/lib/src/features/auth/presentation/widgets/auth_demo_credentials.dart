/// Cuentas demo para pruebas locales (`docs/pantallas/auth/login.md`).
///
/// La contraseña no se versiona: se lee de `DEMO_PASSWORD` en `env/dev.json`.
/// Sin ella no se ofrece "Datos de demostración".
abstract final class AuthDemoCredentials {
  static const estudianteEmail = 'ana.sofia@utez.edu.mx';
  static const operadorEmail = 'luis.ramirez@utez.edu.mx';
  // La administración no tiene cuenta de ejemplo: cada admin usa la suya.
  static const administradorEmail = '';
  static const password = String.fromEnvironment('DEMO_PASSWORD');

  static bool get disponibles => password.isNotEmpty;
}