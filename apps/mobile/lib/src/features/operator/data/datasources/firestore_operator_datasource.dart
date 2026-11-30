import 'package:cloud_firestore/cloud_firestore.dart';

import '../../../../core/errors/app_failure.dart';
import '../../../../core/services/ubicacion_service.dart';
import '../../../auth/data/datasources/firestore_failures.dart';
import '../../../incidents/domain/entities/reporte.dart';
import '../../domain/entities/pasajero.dart';
import '../../domain/entities/perfil_operador.dart';
import '../../domain/entities/salida_operador.dart';
import '../models/salida_operador_mapper.dart';
import 'operator_datasource.dart';
import 'pasajeros_gateway.dart';
import 'validador_qr_gateway.dart';

/// Salidas del operador en Firestore. Las reglas limitan la escritura al
/// operador asignado.
class FirestoreOperatorDataSource implements OperatorDataSource {
  FirestoreOperatorDataSource({
    required this.firestore,
    required this.currentUid,
    required this.pendientes,
    required this.validador,
    required this.pasajeros,
  });

  final PasajerosGateway pasajeros;

  final ValidadorQrGateway validador;

  final FirebaseFirestore firestore;
  final String? Function() currentUid;

  /// Fuente de lo que aún no tiene backend (reportes y perfil).
  final OperatorDataSource pendientes;

  CollectionReference<Map<String, dynamic>> get _salidas =>
      firestore.collection('salidas');

  String _requireUid() {
    final uid = currentUid();
    if (uid == null || uid.isEmpty) {
      throw const GenericFailure('Debes iniciar sesión para continuar.');
    }
    return uid;
  }

  @override
  Future<List<SalidaOperador>> fetchSalidas() => _proteger(() async {
    final snap = await _salidas
        .where('operadorId', isEqualTo: _requireUid())
        .get();
    final salidas = await Future.wait([
      for (final doc in snap.docs) _hidratar(doc.id, doc.data()),
    ]);
    return SalidaOperadorMapper.ordenar(
      salidas.nonNulls.toList(),
      hoy: DateTime.now(),
    );
  });

  @override
  Future<SalidaOperador> fetchSalida(String id) => _proteger(() async {
    final uid = _requireUid();
    final snap = await _salidas.doc(id).get();
    final data = snap.data();
    if (data == null || data['operadorId'] != uid) {
      throw const GenericFailure('No encontramos esa salida.');
    }
    final salida = await _hidratar(snap.id, data);
    if (salida == null) {
      throw const GenericFailure('No encontramos esa salida.');
    }
    return salida;
  });

  @override
  Future<SalidaOperador> fetchSalidaActiva() async {
    for (final salida in await fetchSalidas()) {
      if (salida.estado != EstadoSalida.finalizada) return salida;
    }
    throw const GenericFailure('No tienes salidas activas por ahora.');
  }

  @override
  Future<SalidaOperador> iniciarRecorrido(String id) => _proteger(() async {
    final enCurso = await _salidas
        .where('operadorId', isEqualTo: _requireUid())
        .where('estado', isEqualTo: 'enCurso')
        .limit(1)
        .get();
    if (enCurso.docs.isNotEmpty) {
      throw const GenericFailure(
        'Finaliza el recorrido en curso antes de iniciar otro.',
      );
    }
    await _cambiar(
      id,
      desde: 'programada',
      error: 'Este recorrido ya se inició.',
      cambios: (_) => {
        'estado': 'enCurso',
        'paradaActual': 0,
        'iniciadaEn': FieldValue.serverTimestamp(),
      },
    );
    return fetchSalida(id);
  });

  @override
  Future<SalidaOperador> marcarLlegada(String id) => _proteger(() async {
    final salida = await fetchSalida(id);
    if (salida.enUltimaParada) {
      throw const GenericFailure('Ya llegaste a la última parada.');
    }
    await _cambiar(
      id,
      desde: 'enCurso',
      error: 'Primero inicia el recorrido.',
      cambios: (_) => {'paradaActual': salida.indiceParadaActual + 1},
    );
    return fetchSalida(id);
  });

