import 'package:equatable/equatable.dart';

/// Lo que el administrador debe atender, para la pantalla de inicio.
class ResumenAdmin extends Equatable {
  const ResumenAdmin({
    required this.verificacionesPendientes,
    required this.alertasAbiertas,
    required this.casosAbiertos,
    required this.salidasHoy,
  });

  final int verificacionesPendientes;
  final int alertasAbiertas;
  final int casosAbiertos;
  final int salidasHoy;

  int get pendientesTotales =>
      verificacionesPendientes + alertasAbiertas + casosAbiertos;

  @override
  List<Object?> get props => [
    verificacionesPendientes,
    alertasAbiertas,
    casosAbiertos,
    salidasHoy,
  ];
}

/// Dirección del panel web de administración (Firebase Hosting).
const urlPanelAdmin = 'https://utebus-4435b.web.app';
