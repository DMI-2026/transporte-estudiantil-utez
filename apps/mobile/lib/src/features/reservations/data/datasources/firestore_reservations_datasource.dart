import 'package:cloud_firestore/cloud_firestore.dart';

import '../../../../core/errors/app_failure.dart';
import '../../../../core/firestore/constantes.dart';
import '../../../../core/logging/app_logger.dart';
import '../../../auth/data/datasources/firestore_failures.dart';
import '../../domain/entities/regla_tarifa.dart';
import '../../domain/entities/reserva.dart';
import '../../domain/entities/salida.dart';
import '../models/reserva_firestore_mapper.dart';
import 'reservations_datasource.dart';

/// Fuente Firestore de reservas del estudiante.
///
/// Cupo atómico con transacción (crear/cancelar). El pago aprobado y el QR
/// siguen siendo responsabilidad de Cloud Functions (D-05, D-06).
class FirestoreReservationsDataSource implements ReservationsDataSource {
  FirestoreReservationsDataSource({
    required this.firestore,
    required this.currentUid,
  });

  final FirebaseFirestore firestore;

  /// Uid de la sesión activa. Si es null, no hay usuario autenticado.
  final String? Function() currentUid;

  CollectionReference<Map<String, dynamic>> get _salidas =>
      firestore.collection(Colecciones.salidas);

  CollectionReference<Map<String, dynamic>> get _reservas =>
      firestore.collection(Colecciones.reservas);

  CollectionReference<Map<String, dynamic>> get _rutas =>
      firestore.collection(Colecciones.rutas);

  CollectionReference<Map<String, dynamic>> get _paradas =>
      firestore.collection(Colecciones.paradas);

  CollectionReference<Map<String, dynamic>> get _pagos =>
      firestore.collection(Colecciones.pagos);

  String _requireUid() {
    final uid = currentUid();
    if (uid == null || uid.isEmpty) {
      throw const GenericFailure('Debes iniciar sesión para continuar.');
    }
    return uid;
  }

  @override
  Future<List<Salida>> fetchSalidas() async {
    try {
      final snap = await _salidas
          .where('estado', isEqualTo: EstadosSalida.programada)
          .orderBy('fechaHoraSalida')
          .get();
      final hidratadas = await Future.wait([
        for (final doc in snap.docs) _hidratarSalida(doc.id, doc.data()),
      ]);
      return [for (final salida in hidratadas) ?salida];
    } on FirebaseException catch (e) {
      throw firestoreFailureDesde(e.code);
    } on AppFailure {
      rethrow;
    } catch (e, st) {
      AppLogger.error('firestore_reservations_datasource.dart: $e\n$st');
      throw const FirestoreFailure();
    }
  }

  @override
  Future<List<Reserva>> fetchMisReservas() async {
    try {
      final uid = _requireUid();
      final snap = await _reservas
          .where('estudianteId', isEqualTo: uid)
          .orderBy('creadaEn', descending: true)
          .get();
      final hidratadas = await Future.wait([
        for (final doc in snap.docs) _hidratarReserva(doc.id, doc.data()),
      ]);
      return [for (final reserva in hidratadas) ?reserva];
    } on FirebaseException catch (e) {
      throw firestoreFailureDesde(e.code);
    } on AppFailure {
      rethrow;
    } catch (e, st) {
      AppLogger.error('firestore_reservations_datasource.dart: $e\n$st');
      throw const FirestoreFailure();
    }
  }

  @override
  Future<Reserva> fetchReserva(String folio) async {
    try {
      final uid = _requireUid();
      final snap = await _reservas.doc(folio).get();
      final data = snap.data();
      if (!snap.exists || data == null) {
        throw const GenericFailure('No encontramos esa reserva.');
      }
      if (data['estudianteId'] != uid) {
        throw const GenericFailure('No encontramos esa reserva.');
      }
      final reserva = await _hidratarReserva(snap.id, data);
      if (reserva == null) {
        throw const GenericFailure('No encontramos esa reserva.');
      }
      return reserva;
    } on FirebaseException catch (e) {
      throw firestoreFailureDesde(e.code);
    } on AppFailure {
      rethrow;
    } catch (e, st) {
      AppLogger.error('firestore_reservations_datasource.dart: $e\n$st');
      throw const FirestoreFailure();
    }
  }

