part of 'perfil_cubit.dart';

class PerfilState extends Equatable {
  const PerfilState({
    this.perfil = const UiLoading(),
    this.guardando = false,
    this.eliminando = false,
    this.cuentaEliminada = false,
    this.error,
  });

  final UiState<PerfilEstudiante> perfil;
  final bool guardando;
  final bool eliminando;
  final bool cuentaEliminada;
  final String? error;

  PerfilState copyWith({
    UiState<PerfilEstudiante>? perfil,
    bool? guardando,
    bool? eliminando,
    bool? cuentaEliminada,
    String? error,
    bool clearError = false,
  }) {
    return PerfilState(
      perfil: perfil ?? this.perfil,
      guardando: guardando ?? this.guardando,
      eliminando: eliminando ?? this.eliminando,
      cuentaEliminada: cuentaEliminada ?? this.cuentaEliminada,
      error: clearError ? null : error ?? this.error,
    );
  }

  @override
  List<Object?> get props =>
      [perfil, guardando, eliminando, cuentaEliminada, error];
}
