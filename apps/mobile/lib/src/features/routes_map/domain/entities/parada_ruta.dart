import 'package:equatable/equatable.dart';

/// Parada de catálogo con coordenadas y horarios estimados de salidas.
class ParadaRuta extends Equatable {
  const ParadaRuta({
    required this.nombre,
    this.latitud,
    this.longitud,
    this.horarios = const [],
  });

  final String nombre;
  final double? latitud;
  final double? longitud;
  final List<String> horarios;

  bool get tieneCoordenadas => latitud != null && longitud != null;

  @override
  List<Object?> get props => [nombre, latitud, longitud, horarios];
}