  @override
  Future<Reserva> reservar({
    required String salidaId,
    required String parada,
  }) async {
    try {
      final uid = _requireUid();
      final reservaId = '${salidaId}_$uid';
      final salidaRef = _salidas.doc(salidaId);
      final reservaRef = _reservas.doc(reservaId);

      // Lecturas auxiliares fuera de la transacción (ruta/paradas).
      final salidaPrevia = await salidaRef.get();
      final salidaPreviaData = salidaPrevia.data();
      if (!salidaPrevia.exists || salidaPreviaData == null) {
        throw const GenericFailure('No encontramos esa salida.');
      }
      final rutaId = salidaPreviaData['rutaId'];
      if (rutaId is! String || rutaId.isEmpty) {
        throw const GenericFailure('No encontramos esa salida.');
      }
      final paradaId = await _resolverParadaId(
        rutaId: rutaId,
        nombreParada: parada,
      );

      await firestore.runTransaction((tx) async {
        final salidaSnap = await tx.get(salidaRef);
        final salidaData = salidaSnap.data();
        if (!salidaSnap.exists || salidaData == null) {
          throw const GenericFailure('No encontramos esa salida.');
        }
        if (salidaData['estado'] != EstadosSalida.programada) {
          throw const GenericFailure('Esta salida ya no admite reservas.');
        }
        final disponibles = salidaData['asientosDisponibles'];
        if (disponibles is! num || disponibles.toInt() <= 0) {
          throw const GenericFailure(
            'Ya no hay lugares en esta salida. Elige otra.',
          );
        }

        final existente = await tx.get(reservaRef);
        if (existente.exists) {
          final estado = existente.data()?['estado'];
          if (estado == 'pendientePago' || estado == 'reservada') {
            throw const GenericFailure('Ya tienes una reserva en esta salida.');
          }
        }

        // Siempre pendiente de pago: solo el webhook de Mercado Pago la
        // confirma (las reglas rechazan crearla como `reservada`).
        tx.set(reservaRef, {
          'salidaId': salidaId,
          'estudianteId': uid,
          'paradaId': paradaId,
          'estado': 'pendientePago',
          'creadaEn': FieldValue.serverTimestamp(),
          'actualizadoEn': FieldValue.serverTimestamp(),
        });
        tx.update(salidaRef, {
          'asientosDisponibles': disponibles.toInt() - 1,
          'actualizadoEn': FieldValue.serverTimestamp(),
        });
      });

      return await fetchReserva(reservaId);
    } on FirebaseException catch (e) {
      throw firestoreFailureDesde(e.code);
    } on AppFailure {
      rethrow;
    } catch (e, st) {
      AppLogger.error('firestore_reservations_datasource.dart: $e\n$st');
      throw const FirestoreFailure();
    }
  }

  @override
  Future<Reserva> cancelar({
    required String folio,
    required String motivo,
  }) async {
    try {
      final uid = _requireUid();
      final reservaRef = _reservas.doc(folio);

      await firestore.runTransaction((tx) async {
        final reservaSnap = await tx.get(reservaRef);
        final data = reservaSnap.data();
        if (!reservaSnap.exists || data == null) {
          throw const GenericFailure('No encontramos esa reserva.');
        }
        if (data['estudianteId'] != uid) {
          throw const GenericFailure('No encontramos esa reserva.');
        }
        final estado = data['estado'];
        if (estado != 'pendientePago' && estado != 'reservada') {
          throw const GenericFailure('Esta reserva ya no se puede cancelar.');
        }
        final salidaId = data['salidaId'];
        if (salidaId is! String || salidaId.isEmpty) {
          throw const GenericFailure('No encontramos esa reserva.');
        }

        final salidaRef = _salidas.doc(salidaId);
        final salidaSnap = await tx.get(salidaRef);
        final salidaData = salidaSnap.data();
        final disponibles = salidaData?['asientosDisponibles'];

        tx.update(reservaRef, {
          'estado': 'cancelada',
          'motivoCancelacion': motivo.trim(),
          'actualizadoEn': FieldValue.serverTimestamp(),
        });
        if (salidaSnap.exists && disponibles is num) {
          tx.update(salidaRef, {
            'asientosDisponibles': disponibles.toInt() + 1,
            'actualizadoEn': FieldValue.serverTimestamp(),
          });
        }
      });

      return await fetchReserva(folio);
    } on FirebaseException catch (e) {
      throw firestoreFailureDesde(e.code);
    } on AppFailure {
      rethrow;
    } catch (e, st) {
      AppLogger.error('firestore_reservations_datasource.dart: $e\n$st');
      throw const FirestoreFailure();
    }
  }

  Future<Salida?> _hidratarSalida(String id, Map<String, dynamic> data) async {
    final rutaId = data['rutaId'];
    Map<String, dynamic>? ruta;
    var paradasDocs = <({String id, Map<String, dynamic> data})>[];
    if (rutaId is String && rutaId.isNotEmpty) {
      final datos = await _rutaConParadas(rutaId);
      ruta = datos.ruta;
      paradasDocs = datos.paradas;
    }

    // Un estudiante no puede leer el perfil del operador (reglas): su nombre
    // viaja en la propia salida, que lo guarda el panel al crearla.
    final nombre = data['operadorNombre'];
    final String? nombreOperador = nombre is String ? nombre : null;

    return ReservaFirestoreMapper.salidaDesde(
      id: id,
      data: data,
      ruta: ruta,
      paradas: paradasDocs,
      nombreOperador: nombreOperador,
      regla: await _reglaTarifa(),
    );
  }

