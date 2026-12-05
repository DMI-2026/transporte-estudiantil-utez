import 'package:equatable/equatable.dart';

import '../../../../core/services/ubicacion_service.dart';
import 'parada_ruta.dart';

class BusRoute extends Equatable {
  const BusRoute({
    required this.id,
    required this.nombre,
    this.descripcion,
    this.polyline = const [],
    this.paradas = const [],
  });

  final String id;
  final String nombre;
  final String? descripcion;
  final List<Coordenada> polyline;
  final List<ParadaRuta> paradas;

  @override
  List<Object?> get props => [id, nombre, descripcion, polyline, paradas];
}