/// Decide cuándo un golpe del acelerómetro parece un choque (#120).
///
/// Un golpe solo cuenta si la unidad iba en movimiento: así no se confunde
/// con que al teléfono se le caiga en una parada. Después de un aviso no
/// vuelve a avisar durante [enfriamiento].
class DetectorImpacto {
  DetectorImpacto({
    this.fuerzaMinimaG = 4,
    this.velocidadMinimaKmh = 15,
    this.enfriamiento = const Duration(minutes: 2),
  });

  final double fuerzaMinimaG;
  final double velocidadMinimaKmh;
  final Duration enfriamiento;

  DateTime? _ultimoAviso;

  bool evaluar({
    required double fuerzaG,
    required double? velocidadKmh,
    required DateTime ahora,
  }) {
    if (fuerzaG < fuerzaMinimaG) return false;
    if (velocidadKmh == null || velocidadKmh < velocidadMinimaKmh) return false;
    final ultimo = _ultimoAviso;
    if (ultimo != null && ahora.difference(ultimo) < enfriamiento) return false;
    _ultimoAviso = ahora;
    return true;
  }
}
