import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/errors/app_failure.dart';
import '../../../core/router/app_routes.dart';
import '../../../core/services/pantalla_pase.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/utils/formatos.dart';
import '../../../core/widgets/app_alert.dart';
import '../../../core/widgets/app_button.dart';
import '../../../core/widgets/app_card.dart';
import '../../../core/widgets/app_info_row.dart';
import '../../../core/widgets/mensaje_estado.dart';
import '../../../core/widgets/ui_state.dart';
import '../../../core/widgets/ui_state_view.dart';
import '../../reservations/data/datasources/pagos_gateway.dart';
import '../../reservations/domain/entities/reserva.dart';
import '../../reservations/domain/repositories/reservations_repository.dart';
import '../../reservations/presentation/detalle/reserva_detalle_cubit.dart';
import '../data/pase_gateway.dart';
import '../data/pase_respaldo.dart';

/// Pantalla 10 · Pase de abordaje con QR.
///
/// El payload lo firma Cloud Functions (`obtenerPaseAbordaje`). La app no
/// valida el secreto ni lo escribe en logs de release (D-06).
class QrAbordajePage extends StatelessWidget {
  const QrAbordajePage({
    super.key,
    required this.folio,
    this.repository,
    this.pase,
    this.pagos,
    this.pantalla = const PantallaPaseSistema(),
  });

  final String folio;
  final ReservationsRepository? repository;
  final PaseGateway? pase;
  final PagosGateway? pagos;

  /// Brillo y pantalla encendida mientras se muestra el pase (#142).
  final PantallaPase pantalla;

  @override
  Widget build(BuildContext context) {
    final repo = repository ?? context.read<ReservationsRepository>();
    final gateway = pase ?? context.read<PaseGateway>();
    return BlocProvider(
      create: (_) => ReservaDetalleCubit(repo, folio)..load(),
      child: Scaffold(
        appBar: AppBar(title: const Text('Tu pase de abordaje')),
        body: BlocBuilder<ReservaDetalleCubit, UiState<Reserva>>(
          builder: (context, state) => UiStateView<Reserva>(
            state: state,
            dataBuilder: (context, r) => r.qrValido
                ? _PaseValido(reserva: r, pase: gateway, pantalla: pantalla)
                : r.estado == EstadoReserva.pendientePago
                ? _PagoPendiente(reserva: r, pagos: pagos)
                : const MensajeEstado(
                    icono: Icons.qr_code_2,
                    titulo: 'Este QR ya no es válido',
                    detalle: 'La reserva fue cancelada o ya se usó.',
                  ),
          ),
        ),
      ),
    );
  }
}

class _PaseValido extends StatefulWidget {
  const _PaseValido({
    required this.reserva,
    required this.pase,
    required this.pantalla,
  });

  final Reserva reserva;
  final PaseGateway pase;
  final PantallaPase pantalla;

  @override
  State<_PaseValido> createState() => _PaseValidoState();
}

class _PaseValidoState extends State<_PaseValido> {
  late Future<String> _payloadFuture;

  @override
  void initState() {
    super.initState();
    _payloadFuture = _cargar();
    widget.pantalla.resaltar();
  }

  @override
  void dispose() {
    widget.pantalla.restaurar();
    super.dispose();
  }

  Future<String> _cargar() => widget.pase.obtenerPayload(widget.reserva.folio);

  void _reintentar() {
    final siguiente = _cargar();
    setState(() {
      _payloadFuture = siguiente;
    });
  }

  bool get _esPaseGuardado {
    final pase = widget.pase;
    return pase is PaseConRespaldo && pase.ultimoFueGuardado;
  }

  Future<void> _cancelar(BuildContext context) async {
    final cubit = context.read<ReservaDetalleCubit>();
    await context.push(AppRoutes.cancelarReservaFor(widget.reserva.folio));
    await cubit.load();
  }

