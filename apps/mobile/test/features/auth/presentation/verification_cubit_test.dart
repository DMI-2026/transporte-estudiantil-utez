import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/services/camara_service.dart';
import 'package:transporte_estudiantil/src/features/auth/data/repositories/auth_repository_impl.dart';
import 'package:transporte_estudiantil/src/features/auth/domain/entities/app_user.dart';
import 'package:transporte_estudiantil/src/features/auth/domain/entities/user_role.dart';
import 'package:transporte_estudiantil/src/features/auth/domain/entities/verification_status.dart';
import 'package:transporte_estudiantil/src/features/auth/presentation/session/auth_session_cubit.dart';
import 'package:transporte_estudiantil/src/features/auth/presentation/verification/verification_cubit.dart';

import '../../../fakes/fake_auth_gateway.dart';
import '../../../fakes/fake_camara_service.dart';
import '../../../fakes/fake_user_remote_datasource.dart';

void main() {
  group('VerificationCubit', () {
    late FakeAuthGateway gateway;
    late FakeUserRemoteDataSource users;
    late AuthSessionCubit session;
    late FakeCamaraService camara;

    setUp(() {
      gateway = FakeAuthGateway(uid: 'uid-1');
      users = FakeUserRemoteDataSource(
        perfiles: {
          'uid-1': {
            'email': 'a@utez.edu.mx',
            'rol': 'estudiante',
            'estadoVerificacion': 'pendiente',
            'nombreCompleto': 'Ana',
          },
        },
      );
      session = AuthSessionCubit(
        AuthRepositoryImpl(authGateway: gateway, users: users),
      );
      session.emit(
        AuthSessionState(
          status: AuthSessionStatus.pendingVerification,
          user: const AppUser(
            uid: 'uid-1',
            email: 'a@utez.edu.mx',
            role: UserRole.estudiante,
            verificationStatus: VerificationStatus.pendiente,
            displayName: 'Ana',
          ),
        ),
      );
      camara = FakeCamaraService();
    });

    tearDown(() async {
      await session.close();
    });

    test('sube la credencial tras elegir foto', () async {
      final cubit = VerificationCubit(session: session, camara: camara);

      await cubit.elegirYSubir(origen: OrigenFoto.camara);

      expect(camara.llamadas, 1);
      expect(cubit.state.tieneCredencial, isTrue);
      expect(cubit.state.error, isNull);
      expect(cubit.state.exito, contains('Credencial enviada'));
      expect(session.state.user?.fotoCredencialUrl, isNotNull);
      await cubit.close();
    });

    test('si cancela la cámara no cambia el estado', () async {
      camara.resultado = ResultadoCamara.cancelado;
      final cubit = VerificationCubit(session: session, camara: camara);

      await cubit.elegirYSubir(origen: OrigenFoto.galeria);

      expect(cubit.state.tieneCredencial, isFalse);
      expect(cubit.state.subiendo, isFalse);
      await cubit.close();
    });
  });
}
