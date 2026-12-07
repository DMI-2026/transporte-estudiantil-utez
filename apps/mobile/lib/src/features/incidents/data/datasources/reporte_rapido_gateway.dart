import 'package:cloud_firestore/cloud_firestore.dart';

import '../../../../core/errors/app_failure.dart';
import '../../../../core/services/ubicacion_service.dart';
import '../../../auth/data/datasources/firestore_failures.dart';
import '../../domain/entities/tipo_reporte_viaje.dart';
import '../../../../core/firestore/constantes.dart';

/// Crea un reporte con la salida, la hora y la ubicación (#119).
abstract interface class ReporteRapidoGateway {
  Future<void> reportar({
    required String salidaId,
    required TipoReporteViaje tipo,
    Coordenada? ubicacion,
  });
}

class DemoReporteRapidoGateway implements ReporteRapidoGateway {
  const DemoReporteRapidoGateway();

  @override
  Future<void> reportar({
    required String salidaId,
    required TipoReporteViaje tipo,
    Coordenada? ubicacion,
  }) async {}
}

class FirestoreReporteRapidoGateway implements ReporteRapidoGateway {
  FirestoreReporteRapidoGateway({
    required this.firestore,
    required this.currentUid,
  });

  final FirebaseFirestore firestore;
  final String? Function() currentUid;

  @override
  Future<void> reportar({
    required String salidaId,
    required TipoReporteViaje tipo,
    Coordenada? ubicacion,
  }) async {
    final uid = currentUid();
    if (uid == null) throw const GenericFailure('Inicia sesión para reportar.');
    try {
      await firestore.collection(Colecciones.reportes).add({
        'reportadoPor': uid,
        'salidaId': salidaId,
        'tipo': tipo.id,
        'descripcion': '${tipo.etiqueta} reportado durante el viaje.',
        'estado': 'abierto',
        'creadoEn': FieldValue.serverTimestamp(),
        if (ubicacion != null)
          'ubicacion': GeoPoint(ubicacion.latitud, ubicacion.longitud),
      });
    } on FirebaseException catch (e) {
      throw firestoreFailureDesde(e.code);
    }
  }
}
