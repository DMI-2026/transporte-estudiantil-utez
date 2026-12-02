abstract interface class UserRemoteDataSource {
  Future<Map<String, dynamic>?> fetchProfile(String uid);

  Future<void> saveProfile(String uid, Map<String, Object?> data);

  /// Actualiza campos sin borrar el resto del documento.
  Future<void> patchProfile(String uid, Map<String, Object?> fields);

  /// Sube la credencial a Storage y devuelve la URL de descarga.
  Future<String> uploadCredentialPhoto({
    required String uid,
    required String localPath,
  });
}