  // Rutas y paradas se leen una vez por minuto: decenas de reservas comparten
  // las mismas pocas rutas y antes cada una las pedía de nuevo.
  final _cacheRutas =
      <
        String,
        ({
          DateTime en,
          Future<
            ({
              Map<String, dynamic>? ruta,
              List<({String id, Map<String, dynamic> data})> paradas,
            })
          >
          datos,
        })
      >{};

  Future<
    ({
      Map<String, dynamic>? ruta,
      List<({String id, Map<String, dynamic> data})> paradas,
    })
  >
  _rutaConParadas(String rutaId) {
    final guardada = _cacheRutas[rutaId];
    if (guardada != null &&
        DateTime.now().difference(guardada.en).inMinutes < 1) {
      return guardada.datos;
    }
    final futuro = () async {
      final resultados = await Future.wait([
        _rutas.doc(rutaId).get(),
        _paradas.where('rutaId', isEqualTo: rutaId).orderBy('orden').get(),
      ]);
      final rutaSnap = resultados[0] as DocumentSnapshot<Map<String, dynamic>>;
      final paradasSnap = resultados[1] as QuerySnapshot<Map<String, dynamic>>;
      return (
        ruta: rutaSnap.data(),
        paradas: [for (final p in paradasSnap.docs) (id: p.id, data: p.data())],
      );
    }();
    _cacheRutas[rutaId] = (en: DateTime.now(), datos: futuro);
    futuro.catchError((Object _) {
      _cacheRutas.remove(rutaId);
      return (
        ruta: null,
        paradas: <({String id, Map<String, dynamic> data})>[],
      );
    });
    return futuro;
  }

  ReglaTarifa? _regla;
  DateTime? _reglaLeidaEn;

  /// `config/tarifas`, leída como mucho una vez por minuto.
  Future<ReglaTarifa?> _reglaTarifa() async {
    final leida = _reglaLeidaEn;
    if (leida != null && DateTime.now().difference(leida).inMinutes < 1) {
      return _regla;
    }
    try {
      final snap = await firestore
          .collection(Colecciones.config)
          .doc('tarifas')
          .get();
      _regla = ReglaTarifa.desde(snap.data());
    } on FirebaseException {
      _regla = null;
    }
    _reglaLeidaEn = DateTime.now();
    return _regla;
  }

  Future<Reserva?> _hidratarReserva(
    String id,
    Map<String, dynamic> data,
  ) async {
    final salidaId = data['salidaId'];
    if (salidaId is! String || salidaId.isEmpty) {
      return null;
    }
    final salidaSnap = await _salidas.doc(salidaId).get();
    final salidaData = salidaSnap.data();
    if (!salidaSnap.exists || salidaData == null) {
      return null;
    }
    final salida = await _hidratarSalida(salidaId, salidaData);
    if (salida == null) {
      return null;
    }

    final paradaId = data['paradaId'];
    Parada parada = salida.paradas.first;
    if (paradaId is String && paradaId.isNotEmpty) {
      // La parada viene en la lista cacheada de su ruta: sin otra lectura.
      final rutaId = salidaData['rutaId'];
      final docs = rutaId is String && rutaId.isNotEmpty
          ? (await _rutaConParadas(rutaId)).paradas
          : const <({String id, Map<String, dynamic> data})>[];
      final nombre = docs
          .where((d) => d.id == paradaId)
          .map((d) => d.data['nombre'])
          .firstOrNull;
      if (nombre is String && nombre.trim().isNotEmpty) {
        parada = salida.paradas.firstWhere(
          (p) => p.nombre == nombre.trim(),
          orElse: () => Parada(nombre: nombre.trim(), hora: salida.horaSalida),
        );
      }
    }

    // Las reglas solo dejan consultar pagos si se filtra por el estudiante.
    final pagoSnap = await _pagos
        .where('reservaId', isEqualTo: id)
        .where('estudianteId', isEqualTo: data['estudianteId'])
        .limit(1)
        .get();
    final pagoData = pagoSnap.docs.isEmpty ? null : pagoSnap.docs.first.data();

    return ReservaFirestoreMapper.reservaDesde(
      id: id,
      data: data,
      salida: salida,
      parada: parada,
      pago: ReservaFirestoreMapper.pagoDesde(
        pagoData,
        fallbackMonto: salida.precio,
      ),
    );
  }

  Future<String> _resolverParadaId({
    required String rutaId,
    required String nombreParada,
  }) async {
    final snap = await _paradas.where('rutaId', isEqualTo: rutaId).get();
    for (final doc in snap.docs) {
      final nombre = doc.data()['nombre'];
      if (nombre is String &&
          nombre.trim().toLowerCase() == nombreParada.trim().toLowerCase()) {
        return doc.id;
      }
    }
    if (snap.docs.isNotEmpty) {
      return snap.docs.first.id;
    }
    throw const GenericFailure('No encontramos esa parada.');
  }
}