  @override
  Future<SalidaOperador> finalizarRecorrido(String id) => _proteger(() async {
    await _cambiar(
      id,
      desde: 'enCurso',
      error: 'Este recorrido no está en curso.',
      cambios: (_) => {
        'estado': 'finalizada',
        'finalizadaEn': FieldValue.serverTimestamp(),
      },
    );
    return fetchSalida(id);
  });

  @override
  Future<void> enviarUbicacion(String salidaId, Coordenada posicion) =>
      _proteger(
        () => _cambiar(
          salidaId,
          desde: 'enCurso',
          error: 'Este recorrido no está en curso.',
          cambios: (_) => {
            'ubicacionActual': GeoPoint(posicion.latitud, posicion.longitud),
          },
        ),
      );

  /// Cambia la salida solo si sigue en el estado [desde].
  Future<void> _cambiar(
    String id, {
    required String desde,
    required String error,
    required Map<String, dynamic> Function(Map<String, dynamic>) cambios,
  }) => firestore.runTransaction((tx) async {
    final ref = _salidas.doc(id);
    final data = (await tx.get(ref)).data();
    if (data == null) {
      throw const GenericFailure('No encontramos esa salida.');
    }
    if (data['estado'] != desde) {
      throw GenericFailure(error);
    }
    tx.update(ref, {
      ...cambios(data),
      'actualizadoEn': FieldValue.serverTimestamp(),
    });
  });

  Future<SalidaOperador?> _hidratar(
    String id,
    Map<String, dynamic> data,
  ) async {
    final rutaId = data['rutaId'];
    Map<String, dynamic>? ruta;
    var paradas = <Map<String, dynamic>>[];
    if (rutaId is String && rutaId.isNotEmpty) {
      ruta = (await firestore.collection('rutas').doc(rutaId).get()).data();
      final snap = await firestore
          .collection('paradas')
          .where('rutaId', isEqualTo: rutaId)
          .orderBy('orden')
          .get();
      paradas = [for (final p in snap.docs) p.data()];
    }
    final reservas = await firestore
        .collection('reservas')
        .where('salidaId', isEqualTo: id)
        .get();
    return SalidaOperadorMapper.desde(
      id: id,
      data: data,
      ruta: ruta,
      paradas: paradas,
      estadosReserva: [
        for (final r in reservas.docs)
          if (r.data()['estado'] case final String estado) estado,
      ],
    );
  }

  Future<T> _proteger<T>(Future<T> Function() accion) async {
    try {
      return await accion();
    } on FirebaseException catch (e) {
      throw firestoreFailureDesde(e.code);
    } on AppFailure {
      rethrow;
    } catch (_) {
      throw const FirestoreFailure();
    }
  }

  @override
  Stream<List<Pasajero>> observarPasajeros(String salidaId) {
    final lista = ListaPasajeros(pasajeros, salidaId);
    return firestore
        .collection('reservas')
        .where('salidaId', isEqualTo: salidaId)
        .snapshots()
        .asyncMap(
          (snap) => lista.desde({
            for (final doc in snap.docs) doc.id: doc.data()['estado'],
          }),
        )
        .handleError(
          (Object e) =>
              throw firestoreFailureDesde((e as FirebaseException).code),
          test: (e) => e is FirebaseException,
        );
  }

  @override
  Future<LecturaQr> validarQr(String salidaId, String contenido) => _proteger(
    () => validarPase(
      gateway: validador,
      contenido: contenido,
      salidaId: salidaId,
      salidaActual: () => fetchSalida(salidaId),
      nombreParada: _nombreParada,
    ),
  );

  Future<String> _nombreParada(String paradaId) async {
    final snap = await firestore.collection('paradas').doc(paradaId).get();
    return snap.data()?['nombre'] as String? ?? 'Parada';
  }

  @override
  Future<List<Reporte>> fetchMisReportes() => pendientes.fetchMisReportes();

  @override
  Future<Reporte> enviarReporte(NuevoReporte reporte) =>
      pendientes.enviarReporte(reporte);

  @override
  Future<PerfilOperador> fetchPerfil() => pendientes.fetchPerfil();
}
