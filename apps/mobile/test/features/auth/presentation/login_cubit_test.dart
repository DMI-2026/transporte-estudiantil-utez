import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/features/auth/domain/failures/auth_failure.dart';
import 'package:transporte_estudiantil/src/features/auth/presentation/login/login_cubit.dart';

import '../../../fakes/fake_auth_repository.dart';

void main() {
  group('LoginCubit', () {
    test('olvidé mi contraseña pide el correo y luego lo envía', () async {
      final repo = FakeAuthRepository();
      final cubit = LoginCubit(repo);

      expect(
        await cubit.recuperarContrasena('  '),
        contains('Escribe tu correo'),
      );
      expect(repo.restablecimientos, isEmpty);

      final msg = await cubit.recuperarContrasena(' a@utez.edu.mx ');
      expect(msg, contains('te enviamos un enlace'));
      expect(repo.restablecimientos, ['a@utez.edu.mx']);
    });

    test('rechaza contraseña corta sin llamar al repo', () async {
      final repo = FakeAuthRepository();
      final cubit = LoginCubit(repo);

      await cubit.submit(email: 'a@utez.edu.mx', password: '123');

      expect(cubit.state.status, LoginStatus.failure);
      expect(cubit.state.message, contains('8 caracteres'));
      expect(cubit.state.campo, LoginCampo.contrasena);
      expect(repo.signInCalls, 0);
    });

    test('rechaza correo sin formato válido sin llamar al repo', () async {
      final repo = FakeAuthRepository();
      final cubit = LoginCubit(repo);

      await cubit.submit(email: 'sin-arroba', password: 'secret12');

      expect(cubit.state.status, LoginStatus.failure);
      expect(cubit.state.message, 'Correo no válido.');
      expect(cubit.state.campo, LoginCampo.correo);
      expect(repo.signInCalls, 0);
    });

    test('éxito deja status success', () async {
      final cubit = LoginCubit(FakeAuthRepository());

      await cubit.submit(email: 'a@utez.edu.mx', password: 'secret12');

      expect(cubit.state.status, LoginStatus.success);
    });

    test('un fallo de red deja mensaje sin stack', () async {
      final repo = FakeAuthRepository(
        signInFailure: const AuthNetworkFailure(),
      );
      final cubit = LoginCubit(repo);

      await cubit.submit(email: 'a@utez.edu.mx', password: 'secret12');

      expect(cubit.state.status, LoginStatus.failure);
      expect(cubit.state.message, contains('conexión'));
      expect(cubit.state.message, isNot(contains('Instance of')));
    });
  });
}
