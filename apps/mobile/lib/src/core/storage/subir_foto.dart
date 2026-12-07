import 'package:firebase_storage/firebase_storage.dart';
import 'package:image_picker/image_picker.dart';

/// Sube una foto elegida con el selector a [ref]. Lee los bytes con `XFile`,
/// que funciona igual en teléfono y en web (donde `dart:io File` no existe).
/// Si la foto ya no se puede leer lanza una excepción.
Future<void> subirFoto(
  Reference ref,
  String rutaLocal, {
  String contentType = 'image/jpeg',
}) async {
  final bytes = await XFile(rutaLocal).readAsBytes();
  await ref.putData(bytes, SettableMetadata(contentType: contentType));
}

/// Indica si la foto local se puede leer (no está borrada ni caducada).
Future<bool> fotoDisponible(String rutaLocal) async {
  try {
    await XFile(rutaLocal).length();
    return true;
  } catch (_) {
    return false;
  }
}
