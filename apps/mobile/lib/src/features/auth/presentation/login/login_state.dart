part of 'login_cubit.dart';

class LoginState extends Equatable {
  const LoginState._({required this.status, this.message, this.campo});

  const LoginState.initial() : this._(status: LoginStatus.initial);
  const LoginState.loading() : this._(status: LoginStatus.loading);
  const LoginState.success() : this._(status: LoginStatus.success);
  const LoginState.failure(String message, {LoginCampo? campo})
    : this._(status: LoginStatus.failure, message: message, campo: campo);

  final LoginStatus status;
  final String? message;

  /// Campo con el error de validación; null si el error no es de un campo
  /// (red, credenciales) y se muestra en el aviso general (#170).
  final LoginCampo? campo;

  @override
  List<Object?> get props => [status, message, campo];
}

enum LoginCampo { correo, contrasena }

enum LoginStatus { initial, loading, success, failure }
