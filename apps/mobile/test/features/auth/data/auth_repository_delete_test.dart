import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/errors/app_failure.dart';
import 'package:transporte_estudiantil/src/features/auth/data/datasources/cuenta_gateway.dart';
import 'package:transporte_estudiantil/src/features/auth/data/repositories/auth_repository_impl.dart';

import '../../../fakes/fake_auth_gateway.dart';
import '../../../fakes/fake_user_remote_datasource.dart';

class _FakeCuentaGateway implements CuentaGateway {
  AppFailure? falla;
  int llamadas = 0;

  @override
  Future<void> eliminarCuenta() async {
    llamadas++;
    if (falla != null) throw falla!;
  }
}

void main() {
  group('AuthRepositoryImpl.deleteAccount', () {
    test('llama al gateway y cierra sesión', () async {
      final gateway = FakeAuthGateway(uid: 'uid-1');
      final cuenta = _FakeCuentaGateway();
      final repo = AuthRepositoryImpl(
        authGateway: gateway,
        users: FakeUserRemoteDataSource(),
        cuenta: cuenta,
      );

      final result = await repo.deleteAccount();

      expect(result.failure, isNull);
      expect(result.value, isTrue);
      expect(cuenta.llamadas, 1);
      expect(gateway.signOutCalls, 1);
    });

    test('propaga el fallo del gateway', () async {
      final cuenta = _FakeCuentaGateway()
        ..falla = const GenericFailure('No se pudo eliminar la cuenta.');
      final repo = AuthRepositoryImpl(
        authGateway: FakeAuthGateway(uid: 'uid-1'),
        users: FakeUserRemoteDataSource(),
        cuenta: cuenta,
      );

      final result = await repo.deleteAccount();

      expect(result.value, isNull);
      expect(result.failure?.userMessage, contains('eliminar'));
    });
  });
}
