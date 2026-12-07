/// Nombres de colecciones y estados de Firestore (#157). Deben coincidir con
/// `firestore.rules` y con `functions/src/constants.ts`.
abstract final class Colecciones {
  static const alertas = 'alertas';
  static const casos = 'casos';
  static const config = 'config';
  static const dispositivos = 'dispositivos';
  static const expediente = 'expediente';
  static const mensajes = 'mensajes';
  static const pagos = 'pagos';
  static const paradas = 'paradas';
  static const reportes = 'reportes';
  static const reservas = 'reservas';
  static const rutas = 'rutas';
  static const salidas = 'salidas';
  static const tarifas = 'tarifas';
  static const usuarios = 'usuarios';
}

abstract final class EstadosSalida {
  static const programada = 'programada';
  static const enCurso = 'enCurso';
  static const finalizada = 'finalizada';
  static const cancelada = 'cancelada';
}
