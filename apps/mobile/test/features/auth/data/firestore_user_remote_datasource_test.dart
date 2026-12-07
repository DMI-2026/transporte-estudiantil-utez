import 'package:fake_cloud_firestore/fake_cloud_firestore.dart';
import 'package:firebase_storage/firebase_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/errors/app_failure.dart';
import 'package:transporte_estudiantil/src/features/auth/data/datasources/firestore_user_remote_datasource.dart';

class _SinStorage extends Fake implements FirebaseStorage {}

void main() {
  late FakeFirebaseFirestore db;

  FirestoreUserRemoteDataSource crear() =>
      FirestoreUserRemoteDataSource(db, storage: _SinStorage());

  setUp(() => db = FakeFirebaseFirestore());

  test('un perfil que no existe devuelve null', () async {
    expect(await crear().fetchProfile('nadie'), isNull);
  });

  test('guardar y leer el perfil', () async {
    await crear().saveProfile('ana', {'rol': 'estudiante', 'carrera': 'DSM'});
    final perfil = await crear().fetchProfile('ana');
    expect(perfil, {'rol': 'estudiante', 'carrera': 'DSM'});
  });

  test('guardar reemplaza el documento entero', () async {
    await crear().saveProfile('ana', {'rol': 'estudiante', 'carrera': 'DSM'});
    await crear().saveProfile('ana', {'rol': 'estudiante'});
    expect(await crear().fetchProfile('ana'), {'rol': 'estudiante'});
  });

  test('patch cambia solo esos campos y conserva el resto', () async {
    await crear().saveProfile('ana', {'rol': 'estudiante', 'carrera': 'DSM'});
    await crear().patchProfile('ana', {'carrera': 'TIC'});
    expect(await crear().fetchProfile('ana'), {
      'rol': 'estudiante',
      'carrera': 'TIC',
    });
  });

  test('patch crea el documento si no existía', () async {
    await crear().patchProfile('nuevo', {'telefono': '777'});
    expect(await crear().fetchProfile('nuevo'), {'telefono': '777'});
  });

  test('subir una credencial que no existe falla con mensaje claro', () async {
    expect(
      crear().uploadCredentialPhoto(uid: 'ana', localPath: '/no/existe.jpg'),
      throwsA(isA<GenericFailure>()),
    );
  });
}
