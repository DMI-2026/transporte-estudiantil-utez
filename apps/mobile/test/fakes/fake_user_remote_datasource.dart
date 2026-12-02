import 'package:transporte_estudiantil/src/core/errors/app_failure.dart';
import 'package:transporte_estudiantil/src/features/auth/data/datasources/user_remote_datasource.dart';

class FakeUserRemoteDataSource implements UserRemoteDataSource {
  FakeUserRemoteDataSource({Map<String, Map<String, dynamic>>? perfiles})
    : perfiles = perfiles ?? {};

  final Map<String, Map<String, dynamic>> perfiles;
  AppFailure? fallaAlLeer;
  AppFailure? fallaAlGuardar;
  AppFailure? fallaAlSubir;
  String urlCredencial = 'https://example.com/credencial.jpg';
  int uploadCalls = 0;

  @override
  Future<Map<String, dynamic>?> fetchProfile(String uid) async {
    if (fallaAlLeer != null) {
      throw fallaAlLeer!;
    }
    return perfiles[uid];
  }

  @override
  Future<void> saveProfile(String uid, Map<String, Object?> data) async {
    if (fallaAlGuardar != null) {
      throw fallaAlGuardar!;
    }
    perfiles[uid] = Map<String, dynamic>.from(data);
  }

  @override
  Future<void> patchProfile(String uid, Map<String, Object?> fields) async {
    if (fallaAlGuardar != null) {
      throw fallaAlGuardar!;
    }
    final actual = Map<String, dynamic>.from(perfiles[uid] ?? {});
    actual.addAll(fields);
    perfiles[uid] = actual;
  }

  @override
  Future<String> uploadCredentialPhoto({
    required String uid,
    required String localPath,
  }) async {
    uploadCalls++;
    if (fallaAlSubir != null) {
      throw fallaAlSubir!;
    }
    return urlCredencial;
  }
}
