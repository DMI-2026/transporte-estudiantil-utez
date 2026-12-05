import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../core/services/ubicacion_service.dart';
import '../../../core/widgets/ui_state.dart';
import '../domain/entities/bus_route.dart';
import '../domain/repositories/routes_repository.dart';

part 'routes_state.dart';

/// Mapa de rutas (#92): rutas, ruta elegida y parada más cercana.
class RoutesCubit extends Cubit<RoutesState> {
  RoutesCubit(this._repository, {this.ubicacion}) : super(const RoutesState());

  final RoutesRepository _repository;

  /// Se usa solo al tocar "Parada más cercana"; la posición no se guarda.
  final UbicacionService? ubicacion;

  Future<void> load() async {
    emit(state.copyWith(routes: const UiLoading()));
    final result = await _repository.fetchRoutes();
    if (result.failure != null) {
      emit(
        state.copyWith(
          routes: UiError(message: result.failure!.userMessage, onRetry: load),
        ),
      );
      return;
    }
    final routes = result.value ?? const <BusRoute>[];
    emit(
      state.copyWith(
        routes: routes.isEmpty
            ? const UiEmpty(message: 'Todavía no hay rutas publicadas.')
            : UiData(routes),
        seleccion: routes.isEmpty ? null : routes.first.id,
      ),
    );
  }

  void seleccionar(String rutaId) => emit(state.copyWith(seleccion: rutaId));

  Future<void> buscarParadaCercana() async {
    final r = state.routes;
    if (r is! UiData<List<BusRoute>> || state.buscandoCercana) return;
    final gps = ubicacion;
    if (gps == null) {
      _sinUbicacion('Elige tu parada de la lista.');
      return;
    }
    emit(state.copyWith(buscandoCercana: true, limpiarCercana: true));
    final permiso = await gps.solicitarPermiso();
    if (permiso != PermisoUbicacion.concedido) {
      _sinUbicacion(
        permiso == PermisoUbicacion.servicioApagado
            ? 'El GPS está apagado. Elige tu parada de la lista.'
            : 'Sin permiso de ubicación. Elige tu parada de la lista.',
      );
      return;
    }
    try {
      final posicion = await gps.posicionActual();
      final cercana = paradaMasCercana(r.value, posicion);
      if (cercana == null) {
        _sinUbicacion('Las paradas no tienen ubicación registrada.');
        return;
      }
      emit(
        state.copyWith(
          buscandoCercana: false,
          cercana: cercana,
          seleccion: cercana.ruta.id,
          mostrarLista: false,
        ),
      );
    } catch (_) {
      _sinUbicacion(
        'No pudimos obtener tu ubicación. Elige tu parada de la lista.',
      );
    }
  }

  void _sinUbicacion(String mensaje) => emit(
    state.copyWith(
      buscandoCercana: false,
      mensajeCercana: mensaje,
      mostrarLista: true,
    ),
  );
}
