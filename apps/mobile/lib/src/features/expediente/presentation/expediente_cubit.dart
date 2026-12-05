import 'dart:async';

import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../core/errors/app_failure.dart';
import '../../../core/services/camara_service.dart';
import '../data/expediente_gateway.dart';
import '../domain/entities/documento_expediente.dart';

class ExpedienteState extends Equatable {
  const ExpedienteState({this.expediente, this.subiendo, this.error});

  /// null mientras carga.
  final Expediente? expediente;

  /// Documento que se está subiendo.
  final TipoDocumento? subiendo;
  final String? error;

  @override
  List<Object?> get props => [expediente, subiendo, error];
}

/// Expediente del operador: escucha sus documentos y sube cada foto.
class ExpedienteCubit extends Cubit<ExpedienteState> {
  ExpedienteCubit({
    required this.gateway,
    required this.camara,
    required this.uid,
  }) : super(const ExpedienteState());

  final ExpedienteGateway gateway;
  final CamaraService camara;
  final String uid;
  StreamSubscription<Expediente>? _sub;

  void escuchar() {
    _sub?.cancel();
    _sub = gateway
        .observar(uid)
        .listen(
          (e) => emit(
            ExpedienteState(
              expediente: e,
              subiendo: state.subiendo,
              error: state.error,
            ),
          ),
          onError: (_) => emit(
            ExpedienteState(
              expediente: state.expediente,
              error: 'No se pudo leer tu expediente. Revisa tu conexión.',
            ),
          ),
        );
  }

  Future<void> subir(
    TipoDocumento tipo, {
    required OrigenFoto origen,
    DateTime? vence,
  }) async {
    if (state.subiendo != null) return;
    if (tipo.pideVencimiento && vence == null) {
      _error('Indica la fecha de vencimiento de la licencia.');
      return;
    }
    if (vence != null && !vence.isAfter(DateTime.now())) {
      _error('La licencia está vencida. Sube una vigente.');
      return;
    }
    final captura = await camara.elegirFoto(
      origen: tipo.soloCamara ? OrigenFoto.camara : origen,
    );
    if (captura.resultado == ResultadoCamara.cancelado) return;
    if (captura.foto == null) {
      _error(
        captura.resultado == ResultadoCamara.permisoDenegado
            ? 'No hay permiso para usar la cámara o la galería. Actívalo en los ajustes del teléfono.'
            : 'No se pudo abrir la cámara. Inténtalo de nuevo.',
      );
      return;
    }
    emit(ExpedienteState(expediente: state.expediente, subiendo: tipo));
    try {
      await gateway.subir(
        uid: uid,
        tipo: tipo,
        localPath: captura.foto!.path,
        vence: vence,
      );
      emit(ExpedienteState(expediente: state.expediente));
    } on AppFailure catch (e) {
      _error(e.userMessage);
    }
  }

  void _error(String mensaje) =>
      emit(ExpedienteState(expediente: state.expediente, error: mensaje));

  @override
  Future<void> close() async {
    await _sub?.cancel();
    return super.close();
  }
}
