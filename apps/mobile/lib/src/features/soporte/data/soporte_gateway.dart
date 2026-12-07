import 'dart:async';

import 'package:cloud_firestore/cloud_firestore.dart';

import '../../../core/errors/app_failure.dart';
import '../../../core/firestore/constantes.dart';
import '../../../core/logging/app_logger.dart';
import '../../auth/data/datasources/firestore_failures.dart';
import '../domain/entities/caso.dart';

/// Casos de soporte y su chat en `casos/{id}/mensajes` (#122).
abstract interface class SoporteGateway {
  Stream<List<Caso>> misCasos(String uid);

  Future<String> crearCaso({
    required String uid,
    required TipoCaso tipo,
    required String asunto,
    required String mensaje,
    String? salidaId,
  });

  Stream<List<MensajeCaso>> mensajes(String casoId, String uid);

  Future<void> enviar(String casoId, String uid, String texto);
}

/// Sin Firebase: todo en memoria; soporte contesta con un mensaje fijo.
class DemoSoporteGateway implements SoporteGateway {
  final _casos = <Caso>[];
  final _mensajes = <String, List<MensajeCaso>>{};
  final _cambios = StreamController<void>.broadcast();

  @override
  Stream<List<Caso>> misCasos(String uid) => _vivo(() => List.of(_casos));

  /// Emite el valor actual y uno nuevo con cada cambio; se cancela limpio.
  Stream<T> _vivo<T>(T Function() actual) => Stream.multi((c) {
    c.add(actual());
    final sub = _cambios.stream.listen((_) => c.add(actual()));
    c.onCancel = sub.cancel;
  });

  @override
  Future<String> crearCaso({
    required String uid,
    required TipoCaso tipo,
    required String asunto,
    required String mensaje,
    String? salidaId,
  }) async {
    final id = 'caso-${_casos.length + 1}';
    _casos.insert(
      0,
      Caso(id: id, tipo: tipo, asunto: asunto, ultimoMensaje: mensaje),
    );
    _mensajes[id] = [
      MensajeCaso(id: 'm1', texto: mensaje, propio: true),
      const MensajeCaso(
        id: 'm2',
        texto: 'Recibimos tu caso. Soporte te responderá aquí.',
        propio: false,
      ),
    ];
    _cambios.add(null);
    return id;
  }

  @override
  Stream<List<MensajeCaso>> mensajes(String casoId, String uid) =>
      _vivo(() => List.of(_mensajes[casoId] ?? const <MensajeCaso>[]));

  @override
  Future<void> enviar(String casoId, String uid, String texto) async {
    final lista = _mensajes.putIfAbsent(casoId, () => []);
    lista.add(
      MensajeCaso(id: 'm${lista.length + 1}', texto: texto, propio: true),
    );
    _cambios.add(null);
  }
}

class FirestoreSoporteGateway implements SoporteGateway {
  FirestoreSoporteGateway(this.firestore);

  final FirebaseFirestore firestore;

  CollectionReference<Map<String, dynamic>> get _casos =>
      firestore.collection(Colecciones.casos);

  static DateTime? _fecha(Object? raw) =>
      raw is Timestamp ? raw.toDate() : null;

  @override
  Stream<List<Caso>> misCasos(String uid) => _casos
      .where('creadoPor', isEqualTo: uid)
      .orderBy('actualizadoEn', descending: true)
      .snapshots()
      .map(
        (snap) => [
          for (final d in snap.docs)
            Caso(
              id: d.id,
              tipo: TipoCaso.desde(d.data()['tipo']),
              asunto: (d.data()['asunto'] as String?) ?? 'Caso',
              estado: EstadoCaso.desde(d.data()['estado']),
              ultimoMensaje: d.data()['ultimoMensaje'] as String?,
              actualizadoEn: _fecha(d.data()['actualizadoEn']),
            ),
        ],
      );

  @override
  Future<String> crearCaso({
    required String uid,
    required TipoCaso tipo,
    required String asunto,
    required String mensaje,
    String? salidaId,
  }) async {
    try {
      final ref = _casos.doc();
      final batch = firestore.batch()
        ..set(ref, {
          'creadoPor': uid,
          'tipo': tipo.id,
          'asunto': asunto,
          'estado': 'abierto',
          'salidaId': ?salidaId,
          'ultimoMensaje': mensaje,
          'creadoEn': FieldValue.serverTimestamp(),
          'actualizadoEn': FieldValue.serverTimestamp(),
        });
      await batch.commit();
      await enviar(ref.id, uid, mensaje);
      return ref.id;
    } on FirebaseException catch (e) {
      throw firestoreFailureDesde(e.code);
    }
  }

  @override
  Stream<List<MensajeCaso>> mensajes(String casoId, String uid) => _casos
      .doc(casoId)
      .collection(Colecciones.mensajes)
      .orderBy('creadoEn')
      .snapshots()
      .map(
        (snap) => [
          for (final d in snap.docs)
            MensajeCaso(
              id: d.id,
              texto: (d.data()['texto'] as String?) ?? '',
              propio: d.data()['autor'] == uid,
              creadoEn: _fecha(d.data()['creadoEn']),
            ),
        ],
      );

  @override
  Future<void> enviar(String casoId, String uid, String texto) async {
    try {
      await _casos.doc(casoId).collection(Colecciones.mensajes).add({
        'autor': uid,
        'texto': texto,
        'creadoEn': FieldValue.serverTimestamp(),
      });
    } on FirebaseException catch (e) {
      throw firestoreFailureDesde(e.code);
    } catch (e, st) {
      AppLogger.error('soporte_gateway.dart: $e\n$st');
      throw const NetworkFailure();
    }
  }
}
