import 'dart:async';

import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../core/errors/app_failure.dart';
import '../../../core/widgets/ui_state.dart';
import '../data/soporte_gateway.dart';
import '../domain/entities/caso.dart';

/// Mis casos de soporte, en vivo.
class CasosCubit extends Cubit<UiState<List<Caso>>> {
  CasosCubit(this._gateway, this.uid) : super(const UiLoading());

  final SoporteGateway _gateway;
  final String uid;
  StreamSubscription<List<Caso>>? _sub;

  void escuchar() {
    _sub?.cancel();
    _sub = _gateway
        .misCasos(uid)
        .listen(
          (casos) => emit(
            casos.isEmpty
                ? const UiEmpty(message: 'Aún no tienes casos.')
                : UiData(casos),
          ),
          onError: (_) => emit(
            UiError(
              message: 'No se pudieron cargar tus casos.',
              onRetry: escuchar,
            ),
          ),
        );
  }

  @override
  Future<void> close() async {
    await _sub?.cancel();
    return super.close();
  }
}

class ChatState extends Equatable {
  const ChatState({
    this.mensajes = const [],
    this.enviando = false,
    this.error,
  });

  final List<MensajeCaso> mensajes;
  final bool enviando;
  final String? error;

  @override
  List<Object?> get props => [mensajes, enviando, error];
}

/// Chat de un caso: escucha los mensajes y envía los nuevos.
class ChatCubit extends Cubit<ChatState> {
  ChatCubit(this._gateway, this.casoId, this.uid) : super(const ChatState());

  final SoporteGateway _gateway;
  final String casoId;
  final String uid;
  StreamSubscription<List<MensajeCaso>>? _sub;

  void escuchar() {
    _sub?.cancel();
    _sub = _gateway
        .mensajes(casoId, uid)
        .listen(
          (m) => emit(ChatState(mensajes: m, enviando: state.enviando)),
          onError: (_) => emit(
            ChatState(
              mensajes: state.mensajes,
              error: 'No se pudieron cargar los mensajes.',
            ),
          ),
        );
  }

  /// true si se envió.
  Future<bool> enviar(String texto) async {
    final limpio = texto.trim();
    if (limpio.isEmpty || state.enviando) return false;
    if (limpio.length > 1000) {
      emit(
        ChatState(mensajes: state.mensajes, error: 'Máximo 1000 caracteres.'),
      );
      return false;
    }
    emit(ChatState(mensajes: state.mensajes, enviando: true));
    try {
      await _gateway.enviar(casoId, uid, limpio);
      emit(ChatState(mensajes: state.mensajes));
      return true;
    } on AppFailure catch (e) {
      emit(ChatState(mensajes: state.mensajes, error: e.userMessage));
      return false;
    }
  }

  @override
  Future<void> close() async {
    await _sub?.cancel();
    return super.close();
  }
}
