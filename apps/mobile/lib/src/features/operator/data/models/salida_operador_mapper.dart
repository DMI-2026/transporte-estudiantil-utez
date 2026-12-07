import 'package:cloud_firestore/cloud_firestore.dart';

import '../../../../core/services/ubicacion_service.dart';
import '../../../../core/utils/formatos.dart';
import '../../domain/entities/salida_operador.dart';

/// Traduce los documentos de `salidas` (docs/05-datos.md) al modelo del
/// operador.
abstract final class SalidaOperadorMapper {
  /// Minutos estimados entre paradas, igual que en reservas del estudiante.
  static const _minutosEntreParadas = 12;

  static DateTime? fechaDesde(Object? raw) => switch (raw) {
    final Timestamp t => t.toDate(),
    final DateTime d => d,
    _ => null,
  };

  /// Devuelve null si la salida está cancelada o le faltan datos.
  static SalidaOperador? desde({
    required String id,
    required Map<String, dynamic> data,
    required Map<String, dynamic>? ruta,
    required List<Map<String, dynamic>> paradas,
    required List<String> estadosReserva,
  }) {
    final fecha = fechaDesde(data['fechaHoraSalida']);
    final cupo = data['asientosTotales'];
    final estado = switch (data['estado']) {
      'programada' => EstadoSalida.programada,
      'enCurso' => EstadoSalida.enCurso,
      'finalizada' => EstadoSalida.finalizada,
      _ => null,
    };
    if (fecha == null || cupo is! num || estado == null) return null;

    final validas = [
      for (final p in paradas)
        if (_texto(p['nombre']) case final String nombre)
          (
            nombre: nombre,
            ubicacion: switch (p['ubicacion']) {
              final GeoPoint g => Coordenada(
                latitud: g.latitude,
                longitud: g.longitude,
              ),
              _ => null,
            },
          ),
    ];
    if (validas.isEmpty) validas.add((nombre: 'Parada', ubicacion: null));
    final recorrido = [
      for (var i = 0; i < validas.length; i++)
        ParadaRecorrido(
          nombre: validas[i].nombre,
          hora: Formatos.hora(
            fecha.add(Duration(minutes: i * _minutosEntreParadas)),
          ),
          ubicacion: validas[i].ubicacion,
        ),
    ];

    final actual = data['paradaActual'];
    final abordados = estadosReserva.where((e) => e == 'abordada').length;
    final reservadas = estadosReserva.where((e) => e == 'reservada').length;
    final rutaId = _texto(data['rutaId']) ?? id;
    final iniciada = fechaDesde(data['iniciadaEn']);
    final finalizada = fechaDesde(data['finalizadaEn']);
    final tolerancia = ruta?['toleranciaMinutos'];
    final alerta = data['alertaActiva'];

    return SalidaOperador(
      id: id,
      rutaCodigo:
          _texto(ruta?['codigo']) ??
          (rutaId.length <= 6 ? rutaId : rutaId.substring(0, 6)).toUpperCase(),
      rutaNombre: _texto(ruta?['nombre']) ?? 'Ruta',
      fecha: fecha,
      horaSalida: recorrido.first.hora,
      horaLlegada: recorrido.last.hora,
      unidad: _texto(data['unidad']) ?? 'Unidad',
      cupoTotal: cupo.toInt(),
      reservas: reservadas + abordados,
      abordados: abordados,
      paradas: recorrido,
      estado: estado,
      indiceParadaActual: actual is num
          ? actual.toInt().clamp(0, recorrido.length - 1)
          : 0,
      iniciadaA: iniciada == null ? null : Formatos.hora(iniciada),
      finalizadaA: finalizada == null ? null : Formatos.hora(finalizada),
      llegadaParadaEn: fechaDesde(data['llegadaParadaEn']),
      toleranciaMinutos: tolerancia is num && tolerancia > 0
          ? tolerancia.toInt()
          : SalidaOperador.toleranciaPredeterminada,
      verificarBienestar: data['verificacionBienestar'] is Map,
      alerta: switch (alerta) {
        {'id': final String id, 'tipo': final String tipo} => AlertaSalida(
          id: id,
          tipo: tipo,
        ),
        _ => null,
      },
    );
  }

  /// En curso primero, luego programadas por hora y al final las finalizadas
  /// de [hoy]. Las finalizadas de otros días no se muestran.
  static List<SalidaOperador> ordenar(
    List<SalidaOperador> salidas, {
    required DateTime hoy,
  }) {
    int grupo(SalidaOperador s) => switch (s.estado) {
      EstadoSalida.enCurso => 0,
      EstadoSalida.programada => 1,
      EstadoSalida.finalizada => 2,
    };
    bool esHoy(DateTime f) =>
        f.year == hoy.year && f.month == hoy.month && f.day == hoy.day;
    return [
      for (final s in salidas)
        if (s.estado != EstadoSalida.finalizada || esHoy(s.fecha)) s,
    ]..sort((a, b) {
      final porGrupo = grupo(a).compareTo(grupo(b));
      return porGrupo != 0 ? porGrupo : a.fecha.compareTo(b.fecha);
    });
  }

  static String? _texto(Object? raw) =>
      raw is String && raw.trim().isNotEmpty ? raw.trim() : null;
}
