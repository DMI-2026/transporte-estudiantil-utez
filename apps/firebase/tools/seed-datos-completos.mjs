/**
 * Datos de ejemplo completos y con aspecto real: rutas de ida y de regreso,
 * paradas, unidades, operadores, estudiantes, salidas de dos semanas, reservas,
 * pagos, reportes, alertas, casos de soporte, tarifas, KPIs y bitácora de auditoría.
 *
 * Todos los documentos llevan `semilla: true`, así se pueden borrar sin tocar
 * datos reales:
 *
 *   node seed-datos-completos.mjs                    # crea o actualiza (idempotente)
 *   node seed-datos-completos.mjs --borrar           # borra todo lo sembrado
 *   node seed-datos-completos.mjs --solo-cuentas     # solo recrea las cuentas de acceso (cambia la contraseña)
 *   node seed-datos-completos.mjs --borrar-anterior  # borra lo que sembró la versión
 *                                                    # anterior de este script (prefijo demo-)
 *
 * Fuera del emulador exige SEED_CONFIRMAR_PROYECTO=<proyecto>.
 * Credenciales: apps/firebase/env/firebase-admin-sa.json (llave de cuenta de servicio,
 * ignorada por git), GOOGLE_APPLICATION_CREDENTIALS o `gcloud auth application-default login`.
 *
 * Solo tres cuentas pueden iniciar sesión (contraseña en SEED_PASSWORD, nunca en el repo):
 * ana.sofia@utez.edu.mx (estudiante), luis.ramirez@utez.edu.mx (operador) y
 * soporte@utez.edu.mx. El resto de usuarios existen solo en Firestore, para poblar las listas.
 */
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldPath, getFirestore, Timestamp, GeoPoint } from 'firebase-admin/firestore';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

const projectId = process.env.FIREBASE_PROJECT_ID ?? 'utebus-4435b';
// La contraseña de las cuentas de acceso no vive en el repositorio: sale de la variable
// SEED_PASSWORD o de apps/firebase/env/seed.env (carpeta ignorada por git). Ver seed.env.example.
function leerEnv(archivo) {
  if (!existsSync(archivo)) return;
  for (const linea of readFileSync(archivo, 'utf8').split('\n')) {
    const m = linea.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}
leerEnv(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'env', 'seed.env'));
const password = process.env.SEED_PASSWORD;
const borrar = process.argv.includes('--borrar');
const borrarAnterior = process.argv.includes('--borrar-anterior');
const soloCuentas = process.argv.includes('--solo-cuentas');

if (!password && !borrar && !borrarAnterior) {
  console.error('Falta SEED_PASSWORD (variable de entorno o apps/firebase/env/seed.env). Mira tools/seed.env.example.');
  process.exit(1);
}

if (!process.env.FIRESTORE_EMULATOR_HOST && process.env.SEED_CONFIRMAR_PROYECTO !== projectId) {
  console.error(
    `Esto escribe en el proyecto real "${projectId}". Confírmalo con SEED_CONFIRMAR_PROYECTO=${projectId} ` +
      'o usa el emulador (FIRESTORE_EMULATOR_HOST).',
  );
  process.exit(1);
}

const llave = path.join(__dirname, '..', 'env', 'firebase-admin-sa.json');
if (!process.env.GOOGLE_APPLICATION_CREDENTIALS && existsSync(llave)) process.env.GOOGLE_APPLICATION_CREDENTIALS = llave;

initializeApp({ projectId, ...(process.env.FIRESTORE_EMULATOR_HOST ? {} : { credential: applicationDefault() }) });
const db = getFirestore();
const auth = getAuth();

// Fórmula de KPIs compartida con Cloud Functions (compilada en functions/lib).
let calcularKpisDia = null;
try {
  ({ calcularKpisDia } = require(path.join(__dirname, '..', 'functions', 'lib', 'utils', 'kpis.js')));
} catch {
  console.warn('functions/lib no está compilado (npm run build en functions): se omiten los KPIs.');
}

// ---------------------------------------------------------------------------
// Utilidades

/** Generador pseudoaleatorio fijo: el seed siempre produce los mismos datos. */
let semilla = 20261205;
const azar = () => {
  semilla = (semilla * 1103515245 + 12345) % 2147483648;
  return semilla / 2147483648;
};
const elegir = (lista) => lista[Math.floor(azar() * lista.length)];

/** Fecha en hora de Cuernavaca (UTC-6) a `dias` de hoy. */
function enMexico(dias, hora, minuto = 0) {
  const ahoraMx = new Date(Date.now() - 6 * 3600_000);
  const d = new Date(Date.UTC(ahoraMx.getUTCFullYear(), ahoraMx.getUTCMonth(), ahoraMx.getUTCDate() + dias, hora + 6, minuto));
  return d;
}
const claveDia = (fecha) => new Date(fecha.getTime() - 6 * 3600_000).toISOString().slice(0, 10);
const ts = (d) => Timestamp.fromDate(d);
const min = (d, m) => new Date(d.getTime() + m * 60_000);

