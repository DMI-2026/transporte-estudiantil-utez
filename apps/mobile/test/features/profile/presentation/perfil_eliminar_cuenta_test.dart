import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/features/auth/presentation/session/auth_session_cubit.dart';
import 'package:transporte_estudiantil/src/features/profile/presentation/perfil/perfil_cubit.dart';

import '../../../fakes/fake_auth_repository.dart';
import '../../../fakes/fake_profile_repository.dart';

void main() {
  group('PerfilCubit.eliminarCuenta', () {
    test('marca cuentaEliminada tras éxito', () async {
      final auth = FakeAuthRepository(session: FakeAuthRepository.demoEstudiante);
      final session = AuthSessionCubit(auth)..start();
      final cubit = PerfilCubit(FakeProfileRepository(), session: session);

      final ok = await cubit.eliminarCuenta();

      expect(ok, isTrue);
      expect(cubit.state.cuentaEliminada, isTrue);
      expect(auth.deleteAccountCalls, 1);
      expect(session.state.status, AuthSessionStatus.unauthenticated);
      await cubit.close();
      await session.close();
    });

    test('sin AuthSessionCubit reporta error', () async {
      final cubit = PerfilCubit(FakeProfileRepository());

      final ok = await cubit.eliminarCuenta();

      expect(ok, isFalse);
      expect(cubit.state.error, isNotNull);
      await cubit.close();
    });
  });
}
