part of 'verification_cubit.dart';

class VerificationState extends Equatable {
  const VerificationState({
    this.tieneCredencial = false,
    this.subiendo = false,
    this.previewPath,
    this.error,
    this.exito,
  });

  final bool tieneCredencial;
  final bool subiendo;
  final String? previewPath;
  final String? error;
  final String? exito;

  VerificationState copyWith({
    bool? tieneCredencial,
    bool? subiendo,
    String? previewPath,
    String? error,
    String? exito,
    bool limpiarError = false,
    bool limpiarExito = false,
  }) {
    return VerificationState(
      tieneCredencial: tieneCredencial ?? this.tieneCredencial,
      subiendo: subiendo ?? this.subiendo,
      previewPath: previewPath ?? this.previewPath,
      error: limpiarError ? null : (error ?? this.error),
      exito: limpiarExito ? null : (exito ?? this.exito),
    );
  }

  @override
  List<Object?> get props => [
    tieneCredencial,
    subiendo,
    previewPath,
    error,
    exito,
  ];
}
