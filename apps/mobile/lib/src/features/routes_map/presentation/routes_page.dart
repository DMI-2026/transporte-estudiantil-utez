import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';

import '../../../core/services/ubicacion_service.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/app_alert.dart';
import '../../../core/widgets/student_bottom_nav.dart';
import '../../../core/widgets/ui_state.dart';
import '../../../core/widgets/ui_state_view.dart';
import '../domain/entities/bus_route.dart';
import '../domain/entities/parada_ruta.dart';
import '../domain/parada_mas_cercana.dart';
import '../domain/repositories/routes_repository.dart';
import 'routes_cubit.dart';

class RoutesPage extends StatelessWidget {
  const RoutesPage({super.key, this.repository, this.ubicacion});

  final RoutesRepository? repository;
  final UbicacionService? ubicacion;

  @override
  Widget build(BuildContext context) {
    final repo = repository ?? context.read<RoutesRepository>();
    return BlocProvider(
      create: (_) => RoutesCubit(repo)..load(),
      child: _RoutesView(ubicacion: ubicacion),
    );
  }
}

class _RoutesView extends StatelessWidget {
  const _RoutesView({this.ubicacion});

  final UbicacionService? ubicacion;

  @override
  Widget build(BuildContext context) {
    return BlocListener<RoutesCubit, RoutesState>(
      listenWhen: (prev, next) =>
          !prev.mostrarSeleccionManual && next.mostrarSeleccionManual,
      listener: (context, state) {
        final ruta = _rutaSeleccionada(state);
        if (ruta == null) return;
        _mostrarListaParadas(context, ruta.paradas);
      },
      child: Scaffold(
        body: SafeArea(
          child: BlocBuilder<RoutesCubit, RoutesState>(
            builder: (context, state) {
              return Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(
                      AppSpacing.lg,
                      AppSpacing.lg,
                      AppSpacing.lg,
                      AppSpacing.sm,
                    ),
                    child: Text(
                      'Rutas',
                      style:
                          Theme.of(context).textTheme.headlineSmall?.copyWith(
                        color: AppColors.ink,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  if (state.actionMessage != null)
                    Padding(
                      padding: const EdgeInsets.symmetric(
                        horizontal: AppSpacing.lg,
                      ),
                      child: AppAlert(
                        tone: state.actionIsError == true
                            ? AppAlertTone.danger
                            : AppAlertTone.success,
                        title: state.actionIsError == true
                            ? 'No se guardó la ruta'
                            : 'Ruta guardada',
                        message: state.actionMessage!,
                      ),
                    ),
                  if (state.paradaCercana case final cercana?)
                    Padding(
                      padding: const EdgeInsets.fromLTRB(
                        AppSpacing.lg,
                        AppSpacing.sm,
                        AppSpacing.lg,
                        0,
                      ),
                      child: AppAlert(
                        tone: AppAlertTone.info,
                        title: 'Parada más cercana',
                        message: cercana.metros > 0
                            ? '${cercana.parada.nombre} (${distanciaLegible(cercana.metros)})'
                            : cercana.parada.nombre,
                      ),
                    ),
                  Expanded(
                    child: UiStateView<List<BusRoute>>(
                      state: state.routes,
                      emptyTitle: 'Sin rutas',
                      dataBuilder: (context, routes) {
                        final ruta = _rutaSeleccionada(state, routes);
                        return Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            if (routes.length > 1)
                              SizedBox(
                                height: 44,
                                child: ListView.separated(
                                  scrollDirection: Axis.horizontal,
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: AppSpacing.lg,
                                  ),
                                  itemCount: routes.length,
                                  separatorBuilder: (_, _) =>
                                      const SizedBox(width: AppSpacing.sm),
                                  itemBuilder: (context, index) {
                                    final item = routes[index];
                                    final selected =
                                        item.id == ruta?.id;
                                    return ChoiceChip(
                                      label: Text(item.nombre),
                                      selected: selected,
                                      onSelected: (_) => context
                                          .read<RoutesCubit>()
                                          .selectRoute(item.id),
                                    );
                                  },
                                ),
                              ),
                            if (ruta != null) ...[
                              if (routes.length == 1)
                                Padding(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: AppSpacing.lg,
                                  ),
                                  child: Align(
                                    alignment: Alignment.centerLeft,
                                    child: Text(
                                      ruta.nombre,
                                      style: Theme.of(context)
                                          .textTheme
                                          .titleMedium
                                          ?.copyWith(
                                            color: AppColors.ink,
                                            fontWeight: FontWeight.w600,
                                          ),
                                    ),
                                  ),
                                ),
                              const SizedBox(height: AppSpacing.sm),
                              Expanded(
                                child: Padding(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: AppSpacing.lg,
                                  ),
                                  child: ClipRRect(
                                    borderRadius:
                                        BorderRadius.circular(AppRadii.md),
                                    child: _MapaRuta(
                                      ruta: ruta,
                                      paradaDestacada:
                                          state.paradaCercana?.parada,
                                      onParadaTap: (parada) =>
                                          _mostrarHorariosParada(
                                        context,
                                        parada,
                                      ),
                                    ),
                                  ),
                                ),
                              ),
                              if (ruta.descripcion != null)
                                Padding(
                                  padding: const EdgeInsets.fromLTRB(
                                    AppSpacing.lg,
                                    AppSpacing.sm,
                                    AppSpacing.lg,
                                    0,
                                  ),
                                  child: Text(
                                    ruta.descripcion!,
                                    style: Theme.of(context)
                                        .textTheme
                                        .bodyMedium
                                        ?.copyWith(color: AppColors.muted),
                                  ),
                                ),
                            ],
                          ],
                        );
                      },
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(
                      AppSpacing.lg,
                      AppSpacing.sm,
                      AppSpacing.lg,
                      0,
                    ),
                    child: FilledButton.tonal(
                      onPressed: state.buscandoParada
                          ? null
                          : () => _buscarCercana(context),
                      child: Text(
                        state.buscandoParada
                            ? 'Buscando parada…'
                            : 'Parada más cercana',
                      ),
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.all(AppSpacing.lg),
                    child: FilledButton(
                      onPressed: state.creating
                          ? null
                          : () => context.read<RoutesCubit>().createDemoRoute(),
                      child: Text(
                        state.creating ? 'Guardando…' : 'Agregar ruta de prueba',
                      ),
                    ),
                  ),
                  const StudentBottomNav(currentIndex: 1),
                ],
              );
            },
          ),
        ),
      ),
    );
  }

  void _buscarCercana(BuildContext context) {
    final gps = ubicacion ?? context.read<UbicacionService>();
    context.read<RoutesCubit>().buscarParadaMasCercana(gps);
  }

  static BusRoute? _rutaSeleccionada(
    RoutesState state, [
    List<BusRoute>? routes,
  ]) {
    final lista = routes ??
        switch (state.routes) {
          UiData<List<BusRoute>>(:final value) => value,
          _ => null,
        };
    if (lista == null || lista.isEmpty) return null;
    final id = state.selectedRouteId;
    if (id != null) {
      for (final r in lista) {
        if (r.id == id) return r;
      }
    }
    return lista.first;
  }
}

