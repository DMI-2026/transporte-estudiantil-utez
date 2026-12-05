import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../core/services/ubicacion_service.dart';
import '../../../core/widgets/ui_state.dart';
import '../domain/entities/bus_route.dart';
import '../domain/entities/parada_ruta.dart';
import '../domain/parada_mas_cercana.dart';
import '../domain/repositories/routes_repository.dart';

part 'routes_state.dart';

class RoutesCubit extends Cubit<RoutesState> {
  RoutesCubit(this._repository) : super(const RoutesState());

  final RoutesRepository _repository;

  Future<void> load() => _load(clearAction: true);

  void selectRoute(String id) {
    emit(
      state.copyWith(
        selectedRouteId: id,
        clearParadaCercana: true,
        mostrarSeleccionManual: false,
      ),
    );
  }

  Future<void> buscarParadaMasCercana(UbicacionService ubicacion) async {
    final ruta = _rutaSeleccionada;
    if (ruta == null || ruta.paradas.isEmpty) return;

    emit(
      state.copyWith(
        buscandoParada: true,
        mostrarSeleccionManual: false,
        clearParadaCercana: true,
      ),
    );

    final permiso = await ubicacion.solicitarPermiso();
    if (permiso != PermisoUbicacion.concedido) {
      emit(
        state.copyWith(
          buscandoParada: false,
          mostrarSeleccionManual: true,
        ),
      );
      return;
    }

    try {
      final posicion = await ubicacion.posicionActual();
      final resultado = paradaMasCercana(posicion, ruta.paradas);
      emit(
        state.copyWith(
          buscandoParada: false,
          paradaCercana: resultado,
          mostrarSeleccionManual: resultado == null,
        ),
      );
    } catch (_) {
      emit(
        state.copyWith(
          buscandoParada: false,
          mostrarSeleccionManual: true,
        ),
      );
    }
  }

  void elegirParadaManual(ParadaRuta parada) {
    emit(
      state.copyWith(
        paradaCercana: (parada: parada, metros: 0),
        mostrarSeleccionManual: false,
      ),
    );
  }

  void cerrarSeleccionManual() {
    emit(state.copyWith(mostrarSeleccionManual: false));
  }

  Future<void> createDemoRoute() async {
    emit(state.copyWith(creating: true, clearAction: true));
    final result = await _repository.createDemoRoute();
    if (result.failure != null) {
      emit(
        state.copyWith(
          creating: false,
          actionMessage: result.failure!.userMessage,
          actionIsError: true,
        ),
      );
      return;
    }
    emit(
      state.copyWith(
        creating: false,
        actionMessage: 'Ruta de prueba guardada.',
        actionIsError: false,
      ),
    );
    await _load(clearAction: false);
  }

  BusRoute? get _rutaSeleccionada {
    final routes = state.routes;
    if (routes is! UiData<List<BusRoute>>) return null;
    return _rutaEn(routes.value, state.selectedRouteId);
  }

  static BusRoute? _rutaEn(List<BusRoute> routes, String? selectedId) {
    if (routes.isEmpty) return null;
    if (selectedId == null) return routes.first;
    for (final r in routes) {
      if (r.id == selectedId) return r;
    }
    return routes.first;
  }

  Future<void> _load({required bool clearAction}) async {
    final actionMessage = clearAction ? null : state.actionMessage;
    final actionIsError = clearAction ? null : state.actionIsError;
    if (clearAction || state.routes is! UiData<List<BusRoute>>) {
      emit(state.copyWith(routes: const UiLoading(), clearAction: clearAction));
    }
    final result = await _repository.fetchRoutes();
    if (result.failure != null) {
      emit(
        state.copyWith(
          routes: UiError(
            message: result.failure!.userMessage,
            onRetry: () {
              load();
            },
          ),
          actionMessage: actionMessage,
          actionIsError: actionIsError,
        ),
      );
      return;
    }
    final routes = result.value ?? const <BusRoute>[];
    final selectedId = routes.isEmpty
        ? null
        : (_rutaEn(routes, state.selectedRouteId)?.id ?? routes.first.id);
    emit(
      state.copyWith(
        routes: routes.isEmpty
            ? const UiEmpty(message: 'Todavía no hay rutas publicadas.')
            : UiData(routes),
        selectedRouteId: selectedId,
        actionMessage: actionMessage,
        actionIsError: actionIsError,
      ),
    );
  }
}