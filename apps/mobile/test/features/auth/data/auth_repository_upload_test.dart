import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/errors/app_failure.dart';
import 'package:transporte_estudiantil/src/features/auth/data/repositories/auth_repository_impl.dart';

import '../../../fakes/fake_auth_gateway.dart';
import '../../../fakes/fake_user_remote_datasource.dart';

void main() {
  Map<String, dynamic> perfil() => {
        'email': 'a@utez.edu.mx',
        'rol': 'estudiante',
        'estadoVerificacion': 'pendiente',
        'nombreCompleto': 'Ana',
      };

  group('AuthRepositoryImpl.uploadCredential', () {
    test('sube la foto y guarda fotoCredencialUrl', () async {
      final gateway = FakeAuthGateway(uid: 'uid-1');
      final users = FakeUserRemoteDataSource(perfiles: {'uid-1': perfil()});
      final repo = AuthRepositoryImpl(authGateway: gateway, users: users);

      final result = await repo.uploadCredential(localPath: '/tmp/c.jpg');

      expect(result.failure, isNull);
      expect(result.value?.fotoCredencialUrl, users.urlCredencial);
      expect(users.uploadCalls, 1);
      expect(users.perfiles['uid-1']?['fotoCredencialUrl'], users.urlCredencial);
    });

    test('sin sesión reporta fallo genérico', () async {
      final repo = AuthRepositoryImpl(
        authGateway: FakeAuthGateway(),
        users: FakeUserRemoteDataSource(),
      );

      final result = await repo.uploadCredential(localPath: '/tmp/c.jpg');

      expect(result.value, isNull);
      expect(result.failure, isA<AuthGenericFailure>());
    });

    test('si Storage falla, deja mensaje accionable', () async {
      final gateway = FakeAuthGateway(uid: 'uid-1');
      final users = FakeUserRemoteDataSource(perfiles: {'uid-1': perfil()})
        ..fallaAlSubir = const GenericFailure('No se pudo subir la credencial.');
      final repo = AuthRepositoryImpl(authGateway: gateway, users: users);

      final result = await repo.uploadCredential(localPath: '/tmp/c.jpg');

      expect(result.value, isNull);
      expect(result.failure?.userMessage, contains('credencial'));
    });
  });
}
