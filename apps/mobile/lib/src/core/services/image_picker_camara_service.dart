import 'package:image_picker/image_picker.dart';

import 'camara_service.dart';

class ImagePickerCamaraService implements CamaraService {
  ImagePickerCamaraService({ImagePicker? picker}) : _picker = picker ?? ImagePicker();

  final ImagePicker _picker;

  static const int maxWidth = 1280;
  static const int imageQuality = 70;

  @override
  Future<({FotoCapturada? foto, ResultadoCamara resultado})> elegirFoto({
    required OrigenFoto origen,
  }) async {
    try {
      final source = switch (origen) {
        OrigenFoto.camara => ImageSource.camera,
        OrigenFoto.galeria => ImageSource.gallery,
      };
      final file = await _picker.pickImage(
        source: source,
        maxWidth: maxWidth.toDouble(),
        imageQuality: imageQuality,
      );
      if (file == null) {
        return (foto: null, resultado: ResultadoCamara.cancelado);
      }
      return (
        foto: FotoCapturada(path: file.path),
        resultado: ResultadoCamara.ok,
      );
    } on Exception {
      return (foto: null, resultado: ResultadoCamara.permisoDenegado);
    }
  }
}