  @override
  Widget build(BuildContext context) {
    final reserva = widget.reserva;
    final s = reserva.salida;
    final theme = Theme.of(context);
    return ListView(
      padding: const EdgeInsets.all(AppSpacing.lg),
      children: [
        AppCard(
          child: Column(
            children: [
              Text(
                'Presenta este código al operador',
                textAlign: TextAlign.center,
                style: theme.textTheme.titleMedium?.copyWith(
                  color: AppColors.ink,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: AppSpacing.md),
              FutureBuilder<String>(
                future: _payloadFuture,
                builder: (context, snap) {
                  if (snap.connectionState != ConnectionState.done) {
                    return const SizedBox(
                      height: 220,
                      child: Center(child: CircularProgressIndicator.adaptive()),
                    );
                  }
                  if (snap.hasError) {
                    final msg = snap.error is AppFailure
                        ? (snap.error! as AppFailure).userMessage
                        : 'No se pudo cargar el pase.';
                    return MensajeEstado(
                      icono: Icons.qr_code_2,
                      titulo: 'Pase no disponible',
                      detalle: msg,
                      textoBoton: 'Reintentar',
                      onBoton: _reintentar,
                    );
                  }
                  final payload = snap.data!;
                  if (kDebugMode) {
                    // En debug solo el folio; nunca el secreto completo.
                    debugPrint('Pase listo para folio ${reserva.folio}');
                  }
                  return Column(
                    children: [
                      Semantics(
                        label: 'Código QR de la reserva ${reserva.folio}',
                        image: true,
                        child: QrImageView(
                          data: payload,
                          size: 220,
                          backgroundColor: AppColors.onPrimary,
                          eyeStyle: const QrEyeStyle(
                            eyeShape: QrEyeShape.square,
                            color: AppColors.ink,
                          ),
                          dataModuleStyle: const QrDataModuleStyle(
                            dataModuleShape: QrDataModuleShape.square,
                            color: AppColors.ink,
                          ),
                        ),
                      ),
                      const SizedBox(height: AppSpacing.sm),
                      if (_esPaseGuardado) ...[
                        Text(
                          'Sin conexión: es tu pase guardado.',
                          style: theme.textTheme.bodySmall?.copyWith(
                            color: AppColors.muted,
                          ),
                        ),
                        const SizedBox(height: AppSpacing.xs),
                      ],
                      Text(
                        '${reserva.folio} · Pase de abordaje',
                        style: theme.textTheme.bodySmall?.copyWith(
                          color: AppColors.muted,
                        ),
                      ),
                    ],
                  );
                },
              ),
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.md),
        AppCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              AppInfoRow(
                label: 'Ruta',
                value: '${s.rutaCodigo} · ${s.origen} — ${s.destino}',
              ),
              AppInfoRow(
                label: 'Salida',
                value: '${Formatos.fechaCorta(s.fecha)} · ${s.horaSalida}',
              ),
              AppInfoRow(
                label: 'Parada / Unidad',
                value:
                    '${reserva.parada.nombre} · ${reserva.parada.hora} / ${s.unidad}',
              ),
              AppInfoRow(
                label: 'Pago',
                value:
                    '${Formatos.dinero(reserva.pago.monto)} · Un solo abordaje',
              ),
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.md),
        const AppAlert(
          title: 'Muestra el código al operador',
          message:
              'Subimos el brillo y la pantalla no se apaga mientras ves tu pase. Es válido una sola vez.',
        ),
        const SizedBox(height: AppSpacing.lg),
        AppButton(
          label: 'Ver viaje en curso',
          icon: Icons.directions_bus_outlined,
          expand: true,
          onPressed: () => context.push(AppRoutes.tripFor(reserva.folio)),
        ),
        const SizedBox(height: AppSpacing.sm),
        AppButton(
          label: 'Cancelar reserva',
          variant: AppButtonVariant.secondary,
          expand: true,
          onPressed: () => _cancelar(context),
        ),
      ],
    );
  }
}


/// Reserva sin pagar: permite volver a abrir Mercado Pago o refrescar el
/// estado si ya se pagó (la confirmación la hace el webhook, no la app).
class _PagoPendiente extends StatefulWidget {
  const _PagoPendiente({required this.reserva, this.pagos});

  final Reserva reserva;
  final PagosGateway? pagos;

  @override
  State<_PagoPendiente> createState() => _PagoPendienteState();
}

class _PagoPendienteState extends State<_PagoPendiente> {
  bool _cargando = false;
  String? _error;

  Future<void> _pagar() async {
    setState(() {
      _cargando = true;
      _error = null;
    });
    try {
      final gateway = widget.pagos ?? context.read<PagosGateway>();
      final pago = await gateway.crearPreferencia(
        reservaId: widget.reserva.folio,
        monto: widget.reserva.pago.monto,
      );
      final uri = Uri.tryParse(pago.initPoint);
      if (uri != null) {
        await launchUrl(uri, mode: LaunchMode.externalApplication);
      }
    } on AppFailure catch (e) {
      _error = e.userMessage;
    } on Object {
      _error = 'No pudimos abrir el pago. Intenta de nuevo.';
    }
    if (mounted) setState(() => _cargando = false);
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Expanded(
          child: MensajeEstado(
            icono: Icons.payments_outlined,
            titulo: 'Tu reserva está pendiente de pago',
            detalle:
                _error ??
                'Paga con Mercado Pago para recibir tu QR. Si ya pagaste, '
                    'toca "Actualizar" en unos segundos.',
            textoBoton: _cargando ? 'Abriendo…' : 'Pagar ahora',
            onBoton: _cargando ? null : _pagar,
          ),
        ),
        Padding(
          padding: const EdgeInsets.only(bottom: AppSpacing.lg),
          child: TextButton(
            onPressed: () => context.read<ReservaDetalleCubit>().load(),
            child: const Text('Ya pagué, actualizar'),
          ),
        ),
      ],
    );
  }
}
