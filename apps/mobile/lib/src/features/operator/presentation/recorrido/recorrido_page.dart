import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../core/services/impacto_service.dart';
import '../../../../core/services/ubicacion_service.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/app_alert.dart';
import '../../../../core/widgets/app_button.dart';
import '../../../../core/widgets/app_card.dart';
import '../../../../core/widgets/compartir_viaje_button.dart';
import '../../../../core/widgets/panico_button.dart';
import '../../../../core/widgets/app_status_chip.dart';
import '../../../../core/widgets/operator_bottom_nav.dart';
import '../../../../core/widgets/ui_state.dart';
import '../../../../core/widgets/ui_state_view.dart';
import '../../domain/entities/salida_operador.dart';
import '../../domain/repositories/operator_repository.dart';
import '../../../incidents/presentation/reporte_rapido/reporte_rapido_bar.dart';
import '../widgets/operador_widgets.dart';
import 'deteccion_impacto_cubit.dart';
import 'recorrido_cubit.dart';
import 'transmision_ubicacion_cubit.dart';
import 'transmision_ubicacion_view.dart';

/// Pantalla 05 · Recorrido en curso. Comparte la ubicación mientras está
/// en curso.
class RecorridoPage extends StatelessWidget {
  const RecorridoPage({
    super.key,
    required this.salidaId,
    this.repository,
    this.ubicacion,
    this.impacto,
  });

  final String salidaId;
  final OperatorRepository? repository;
  final UbicacionService? ubicacion;
  final ImpactoService? impacto;

  @override
  Widget build(BuildContext context) {
    final repo = repository ?? context.read<OperatorRepository>();
    final gps = ubicacion ?? context.read<UbicacionService>();
    final sensor = impacto ?? context.read<ImpactoService>();
    return MultiBlocProvider(
      providers: [
        BlocProvider(create: (_) => RecorridoCubit(repo, salidaId)..load()),
        BlocProvider(
          create: (_) => TransmisionUbicacionCubit(repo, gps, salidaId),
        ),
        BlocProvider(
          lazy: false,
          create: (context) => DeteccionImpactoCubit(
            repo,
            sensor,
            salidaId,
            velocidadKmh: () => context
                .read<TransmisionUbicacionCubit>()
                .state
                .posicion
                ?.velocidadKmh,
            alReportar: () => context.read<RecorridoCubit>().recargar(),
          ),
        ),
      ],
      child: BlocListener<RecorridoCubit, RecorridoState>(
        listener: (context, state) {
          final salida = state.salida;
          if (salida is UiData<SalidaOperador> &&
              salida.value.estado != EstadoSalida.enCurso) {
            context.read<TransmisionUbicacionCubit>().detener();
            context.read<DeteccionImpactoCubit>().detener();
          } else if (salida is UiData<SalidaOperador>) {
            context.read<DeteccionImpactoCubit>().iniciar();
          }
        },
        child: Scaffold(
          appBar: AppBar(title: const Text('Recorrido en curso')),
          body: BlocBuilder<RecorridoCubit, RecorridoState>(
            builder: (context, state) => UiStateView<SalidaOperador>(
              state: state.salida,
              dataBuilder: (context, s) => _Contenido(salida: s, state: state),
            ),
          ),
          bottomNavigationBar: const OperatorBottomNav(currentIndex: 0),
        ),
      ),
    );
  }
}

class _Contenido extends StatelessWidget {
  const _Contenido({required this.salida, required this.state});

  final SalidaOperador salida;
  final RecorridoState state;

  Future<void> _ir(BuildContext context, String ruta) async {
    final cubit = context.read<RecorridoCubit>();
    await context.push(ruta);
    if (context.mounted) await cubit.load();
  }

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<RecorridoCubit>();
    final theme = Theme.of(context);
    final siguiente = salida.siguienteParada;
    final enCurso = salida.estado == EstadoSalida.enCurso;

