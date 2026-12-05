part of 'routes_cubit.dart';

class RoutesState extends Equatable {
  const RoutesState({
    this.routes = const UiLoading(),
    this.seleccion,
    this.buscandoCercana = false,
    this.cercana,
    this.mensajeCercana,
    this.mostrarLista = false,
  });

  final UiState<List<BusRoute>> routes;

  /// Id de la ruta que se ve en el mapa.
  final String? seleccion;
  final bool buscandoCercana;
  final ParadaCercana? cercana;

  /// Por qué no se pudo usar la ubicación (permiso, GPS apagado).
  final String? mensajeCercana;

  /// Sin ubicación: se ofrece elegir la parada de una lista.
  final bool mostrarLista;

  BusRoute? get rutaSeleccionada {
    final r = routes;
    if (r is! UiData<List<BusRoute>>) return null;
    for (final ruta in r.value) {
      if (ruta.id == seleccion) return ruta;
    }
    return r.value.isEmpty ? null : r.value.first;
  }

  RoutesState copyWith({
    UiState<List<BusRoute>>? routes,
    String? seleccion,
    bool? buscandoCercana,
    ParadaCercana? cercana,
    String? mensajeCercana,
    bool? mostrarLista,
    bool limpiarCercana = false,
  }) {
    return RoutesState(
      routes: routes ?? this.routes,
      seleccion: seleccion ?? this.seleccion,
      buscandoCercana: buscandoCercana ?? this.buscandoCercana,
      cercana: limpiarCercana ? null : cercana ?? this.cercana,
      mensajeCercana: limpiarCercana
          ? null
          : mensajeCercana ?? this.mensajeCercana,
      mostrarLista: mostrarLista ?? this.mostrarLista,
    );
  }

  @override
  List<Object?> get props => [
    routes,
    seleccion,
    buscandoCercana,
    cercana,
    mensajeCercana,
    mostrarLista,
  ];
}
