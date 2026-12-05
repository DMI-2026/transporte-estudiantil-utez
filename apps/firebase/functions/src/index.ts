// Punto de entrada principal - exporta todas las Cloud Functions
import "./init";
import * as functions from "firebase-functions";

// API endpoints por feature
export * from "./api/pagos";
export * from "./api/qr";
export * from "./api/abordaje";
export * from "./api/llegada";
export * from "./api/alertas";
export * from "./api/compartir";
export * from "./api/panico";
export * from "./api/kpis";
export * from "./api/soporte";
export * from "./api/pase";
export * from "./api/eta";
export * from "./api/notificaciones";
export * from "./api/admin";
export * from "./api/catalogo";
export * from "./api/cuenta";

// Triggers de Firestore (reaccionan a cambios en BD)
export * from "./triggers/reservas";
export * from "./triggers/salidas";
export * from "./triggers/reportes";
export * from "./triggers/seguridad";
export * from "./triggers/reportesViaje";
export * from "./triggers/soporte";
export * from "./triggers/unidades";
export * from "./triggers/auditoria";