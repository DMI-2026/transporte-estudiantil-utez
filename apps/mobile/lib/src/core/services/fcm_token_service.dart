import 'dart:convert';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:crypto/crypto.dart';
import 'package:firebase_messaging/firebase_messaging.dart';

import '../firestore/constantes.dart';

/// Registra y elimina tokens FCM del dispositivo actual (#91).
abstract interface class FcmTokenService {
  Future<void> register(String uid);

  Future<void> deleteForUser(String uid);
}

class DemoFcmTokenService implements FcmTokenService {
  const DemoFcmTokenService();

  @override
  Future<void> register(String uid) async {}

  @override
  Future<void> deleteForUser(String uid) async {}
}

/// Cliente de mensajería inyectable (pruebas sin `firebase_messaging`).
abstract interface class FcmMessagingClient {
  Future<bool> requestPermission();

  Future<String?> getToken();
}

/// Persistencia del token en `usuarios/{uid}/dispositivos`.
abstract interface class FcmDeviceTokenStore {
  Future<void> save({required String uid, required String fcmToken});

  Future<void> deleteAll(String uid);
}

class FirebaseMessagingClient implements FcmMessagingClient {
  FirebaseMessagingClient([FirebaseMessaging? messaging])
    : _messaging = messaging ?? FirebaseMessaging.instance;

  final FirebaseMessaging _messaging;

  @override
  Future<bool> requestPermission() async {
    final settings = await _messaging.requestPermission();
    return settings.authorizationStatus == AuthorizationStatus.authorized ||
        settings.authorizationStatus == AuthorizationStatus.provisional;
  }

  @override
  Future<String?> getToken() {
    // API vigente en Android/web; Apple migra a register() en futuras versiones.
    // ignore: deprecated_member_use
    return _messaging.getToken();
  }
}

class FirestoreFcmDeviceTokenStore implements FcmDeviceTokenStore {
  FirestoreFcmDeviceTokenStore(this.firestore);

  final FirebaseFirestore firestore;

  @override
  Future<void> save({required String uid, required String fcmToken}) async {
    await firestore
        .collection(Colecciones.usuarios)
        .doc(uid)
        .collection(Colecciones.dispositivos)
        .doc(FcmTokenServiceImpl.tokenDocId(fcmToken))
        .set({
          'fcmToken': fcmToken,
          'actualizadoEn': FieldValue.serverTimestamp(),
        });
  }

  @override
  Future<void> deleteAll(String uid) async {
    final snap = await firestore
        .collection(Colecciones.usuarios)
        .doc(uid)
        .collection(Colecciones.dispositivos)
        .get();
    if (snap.docs.isEmpty) return;
    final batch = firestore.batch();
    for (final doc in snap.docs) {
      batch.delete(doc.reference);
    }
    await batch.commit();
  }
}

class FcmTokenServiceImpl implements FcmTokenService {
  FcmTokenServiceImpl({required this.messaging, required this.store});

  final FcmMessagingClient messaging;
  final FcmDeviceTokenStore store;

  static String tokenDocId(String fcmToken) =>
      sha256.convert(utf8.encode(fcmToken)).toString();

  @override
  Future<void> register(String uid) async {
    if (uid.isEmpty) return;
    final autorizado = await messaging.requestPermission();
    if (!autorizado) return;
    final token = await messaging.getToken();
    if (token == null || token.isEmpty) return;
    await store.save(uid: uid, fcmToken: token);
  }

  @override
  Future<void> deleteForUser(String uid) async {
    if (uid.isEmpty) return;
    await store.deleteAll(uid);
  }
}

class FirebaseFcmTokenService extends FcmTokenServiceImpl {
  FirebaseFcmTokenService(FirebaseFirestore firestore)
    : super(
        messaging: FirebaseMessagingClient(),
        store: FirestoreFcmDeviceTokenStore(firestore),
      );
}
