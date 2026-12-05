import 'dart:convert';

import 'package:shared_preferences/shared_preferences.dart';

/// Escaneo pendiente de validar en Cloud Functions (D-06: sin marcar abordaje).
class EscaneoQrPendiente {
  const EscaneoQrPendiente({
    required this.salidaId,
    required this.contenido,
    required this.enqueuedAt,
  });

  final String salidaId;
  final String contenido;
  final DateTime enqueuedAt;

  Map<String, dynamic> toJson() => {
    'salidaId': salidaId,
    'contenido': contenido,
    'enqueuedAt': enqueuedAt.toIso8601String(),
  };

  factory EscaneoQrPendiente.fromJson(Map<String, dynamic> json) =>
      EscaneoQrPendiente(
        salidaId: json['salidaId'] as String,
        contenido: json['contenido'] as String,
        enqueuedAt: DateTime.parse(json['enqueuedAt'] as String),
      );
}

/// Cola local de escaneos fallidos por red; al recuperar conexión se reenvían
/// al callable (nunca se marca `abordada` en el cliente).
class ColaQrOffline {
  ColaQrOffline({this._prefs});

  static const _clave = 'cola_qr_offline_v1';

  SharedPreferences? _prefs;
  final List<EscaneoQrPendiente> _items = [];
  var _cargada = false;

  List<EscaneoQrPendiente> get pendientes => List.unmodifiable(_items);

  Future<void> cargar() async {
    if (_cargada) return;
    _prefs ??= await SharedPreferences.getInstance();
    final raw = _prefs!.getString(_clave);
    if (raw != null && raw.isNotEmpty) {
      final lista = jsonDecode(raw) as List<dynamic>;
      _items
        ..clear()
        ..addAll(
          lista.map(
            (e) => EscaneoQrPendiente.fromJson(
              Map<String, dynamic>.from(e as Map),
            ),
          ),
        );
    }
    _cargada = true;
  }

  Future<void> encolar({
    required String salidaId,
    required String contenido,
  }) async {
    await cargar();
    if (_items.any((e) => e.contenido == contenido && e.salidaId == salidaId)) {
      return;
    }
    _items.add(
      EscaneoQrPendiente(
        salidaId: salidaId,
        contenido: contenido,
        enqueuedAt: DateTime.now(),
      ),
    );
    await _persistir();
  }

  Future<void> quitar(EscaneoQrPendiente item) async {
    await cargar();
    _items.removeWhere(
      (e) => e.salidaId == item.salidaId && e.contenido == item.contenido,
    );
    await _persistir();
  }

  Future<void> _persistir() async {
    _prefs ??= await SharedPreferences.getInstance();
    await _prefs!.setString(
      _clave,
      jsonEncode([for (final i in _items) i.toJson()]),
    );
  }
}
