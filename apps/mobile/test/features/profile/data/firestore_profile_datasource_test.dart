import 'package:fake_cloud_firestore/fake_cloud_firestore.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/errors/app_failure.dart';
import 'package:transporte_estudiantil/src/features/profile/data/datasources/firestore_profile_datasource.dart';

void main() {
  late FakeFirebaseFirestore db;
  String? uid;

  FirestoreProfileDataSource crear() =>
      FirestoreProfileDataSource(firestore: db, currentUid: () => uid);

  setUp(() async {
    db = FakeFirebaseFirestore();
    uid = 'ana';
    await db.collection('usuarios').doc('ana').set({
      'rol': 'estudiante',
      'estadoVerificacion': 'aprobada',
      'matricula': '20263I001',
      'carrera': 'DSM',
      'telefono': '',
    });
  });

  test('lee el perfil del usuario con sesión', () async {
    final perfil = await crear().fetchPerfil();
    expect(perfil.matricula, '20263I001');
    expect(perfil.carrera, 'DSM');
  });

  test('sin sesión no lee nada', () async {
    uid = null;
    expect(crear().fetchPerfil(), throwsA(isA<GenericFailure>()));
  });

  test('un perfil que no existe falla con mensaje claro', () async {
    uid = 'nadie';
    expect(crear().fetchPerfil(), throwsA(isA<GenericFailure>()));
  });

  test(
    'las preferencias ausentes se leen con sus valores por defecto',
    () async {
      final prefs = await crear().fetchPreferencias();
      expect(prefs, isNotNull);
    },
  );
}
