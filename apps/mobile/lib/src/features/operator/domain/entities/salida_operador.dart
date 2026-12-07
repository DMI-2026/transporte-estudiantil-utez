import 'package:equatable/equatable.dart';

import '../../../../core/services/ubicacion_service.dart';
import '../../../../core/utils/geo.dart';

enum EstadoSalida { programada, enCurso, finalizada }

extension EstadoSalidaTexto on EstadoSalida {
  String get texto => switch (this) {
    EstadoSalida.programada => 'Programada',
    EstadoSalida.enCurso => 'En curso',
    EstadoSalida.finalizada => 'Finalizada',
  };
}

/// Parada del recorrido con su hora estimada.
class ParadaRecorrido extends Equatable {
  const ParadaRecorrido({
    required this.nombre,
    required this.hora,
    this.ubicacion,
  });

  final String nombre;
  final String hora;

  /// null si la parada no tiene coordenadas registradas.
  final Coordenada? ubicacion;

  @override
  List<Object?> get props => [nombre, hora, ubicacion];
}

/// Alerta de seguridad abierta en la salida (#116).
class AlertaSalida extends Equatable {
  const AlertaSalida({required this.id, required this.tipo});

  final String id;

  /// `desvio` o `detenido`.
  final String tipo;

  String get titulo => tipo == 'detenido'
      ? 'Autobús detenido fuera de parada'
      : 'Desvío de ruta detectado';

  @override
  List<Object?> get props => [id, tipo];
}

/// Salida asignada al operador (colección `salidas`).
class SalidaOperador extends Equatable {
  const SalidaOperador({
    required this.id,
    required this.rutaCodigo,
    required this.rutaNombre,
    required this.fecha,
    required this.horaSalida,
    required this.horaLlegada,
    required this.unidad,
    required this.cupoTotal,
    required this.reservas,
    required this.abordados,
    required this.paradas,
    this.estado = EstadoSalida.programada,
    this.indiceParadaActual = 0,
    this.iniciadaA,
    this.finalizadaA,
    this.llegadaParadaEn,
    this.toleranciaMinutos = toleranciaPredeterminada,
    this.alerta,
    this.verificarBienestar = false,
  });

  /// Límite con el que la app avisa al operador; el servidor usa el suyo.
  static const limiteVelocidadKmh = 80.0;

  /// Minutos que el autobús espera en cada parada si la ruta no define otros.
  static const toleranciaPredeterminada = 3;

  final String id;
  final String rutaCodigo;
  final String rutaNombre;
  final DateTime fecha;
  final String horaSalida;
  final String horaLlegada;
  final String unidad;
  final int cupoTotal;
  final int reservas;
  final int abordados;
  final List<ParadaRecorrido> paradas;
  final EstadoSalida estado;
  final int indiceParadaActual;
  final String? iniciadaA;
  final String? finalizadaA;

  /// Hora en que el autobús llegó a la parada actual.
  final DateTime? llegadaParadaEn;
  final int toleranciaMinutos;

  /// Alerta abierta; el administrador ya fue avisado.
  final AlertaSalida? alerta;

  /// El servidor detectó una parada brusca y pregunta "¿Todo bien?".
  final bool verificarBienestar;

  /// Radio alrededor de la parada dentro del cual se puede marcar llegada.
  static const radioLlegadaMetros = 100.0;

  /// Metros de [posicion] a la siguiente parada; null si no se puede medir.
  double? distanciaASiguiente(Coordenada? posicion) {
    final destino = siguienteParada?.ubicacion;
    if (destino == null || posicion == null) return null;
    return distanciaMetros(posicion, destino);
  }

  /// La llegada se habilita dentro del radio. Una parada sin coordenadas no
  /// bloquea (la valida el servidor o se registra como llegada manual).
  bool puedeMarcarLlegada(Coordenada? posicion) {
    final siguiente = siguienteParada;
    if (siguiente == null) return false;
    if (siguiente.ubicacion == null) return true;
    final d = distanciaASiguiente(posicion);
    return d != null && d <= radioLlegadaMetros;
  }

  /// Cuánto falta para que termine la tolerancia en la parada actual.
  Duration esperaRestante(DateTime ahora) {
    final llegada = llegadaParadaEn;
    if (llegada == null) return Duration.zero;
    final fin = llegada.add(Duration(minutes: toleranciaMinutos));
    final restante = fin.difference(ahora);
    return restante.isNegative ? Duration.zero : restante;
  }

  String get origen => paradas.first.nombre;
  String get destino => paradas.last.nombre;
  int get disponibles => cupoTotal - reservas;
  int get porAbordar => reservas - abordados;
  ParadaRecorrido get paradaActual => paradas[indiceParadaActual];
  bool get enUltimaParada => indiceParadaActual >= paradas.length - 1;
  ParadaRecorrido? get siguienteParada =>
      enUltimaParada ? null : paradas[indiceParadaActual + 1];

  SalidaOperador copyWith({
    int? reservas,
    int? abordados,
    EstadoSalida? estado,
    int? indiceParadaActual,
    String? iniciadaA,
    String? finalizadaA,
    DateTime? llegadaParadaEn,
  }) => SalidaOperador(
    id: id,
    rutaCodigo: rutaCodigo,
    rutaNombre: rutaNombre,
    fecha: fecha,
    horaSalida: horaSalida,
    horaLlegada: horaLlegada,
    unidad: unidad,
    cupoTotal: cupoTotal,
    reservas: reservas ?? this.reservas,
    abordados: abordados ?? this.abordados,
    paradas: paradas,
    estado: estado ?? this.estado,
    indiceParadaActual: indiceParadaActual ?? this.indiceParadaActual,
    iniciadaA: iniciadaA ?? this.iniciadaA,
    finalizadaA: finalizadaA ?? this.finalizadaA,
    llegadaParadaEn: llegadaParadaEn ?? this.llegadaParadaEn,
    toleranciaMinutos: toleranciaMinutos,
    alerta: alerta,
    verificarBienestar: verificarBienestar,
  );

  @override
  List<Object?> get props => [
    id,
    abordados,
    estado,
    indiceParadaActual,
    llegadaParadaEn,
    alerta,
    verificarBienestar,
  ];
}
