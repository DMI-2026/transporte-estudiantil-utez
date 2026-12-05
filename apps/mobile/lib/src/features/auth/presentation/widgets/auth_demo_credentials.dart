/// Cuentas demo para pruebas locales (`docs/pantallas/auth/login.md`).
///
/// La contraseña no se versiona: se lee de `DEMO_PASSWORD` en `env/dev.json`.
/// Sin ella no se ofrece "Datos de demostración".
abstract final class AuthDemoCredentials {
  static const estudianteEmail = 'estudiante.demo@utez.edu.mx';
  static const operadorEmail = 'operador.demo@utez.edu.mx';
  static const administradorEmail = 'admin.demo@utez.edu.mx';
  static const password = String.fromEnvironment('DEMO_PASSWORD');

  static bool get disponibles => password.isNotEmpty;
}