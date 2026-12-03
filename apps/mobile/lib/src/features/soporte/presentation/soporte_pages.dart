import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';

import '../../../core/errors/app_failure.dart';
import '../../../core/router/app_routes.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/app_alert.dart';
import '../../../core/widgets/app_button.dart';
import '../../../core/widgets/ui_state.dart';
import '../../../core/widgets/ui_state_view.dart';
import '../../auth/presentation/session/auth_session_cubit.dart';
import '../data/soporte_gateway.dart';
import '../domain/entities/caso.dart';
import 'soporte_cubits.dart';

String _uid(BuildContext context, String? uid) =>
    uid ?? context.read<AuthSessionCubit>().state.user?.uid ?? '';

/// "Ayuda y soporte": casos del usuario.
class SoportePage extends StatelessWidget {
  const SoportePage({super.key, this.gateway, this.uid});

  final SoporteGateway? gateway;
  final String? uid;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => CasosCubit(
        gateway ?? context.read<SoporteGateway>(),
        _uid(context, uid),
      )..escuchar(),
      child: Scaffold(
        appBar: AppBar(title: const Text('Ayuda y soporte')),
        floatingActionButton: FloatingActionButton.extended(
          onPressed: () => context.push(AppRoutes.soporteNuevo),
          icon: const Icon(Icons.add_comment_outlined),
          label: const Text('Nuevo caso'),
        ),
        body: BlocBuilder<CasosCubit, UiState<List<Caso>>>(
          builder: (context, state) => UiStateView<List<Caso>>(
            state: state,
            emptyTitle: 'Sin casos',
            dataBuilder: (context, casos) => ListView.separated(
              padding: const EdgeInsets.all(AppSpacing.md),
              itemCount: casos.length,
              separatorBuilder: (_, _) => const Divider(height: 1),
              itemBuilder: (context, i) {
                final c = casos[i];
                return ListTile(
                  title: Text(c.asunto),
                  subtitle: Text(
                    '${c.tipo.etiqueta} · ${c.estado.etiqueta}'
                    '${c.ultimoMensaje == null ? '' : '\n${c.ultimoMensaje}'}',
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => context.push(AppRoutes.soporteCasoFor(c.id)),
                );
              },
            ),
          ),
        ),
      ),
    );
  }
}

/// Abre un caso. Con [salidaId] queda ligado al viaje.
class NuevoCasoPage extends StatefulWidget {
  const NuevoCasoPage({
    super.key,
    this.tipo,
    this.salidaId,
    this.gateway,
    this.uid,
  });

  final TipoCaso? tipo;
  final String? salidaId;
  final SoporteGateway? gateway;
  final String? uid;

  @override
  State<NuevoCasoPage> createState() => _NuevoCasoPageState();
}

class _NuevoCasoPageState extends State<NuevoCasoPage> {
  late TipoCaso _tipo = widget.tipo ?? TipoCaso.ayuda;
  final _asunto = TextEditingController();
  final _mensaje = TextEditingController();
  bool _enviando = false;
  String? _error;

  @override
  void dispose() {
    _asunto.dispose();
    _mensaje.dispose();
    super.dispose();
  }

