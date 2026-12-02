/// Contrato de autenticación remoto. Implementación Firebase o fake de tests.
abstract interface class AuthGateway {
  Stream<String?> watchUid();

  /// UID de la sesión actual, o `null` si no hay usuario.
  String? get currentUid;

  Future<String> signIn({required String email, required String password});

  Future<String> signUp({required String email, required String password});

  Future<void> signOut();
}
