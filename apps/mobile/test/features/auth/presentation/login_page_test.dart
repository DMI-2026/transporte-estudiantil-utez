import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/features/auth/domain/failures/auth_failure.dart';
import 'package:transporte_estudiantil/src/features/auth/presentation/login/login_page.dart';

import '../../../fakes/fake_auth_repository.dart';

void main() {
  Future<void> montar(WidgetTester tester, FakeAuthRepository repo) async {
    await tester.pumpWidget(MaterialApp(home: LoginPage(repository: repo)));
  }

  testWidgets('muestra el título y permite entrar', (tester) async {
    final repo = FakeAuthRepository();
    await montar(tester, repo);

    expect(find.text('Iniciar sesión'), findsOneWidget);
    expect(find.text('Te damos la bienvenida'), findsOneWidget);

    await tester.enterText(
      find.byKey(const Key('campo-correo')),
      'a@utez.edu.mx',
    );
    await tester.enterText(
      find.byKey(const Key('campo-contrasena')),
      'secret12',
    );
    await tester.tap(find.text('Iniciar sesión'));
    await tester.pumpAndSettle();

    expect(repo.signInCalls, 1);
  });

  testWidgets('con backend desactivado muestra el aviso', (tester) async {
    await montar(tester, FakeAuthRepository(isAvailable: false));

    expect(find.text('Firebase desactivado'), findsOneWidget);
  });

  testWidgets('con backend disponible no muestra el aviso', (tester) async {
    await montar(tester, FakeAuthRepository());

    expect(find.text('Firebase desactivado'), findsNothing);
  });

  testWidgets('si falla la carga muestra el error, no un stack', (
    tester,
  ) async {
    final repo = FakeAuthRepository(signInFailure: const AuthNetworkFailure());
    await montar(tester, repo);

    await tester.enterText(
      find.byKey(const Key('campo-correo')),
      'a@utez.edu.mx',
    );
    await tester.enterText(
      find.byKey(const Key('campo-contrasena')),
      'secret12',
    );
    await tester.tap(find.text('Iniciar sesión'));
    await tester.pumpAndSettle();

    expect(find.text('No pudimos iniciar sesión'), findsOneWidget);
    expect(find.textContaining('conexión'), findsOneWidget);
    expect(find.textContaining('Instance of'), findsNothing);
  });

  testWidgets(
    'el error de validación sale en el campo, no en el aviso general',
    (tester) async {
      await montar(tester, FakeAuthRepository());

      await tester.enterText(
        find.byKey(const Key('campo-correo')),
        'sin-arroba',
      );
      await tester.enterText(
        find.byKey(const Key('campo-contrasena')),
        'secret12',
      );
      await tester.tap(find.text('Iniciar sesión'));
      await tester.pumpAndSettle();

      expect(find.text('Correo no válido.'), findsOneWidget);
      expect(find.text('No pudimos iniciar sesión'), findsNothing);
    },
  );

  testWidgets('en release no muestra credenciales demo ni avisos técnicos', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        home: LoginPage(
          repository: FakeAuthRepository(isAvailable: false),
          ayudasDeDesarrollo: false,
        ),
      ),
    );
    expect(find.text('Datos de demostración'), findsNothing);
    expect(find.text('Firebase desactivado'), findsNothing);
    expect(find.text('Servicio no disponible'), findsOneWidget);
  });
}
