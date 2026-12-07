import 'dart:io';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_storage/firebase_storage.dart';

import '../../../../core/errors/app_failure.dart';
import 'firestore_failures.dart';
import 'user_remote_datasource.dart';
import '../../../../core/logging/app_logger.dart';
import '../../../../core/firestore/constantes.dart';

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

  @override
  Future<String> uploadCredentialPhoto({
    required String uid,
    required String localPath,
  }) async {
    try {
      final file = File(localPath);
      if (!file.existsSync()) {
        throw const GenericFailure(
          'No se encontró la foto. Vuelve a tomarla e inténtalo de nuevo.',
        );
      }
      final nombre = 'credencial_${DateTime.now().millisecondsSinceEpoch}.jpg';
      final ref = storage.ref('credenciales/$uid/$nombre');
      await ref.putFile(file, SettableMetadata(contentType: 'image/jpeg'));
      return await ref.getDownloadURL();
    } on AppFailure {
      rethrow;
    } on FirebaseException catch (e) {
      throw firestoreFailureDesde(e.code);
    } catch (e, st) {
      AppLogger.error('firestore_user_remote_datasource.dart: $e\n$st');
      throw const GenericFailure(
        'No se pudo subir la credencial. Revisa tu conexión e inténtalo de nuevo.',
      );
    }
  }
}