class _MapaRuta extends StatelessWidget {
  const _MapaRuta({
    required this.ruta,
    required this.onParadaTap,
    this.paradaDestacada,
  });

  final BusRoute ruta;
  final ParadaRuta? paradaDestacada;
  final void Function(ParadaRuta parada) onParadaTap;

  @override
  Widget build(BuildContext context) {
    final center = _centroMapa(ruta);
    if (center == null) {
      return const ColoredBox(
        color: AppColors.surface,
        child: Center(child: Text('Sin datos de mapa para esta ruta')),
      );
    }

    final destacada = paradaDestacada?.nombre;
    final markers = <Marker>{
      for (final parada in ruta.paradas)
        if (parada.tieneCoordenadas)
          Marker(
            markerId: MarkerId(parada.nombre),
            position: LatLng(parada.latitud!, parada.longitud!),
            icon: parada.nombre == destacada
                ? BitmapDescriptor.defaultMarkerWithHue(
                    BitmapDescriptor.hueAzure,
                  )
                : BitmapDescriptor.defaultMarker,
            onTap: () => onParadaTap(parada),
          ),
    };

    final polyline = ruta.polyline.isEmpty
        ? null
        : Polyline(
            polylineId: const PolylineId('ruta'),
            color: AppColors.primary,
            width: 4,
            points: [
              for (final p in ruta.polyline) LatLng(p.latitud, p.longitud),
            ],
          );

    return GoogleMap(
      initialCameraPosition: CameraPosition(
        target: LatLng(center.latitud, center.longitud),
        zoom: 12.5,
      ),
      markers: markers,
      polylines: {?polyline},
      myLocationButtonEnabled: false,
      zoomControlsEnabled: false,
      liteModeEnabled: true,
    );
  }

  static Coordenada? _centroMapa(BusRoute ruta) {
    if (ruta.polyline.isNotEmpty) return ruta.polyline.first;
    for (final p in ruta.paradas) {
      if (p.tieneCoordenadas) {
        return Coordenada(latitud: p.latitud!, longitud: p.longitud!);
      }
    }
    return null;
  }
}

void _mostrarHorariosParada(BuildContext context, ParadaRuta parada) {
  showModalBottomSheet<void>(
    context: context,
    showDragHandle: true,
    builder: (ctx) {
      final theme = Theme.of(ctx);
      return Padding(
        padding: const EdgeInsets.fromLTRB(
          AppSpacing.lg,
          0,
          AppSpacing.lg,
          AppSpacing.lg,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              parada.nombre,
              style: theme.textTheme.titleLarge?.copyWith(
                color: AppColors.ink,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: AppSpacing.sm),
            Text(
              'Horarios',
              style: theme.textTheme.titleSmall?.copyWith(
                color: AppColors.muted,
              ),
            ),
            const SizedBox(height: AppSpacing.xs),
            if (parada.horarios.isEmpty)
              Text(
                'Todavía no hay salidas publicadas para esta parada.',
                style: theme.textTheme.bodyMedium,
              )
            else
              for (final h in parada.horarios)
                Padding(
                  padding: const EdgeInsets.only(bottom: AppSpacing.xs),
                  child: Text(h, style: theme.textTheme.bodyLarge),
                ),
          ],
        ),
      );
    },
  );
}

void _mostrarListaParadas(BuildContext context, List<ParadaRuta> paradas) {
  showModalBottomSheet<void>(
    context: context,
    showDragHandle: true,
    builder: (ctx) {
      return SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Padding(
              padding: EdgeInsets.all(AppSpacing.lg),
              child: Text(
                'Elige tu parada',
                style: TextStyle(fontWeight: FontWeight.w700),
              ),
            ),
            for (final parada in paradas)
              ListTile(
                title: Text(parada.nombre),
                onTap: () {
                  Navigator.of(ctx).pop();
                  context.read<RoutesCubit>().elegirParadaManual(parada);
                },
              ),
            TextButton(
              onPressed: () {
                Navigator.of(ctx).pop();
                context.read<RoutesCubit>().cerrarSeleccionManual();
              },
              child: const Text('Cancelar'),
            ),
          ],
        ),
      );
    },
  );
}