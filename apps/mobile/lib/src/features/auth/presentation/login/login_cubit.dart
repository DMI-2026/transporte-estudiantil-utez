import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../domain/repositories/auth_repository.dart';
import '../../domain/validators/registration_validator.dart';

part 'login_state.dart';

class LoginCubit extends Cubit<LoginState> {
  LoginCubit(this._repository) : super(const LoginState.initial());

  final AuthRepository _repository;

  Future<void> submit({required String email, required String password}) async {
    // Se valida en el orden del formulario: primero correo (#170).
    final emailError = RegistrationValidator.loginEmailError(email);
    if (emailError != null) {
      emit(LoginState.failure(emailError, campo: LoginCampo.correo));
      return;
    }
    final passwordError = RegistrationValidator.passwordError(password);
    if (passwordError != null) {
      emit(LoginState.failure(passwordError, campo: LoginCampo.contrasena));
      return;
    }

    emit(const LoginState.loading());
    final result = await _repository.signIn(email: email, password: password);
    if (result.failure != null) {
      emit(LoginState.failure(result.failure!.userMessage));
      return;
    }
    emit(const LoginState.success());
  }

  /// "Olvidé mi contraseña": devuelve el mensaje para el usuario (#161).
  Future<String> recuperarContrasena(String email) async {
    final correo = email.trim();
    if (correo.isEmpty) {
      return 'Escribe tu correo y vuelve a tocar "Olvidé mi contraseña".';
    }
    final result = await _repository.enviarRestablecimiento(correo);
    if (result.failure != null) return result.failure!.userMessage;
    return 'Si el correo está registrado, te enviamos un enlace para cambiar tu contraseña.';
  }
}
