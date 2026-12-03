import 'package:equatable/equatable.dart';

/// Tipos de caso de soporte (#122). `id` es el valor de `casos.tipo`.
enum TipoCaso {
  ayuda('ayuda', 'Ayuda con la app, pagos o reservas'),
  reporteUnidad('reporteUnidad', 'Unidad en mal estado'),
  reporteOperador('reporteOperador', 'Reportar a un operador'),
  unidadDescompuesta('unidadDescompuesta', 'Unidad descompuesta en el viaje');

  const TipoCaso(this.id, this.etiqueta);

  final String id;
  final String etiqueta;

  static TipoCaso desde(Object? raw) =>
      values.firstWhere((t) => t.id == raw, orElse: () => TipoCaso.ayuda);
}

enum EstadoCaso {
  abierto('Abierto'),
  enAtencion('En atención'),
  cerrado('Cerrado');

  const EstadoCaso(this.etiqueta);

  final String etiqueta;

  static EstadoCaso desde(Object? raw) => switch (raw) {
    'enAtencion' => EstadoCaso.enAtencion,
    'cerrado' => EstadoCaso.cerrado,
    _ => EstadoCaso.abierto,
  };
}

class Caso extends Equatable {
  const Caso({
    required this.id,
    required this.tipo,
    required this.asunto,
    this.estado = EstadoCaso.abierto,
    this.ultimoMensaje,
    this.actualizadoEn,
  });

  final String id;
  final TipoCaso tipo;
  final String asunto;
  final EstadoCaso estado;
  final String? ultimoMensaje;
  final DateTime? actualizadoEn;

  @override
  List<Object?> get props => [id, tipo, asunto, estado, ultimoMensaje];
}

class MensajeCaso extends Equatable {
  const MensajeCaso({
    required this.id,
    required this.texto,
    required this.propio,
    this.creadoEn,
  });

  final String id;
  final String texto;

  /// Lo escribió el usuario de la sesión (no soporte).
  final bool propio;
  final DateTime? creadoEn;

  @override
  List<Object?> get props => [id, texto, propio];
}
