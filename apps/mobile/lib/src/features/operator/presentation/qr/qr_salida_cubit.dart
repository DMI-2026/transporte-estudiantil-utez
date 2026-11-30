import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../../core/errors/app_failure.dart';
import '../../../../core/widgets/ui_state.dart';
import '../../data/datasources/qr_salida_gateway.dart';

/// QR de abordaje de una salida en curso.
class QrSalidaCubit extends Cubit<UiState<String>> {
  QrSalidaCubit(this._gateway, this.salidaId) : super(const UiLoading());

  final QrSalidaGateway _gateway;
  final String salidaId;

  Future<void> load() async {
    emit(const UiLoading());
    try {
      final contenido = await _gateway.generar(salidaId);
      if (!isClosed) emit(UiData(contenido));
    } on AppFailure catch (e) {
      if (!isClosed) emit(UiError(message: e.userMessage, onRetry: load));
    }
  }
}
