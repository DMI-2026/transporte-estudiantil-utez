// Nombres de colecciones, roles y estados compartidos: un typo aquí se ve en
// compilación, no en producción (#157). Deben coincidir con `firestore.rules`
// y con `lib/src/core/firestore/constantes.dart` en la app.

export const COL = {
  alertas: "alertas",
  auditoria: "auditoria",
  casos: "casos",
  config: "config",
  dispositivos: "dispositivos",
  documentos: "documentos",
  eventosConduccion: "eventosConduccion",
  expediente: "expediente",
  kpis: "kpis",
  llegadasManuales: "llegadasManuales",
  pagos: "pagos",
  paradas: "paradas",
  privado: "privado",
  reportes: "reportes",
  reservas: "reservas",
  rutas: "rutas",
  salidas: "salidas",
  unidades: "unidades",
  usuarios: "usuarios",
  viajesCompartidos: "viajesCompartidos",
} as const;

export const ROL = {
  estudiante: "estudiante",
  operador: "operador",
  administrador: "administrador",
  soporte: "soporte",
} as const;

export const ESTADO_SALIDA = {
  programada: "programada",
  enCurso: "enCurso",
  finalizada: "finalizada",
  cancelada: "cancelada",
} as const;
