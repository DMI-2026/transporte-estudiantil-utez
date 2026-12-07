import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_storage/firebase_storage.dart';

import '../../../../core/errors/app_failure.dart';
import '../../../../core/firestore/constantes.dart';
import '../../../../core/logging/app_logger.dart';
import '../../../../core/services/ubicacion_service.dart';
import '../../../../core/storage/subir_foto.dart';
import '../../../auth/data/datasources/firestore_failures.dart';
import '../../../incidents/data/models/reporte_firestore_mapper.dart';
import '../../../incidents/domain/entities/reporte.dart';
import '../../domain/entities/pasajero.dart';
import '../../domain/entities/perfil_operador.dart';
import '../../domain/entities/salida_operador.dart';
import '../models/salida_operador_mapper.dart';
import 'llegada_gateway.dart';
import 'operator_datasource.dart';
import 'pasajeros_gateway.dart';
import 'validador_qr_gateway.dart';

/// Salidas, reportes y perfil del operador en Firestore.
class FirestoreOperatorDataSource implements OperatorDataSource {
  FirestoreOperatorDataSource({
    required this.firestore,
    required this.storage,
    required this.currentUid,
    required this.validador,
    required this.pasajeros,
    required this.llegadas,
  });

  final PasajerosGateway pasajeros;
  final LlegadaGateway llegadas;

  final ValidadorQrGateway validador;

  final FirebaseFirestore firestore;
  final FirebaseStorage storage;
  final String? Function() currentUid;

