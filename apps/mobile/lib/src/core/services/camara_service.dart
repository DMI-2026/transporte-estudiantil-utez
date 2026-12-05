/// Origen de la foto (cámara o galería).
enum OrigenFoto { camara, galeria }

/// Resultado al pedir permiso / elegir imagen.
enum ResultadoCamara {
  ok,
  cancelado,
  permisoDenegado,

  /// Otro fallo (cámara ocupada, sin espacio…): no es de permisos (#167).
  error,
}

class FotoCapturada {
  const FotoCapturada({required this.path});

  final String path;
}

/// Cámara o galería con compresión NFR-06 (máx 1280 px, calidad 70).
abstract interface class CamaraService {
  Future<({FotoCapturada? foto, ResultadoCamara resultado})> elegirFoto({
    required OrigenFoto origen,
  });
}
