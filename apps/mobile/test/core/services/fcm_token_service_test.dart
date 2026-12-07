import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/services/fcm_token_service.dart';

import '../../fakes/fake_fcm_token_service.dart';

void main() {
  group('FcmTokenServiceImpl', () {
    late FakeFcmMessagingClient messaging;
    late FakeFcmDeviceTokenStore store;
    late FcmTokenServiceImpl service;

    setUp(() {
      messaging = FakeFcmMessagingClient();
      store = FakeFcmDeviceTokenStore();
      service = FcmTokenServiceImpl(messaging: messaging, store: store);
    });

    test('tokenDocId es estable y sin el token en claro', () {
      final id = FcmTokenServiceImpl.tokenDocId('abc');
      expect(id, isNot(contains('abc')));
      expect(FcmTokenServiceImpl.tokenDocId('abc'), id);
    });

    test('register no guarda si se niega el permiso', () async {
      messaging.permisoConcedido = false;

      await service.register('uid-1');

      expect(messaging.solicitudesPermiso, 1);
      expect(messaging.lecturasToken, 0);
      expect(store.porUsuario, isEmpty);
    });

    test('register guarda token tras permiso', () async {
      await service.register('uid-1');

      expect(messaging.lecturasToken, 1);
      expect(store.porUsuario['uid-1']?.length, 1);
      expect(store.porUsuario['uid-1']!.values.single, 'token-fcm');
    });

    test('deleteForUser vacía dispositivos del uid', () async {
      await service.register('uid-1');
      await service.deleteForUser('uid-1');

      expect(store.eliminados, ['uid-1']);
      expect(store.porUsuario, isEmpty);
    });
  });
}