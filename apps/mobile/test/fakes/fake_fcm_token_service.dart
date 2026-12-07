import 'package:transporte_estudiantil/src/core/services/fcm_token_service.dart';

class FakeFcmTokenService implements FcmTokenService {
  final List<String> registros = [];
  final List<String> eliminaciones = [];

  @override
  Future<void> register(String uid) async {
    registros.add(uid);
  }

  @override
  Future<void> deleteForUser(String uid) async {
    eliminaciones.add(uid);
  }
}

class FakeFcmMessagingClient implements FcmMessagingClient {
  FakeFcmMessagingClient({
    this.permisoConcedido = true,
    this.token = 'token-fcm',
  });

  bool permisoConcedido;
  String? token;
  int solicitudesPermiso = 0;
  int lecturasToken = 0;

  @override
  Future<bool> requestPermission() async {
    solicitudesPermiso++;
    return permisoConcedido;
  }

  @override
  Future<String?> getToken() async {
    lecturasToken++;
    return token;
  }
}

class FakeFcmDeviceTokenStore implements FcmDeviceTokenStore {
  final Map<String, Map<String, String>> porUsuario = {};
  final List<String> eliminados = [];

  @override
  Future<void> save({required String uid, required String fcmToken}) async {
    porUsuario.putIfAbsent(uid, () => {});
    porUsuario[uid]![FcmTokenServiceImpl.tokenDocId(fcmToken)] = fcmToken;
  }

  @override
  Future<void> deleteAll(String uid) async {
    eliminados.add(uid);
    porUsuario.remove(uid);
  }
}