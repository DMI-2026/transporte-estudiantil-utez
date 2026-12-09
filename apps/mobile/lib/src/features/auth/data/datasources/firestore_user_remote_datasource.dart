import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_storage/firebase_storage.dart';

import '../../../../core/errors/app_failure.dart';
import '../../../../core/firestore/constantes.dart';
import '../../../../core/logging/app_logger.dart';
import '../../../../core/storage/subir_foto.dart';
import 'firestore_failures.dart';
import 'user_remote_datasource.dart';

class FirestoreUserRemoteDataSource implements UserRemoteDataSource {
  FirestoreUserRemoteDataSource(this.firestore, {required this.storage});

  final FirebaseFirestore firestore;
  final FirebaseStorage storage;

  CollectionReference<Map<String, dynamic>> get _users =>
      firestore.collection(Colecciones.usuarios);

  @override
  Future<Map<String, dynamic>?> fetchProfile(String uid) async {
    try {
      final snap = await _users.doc(uid).get();
      return snap.data();
    } on FirebaseException catch (e) {
      throw firestoreFailureDesde(e.code);
    } catch (e, st) {
      AppLogger.error('firestore_user_remote_datasource.dart: $e\n$st');
      throw const FirestoreFailure();
    }
  }

  @override
  Future<void> saveProfile(String uid, Map<String, Object?> data) async {
    try {
      await _users.doc(uid).set(data);
    } on FirebaseException catch (e) {
      throw firestoreFailureDesde(e.code);
    } catch (e, st) {
      AppLogger.error('firestore_user_remote_datasource.dart: $e\n$st');
      throw const FirestoreFailure();
    }
  }

  @override
  Future<void> patchProfile(String uid, Map<String, Object?> fields) async {
    try {
      await _users.doc(uid).set(fields, SetOptions(merge: true));
    } on FirebaseException catch (e) {
      throw firestoreFailureDesde(e.code);
    } catch (e, st) {
      AppLogger.error('firestore_user_remote_datasource.dart: $e\n$st');
      throw const FirestoreFailure();
    }
  }

  /// Valor que se guarda cuando la imagen no llega a Storage. Permite seguir
  /// con la verificación del administrador sin la foto (proyecto escolar).
  static const credencialSinImagen = 'sin-imagen';

  @override
  Future<String> uploadCredentialPhoto({
    required String uid,
    required String localPath,
  }) async {
    // Se intenta la subida real; si falla por cualquier motivo se "simula"
    // para que la cuenta quede pendiente y el admin pueda verificarla.
    try {
      final nombre = 'credencial_${DateTime.now().millisecondsSinceEpoch}.jpg';
      final ref = storage.ref('credenciales/$uid/$nombre');
      await subirFoto(ref, localPath);
      return await ref.getDownloadURL();
    } catch (e, st) {
      AppLogger.error('subir credencial (se simula): $e\n$st');
      return credencialSinImagen;
    }
  }
}