    return ListView(
      padding: const EdgeInsets.all(AppSpacing.lg),
      children: [
        if (enCurso)
          const TransmisionUbicacionView()
        else
          AppAlert(
            tone: AppAlertTone.warning,
            title: salida.estado == EstadoSalida.finalizada
                ? 'Este recorrido ya finalizó'
                : 'Este recorrido aún no inicia',
            message: 'Vuelve a Mis salidas para ver tus recorridos.',
          ),
        const SizedBox(height: AppSpacing.md),
        AppCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                '${salida.unidad} · ${salida.id} · ${salida.cupoTotal} asientos',
                style: theme.textTheme.bodyMedium,
              ),
              const SizedBox(height: AppSpacing.xs),
              Text(
                'Abordajes · ${salida.abordados} de ${salida.reservas} reservas',
                style: theme.textTheme.bodyMedium,
              ),
              const SizedBox(height: AppSpacing.md),
              ProgresoParadas(salida: salida),
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.md),
        if (salida.iniciadaA != null)
          Align(
            alignment: Alignment.centerLeft,
            child: AppStatusChip(
              label:
                  '${salida.rutaCodigo} · Iniciado a las ${salida.iniciadaA}',
              tone: AppStatusTone.success,
            ),
          ),
        if (enCurso) RecargaPeriodica(onTick: cubit.recargar),
        if (enCurso && salida.verificarBienestar) ...[
          const SizedBox(height: AppSpacing.md),
          const AppAlert(
            tone: AppAlertTone.danger,
            title: '¿Todo bien?',
            message: 'Detectamos una parada brusca. Si no respondes en un minuto, se avisa al administrador.',
          ),
          const SizedBox(height: AppSpacing.sm),
          AppButton(
            label: 'Estoy bien',
            expand: true,
            onPressed: cubit.confirmarBienestar,
          ),
        ],
        if (enCurso)
          Builder(
            builder: (context) {
              final velocidad = context.select(
                (TransmisionUbicacionCubit c) => c.state.posicion?.velocidadKmh,
              );
              if (velocidad == null ||
                  velocidad <= SalidaOperador.limiteVelocidadKmh) {
                return const SizedBox.shrink();
              }
              return Padding(
                padding: const EdgeInsets.only(top: AppSpacing.md),
                child: AppAlert(
                  tone: AppAlertTone.warning,
                  title: 'Reduce la velocidad',
                  message:
                      'Vas a ${velocidad.round()} km/h; el límite es ${SalidaOperador.limiteVelocidadKmh.round()} km/h.',
                ),
              );
            },
          ),
        if (salida.alerta case final AlertaSalida alerta) ...[
          const SizedBox(height: AppSpacing.md),
          AppAlert(
            tone: AppAlertTone.danger,
            title: alerta.titulo,
            message: 'El administrador ya fue avisado. Si hay una razón (calle cerrada, tráfico), explícala.',
          ),
          TextButton(
            onPressed: () async {
              final motivo = await showDialog<String>(
                context: context,
                builder: (context) => const _MotivoLlegadaDialog(
                  titulo: 'Explicar la alerta',
                  ejemplo: 'Ej. calle cerrada por obras',
                  accion: 'Enviar',
                ),
              );
              if (motivo != null && motivo.trim().isNotEmpty) {
                await cubit.justificarAlerta(motivo.trim());
              }
            },
            child: const Text('Explicar al administrador'),
          ),
        ],
        if (state.error != null) ...[
          const SizedBox(height: AppSpacing.md),
          AppAlert(
            tone: AppAlertTone.danger,
            title: 'No pudimos registrar la llegada',
            message: state.error,
          ),
        ],
        if (enCurso) ...[
          const SizedBox(height: AppSpacing.md),
          EsperaEnParada(
            salida: salida,
            builder: (context, restante) {
              final posicion = context.select(
                (TransmisionUbicacionCubit c) => c.state.posicion,
              );
              final enParada = salida.puedeMarcarLlegada(posicion);
              final distancia = salida.distanciaASiguiente(posicion);
              return Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  AppButton(
                    label: siguiente == null
                        ? 'Llegaste a ${salida.destino}'
                        : state.marcando
                        ? 'Registrando…'
                        : restante > Duration.zero
                        ? 'Esperando pasajeros · ${_minutos(restante)}'
                        : enParada
                        ? 'Marcar llegada a ${siguiente.nombre}'
                        : distancia == null
                        ? 'Esperando señal GPS…'
                        : 'A ${distancia.round()} m de ${siguiente.nombre}',
                    icon: Icons.place_outlined,
                    loading: state.marcando,
                    expand: true,
                    onPressed:
                        siguiente == null ||
                            restante > Duration.zero ||
                            !enParada
                        ? null
                        : cubit.marcarLlegada,
                  ),
                  if (siguiente != null &&
                      restante == Duration.zero &&
                      !enParada &&
                      !state.marcando)
                    TextButton(
                      onPressed: () => _llegadaManual(context, cubit),
                      child: const Text('Marcar llegada sin GPS'),
                    ),
                ],
              );
            },
          ),
          const SizedBox(height: AppSpacing.md),
          CompartirViajeButton(salidaId: salida.id),
          const SizedBox(height: AppSpacing.sm),
          PanicoButton(salidaId: salida.id),
          const SizedBox(height: AppSpacing.sm),
          ReporteRapidoBar(salidaId: salida.id),
          const SizedBox(height: AppSpacing.sm),
          AppButton(
            label: 'Unidad descompuesta: pedir apoyo',
            icon: Icons.car_repair,
            variant: AppButtonVariant.secondary,
            expand: true,
            onPressed: () => context.push(
              '${AppRoutes.soporteNuevo}?tipo=unidadDescompuesta&salida=${salida.id}',
            ),
          ),
          const SizedBox(height: AppSpacing.sm),
          AppButton(
            label: 'Mostrar QR de abordaje',
            icon: Icons.qr_code_2,
            variant: AppButtonVariant.secondary,
            expand: true,
            onPressed: () =>
                _ir(context, AppRoutes.operatorQrSalidaFor(salida.id)),
          ),
          const SizedBox(height: AppSpacing.sm),
          AppButton(
            label: 'Reportar incidente',
            variant: AppButtonVariant.secondary,
            expand: true,
            onPressed: () =>
                _ir(context, AppRoutes.operatorNuevoReporteFor(salida.id)),
          ),
          const SizedBox(height: AppSpacing.sm),
          AppButton(
            label: 'Finalizar recorrido',
            variant: AppButtonVariant.secondary,
            expand: true,
            onPressed: () =>
                _ir(context, AppRoutes.operatorFinalizarFor(salida.id)),
          ),
        ],
      ],
    );
  }
}