  CollectionReference<Map<String, dynamic>> get _salidas =>
      firestore.collection(Colecciones.salidas);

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
        .where('estado', isEqualTo: EstadosSalida.enCurso)
        .limit(1)
        .get();
    if (enCurso.docs.isNotEmpty) {
      throw const GenericFailure(
        'Finaliza el recorrido en curso antes de iniciar otro.',
      );
    }
    await _cambiar(
      id,
      desde: EstadosSalida.programada,
      error: 'Este recorrido ya se inició.',
      cambios: (_) => {
        'estado': EstadosSalida.enCurso,
        'paradaActual': 0,
        'iniciadaEn': FieldValue.serverTimestamp(),
        'llegadaParadaEn': FieldValue.serverTimestamp(),
      },
    );
    return fetchSalida(id);
  });

  @override
  Future<void> justificarAlerta(String alertaId, String motivo) =>
      llegadas.justificarAlerta(alertaId, motivo);

  @override
  Future<void> reportarImpacto(String salidaId, double fuerzaG) =>
      llegadas.reportarImpacto(salidaId, fuerzaG);

  @override
  Future<void> confirmarBienestar(String salidaId) =>
      llegadas.confirmarBienestar(salidaId);

  @override
  Future<SalidaOperador> marcarLlegada(String id, {String? motivoManual}) =>
      _proteger(() async {
        final salida = await fetchSalida(id);
        if (salida.enUltimaParada) {
          throw const GenericFailure('Ya llegaste a la última parada.');
        }
        await llegadas.registrar(id, motivoManual: motivoManual);
        return fetchSalida(id);
      });

  @override
  Future<SalidaOperador> finalizarRecorrido(String id) => _proteger(() async {
    await _cambiar(
      id,
      desde: EstadosSalida.enCurso,
      error: 'Este recorrido no está en curso.',
      cambios: (_) => {
        'estado': EstadosSalida.finalizada,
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
          desde: EstadosSalida.enCurso,
          error: 'Este recorrido no está en curso.',
          cambios: (_) => {
            'ubicacionActual': GeoPoint(posicion.latitud, posicion.longitud),
            'ubicacionEn': FieldValue.serverTimestamp(),
            'velocidadKmh': ?posicion.velocidadKmh,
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
      ruta = (await firestore.collection(Colecciones.rutas).doc(rutaId).get())
          .data();
      final snap = await firestore
          .collection(Colecciones.paradas)
          .where('rutaId', isEqualTo: rutaId)
          .orderBy('orden')
          .get();
      paradas = [for (final p in snap.docs) p.data()];
    }
    final reservas = await firestore
        .collection(Colecciones.reservas)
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
    } catch (e, st) {
      AppLogger.error('firestore_operator_datasource.dart: $e\n$st');
      throw const FirestoreFailure();
    }
  }

  @override
  Stream<List<Pasajero>> observarPasajeros(String salidaId) {
    final lista = ListaPasajeros(pasajeros, salidaId);
    return firestore
        .collection(Colecciones.reservas)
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
    final snap = await firestore
        .collection(Colecciones.paradas)
        .doc(paradaId)
        .get();
    return snap.data()?['nombre'] as String? ?? 'Parada';
  }

  @override
  Future<List<Reporte>> fetchMisReportes() => _proteger(() async {
    final uid = _requireUid();
    final snap = await firestore
        .collection(Colecciones.reportes)
        .where('reportadoPor', isEqualTo: uid)
        .orderBy('creadoEn', descending: true)
        .get();
    final lista = <Reporte>[];
    for (final doc in snap.docs) {
      final reporte = ReporteFirestoreMapper.desde(
        id: doc.id,
        data: doc.data(),
      );
      if (reporte != null) {
        lista.add(reporte);
      }
    }
    return lista;
  });

  @override
  Future<Reporte> enviarReporte(NuevoReporte reporte) => _proteger(() async {
    final uid = _requireUid();
    final doc = firestore.collection(Colecciones.reportes).doc();
    final salidaId = ReporteFirestoreMapper.salidaIdDesdeReferencia(
      reporte.referencia,
    );

    String? fotoUrl;
    final evidenciaLocal = reporte.evidencia;
    if (evidenciaLocal != null &&
        evidenciaLocal.isNotEmpty &&
        !evidenciaLocal.startsWith('http') &&
        await fotoDisponible(evidenciaLocal)) {
      final nombre = evidenciaLocal.split(RegExp(r'[\\/]')).last;
      final ref = storage.ref('reportes/$uid/${doc.id}/$nombre');
      await subirFoto(ref, evidenciaLocal);
      fotoUrl = await ref.getDownloadURL();
    }

    final data = <String, dynamic>{
      'reportadoPor': uid,
      'tipo': reporte.tipo,
      'descripcion': reporte.descripcion.trim(),
      'estado': 'abierto',
      'creadoEn': FieldValue.serverTimestamp(),
      'salidaId': ?salidaId,
      'fotoUrl': ?fotoUrl,
    };
    await doc.set(data);

    final leido = await doc.get();
    final map = Map<String, dynamic>.from(leido.data() ?? data);
    map['creadoEn'] ??= Timestamp.now();
    final creado = ReporteFirestoreMapper.desde(id: doc.id, data: map);
    if (creado == null) {
      throw const GenericFailure('No se pudo registrar el reporte.');
    }
    return creado;
  });

  @override
  Future<PerfilOperador> fetchPerfil() => _proteger(() async {
    final uid = _requireUid();
    final snap = await firestore
        .collection(Colecciones.usuarios)
        .doc(uid)
        .get();
    final data = snap.data();
    if (data == null) {
      throw const GenericFailure('No encontramos tu perfil de operador.');
    }

    String unidad = 'Sin unidad asignada';
    var cupo = 0;
    final salidas = await fetchSalidas();
    if (salidas.isNotEmpty) {
      final enCurso = salidas.where((s) => s.estado == EstadoSalida.enCurso);
      final preferida = enCurso.isNotEmpty ? enCurso.first : salidas.first;
      unidad = preferida.unidad;
      cupo = preferida.cupoTotal;
    }

    final contacto = data['contactoEmergencia'];
    final contactoMap = contacto is Map
        ? Map<String, dynamic>.from(contacto)
        : null;

    return PerfilOperador(
      nombre: (data['nombreCompleto'] as String?)?.trim().isNotEmpty == true
          ? (data['nombreCompleto'] as String).trim()
          : 'Operador',
      numero: uid.length >= 6 ? 'OP-${uid.substring(0, 6).toUpperCase()}' : uid,
      correo: (data['email'] as String?) ?? '',
      telefono: (data['telefono'] as String?)?.trim().isNotEmpty == true
          ? (data['telefono'] as String).trim()
          : 'No disponible',
      direccion: 'No disponible',
      unidad: unidad,
      cupoUnidad: cupo,
      contactoNombre:
          (contactoMap?['nombre'] as String?)?.trim().isNotEmpty == true
          ? (contactoMap!['nombre'] as String).trim()
          : 'No disponible',
      contactoParentesco:
          (contactoMap?['parentesco'] as String?)?.trim().isNotEmpty == true
          ? (contactoMap!['parentesco'] as String).trim()
          : '—',
      contactoTelefono:
          (contactoMap?['telefono'] as String?)?.trim().isNotEmpty == true
          ? (contactoMap!['telefono'] as String).trim()
          : 'No disponible',
      licencia: 'No disponible',
      vigenciaLicencia: DateTime(2099, 1, 1),
      documentos: const [],
      aprobado: data['estadoVerificacion'] == 'aprobada',
    );
  });
}