function distanciaKm(a, b) {
  const rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

// ---------------------------------------------------------------------------
// Catálogo

const TARIFAS = { base: 10, costoKm: 1.5, porcentajeOperador: 0.7 };
const UTEZ = { nombre: 'UTEZ', lat: 18.8507, lng: -99.2009 };

const IDA = [
  {
    zona: 'cuernavaca',
    nombre: 'Cuernavaca Centro',
    descripcion: 'Por Av. Morelos Sur y Av. Emiliano Zapata.',
    paradas: [
      { nombre: 'Jardín Juárez', lat: 18.9218, lng: -99.2346 },
      { nombre: 'Av. Morelos Sur (Las Palmas)', lat: 18.9089, lng: -99.2302 },
      { nombre: 'Galerías Cuernavaca', lat: 18.8998, lng: -99.2259 },
      { nombre: 'Glorieta de Zapata', lat: 18.8712, lng: -99.2105 },
    ],
  },
  {
    zona: 'jiutepec',
    nombre: 'Jiutepec',
    descripcion: 'Por CIVAC y Progreso.',
    paradas: [
      { nombre: 'CIVAC (Plaza Cívica)', lat: 18.9034, lng: -99.1795 },
      { nombre: 'Jiutepec Centro', lat: 18.8812, lng: -99.1775 },
      { nombre: 'Progreso', lat: 18.8668, lng: -99.1872 },
    ],
  },
  {
    zona: 'temixco',
    nombre: 'Temixco',
    descripcion: 'Por Acatlipa y Palmira.',
    paradas: [
      { nombre: 'Acatlipa', lat: 18.8325, lng: -99.2368 },
      { nombre: 'Temixco Centro', lat: 18.8512, lng: -99.2281 },
      { nombre: 'Palmira', lat: 18.8843, lng: -99.2228 },
    ],
  },
];

// Cada zona tiene una ruta de ida (hacia la UTEZ, por la mañana) y otra de regreso
// (de la UTEZ a la zona, por la tarde) con las mismas paradas en orden inverso.
const RUTAS = [
  ...IDA.map((z) => ({
    id: `ruta-${z.zona}-utez`, zona: z.zona, sentido: 'ida', horas: [7],
    nombre: `${z.nombre} → UTEZ`, descripcion: z.descripcion, paradas: [...z.paradas, UTEZ],
  })),
  ...IDA.map((z) => ({
    id: `ruta-utez-${z.zona}`, zona: z.zona, sentido: 'regreso', horas: [15],
    nombre: `UTEZ → ${z.nombre}`, descripcion: `Regreso: ${z.descripcion}`, paradas: [UTEZ, ...[...z.paradas].reverse()],
  })),
];

const UNIDADES = [
  { id: 'unidad-01', numeroEconomico: 'UT-01', placas: 'PBN-4521', marca: 'Mercedes-Benz', modelo: 'Sprinter', anio: 2022, capacidad: 20, estado: 'activa' },
  { id: 'unidad-02', numeroEconomico: 'UT-02', placas: 'PBN-4522', marca: 'Toyota', modelo: 'Hiace', anio: 2021, capacidad: 15, estado: 'activa' },
  { id: 'unidad-03', numeroEconomico: 'UT-03', placas: 'PBN-4523', marca: 'Volkswagen', modelo: 'Crafter', anio: 2023, capacidad: 20, estado: 'activa' },
  { id: 'unidad-04', numeroEconomico: 'UT-04', placas: 'PBN-4524', marca: 'Nissan', modelo: 'Urvan', anio: 2019, capacidad: 15, estado: 'enTaller' },
];

const OPERADORES = [
  { id: 'op-luis', nombre: 'Luis Ramírez Ortega', email: 'luis.ramirez@utez.edu.mx', login: true, estado: 'aprobada' },
  { id: 'op-marco', nombre: 'Marco Antonio Flores', email: 'marco.flores@utez.edu.mx', estado: 'aprobada' },
  { id: 'op-rosa', nombre: 'Rosa Elena Díaz', email: 'rosa.diaz@utez.edu.mx', estado: 'aprobada' },
  { id: 'op-jorge', nombre: 'Jorge Castillo Peña', email: 'jorge.castillo@utez.edu.mx', estado: 'pendiente' },
];

const PILA = [
  'Ana Sofía', 'Diego', 'Valeria', 'Emiliano', 'Camila', 'Santiago', 'Ximena', 'Mateo', 'Regina',
  'Leonardo', 'Fernanda', 'Iker', 'Renata', 'Sebastián', 'Daniela', 'Andrés', 'Mariana', 'Gael',
];
const APELLIDOS = [
  'Hernández', 'Martínez', 'Gómez', 'Torres', 'Sánchez', 'Morales', 'Rojas', 'Jiménez', 'Flores',
  'Vargas', 'Ortiz', 'Guzmán', 'Ramírez', 'Cruz', 'Mendoza', 'Navarro', 'Salas', 'Reyes',
];
const sinAcentos = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const NOMBRES = Array.from({ length: 36 }, (_, i) =>
  `${PILA[i % PILA.length]} ${APELLIDOS[(i * 5) % APELLIDOS.length]} ${APELLIDOS[(i * 7 + 3) % APELLIDOS.length]}`);
const CARRERAS = [
  'Ingeniería en Desarrollo de Software', 'Ingeniería en Redes', 'Ingeniería Ambiental',
  'Licenciatura en Gestión de Proyectos', 'Ingeniería en Mecatrónica',
];
const ESTUDIANTES = NOMBRES.map((nombre, i) => ({
  id: i === 0 ? 'est-ana' : `est-${String(i + 1).padStart(2, '0')}`,
  nombre,
  email: i === 0 ? 'ana.sofia@utez.edu.mx' : `${sinAcentos(nombre.split(' ')[0]).toLowerCase()}.${sinAcentos(nombre.split(' ')[1]).toLowerCase()}${i + 1}@utez.edu.mx`,
  login: i === 0,
  matricula: `2026${String(1000 + i * 37).padStart(5, '0')}`,
  carrera: CARRERAS[i % CARRERAS.length],
  // Tres pendientes de verificación; el resto vive en la zona de una ruta.
  estado: i >= 33 ? 'pendiente' : 'aprobada',
  zona: IDA[i % IDA.length].zona,
}));
const SOPORTE = { id: 'soporte-mesa', nombre: 'Mesa de ayuda UTEZ', email: 'soporte@utez.edu.mx', login: true };

// ---------------------------------------------------------------------------
// Borrado

const COLECCIONES = ['rutas', 'paradas', 'unidades', 'salidas', 'reservas', 'pagos', 'reportes', 'alertas', 'casos', 'usuarios', 'auditoria', 'kpis'];
const CUENTAS = () => [...OPERADORES, ...ESTUDIANTES, SOPORTE].filter((x) => x.login);

async function borrarPorMarca(campo) {
  for (const col of COLECCIONES) {
    const snap = await db.collection(col).where(campo, '==', true).get();
    for (const d of snap.docs) await db.recursiveDelete(d.ref);
    console.log(`${col}: ${snap.size} borrados`);
  }
}

async function borrarTodo() {
  await borrarPorMarca('semilla');
  for (const u of CUENTAS()) await auth.deleteUser(u.id).catch(() => {});
  console.log('Cuentas de acceso de ejemplo borradas.');
}

/** Espera a que los triggers de auditoría dejen de escribir. */
async function esperarAuditoria(maxSegundos = 180) {
  let ultimo = -1;
  let estables = 0;
  for (let t = 0; t < maxSegundos && estables < 3; t += 8) {
    await new Promise((r) => setTimeout(r, 8000));
    const n = (await db.collection('auditoria').count().get()).data().count;
    estables = n === ultimo ? estables + 1 : 0;
    ultimo = n;
  }
}

/** Borra lo que sembró la versión anterior del script (ids y marca `demo`). */
async function borrarAnteriorSembrado() {
  await borrarPorMarca('demo');
  const prefijo = (campo) => [campo, '>=', 'demo-'];
  const hasta = (campo) => [campo, '<', 'demo.'];
  const huerfanos = [
    ['reservas', 'salidaId'], ['reservas', 'estudianteId'], ['pagos', 'salidaId'], ['pagos', 'estudianteId'],
    ['reportes', 'reportadoPor'], ['reportes', 'salidaId'], ['alertas', 'salidaId'], ['casos', 'creadoPor'],
    ['salidas', 'rutaId'], ['viajesCompartidos', 'salidaId'],
  ];
  for (const [col, campo] of huerfanos) {
    const snap = await db.collection(col).where(...prefijo(campo)).where(...hasta(campo)).get();
    for (const d of snap.docs) await db.recursiveDelete(d.ref);
    if (snap.size) console.log(`${col} (${campo} demo-): ${snap.size} huérfanos borrados`);
  }
  // Documentos de la siembra más antigua (seed-demo-data.mjs): se reconocen por el prefijo del id.
  for (const col of ['rutas', 'paradas', 'unidades', 'salidas', 'reservas', 'pagos', 'reportes', 'alertas', 'casos', 'usuarios']) {
    const snap = await db.collection(col)
      .where(FieldPath.documentId(), '>=', 'demo-').where(FieldPath.documentId(), '<', 'demo.').get();
    for (const d of snap.docs) await db.recursiveDelete(d.ref);
    if (snap.size) console.log(`${col} (id demo-): ${snap.size} borrados`);
  }
  const viejas = ['demo-est-ana', 'demo-op-luis', 'demo-soporte'];
  for (const uid of viejas) await auth.deleteUser(uid).catch(() => {});
  console.log('Cuentas de acceso anteriores borradas.');
  // Los borrados anteriores generan eventos de auditoría que mencionan "demo": se purgan al final.
  console.log('Esperando a que la auditoría termine de registrar los borrados…');
  await esperarAuditoria();
  let purgados = 0;
  for (const d of (await db.collection('auditoria').get()).docs) {
    if (JSON.stringify(d.data()).toLowerCase().includes('demo')) { await d.ref.delete(); purgados++; }
  }
  console.log(`auditoria: ${purgados} registros con "demo" borrados`);
}

// ---------------------------------------------------------------------------
// Escritura en lotes

let lote = db.batch();
let enLote = 0;
async function poner(ref, data) {
  lote.set(ref, { ...data, semilla: true });
  if (++enLote >= 400) await vaciar();
}
async function vaciar() {
  if (enLote > 0) await lote.commit();
  lote = db.batch();
  enLote = 0;
}

async function cuentaDeAcceso(u) {
  try {
    await auth.updateUser(u.id, { email: u.email, password, displayName: u.nombre, emailVerified: true });
  } catch (e) {
    if (e.code !== 'auth/user-not-found') throw e;
    try {
      await auth.createUser({ uid: u.id, email: u.email, password, displayName: u.nombre, emailVerified: true });
    } catch (e2) {
      if (e2.code === 'auth/email-already-exists') {
        console.warn(`${u.email} ya existe con otro uid; no se creó su acceso.`);
        return;
      }
      throw e2;
    }
  }
}

// ---------------------------------------------------------------------------

/**
 * Las escrituras de la siembra disparan los triggers de auditoría y llenan la bitácora de
 * eventos "Sistema". Se borran y se reemplazan por una bitácora realista: quién hizo
 * cada cambio administrativo y cuándo, a lo largo de las últimas dos semanas.
 */
async function sembrarAuditoria(inicio, porDia) {
  console.log('Esperando a que los triggers de auditoría terminen…');
  await esperarAuditoria();
  const recientes = await db.collection('auditoria').where('timestamp', '>=', Timestamp.fromDate(inicio)).get();
  for (const d of recientes.docs) await d.ref.delete();
  console.log(`auditoria: ${recientes.size} registros automáticos de la siembra reemplazados`);

  const admins = await db.collection('usuarios').where('rol', '==', 'administrador').limit(5).get();
  const admin = admins.docs.map((d) => d.id)[0] ?? null;
  const hace = (dias, hora, minuto = 0) => ts(enMexico(-dias, hora, minuto));
  const eventos = [];
  const evento = (dias, hora, minuto, accion, entidad, entidadId, datosPrevios, datosNuevos) =>
    eventos.push({ dias, hora, minuto, accion, entidad, entidadId, datosPrevios, datosNuevos });

  RUTAS.forEach((r, i) => evento(13, 9, i * 4, 'crear_rutas', 'rutas', r.id, null, { nombre: r.nombre, descripcion: r.descripcion, activa: true }));
  UNIDADES.forEach((u, i) => evento(13, 11, i * 5, 'crear_unidades', 'unidades', u.id, null, { numeroEconomico: u.numeroEconomico, placas: u.placas, capacidad: u.capacidad, estado: 'activa' }));
  evento(12, 10, 15, 'editar_tarifas', 'config', 'tarifas', { base: 8, costoKm: 1.2 }, { base: TARIFAS.base, costoKm: TARIFAS.costoKm });
  evento(12, 10, 40, 'editar_tarifas', 'config', 'tarifas', { porcentajeOperador: 0.65 }, { porcentajeOperador: TARIFAS.porcentajeOperador });
  OPERADORES.filter((o) => o.estado === 'aprobada').forEach((o, i) => evento(11, 12, i * 7, 'cambiar_verificacion', 'usuarios', o.id, { estadoVerificacion: 'pendiente' }, { estadoVerificacion: 'aprobada' }));
  ESTUDIANTES.filter((e) => e.estado === 'aprobada').forEach((e, i) => {
    const dias = 10 - (i % 8);
    evento(dias, 8 + (i % 6), (i * 11) % 60, 'cambiar_verificacion', 'usuarios', e.id, { estadoVerificacion: 'pendiente' }, { estadoVerificacion: 'aprobada' });
  });
  evento(9, 16, 5, 'cambiar_rol', 'usuarios', 'op-marco', { rol: 'estudiante' }, { rol: 'operador' });
  evento(8, 13, 30, 'editar_rutas', 'rutas', 'ruta-temixco-utez', { descripcion: 'Por Acatlipa.' }, { descripcion: 'Por Acatlipa y Palmira.' });
  evento(7, 9, 20, 'editar_paradas', 'paradas', 'par-jiutepec-utez-2', { nombre: 'Jiutepec' }, { nombre: 'Jiutepec Centro' });
  evento(6, 15, 0, 'editar_unidades', 'unidades', 'unidad-04', { estado: 'activa' }, { estado: 'enTaller' });
  const algunaSalida = Object.values(porDia).flatMap((d) => d.salidas).find((x) => x.estado === 'programada' || x.estado === 'finalizada');
  if (algunaSalida) evento(5, 8, 45, 'editar_salidas', 'salidas', algunaSalida.id, { operadorId: 'op-rosa' }, { operadorId: algunaSalida.operadorId });
  const canceladas = Object.values(porDia).flatMap((d) => d.salidas).filter((x) => x.estado === 'cancelada');
  canceladas.slice(0, 4).forEach((x, i) => evento(Math.max(0, 4 - i), 7, 10 + i * 9, 'cancelar_salida', 'salidas', x.id, { estado: 'programada' }, { estado: 'cancelada' }));
  evento(3, 12, 10, 'editar_unidades', 'unidades', 'unidad-02', { capacidad: 12 }, { capacidad: 15 });
  evento(2, 10, 50, 'cambiar_verificacion', 'usuarios', 'op-jorge', { estadoVerificacion: 'aprobada' }, { estadoVerificacion: 'pendiente' });
  evento(1, 9, 35, 'crear_salidas', 'salidas', `sal-${claveDia(enMexico(2, 0))}-cuernavaca-utez-7`, null, { estado: 'programada', operadorId: 'op-luis', asientosTotales: 20 });

  const lote2 = db.batch();
  for (const e of eventos) {
    lote2.set(db.collection('auditoria').doc(), {
      usuarioId: admin,
      accion: e.accion, entidad: e.entidad, entidadId: e.entidadId,
      datosPrevios: e.datosPrevios, datosNuevos: e.datosNuevos,
      busqueda: `${e.accion} ${e.entidad} ${e.entidadId} ${admin ?? 'sistema'}`.toLowerCase(),
      timestamp: hace(e.dias, e.hora, e.minuto),
      semilla: true,
    });
  }
  await lote2.commit();
  console.log(`auditoria: ${eventos.length} registros creados${admin ? '' : ' (sin administrador: aparecen como Sistema)'}`);
}

async function sembrar() {
  const inicio = new Date();
  const ahora = new Date();
  const hace = (dias) => enMexico(-dias, 9);
  const terminos = { terminosVersion: '2026-11', terminosAceptadosEn: ts(hace(30)) };

  await poner(db.doc('config/tarifas'), { ...TARIFAS, actualizadoEn: ts(ahora) });

  // Catálogo
  const paradasPorRuta = {};
  for (const r of RUTAS) {
    await poner(db.doc(`rutas/${r.id}`), {
      nombre: r.nombre, descripcion: r.descripcion, activa: true, creadoEn: ts(hace(40)), actualizadoEn: ts(hace(40)),
    });
    paradasPorRuta[r.id] = r.paradas.map((p, i) => ({ ...p, id: `${r.id.replace('ruta-', 'par-')}-${i + 1}`, orden: i + 1 }));
    for (const p of paradasPorRuta[r.id]) {
      await poner(db.doc(`paradas/${p.id}`), {
        rutaId: r.id, nombre: p.nombre, orden: p.orden, ubicacion: new GeoPoint(p.lat, p.lng), activa: true,
      });
    }
  }

  for (const u of UNIDADES) {
    const { id, ...campos } = u;
    await poner(db.doc(`unidades/${id}`), {
      ...campos, asignable: u.estado === 'activa', creadoEn: ts(hace(60)), actualizadoEn: ts(hace(2)),
      ...(u.estado === 'enTaller' ? { motivoNoAsignable: 'En taller por mantenimiento' } : {}),
    });
    const vence = (dias) => ts(enMexico(dias, 12));
    const docs = { tarjetaCirculacion: 400, refrendo: id === 'unidad-02' ? 12 : 200, seguro: 150, verificacion: id === 'unidad-04' ? -5 : 90, permiso: 300 };
    for (const [tipo, dias] of Object.entries(docs)) {
      await poner(db.doc(`unidades/${id}/documentos/${tipo}`), { vence: vence(dias), subidoEn: ts(hace(30)) });
    }
    await poner(db.doc(`unidades/${id}/mantenimientos/m1`), {
      tipo: 'preventivo', fecha: ts(hace(45)), taller: 'Servicio Automotriz del Sur, Cuernavaca',
      descripcion: 'Cambio de aceite, filtros y revisión de frenos.', costo: 2850, kilometraje: 48200, evidencias: [],
    });
    if (id === 'unidad-04') {
      await poner(db.doc(`unidades/${id}/mantenimientos/m2`), {
        tipo: 'correctivo', fecha: ts(hace(2)), taller: 'Taller Mecánico Zapata',
        descripcion: 'Falla en el sistema de enfriamiento; en reparación.', costo: 6400, kilometraje: 91350, evidencias: [],
      });
    }
  }

  // Personas
  for (const o of OPERADORES) {
    await poner(db.doc(`usuarios/${o.id}`), {
      email: o.email, nombreCompleto: o.nombre, rol: 'operador', estadoVerificacion: o.estado,
      telefono: `777${String(1000000 + Math.floor(azar() * 8999999))}`,
      licenciaVence: ts(enMexico(o.id === 'op-rosa' ? 20 : 500, 12)),
      creadoEn: ts(hace(50)), ...terminos,
    });
    const tipos = ['licencia', 'ine', 'selfie', 'psicometrico'];
    for (const tipo of tipos) {
      await poner(db.doc(`usuarios/${o.id}/expediente/${tipo}`), {
        estado: o.estado === 'aprobada' ? 'aprobado' : 'enRevision',
        subidoEn: ts(hace(o.estado === 'aprobada' ? 48 : 1)),
        ...(tipo === 'licencia' ? { vence: ts(enMexico(o.id === 'op-rosa' ? 20 : 500, 12)) } : {}),
      });
    }
  }
  for (const e of ESTUDIANTES) {
    await poner(db.doc(`usuarios/${e.id}`), {
      email: e.email, nombreCompleto: e.nombre, rol: 'estudiante', estadoVerificacion: e.estado,
      matricula: e.matricula, carrera: e.carrera, telefono: `777${String(2000000 + Math.floor(azar() * 7999999))}`,
      contactoEmergencia: { nombre: 'Familiar de ' + e.nombre.split(' ')[0], parentesco: 'Madre', telefono: '7770000000' },
      creadoEn: ts(hace(e.estado === 'pendiente' ? 1 : 35)), ...terminos,
    });
  }
  await poner(db.doc(`usuarios/${SOPORTE.id}`), {
    email: SOPORTE.email, nombreCompleto: SOPORTE.nombre, rol: 'soporte', estadoVerificacion: 'aprobada', creadoEn: ts(hace(40)), ...terminos,
  });

  // Salidas: 14 días atrás, hoy y 3 días adelante; ida 7:00 y regreso 15:00
  const aprobados = ESTUDIANTES.filter((e) => e.estado === 'aprobada');
  const operadoresActivos = OPERADORES.filter((o) => o.estado === 'aprobada');
  const unidadesActivas = UNIDADES.filter((u) => u.estado === 'activa');
  const porDia = {};
  let n = 0;

  for (let dia = -14; dia <= 3; dia++) {
    const fechaBase = enMexico(dia, 0);
    // Sin fines de semana, salvo hoy: así siempre hay viajes del día que mostrar.
    const finDeSemana = [0, 6].includes(new Date(fechaBase.getTime() - 6 * 3600_000).getUTCDay());
    if (finDeSemana && dia !== 0) continue;
    for (const [ri, r] of RUTAS.entries()) {
      for (const hora of r.horas) {
        n++;
        const id = `sal-${claveDia(fechaBase)}-${r.id.replace('ruta-', '')}-${hora}`;
        const salida = enMexico(dia, hora, ri * 10);
        const operador = operadoresActivos[(ri + (r.sentido === 'regreso' ? 1 : 0)) % operadoresActivos.length];
        const unidad = unidadesActivas[ri % unidadesActivas.length];
        const zonaIndice = IDA.findIndex((z) => z.zona === r.zona);
        const paradas = paradasPorRuta[r.id];

        let estado = 'programada';
        if (dia < 0) estado = azar() < 0.05 ? 'cancelada' : 'finalizada';
        if (dia === 0) {
          if (hora === 7) estado = 'finalizada';
          if (hora === 15 && zonaIndice === 0) estado = 'enCurso';
          if (hora === 15 && zonaIndice === 2) estado = 'cancelada';
        }
        const retraso = Math.floor(azar() * 12) - 2; // minutos
        const iniciadaEn = ['finalizada', 'enCurso'].includes(estado) ? min(salida, Math.max(0, retraso)) : null;
        const finalizadaEn = estado === 'finalizada' ? min(iniciadaEn, 40 + Math.floor(azar() * 15)) : null;

        // Pasajeros
        const ocupacion = Math.min(unidad.capacidad, 6 + Math.floor(azar() * (unidad.capacidad - 4)));
        const deLaRuta = aprobados.filter((e) => e.zona === r.zona);
        const pasajeros = [...deLaRuta].sort(() => azar() - 0.5).slice(0, Math.min(ocupacion, deLaRuta.length));
        if (dia >= 0 && hora === 15 && zonaIndice === 0 && !pasajeros.some((p) => p.id === 'est-ana')) pasajeros[0] = aprobados[0];

        const reservas = [];
        for (const p of pasajeros) {
          const parada = elegir(paradas.slice(0, -1));
          const km = distanciaKm(parada, paradas[paradas.length - 1]);
          const monto = Math.round((TARIFAS.base + km * TARIFAS.costoKm) * 100) / 100;
          let estadoReserva = 'reservada';
          if (estado === 'finalizada') estadoReserva = azar() < 0.1 ? 'noShow' : 'abordada';
          if (estado === 'enCurso') estadoReserva = parada.orden <= 2 ? 'abordada' : 'reservada';
          if (estado === 'cancelada') estadoReserva = 'cancelada';
          if (estado === 'programada' && azar() < 0.15) estadoReserva = 'pendientePago';
          reservas.push({ p, parada, monto, estado: estadoReserva });
        }
        const ocupados = reservas.filter((x) => x.estado !== 'cancelada').length;

        const doc = {
          rutaId: r.id, operadorId: operador.id, operadorNombre: operador.nombre, unidadId: unidad.id, unidad: `${unidad.numeroEconomico} · ${unidad.placas}`,
          fechaHoraSalida: ts(salida), estado, asientosTotales: unidad.capacidad,
          asientosDisponibles: unidad.capacidad - ocupados, actualizadoEn: ts(finalizadaEn ?? iniciadaEn ?? salida),
          ...(iniciadaEn ? { iniciadaEn: ts(iniciadaEn) } : {}),
          ...(finalizadaEn ? { finalizadaEn: ts(finalizadaEn), paradaActual: paradas.length - 1 } : {}),
          ...(estado === 'cancelada' ? { motivoCancelacion: 'Unidad sin disponibilidad' } : {}),
        };
        if (estado === 'enCurso') {
          // Entre la parada 2 y la 3, a 38 km/h.
          const a = paradas[1];
          const b = paradas[2];
          Object.assign(doc, {
            paradaActual: 1,
            ubicacionActual: new GeoPoint((a.lat + b.lat) / 2, (a.lng + b.lng) / 2),
            ubicacionEn: ts(new Date(Date.now() - 20_000)),
            velocidadKmh: 38,
          });
        }
        await poner(db.doc(`salidas/${id}`), doc);

        const dk = claveDia(salida);
        porDia[dk] ??= { salidas: [], reservas: [], pagos: [], alertas: [], reportes: [] };
        porDia[dk].salidas.push({ ...doc, id, rutaId: r.id, fechaHoraSalida: salida, iniciadaEn, estado });

        for (const x of reservas) {
          const rid = `${id}_${x.p.id}`;
          const creada = min(salida, -(60 * 24 + Math.floor(azar() * 600)));
          await poner(db.doc(`reservas/${rid}`), {
            salidaId: id, estudianteId: x.p.id, paradaId: x.parada.id, estado: x.estado,
            creadaEn: ts(creada), actualizadoEn: ts(creada),
            ...(x.estado === 'abordada' ? { abordadaEn: ts(min(iniciadaEn ?? salida, x.parada.orden * 6)) } : {}),
          });
          porDia[dk].reservas.push({ estado: x.estado });
          if (x.estado === 'pendientePago') continue;
          const pago = {
            reservaId: rid, salidaId: id, estudianteId: x.p.id, monto: x.monto, moneda: 'MXN',
            pagoOperador: Math.round(x.monto * TARIFAS.porcentajeOperador * 100) / 100,
            estado: 'aprobado', proveedor: 'mercadoPago', externalId: `mp-${n}-${x.p.id}`,
            creadoEn: ts(min(creada, 3)), aprobadoEn: ts(min(creada, 4)),
            ...(x.estado === 'cancelada' ? { requiereReembolso: true } : {}),
          };
          await poner(db.doc(`pagos/${rid}`), pago);
          porDia[dk].pagos.push(pago);
        }

        // Incidentes ocasionales
        if (estado === 'finalizada' && azar() < 0.18) {
          const tipo = elegir(['retraso', 'trafico', 'trafico', 'unidad', 'conduccion']);
          const autor = elegir(pasajeros);
          const descripciones = {
            retraso: 'La unidad salió tarde de la primera parada.',
            trafico: 'Tráfico pesado sobre la avenida por obras.',
            unidad: 'El aire acondicionado no funciona.',
            conduccion: 'El operador frenó bruscamente varias veces.',
          };
          await poner(db.doc(`reportes/rep-${n}`), {
            reportadoPor: autor.id, salidaId: id, tipo, descripcion: descripciones[tipo],
            estado: dia < -3 ? 'cerrado' : elegir(['abierto', 'enRevision']), creadoEn: ts(min(iniciadaEn, 15)),
          });
          porDia[dk].reportes.push({ tipo });
        }
      }
    }
  }

  // Alertas: un pánico atendido hace días y un desvío abierto en el viaje en curso
  const salidaEnCurso = `sal-${claveDia(enMexico(0, 0))}-utez-cuernavaca-15`;
  const salidaPasada = Object.values(porDia).flatMap((d) => d.salidas).find((s) => s.estado === 'finalizada');
  await poner(db.doc('alertas/alerta-desvio'), {
    tipo: 'desvio', prioridad: 'alta', salidaId: salidaEnCurso, rutaId: 'ruta-utez-cuernavaca', operadorId: 'op-luis',
    estado: 'abierta', motivo: 'La unidad salió del trazo de la ruta por más de 3 minutos.',
    ubicacion: new GeoPoint(18.9040, -99.2340), creadaEn: ts(new Date(Date.now() - 4 * 60_000)),
  });
  if (salidaPasada) {
    const zonaPasada = RUTAS.find((r) => r.id === salidaPasada.rutaId).zona;
    const quienPanico = aprobados.find((e) => e.zona === zonaPasada && e.id !== 'est-ana');
    await poner(db.doc('alertas/alerta-panico'), {
      tipo: 'panico', prioridad: 'maxima', rutaId: salidaPasada.rutaId, operadorId: salidaPasada.operadorId,
      salidaId: salidaPasada.id,
      activadaPor: quienPanico.id, rol: 'estudiante', nombre: quienPanico.nombre, estado: 'cerrada',
      motivo: 'Pasajera con malestar; se atendió en la siguiente parada.',
      creadaEn: ts(min(salidaPasada.iniciadaEn, 20)), cerradaEn: ts(min(salidaPasada.iniciadaEn, 35)),
    });
    porDia[claveDia(salidaPasada.fechaHoraSalida)].alertas.push({ tipo: 'panico' });
  }

  // Soporte
  const casos = [
    { id: 'caso-1', autor: ESTUDIANTES[0], tipo: 'ayuda', asunto: 'No me llegó el QR después de pagar', estado: 'enAtencion',
      chat: [['autor', 'Pagué la reserva de hoy pero la app no me muestra el pase.'], ['soporte', 'Ya revisamos tu pago y está aprobado. Cierra y abre la app; si no aparece, avísanos.']] },
    { id: 'caso-2', autor: OPERADORES[1], tipo: 'unidadDescompuesta', asunto: 'UT-04 no enciende', estado: 'cerrado',
      chat: [['autor', 'La unidad UT-04 se sobrecalentó en Zapata.'], ['soporte', 'Enviamos la UT-03 de relevo. La UT-04 pasa a taller.'], ['autor', 'Gracias, ya llegó el relevo.']] },
    { id: 'caso-3', autor: ESTUDIANTES[5], tipo: 'reporteOperador', asunto: 'El operador no esperó en Palmira', estado: 'abierto',
      chat: [['autor', 'Llegué a la parada a la hora y la unidad ya se había ido.']] },
  ];
  for (const c of casos) {
    const inicio = enMexico(c.estado === 'cerrado' ? -6 : 0, 8);
    await poner(db.doc(`casos/${c.id}`), {
      creadoPor: c.autor.id, nombre: c.autor.nombre, tipo: c.tipo, asunto: c.asunto, estado: c.estado,
      creadoEn: ts(inicio), actualizadoEn: ts(min(inicio, c.chat.length * 10)),
    });
    for (const [i, [quien, texto]] of c.chat.entries()) {
      await poner(db.doc(`casos/${c.id}/mensajes/m${i + 1}`), {
        autor: quien === 'autor' ? c.autor.id : SOPORTE.id, texto, creadoEn: ts(min(inicio, i * 10)),
      });
    }
  }

  // KPIs de los días pasados con la misma fórmula que Cloud Functions
  if (calcularKpisDia) {
    const hoy = claveDia(new Date());
    for (const [clave, d] of Object.entries(porDia)) {
      if (clave >= hoy) continue;
      const kpis = calcularKpisDia(d);
      await poner(db.doc(`kpis/${clave}`), { ...kpis, fecha: clave, calculadoEn: ts(new Date()) });
    }
  }

  await vaciar();

  for (const u of CUENTAS()) await cuentaDeAcceso(u);

  await sembrarAuditoria(inicio, porDia);

  const totales = Object.values(porDia).reduce(
    (t, d) => ({ salidas: t.salidas + d.salidas.length, reservas: t.reservas + d.reservas.length, pagos: t.pagos + d.pagos.length }),
    { salidas: 0, reservas: 0, pagos: 0 },
  );
  console.log(`Listo en ${projectId}: ${RUTAS.length} rutas, ${UNIDADES.length} unidades, ${OPERADORES.length} operadores, ` +
    `${ESTUDIANTES.length} estudiantes, ${totales.salidas} salidas, ${totales.reservas} reservas, ${totales.pagos} pagos.`);
  console.log('Acceso: ana.sofia@utez.edu.mx, luis.ramirez@utez.edu.mx y soporte@utez.edu.mx (contraseña: SEED_PASSWORD).');
}

(borrarAnterior ? borrarAnteriorSembrado()
  : borrar ? borrarTodo()
  : soloCuentas ? Promise.all(CUENTAS().map(cuentaDeAcceso)).then(() => console.log('Contraseñas de las cuentas de acceso actualizadas.'))
  : sembrar()).catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
