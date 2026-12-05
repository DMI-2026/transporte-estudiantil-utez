part of 'routes_cubit.dart';

class RoutesState extends Equatable {
  const RoutesState({
    this.routes = const UiLoading(),
    this.creating = false,
    this.actionMessage,
    this.actionIsError,
    this.selectedRouteId,
    this.paradaCercana,
    this.mostrarSeleccionManual = false,
    this.buscandoParada = false,
  });

  final UiState<List<BusRoute>> routes;
  final bool creating;
  final String? actionMessage;
  final bool? actionIsError;
  final String? selectedRouteId;
  final ResultadoParadaCercana? paradaCercana;
  final bool mostrarSeleccionManual;
  final bool buscandoParada;

  RoutesState copyWith({
    UiState<List<BusRoute>>? routes,
    bool? creating,
    String? actionMessage,
    bool? actionIsError,
    String? selectedRouteId,
    ResultadoParadaCercana? paradaCercana,
    bool? mostrarSeleccionManual,
    bool? buscandoParada,
    bool clearAction = false,
    bool clearParadaCercana = false,
  }) {
    return RoutesState(
      routes: routes ?? this.routes,
      creating: creating ?? this.creating,
      actionMessage: clearAction ? null : actionMessage ?? this.actionMessage,
      actionIsError: clearAction ? null : actionIsError ?? this.actionIsError,
      selectedRouteId: selectedRouteId ?? this.selectedRouteId,
      paradaCercana: clearParadaCercana ? null : paradaCercana ?? this.paradaCercana,
      mostrarSeleccionManual:
          mostrarSeleccionManual ?? this.mostrarSeleccionManual,
      buscandoParada: buscandoParada ?? this.buscandoParada,
    );
  }

  @override
  List<Object?> get props => [
    routes,
    creating,
    actionMessage,
    actionIsError,
    selectedRouteId,
    paradaCercana,
    mostrarSeleccionManual,
    buscandoParada,
  ];
}