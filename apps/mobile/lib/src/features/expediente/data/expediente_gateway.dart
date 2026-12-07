import 'dart:async';
import 'dart:io';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_storage/firebase_storage.dart';

import '../../../core/errors/app_failure.dart';
import '../../../core/firestore/constantes.dart';
import '../../../core/logging/app_logger.dart';
import '../domain/entities/documento_expediente.dart';

/// Documentos del expediente del operador en `usuarios/{uid}/expediente` y
/// sus fotos en Storage `expedientes/{uid}/{tipo}/`.
abstract interface class ExpedienteGateway {
  Stream<Expediente> observar(String uid);

  Future<void> subir({
    required String uid,
    required TipoDocumento tipo,
    required String localPath,
    DateTime? vence,
  });
}

/// Sin Firebase: guarda el estado en memoria.
class DemoExpedienteGateway implements ExpedienteGateway {
  final _subidos = <TipoDocumento, DocumentoExpediente>{};
  final _cambios = StreamController<Expediente>.broadcast();

  @override
  Stream<Expediente> observar(String uid) async* {
    yield Expediente(Map.of(_subidos));
    yield* _cambios.stream;
  }

  @override
  Future<void> subir({
    required String uid,
    required TipoDocumento tipo,
    required String localPath,
    DateTime? vence,
  }) async {
    _subidos[tipo] = DocumentoExpediente(
      tipo: tipo,
      estado: EstadoDocumento.enRevision,
      vence: vence,
    );
    _cambios.add(Expediente(Map.of(_subidos)));
  }
}

class FirebaseExpedienteGateway implements ExpedienteGateway {
  FirebaseExpedienteGateway({required this.firestore, required this.storage});

  final FirebaseFirestore firestore;
  final FirebaseStorage storage;

  CollectionReference<Map<String, dynamic>> _col(String uid) => firestore
      .collection(Colecciones.usuarios)
      .doc(uid)
      .collection(Colecciones.expediente);

  @override
  Stream<Expediente> observar(String uid) {
    return _col(uid).snapshots().map((snap) {
      final subidos = <TipoDocumento, DocumentoExpediente>{};
      for (final d in snap.docs) {
        final tipo = TipoDocumento.desdeId(d.id);
        if (tipo == null) continue;
        final data = d.data();
        final motivo = data['motivo'];
        final vence = data['vence'];
        subidos[tipo] = DocumentoExpediente(
          tipo: tipo,
          estado: EstadoDocumento.desde(data['estado']),
          motivo: motivo is String && motivo.trim().isNotEmpty
              ? motivo.trim()
              : null,
          vence: vence is Timestamp ? vence.toDate() : null,
        );
      }
      return Expediente(subidos);
    });
  }

  @override
  Future<void> subir({
    required String uid,
    required TipoDocumento tipo,
    required String localPath,
    DateTime? vence,
  }) async {
    try {
      final file = File(localPath);
      if (!file.existsSync()) {
        throw const GenericFailure(
          'No se encontró la foto. Vuelve a tomarla e inténtalo de nuevo.',
        );
      }
      final ruta =
          'expedientes/$uid/${tipo.id}/${DateTime.now().millisecondsSinceEpoch}.jpg';
      await storage
          .ref(ruta)
          .putFile(file, SettableMetadata(contentType: 'image/jpeg'));
      await _col(uid).doc(tipo.id).set({
        'archivo': ruta,
        'estado': 'enRevision',
        if (vence != null) 'vence': Timestamp.fromDate(vence),
        'subidoEn': FieldValue.serverTimestamp(),
      });
    } on AppFailure {
      rethrow;
    } on FirebaseException catch (e) {
      throw switch (e.code) {
        'permission-denied' || 'unauthorized' => const GenericFailure(
          'Este documento ya fue aprobado o no puedes subirlo.',
        ),
        'unavailable' || 'retry-limit-exceeded' => const NetworkFailure(),
        _ => const GenericFailure('No se pudo subir el documento.'),
      };
    } catch (e, st) {
      AppLogger.error('expediente_gateway.dart: $e\n$st');
      throw const GenericFailure('No se pudo subir el documento.');
    }
  }
}
