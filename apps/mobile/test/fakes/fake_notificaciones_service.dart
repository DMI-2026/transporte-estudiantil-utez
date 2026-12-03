import 'package:transporte_estudiantil/src/core/services/notificaciones_service.dart';

class FakeNotificacionesService implements NotificacionesService {
  FakeNotificacionesService({
    this.permiso = PermisoNotificacion.concedido,
  });

  PermisoNotificacion permiso;
  int inicializaciones = 0;
  int solicitudesPermiso = 0;
  final List<({int id, DateTime cuando, String titulo, String cuerpo})>
  programadas = [];
  final List<int> canceladas = [];

  @override
  Future<void> inicializar() async {
    inicializaciones++;
  }

  @override
  Future<PermisoNotificacion> solicitarPermiso() async {
    solicitudesPermiso++;
    return permiso;
  }

  @override
  Future<void> programar({
    required int id,
    required DateTime cuando,
    required String titulo,
    required String cuerpo,
  }) async {
    if (!cuando.isAfter(DateTime.now())) return;
    programadas.add((id: id, cuando: cuando, titulo: titulo, cuerpo: cuerpo));
  }

  @override
  Future<void> cancelar(int id) async {
    canceladas.add(id);
    programadas.removeWhere((p) => p.id == id);
  }
}