String _minutos(Duration d) =>
    '${d.inMinutes}:${(d.inSeconds % 60).toString().padLeft(2, '0')}';

/// Reconstruye cada segundo con lo que falta de la tolerancia en la parada.
class EsperaEnParada extends StatefulWidget {
  const EsperaEnParada({
    super.key,
    required this.salida,
    required this.builder,
  });

  final SalidaOperador salida;
  final Widget Function(BuildContext context, Duration restante) builder;

  @override
  State<EsperaEnParada> createState() => _EsperaEnParadaState();
}

class _EsperaEnParadaState extends State<EsperaEnParada> {
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted) setState(() {});
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) =>
      widget.builder(context, widget.salida.esperaRestante(DateTime.now()));
}

/// Llegada sin GPS: pide el motivo; queda registrada para el administrador.
Future<void> _llegadaManual(BuildContext context, RecorridoCubit cubit) async {
  final motivo = await showDialog<String>(
    context: context,
    builder: (context) => const _MotivoLlegadaDialog(),
  );
  if (motivo != null && motivo.trim().isNotEmpty) {
    await cubit.marcarLlegada(motivoManual: motivo.trim());
  }
}

class _MotivoLlegadaDialog extends StatefulWidget {
  const _MotivoLlegadaDialog({
    this.titulo = 'Llegada sin GPS',
    this.ejemplo = 'Ej. el GPS no da señal en esta zona',
    this.accion = 'Registrar llegada',
  });

  final String titulo;
  final String ejemplo;
  final String accion;

  @override
  State<_MotivoLlegadaDialog> createState() => _MotivoLlegadaDialogState();
}

class _MotivoLlegadaDialogState extends State<_MotivoLlegadaDialog> {
  final _motivo = TextEditingController();

  @override
  void dispose() {
    _motivo.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Text(widget.titulo),
      content: TextField(
        controller: _motivo,
        autofocus: true,
        maxLength: 120,
        decoration: InputDecoration(
          labelText: 'Motivo',
          hintText: widget.ejemplo,
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: const Text('Cancelar'),
        ),
        FilledButton(
          onPressed: () => Navigator.pop(context, _motivo.text),
          child: Text(widget.accion),
        ),
      ],
    );
  }
}

/// Llama [onTick] cada 30 s mientras está en pantalla.
class RecargaPeriodica extends StatefulWidget {
  const RecargaPeriodica({super.key, required this.onTick});

  final VoidCallback onTick;

  @override
  State<RecargaPeriodica> createState() => _RecargaPeriodicaState();
}

class _RecargaPeriodicaState extends State<RecargaPeriodica> {
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(
      const Duration(seconds: 30),
      (_) => widget.onTick(),
    );
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => const SizedBox.shrink();
}
