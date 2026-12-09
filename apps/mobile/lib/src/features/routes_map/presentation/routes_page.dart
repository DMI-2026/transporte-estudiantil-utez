import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';

import '../../../core/services/ubicacion_service.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/utils/formatos.dart';
import '../../../core/widgets/app_alert.dart';
import '../../../core/widgets/app_button.dart';
import '../../../core/widgets/student_bottom_nav.dart';
import '../../../core/widgets/ui_state_view.dart';
import '../domain/entities/bus_route.dart';
import '../domain/repositories/routes_repository.dart';
import 'routes_cubit.dart';

/// Dibuja el mapa de una ruta; [onParada] al tocar una parada.
typedef MapaRutaBuilder = Widget Function(
  BuildContext context,
  BusRoute ruta,
  ParadaRuta? resaltada,
  ValueChanged<ParadaRuta> onParada,
);

/// Rutas con mapa, horarios por parada y "Parada más cercana" (#92, #5).
class RoutesPage extends StatelessWidget {
  const RoutesPage({
    super.key,
    this.repository,
    this.ubicacion,
    this.mapaBuilder = mapaGoogle,
  });

  final RoutesRepository? repository;

  /// Si es null se toma del árbol (si existe).
  final UbicacionService? ubicacion;
  final MapaRutaBuilder mapaBuilder;

  @override
  Widget build(BuildContext context) {
    final repo = repository ?? context.read<RoutesRepository>();
    UbicacionService? gps = ubicacion;
    if (gps == null) {
      try {
        gps = context.read<UbicacionService>();
      } on ProviderNotFoundException {
        gps = null;
      }
    }
    return BlocProvider(
      create: (_) => RoutesCubit(repo, ubicacion: gps)..load(),
      child: _RoutesView(mapaBuilder: mapaBuilder),
    );
  }
}

class _RoutesView extends StatelessWidget {
  const _RoutesView({required this.mapaBuilder});

  final MapaRutaBuilder mapaBuilder;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Column(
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
                style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                  color: AppColors.ink,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
            Expanded(
              child: BlocBuilder<RoutesCubit, RoutesState>(
                builder: (context, state) => UiStateView<List<BusRoute>>(
                  state: state.routes,
                  emptyTitle: 'Sin rutas',
                  dataBuilder: (context, rutas) => _Contenido(
                    rutas: rutas,
                    state: state,
                    mapaBuilder: mapaBuilder,
                  ),
                ),
              ),
            ),
            const StudentBottomNav(currentIndex: 1),
          ],
        ),
      ),
    );
  }
}

class _Contenido extends StatelessWidget {
  const _Contenido({
    required this.rutas,
    required this.state,
    required this.mapaBuilder,
  });

  final List<BusRoute> rutas;
  final RoutesState state;
  final MapaRutaBuilder mapaBuilder;

  void _verHorarios(BuildContext context, BusRoute ruta, ParadaRuta parada) {
    showModalBottomSheet<void>(
      context: context,
      builder: (context) => _HorariosSheet(ruta: ruta, parada: parada),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<RoutesCubit>();
    final ruta = state.rutaSeleccionada ?? rutas.first;
    final cercana = state.cercana;
    final theme = Theme.of(context);
    return ListView(
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
      children: [
        SizedBox(
          height: 44,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            itemCount: rutas.length,
            separatorBuilder: (_, _) => const SizedBox(width: AppSpacing.sm),
            itemBuilder: (context, i) {
              final r = rutas[i];
              final activa = r.id == ruta.id;
              return ChoiceChip(
                label: Text(r.nombre),
                selected: activa,
                labelStyle: TextStyle(
                  color: activa ? AppColors.primary : AppColors.ink,
                  fontWeight: activa ? FontWeight.w600 : FontWeight.w400,
                ),
                onSelected: (_) => cubit.seleccionar(r.id),
              );
            },
          ),
        ),
        if (ruta.descripcion != null) ...[
          const SizedBox(height: AppSpacing.xs),
          Text(
            ruta.descripcion!,
            style: theme.textTheme.bodySmall?.copyWith(color: AppColors.muted),
          ),
        ],
        const SizedBox(height: AppSpacing.md),
        SizedBox(
          height: 240,
          child: ClipRRect(
            borderRadius: BorderRadius.circular(AppRadii.md),
            child: mapaBuilder(
              context,
              ruta,
              cercana?.ruta.id == ruta.id ? cercana!.parada : null,
              (p) => _verHorarios(context, ruta, p),
            ),
          ),
        ),
        const SizedBox(height: AppSpacing.md),
        AppButton(
          label: state.buscandoCercana ? 'Buscando…' : 'Parada más cercana',
          icon: Icons.near_me_outlined,
          variant: AppButtonVariant.secondary,
          expand: true,
          loading: state.buscandoCercana,
          onPressed: state.buscandoCercana ? null : cubit.buscarParadaCercana,
        ),
        if (cercana != null) ...[
          const SizedBox(height: AppSpacing.sm),
          AppAlert(
            tone: AppAlertTone.success,
            title: '${cercana.parada.nombre} (${_distancia(cercana.metros)})',
            message:
                'Ruta ${cercana.ruta.nombre}. Toca la parada para ver sus horarios.',
          ),
        ],
        if (state.mensajeCercana != null) ...[
          const SizedBox(height: AppSpacing.sm),
          AppAlert(
            tone: AppAlertTone.warning,
            title: 'Sin ubicación',
            message: state.mensajeCercana!,
          ),
        ],
        const SizedBox(height: AppSpacing.md),
        Text(
          state.mostrarLista ? 'Elige tu parada' : 'Paradas',
          style: theme.textTheme.titleMedium,
        ),
        for (final p in ruta.paradas)
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: Icon(
              Icons.place_outlined,
              color: cercana?.parada == p ? AppColors.primary : AppColors.muted,
            ),
            title: Text(p.nombre),
            subtitle: Text(_proximas(ruta, p)),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => _verHorarios(context, ruta, p),
          ),
        if (ruta.paradas.isEmpty)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: AppSpacing.md),
            child: Text('Esta ruta aún no tiene paradas.'),
          ),
        const SizedBox(height: AppSpacing.lg),
      ],
    );
  }
}

