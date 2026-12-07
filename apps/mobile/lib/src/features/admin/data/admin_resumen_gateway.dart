import 'package:cloud_firestore/cloud_firestore.dart';

import '../../../core/errors/app_failure.dart';
import '../../../core/firestore/constantes.dart';
import '../../auth/data/datasources/firestore_failures.dart';
import '../domain/resumen_admin.dart';

abstract interface class AdminResumenGateway {
  Future<ResumenAdmin> resumen();
}

class DemoAdminResumenGateway implements AdminResumenGateway {
  const DemoAdminResumenGateway();

  @override
  Future<ResumenAdmin> resumen() async => const ResumenAdmin(
    verificacionesPendientes: 2,
    alertasAbiertas: 0,
    casosAbiertos: 1,
    salidasHoy: 4,
  );
}

/// Cuenta con agregaciones `count()` de Firestore (no descarga documentos).
class FirestoreAdminResumenGateway implements AdminResumenGateway {
  FirestoreAdminResumenGateway(this.firestore, {DateTime Function()? ahora})
    : ahora = ahora ?? DateTime.now;

  final FirebaseFirestore firestore;
  final DateTime Function() ahora;

  Future<int> _contar(Query<Map<String, dynamic>> q) async =>
      (await q.count().get()).count ?? 0;

  @override
  Future<ResumenAdmin> resumen() async {
    try {
      final hoy = ahora();
      final inicio = DateTime(hoy.year, hoy.month, hoy.day);
      final fin = inicio.add(const Duration(days: 1));
      final resultados = await Future.wait([
        _contar(
          firestore
              .collection(Colecciones.usuarios)
              .where('estadoVerificacion', isEqualTo: 'pendiente'),
        ),
        _contar(
          firestore
              .collection(Colecciones.alertas)
              .where('estado', isEqualTo: 'abierta'),
        ),
        _contar(
          firestore
              .collection(Colecciones.casos)
              .where('estado', whereIn: ['abierto', 'enAtencion']),
        ),
        _contar(
          firestore
              .collection(Colecciones.salidas)
              .where(
                'fechaHoraSalida',
                isGreaterThanOrEqualTo: Timestamp.fromDate(inicio),
              )
              .where('fechaHoraSalida', isLessThan: Timestamp.fromDate(fin)),
        ),
      ]);
      return ResumenAdmin(
        verificacionesPendientes: resultados[0],
        alertasAbiertas: resultados[1],
        casosAbiertos: resultados[2],
        salidasHoy: resultados[3],
      );
    } on FirebaseException catch (e) {
      throw firestoreFailureDesde(e.code);
    } on AppFailure {
      rethrow;
    } catch (_) {
      throw const FirestoreFailure();
    }
  }
}
