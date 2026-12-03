import 'package:equatable/equatable.dart';

/// Documentos del expediente de un operador nuevo (#113).
enum TipoDocumento {
  licencia(
    id: 'licencia',
    etiqueta: 'Licencia de conducir',
    ayuda: 'Foto legible del frente; indica la fecha de vencimiento.',
    pideVencimiento: true,
  ),
  ine(id: 'ine', etiqueta: 'INE', ayuda: 'Foto legible del frente.'),
  selfie(
    id: 'selfie',
    etiqueta: 'Foto de frente',
    ayuda: 'Tómala con la cámara, sin lentes oscuros ni gorra.',
    soloCamara: true,
  ),
  psicometrico(
    id: 'psicometrico',
    etiqueta: 'Examen psicométrico',
    ayuda: 'Foto de la constancia o del resultado con fecha.',
  ),
  medico(
    id: 'medico',
    etiqueta: 'Examen médico',
    ayuda: 'Opcional. Constancia reciente.',
    obligatorio: false,
  ),
  antecedentes(
    id: 'antecedentes',
    etiqueta: 'Carta de antecedentes no penales',
    ayuda: 'Opcional.',
    obligatorio: false,
  ),
  domicilio(
    id: 'domicilio',
    etiqueta: 'Comprobante de domicilio',
    ayuda: 'Opcional. No mayor a 3 meses.',
    obligatorio: false,
  );

  const TipoDocumento({
    required this.id,
    required this.etiqueta,
    required this.ayuda,
    this.obligatorio = true,
    this.soloCamara = false,
    this.pideVencimiento = false,
  });

  /// Id del documento en `usuarios/{uid}/expediente/{id}`.
  final String id;
  final String etiqueta;
  final String ayuda;
  final bool obligatorio;

  /// La foto de frente no se acepta de la galería.
  final bool soloCamara;
  final bool pideVencimiento;

  static TipoDocumento? desdeId(String id) {
    for (final t in values) {
      if (t.id == id) return t;
    }
    return null;
  }
}

enum EstadoDocumento {
  faltante('Falta subirlo'),
  enRevision('En revisión'),
  aprobado('Aprobado'),
  rechazado('Rechazado');

  const EstadoDocumento(this.etiqueta);

  final String etiqueta;

  static EstadoDocumento desde(Object? raw) => switch (raw) {
    'enRevision' => EstadoDocumento.enRevision,
    'aprobado' => EstadoDocumento.aprobado,
    'rechazado' => EstadoDocumento.rechazado,
    _ => EstadoDocumento.faltante,
  };
}

class DocumentoExpediente extends Equatable {
  const DocumentoExpediente({
    required this.tipo,
    this.estado = EstadoDocumento.faltante,
    this.motivo,
    this.vence,
  });

  final TipoDocumento tipo;
  final EstadoDocumento estado;

  /// Motivo de rechazo que escribe el administrador.
  final String? motivo;
  final DateTime? vence;

  /// Se puede (re)subir mientras no esté aprobado.
  bool get editable => estado != EstadoDocumento.aprobado;

  @override
  List<Object?> get props => [tipo, estado, motivo, vence];
}

/// Todos los documentos, en el orden de [TipoDocumento].
class Expediente extends Equatable {
  Expediente(Map<TipoDocumento, DocumentoExpediente> subidos)
    : documentos = [
        for (final t in TipoDocumento.values)
          subidos[t] ?? DocumentoExpediente(tipo: t),
      ];

  final List<DocumentoExpediente> documentos;

  /// Obligatorios que faltan o fueron rechazados.
  List<DocumentoExpediente> get pendientes => [
    for (final d in documentos)
      if (d.tipo.obligatorio &&
          (d.estado == EstadoDocumento.faltante ||
              d.estado == EstadoDocumento.rechazado))
        d,
  ];

  /// Ya tiene todo lo obligatorio enviado: queda en manos del administrador.
  bool get enviado => pendientes.isEmpty;

  @override
  List<Object?> get props => [documentos];
}