String _distancia(double metros) => metros < 1000
    ? '${metros.round()} m'
    : '${(metros / 1000).toStringAsFixed(1)} km';

String _proximas(BusRoute ruta, ParadaRuta parada) {
  final horas = ruta.horariosDe(parada).take(3).map(Formatos.hora).toList();
  return horas.isEmpty
      ? 'Sin salidas próximas'
      : 'Próximas: ${horas.join(' · ')}';
}

class _HorariosSheet extends StatelessWidget {
  const _HorariosSheet({required this.ruta, required this.parada});

  final BusRoute ruta;
  final ParadaRuta parada;

  @override
  Widget build(BuildContext context) {
    final horarios = ruta.horariosDe(parada);
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.all(AppSpacing.lg),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(parada.nombre, style: Theme.of(context).textTheme.titleLarge),
            Text(ruta.nombre),
            const SizedBox(height: AppSpacing.md),
            if (horarios.isEmpty)
              const Text('No hay salidas programadas por ahora.')
            else
              for (final h in horarios)
                Text(
                  '${Formatos.fechaCorta(h)} · ${Formatos.hora(h)} (aprox.)',
                ),
          ],
        ),
      ),
    );
  }
}

/// Mapa de la ruta con OpenStreetMap (flutter_map): igual en teléfono y web,
/// sin llave de API.
Widget mapaGoogle(
  BuildContext context,
  BusRoute ruta,
  ParadaRuta? resaltada,
  ValueChanged<ParadaRuta> onParada,
) {
  final linea = ruta.linea;
  if (linea.isEmpty) {
    return const ColoredBox(
      color: AppColors.surface,
      child: Center(
        child: Padding(
          padding: EdgeInsets.all(AppSpacing.md),
          child: Text(
            'Esta ruta aún no tiene ubicaciones para el mapa.',
            textAlign: TextAlign.center,
          ),
        ),
      ),
    );
  }
  final puntos = [for (final p in linea) LatLng(p.latitud, p.longitud)];
  return FlutterMap(
    key: ValueKey(ruta.id),
    options: MapOptions(
      initialCameraFit: puntos.length > 1
          ? CameraFit.coordinates(
              coordinates: puntos,
              padding: const EdgeInsets.all(32),
            )
          : null,
      initialCenter: puntos[puntos.length ~/ 2],
      initialZoom: 13,
    ),
    children: [
      TileLayer(
        urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        userAgentPackageName: 'mx.edu.utez.transporte_estudiantil',
      ),
      PolylineLayer(
        polylines: [
          Polyline(points: puntos, color: AppColors.primary, strokeWidth: 4),
        ],
      ),
      MarkerLayer(
        markers: [
          for (final p in ruta.paradas)
            if (p.ubicacion != null)
              Marker(
                point: LatLng(p.ubicacion!.latitud, p.ubicacion!.longitud),
                width: 40,
                height: 40,
                child: GestureDetector(
                  onTap: () => onParada(p),
                  child: Icon(
                    Icons.location_on,
                    size: 36,
                    color: p == resaltada ? Colors.green : Colors.red,
                  ),
                ),
              ),
        ],
      ),
    ],
  );
}
