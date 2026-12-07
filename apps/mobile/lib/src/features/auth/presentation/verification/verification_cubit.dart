import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../../core/services/camara_service.dart';
import '../session/auth_session_cubit.dart';

part 'verification_state.dart';

class VerificationCubit extends Cubit<VerificationState> {
  VerificationCubit({
    required this.session,
    required this.camara,
    bool? tieneCredencialInicial,
  }) : super(
         VerificationState(
           tieneCredencial:
               tieneCredencialInicial ??
               session.state.user?.tieneCredencial == true,
         ),
       );

  final AuthSessionCubit session;
  final CamaraService camara;

  Future<void> elegirYSubir({required OrigenFoto origen}) async {
    if (state.subiendo) return;
    emit(state.copyWith(limpiarError: true, limpiarExito: true));

    final captura = await camara.elegirFoto(origen: origen);
    if (captura.resultado == ResultadoCamara.cancelado) {
      return;
    }
    if (captura.resultado == ResultadoCamara.permisoDenegado ||
        captura.foto == null) {
      emit(
        state.copyWith(
          error: captura.resultado == ResultadoCamara.permisoDenegado
              ? 'No hay permiso para usar la cámara o la galería. Actívalo en los ajustes del teléfono.'
              : 'No se pudo abrir la cámara. Inténtalo de nuevo.',
        ),
      );
      return;
    }

    emit(state.copyWith(subiendo: true, previewPath: captura.foto!.path));
    final result = await session.uploadCredential(
      localPath: captura.foto!.path,
    );
    if (result.failure != null) {
      emit(
        state.copyWith(
          subiendo: false,
          error: result.failure!.userMessage,
        ),
      );
      return;
    }
    emit(
      state.copyWith(
        subiendo: false,
        tieneCredencial: true,
        exito: 'Credencial enviada. El administrador la revisará pronto.',
      ),
    );
  }
}
