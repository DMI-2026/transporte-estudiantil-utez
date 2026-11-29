import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/core/router/app_router.dart';
import 'package:transporte_estudiantil/src/core/router/app_routes.dart';
import 'package:transporte_estudiantil/src/features/auth/domain/entities/app_user.dart';
import 'package:transporte_estudiantil/src/features/auth/domain/entities/user_role.dart';
import 'package:transporte_estudiantil/src/features/auth/domain/entities/verification_status.dart';
import 'package:transporte_estudiantil/src/features/auth/presentation/session/auth_session_cubit.dart';

void main() {
  AuthSessionState sesion(AuthSessionStatus status) =>
      AuthSessionState(status: status);

  group('AuthSessionRedirect', () {
    test('loading manda a /cargando', () {
      final s = sesion(AuthSessionStatus.loading);
      expect(s.redirect(AppRoutes.home), AppRoutes.loading);
      expect(s.redirect(AppRoutes.loading), isNull);
    });

    test('sin sesión solo permite login y registro', () {
      final s = sesion(AuthSessionStatus.unauthenticated);
      expect(s.redirect(AppRoutes.login), isNull);
      expect(s.redirect(AppRoutes.register), isNull);
      expect(s.redirect(AppRoutes.home), AppRoutes.login);
      expect(s.redirect(AppRoutes.verification), AppRoutes.login);
      expect(s.redirect(AppRoutes.loading), AppRoutes.login);
    });

    test('pendiente o rechazada quedan en /verificacion', () {
      for (final st in [
        AuthSessionStatus.pendingVerification,
        AuthSessionStatus.rejected,
      ]) {
        final s = sesion(st);
        expect(s.redirect(AppRoutes.home), AppRoutes.verification);
        expect(s.redirect(AppRoutes.login), AppRoutes.verification);
        expect(s.redirect(AppRoutes.verification), isNull);
      }
    });

    test('autenticado sale de las rutas de auth y navega libre', () {
      final s = sesion(AuthSessionStatus.authenticated);
      expect(s.redirect(AppRoutes.login), AppRoutes.home);
      expect(s.redirect(AppRoutes.register), AppRoutes.home);
      expect(s.redirect(AppRoutes.verification), AppRoutes.home);
      expect(s.redirect(AppRoutes.loading), AppRoutes.home);
      expect(s.redirect(AppRoutes.home), isNull);
      expect(s.redirect('/otra'), isNull);
    });

    test('solo el operador puede abrir /operador y sus subrutas', () {
      AuthSessionState conRol(UserRole role) => AuthSessionState(
        status: AuthSessionStatus.authenticated,
        user: AppUser(
          uid: 'uid-${role.name}',
          email: '${role.name}@utez.edu.mx',
          role: role,
          verificationStatus: VerificationStatus.aprobada,
        ),
      );
      const rutasOperador = [
        AppRoutes.operatorDashboard,
        AppRoutes.operatorPerfil,
        '/operador/recorrido/s1',
        '/operador/abordaje/s1/lista',
      ];

      for (final role in [UserRole.estudiante, UserRole.administrador]) {
        for (final ruta in rutasOperador) {
          expect(conRol(role).redirect(ruta), AppRoutes.home, reason: '$role $ruta');
        }
      }
      for (final ruta in rutasOperador) {
        expect(conRol(UserRole.operador).redirect(ruta), isNull, reason: ruta);
      }
      expect(conRol(UserRole.estudiante).redirect('/operadores'), isNull);
    });
  });
}
