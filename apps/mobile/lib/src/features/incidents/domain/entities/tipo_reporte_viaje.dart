/// Reportes de un toque durante el viaje (#119).
enum TipoReporteViaje {
  accidente('accidente', 'Accidente'),
  trafico('trafico', 'Tráfico'),
  calleCerrada('calleCerrada', 'Calle cerrada'),
  unidadDescompuesta('unidadDescompuesta', 'Unidad descompuesta');

  const TipoReporteViaje(this.id, this.etiqueta);

  /// Valor de `reportes.tipo`.
  final String id;
  final String etiqueta;
}