  Future<void> _enviar() async {
    final asunto = _asunto.text.trim();
    final mensaje = _mensaje.text.trim();
    if (asunto.isEmpty || mensaje.isEmpty) {
      setState(() => _error = 'Escribe el asunto y lo que pasó.');
      return;
    }
    final gateway = widget.gateway ?? context.read<SoporteGateway>();
    final uid = _uid(context, widget.uid);
    setState(() {
      _enviando = true;
      _error = null;
    });
    try {
      final id = await gateway.crearCaso(
        uid: uid,
        tipo: _tipo,
        asunto: asunto.length > 120 ? asunto.substring(0, 120) : asunto,
        mensaje: mensaje,
        salidaId: widget.salidaId,
      );
      if (mounted) context.pushReplacement(AppRoutes.soporteCasoFor(id));
    } on AppFailure catch (e) {
      setState(() => _error = e.userMessage);
    } finally {
      if (mounted) setState(() => _enviando = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Nuevo caso')),
      body: ListView(
        padding: const EdgeInsets.all(AppSpacing.lg),
        children: [
          if (_tipo == TipoCaso.unidadDescompuesta)
            const Padding(
              padding: EdgeInsets.only(bottom: AppSpacing.md),
              child: AppAlert(
                tone: AppAlertTone.warning,
                title: 'Unidad descompuesta',
                message:
                    'Soporte gestionará otra unidad y avisará a los pasajeros.',
              ),
            ),
          DropdownButtonFormField<TipoCaso>(
            initialValue: _tipo,
            decoration: const InputDecoration(labelText: 'Tipo'),
            items: [
              for (final t in TipoCaso.values)
                DropdownMenuItem(value: t, child: Text(t.etiqueta)),
            ],
            onChanged: (t) => setState(() => _tipo = t ?? _tipo),
          ),
          const SizedBox(height: AppSpacing.md),
          TextField(
            key: const Key('caso-asunto'),
            controller: _asunto,
            maxLength: 120,
            decoration: const InputDecoration(labelText: 'Asunto'),
          ),
          TextField(
            key: const Key('caso-mensaje'),
            controller: _mensaje,
            maxLines: 4,
            maxLength: 1000,
            decoration: const InputDecoration(labelText: '¿Qué pasó?'),
          ),
          if (_error != null)
            Text(_error!, style: const TextStyle(color: AppColors.error)),
          const SizedBox(height: AppSpacing.md),
          AppButton(
            label: 'Enviar a soporte',
            expand: true,
            loading: _enviando,
            onPressed: _enviando ? null : _enviar,
          ),
        ],
      ),
    );
  }
}

/// Chat de un caso con soporte.
class ChatCasoPage extends StatefulWidget {
  const ChatCasoPage({super.key, required this.casoId, this.gateway, this.uid});

  final String casoId;
  final SoporteGateway? gateway;
  final String? uid;

  @override
  State<ChatCasoPage> createState() => _ChatCasoPageState();
}

class _ChatCasoPageState extends State<ChatCasoPage> {
  final _texto = TextEditingController();

  @override
  void dispose() {
    _texto.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => ChatCubit(
        widget.gateway ?? context.read<SoporteGateway>(),
        widget.casoId,
        _uid(context, widget.uid),
      )..escuchar(),
      child: Scaffold(
        appBar: AppBar(title: const Text('Soporte')),
        body: BlocBuilder<ChatCubit, ChatState>(
          builder: (context, state) => Column(
            children: [
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.all(AppSpacing.md),
                  children: [
                    for (final m in state.mensajes)
                      Align(
                        alignment: m.propio
                            ? Alignment.centerRight
                            : Alignment.centerLeft,
                        child: Container(
                          margin: const EdgeInsets.only(bottom: AppSpacing.sm),
                          padding: const EdgeInsets.all(AppSpacing.sm),
                          constraints: const BoxConstraints(maxWidth: 300),
                          decoration: BoxDecoration(
                            color: m.propio
                                ? AppColors.primarySoft
                                : AppColors.surface,
                            borderRadius: BorderRadius.circular(AppRadii.sm),
                          ),
                          child: Text(m.texto),
                        ),
                      ),
                  ],
                ),
              ),
              if (state.error != null)
                Text(
                  state.error!,
                  style: const TextStyle(color: AppColors.error),
                ),
              SafeArea(
                child: Padding(
                  padding: const EdgeInsets.all(AppSpacing.sm),
                  child: Row(
                    children: [
                      Expanded(
                        child: TextField(
                          key: const Key('chat-texto'),
                          controller: _texto,
                          minLines: 1,
                          maxLines: 4,
                          decoration: const InputDecoration(
                            hintText: 'Escribe un mensaje',
                          ),
                        ),
                      ),
                      IconButton(
                        tooltip: 'Enviar',
                        icon: const Icon(Icons.send),
                        onPressed: state.enviando
                            ? null
                            : () async {
                                final ok = await context
                                    .read<ChatCubit>()
                                    .enviar(_texto.text);
                                if (ok) _texto.clear();
                              },
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
