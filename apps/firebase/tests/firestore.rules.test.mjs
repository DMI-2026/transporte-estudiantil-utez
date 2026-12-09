import { test, before, after, beforeEach } from 'node:test';
import { assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, query, setDoc, updateDoc, deleteDoc, where, writeBatch, GeoPoint } from 'firebase/firestore';

import { UIDS, anonimo, como, crearEntorno, sembrar } from './helpers.mjs';

let env;

before(async () => {
  env = await crearEntorno();
});

beforeEach(async () => {
  await env.clearFirestore();
  await sembrar(env);
});

after(async () => {
  await env.cleanup();
});

// --- usuarios ---------------------------------------------------------------

test('usuarios: cada quien lee su perfil; el admin lee cualquiera; un anónimo no lee', async () => {
  await assertSucceeds(getDoc(doc(como(env, UIDS.estudiante), 'usuarios', UIDS.estudiante)));
  await assertFails(getDoc(doc(como(env, UIDS.estudiante), 'usuarios', UIDS.operador)));
  await assertSucceeds(getDoc(doc(como(env, UIDS.admin), 'usuarios', UIDS.estudiante)));
  await assertFails(getDoc(doc(anonimo(env), 'usuarios', UIDS.estudiante)));
});

test('usuarios: el cliente no cambia rol, estadoVerificacion ni email', async () => {
  const yo = doc(como(env, UIDS.estudiante), 'usuarios', UIDS.estudiante);
  await assertFails(updateDoc(yo, { rol: 'administrador' }));
  await assertFails(updateDoc(yo, { estadoVerificacion: 'rechazada' }));
  // Escribir el mismo valor no cambia nada: no cuenta como modificación.
  const pendiente = doc(como(env, UIDS.estudiantePendiente), 'usuarios', UIDS.estudiantePendiente);
  await assertFails(updateDoc(pendiente, { estadoVerificacion: 'aprobada' }));
  await assertFails(updateDoc(yo, { email: 'otro@utez.edu.mx' }));
});

test('usuarios: aprobado no cambia su identidad sin reverificar; pendiente sí corrige sus datos (#134)', async () => {
  const yo = doc(como(env, UIDS.estudiante), 'usuarios', UIDS.estudiante);
  await assertFails(updateDoc(yo, { nombreCompleto: 'Otra persona' }));
  await assertFails(updateDoc(yo, { matricula: '20230000' }));
  await assertFails(updateDoc(yo, { fotoCredencialUrl: 'https://firebasestorage.googleapis.com/otra.jpg' }));
  await assertFails(updateDoc(yo, { campoInventado: true }));
  await assertSucceeds(
    updateDoc(yo, {
      telefono: '7771234567',
      contactoEmergencia: { nombre: 'Ana', parentesco: 'Madre', telefono: '7770000000' },
      preferenciasNotificacion: { recordatoriosSalida: true },
      terminosVersion: '1.0',
      terminosAceptadosEn: new Date(),
      actualizadoEn: new Date(),
    }),
  );

  const pendiente = doc(como(env, UIDS.estudiantePendiente), 'usuarios', UIDS.estudiantePendiente);
  await assertSucceeds(
    updateDoc(pendiente, {
      nombreCompleto: 'Nombre corregido',
      matricula: '20231234',
      fotoCredencialUrl: 'https://firebasestorage.googleapis.com/cred.jpg',
    }),
  );
  await assertFails(updateDoc(pendiente, { campoInventado: true }));
});

test('usuarios: al registrarse solo se permite estudiante u operador en estado pendiente', async () => {
  const nuevo = (rol, estado) =>
    setDoc(doc(como(env, 'nuevo-uid'), 'usuarios', 'nuevo-uid'), {
      email: 'n@utez.edu.mx',
      rol,
      estadoVerificacion: estado,
      creadoEn: new Date(),
    });
  await assertFails(nuevo('administrador', 'pendiente'));
  await assertFails(nuevo('estudiante', 'aprobada'));
  await assertSucceeds(nuevo('estudiante', 'pendiente'));
});

// --- catálogo ---------------------------------------------------------------

test('rutas: solo cuentas aprobadas leen; solo el admin escribe', async () => {
  await assertSucceeds(getDoc(doc(como(env, UIDS.estudiante), 'rutas', 'r1')));
  await assertFails(getDoc(doc(como(env, UIDS.estudiantePendiente), 'rutas', 'r1')));
  await assertFails(updateDoc(doc(como(env, UIDS.estudiante), 'rutas', 'r1'), { activa: false }));
  await assertSucceeds(updateDoc(doc(como(env, UIDS.admin), 'rutas', 'r1'), { activa: false }));
});

// --- salidas y QR -----------------------------------------------------------

test('salidas: el operador asignado cambia estado; no puede reasignarse la salida', async () => {
  const salida = doc(como(env, UIDS.operador), 'salidas', 's1');
  await assertSucceeds(updateDoc(salida, { estado: 'enCurso', actualizadoEn: new Date() }));
  await assertFails(updateDoc(salida, { operadorId: UIDS.otroOperador }));
  await assertFails(
    updateDoc(doc(como(env, UIDS.otroOperador), 'salidas', 's1'), { estado: 'enCurso' }),
  );
});

test('QR: lo lee el operador asignado o el admin; nadie más lo lee y nadie lo escribe', async () => {
  const ruta = ['salidas', 's1', 'privado', 'qr'];
  await assertSucceeds(getDoc(doc(como(env, UIDS.operador), ...ruta)));
  await assertSucceeds(getDoc(doc(como(env, UIDS.admin), ...ruta)));
  await assertFails(getDoc(doc(como(env, UIDS.otroOperador), ...ruta)));
  await assertFails(getDoc(doc(como(env, UIDS.estudiante), ...ruta)));
  await assertFails(updateDoc(doc(como(env, UIDS.admin), ...ruta), { tokenHash: 'nuevo' }));
  await assertFails(updateDoc(doc(como(env, UIDS.operador), ...ruta), { tokenHash: 'nuevo' }));
});

test('salidas: el operador registra parada y horas; no cambia el cupo', async () => {
  const salida = doc(como(env, UIDS.operador), 'salidas', 's1');
  await assertSucceeds(
    updateDoc(salida, {
      estado: 'enCurso',
      paradaActual: 0,
      iniciadaEn: new Date(),
      finalizadaEn: new Date(),
      actualizadoEn: new Date(),
    }),
  );
  await assertFails(updateDoc(salida, { asientosTotales: 99 }));
  await assertSucceeds(updateDoc(salida, { llegadaParadaEn: new Date() }));
  await assertSucceeds(
    updateDoc(salida, { ubicacionActual: new GeoPoint(18.85, -99.2), ubicacionEn: new Date(), velocidadKmh: 42 }),
  );
  // Lo que calcula el servidor no lo toca el operador (#120).
  await assertFails(updateDoc(salida, { verificacionBienestar: null }));
  // Avanzar de parada solo lo hace registrarLlegada, que valida el GPS (#115).
  await assertFails(updateDoc(salida, { paradaActual: 2 }));
  // Tampoco se puede reiniciar a 0 a mitad del viaje (solo al pasar a enCurso).
  await env.withSecurityRulesDisabled(async (ctx) => {
    await updateDoc(doc(ctx.firestore(), 'salidas', 's1'), { paradaActual: 2 });
  });
  await assertFails(updateDoc(salida, { paradaActual: 0, actualizadoEn: new Date() }));
  await assertFails(setDoc(doc(como(env, UIDS.operador), 'salidas', 's1', 'llegadasManuales', 'x'), { motivo: 'yo' }));
  await assertSucceeds(getDoc(doc(como(env, UIDS.admin), 'salidas', 's1', 'llegadasManuales', 'x')));
});

// --- reservas ---------------------------------------------------------------

test('reservas: el id debe ser {salidaId}_{uid} y la cuenta debe estar aprobada', async () => {
  const datos = (uid) => ({
    salidaId: 's1',
    estudianteId: uid,
    paradaId: 'p1',
    estado: 'pendientePago',
    creadaEn: new Date(),
  });
  const otroEst = 'est-aprobado-2';
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'usuarios', otroEst), {
      email: 'x@utez.edu.mx',
      rol: 'estudiante',
      estadoVerificacion: 'aprobada',
      creadoEn: new Date(),
    });
  });

  await assertFails(
    setDoc(doc(como(env, otroEst), 'reservas', `s1_${otroEst}`), { ...datos(otroEst), estado: 'reservada' }),
  );
  await assertSucceeds(setDoc(doc(como(env, otroEst), 'reservas', `s1_${otroEst}`), datos(otroEst)));
  await assertFails(setDoc(doc(como(env, otroEst), 'reservas', 'id-libre'), datos(otroEst)));
  await assertFails(
    setDoc(
      doc(como(env, UIDS.estudiantePendiente), 'reservas', `s1_${UIDS.estudiantePendiente}`),
      datos(UIDS.estudiantePendiente),
    ),
  );
});

test('reservas: el estudiante no se marca a sí mismo como abordada; el operador asignado sí', async () => {
  const id = `s1_${UIDS.estudiante}`;
  await assertFails(updateDoc(doc(como(env, UIDS.estudiante), 'reservas', id), { estado: 'abordada' }));
  await assertSucceeds(
    updateDoc(doc(como(env, UIDS.operador), 'reservas', id), {
      estado: 'abordada',
      actualizadoEn: new Date(),
    }),
  );
  await assertFails(
    updateDoc(doc(como(env, UIDS.otroOperador), 'reservas', id), { estado: 'abordada' }),
  );
});

test('reservas: el estudiante no confirma su propia reserva; solo la cancela o cambia de parada', async () => {
  const id = `s1_${UIDS.estudiante}`;
  await env.withSecurityRulesDisabled(async (ctx) => {
    await updateDoc(doc(ctx.firestore(), 'reservas', id), { estado: 'pendientePago' });
  });
  const ref = doc(como(env, UIDS.estudiante), 'reservas', id);
  await assertFails(updateDoc(ref, { estado: 'reservada' }));
  await assertSucceeds(updateDoc(ref, { paradaId: 'p2' }));
  await assertSucceeds(updateDoc(ref, { estado: 'cancelada' }));
  await assertFails(updateDoc(ref, { estado: 'reservada' }));
  await assertSucceeds(updateDoc(ref, { estado: 'pendientePago' }));
});

test('reservas: el estudiante puede leer su reserva aún inexistente, no la de otro', async () => {
  const db = como(env, UIDS.estudiante);
  await assertSucceeds(getDoc(doc(db, 'reservas', `s-nueva_${UIDS.estudiante}`)));
  await assertFails(getDoc(doc(db, 'reservas', 's-nueva_otro-uid')));
});

test('reservas: el operador no aborda una reserva sin pagar', async () => {
  const id = `s1_${UIDS.estudiante}`;
  await env.withSecurityRulesDisabled(async (ctx) => {
    await updateDoc(doc(ctx.firestore(), 'reservas', id), { estado: 'pendientePago' });
  });
  const ref = doc(como(env, UIDS.operador), 'reservas', id);
  await assertFails(updateDoc(ref, { estado: 'abordada', actualizadoEn: new Date() }));
  await assertFails(updateDoc(ref, { estado: 'reservada', actualizadoEn: new Date() }));
});

test('salidas: el estudiante descuenta un asiento solo al crear su reserva y lo regresa al cancelar', async () => {
  const otroEst = 'est-aprobado-3';
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'usuarios', otroEst), {
      email: 'y@utez.edu.mx',
      rol: 'estudiante',
      estadoVerificacion: 'aprobada',
      creadoEn: new Date(),
    });
  });
  const db = como(env, otroEst);
  const salida = doc(db, 'salidas', 's1');
  const reserva = doc(db, 'reservas', `s1_${otroEst}`);
  const datos = {
    salidaId: 's1',
    estudianteId: otroEst,
    paradaId: 'p1',
    estado: 'pendientePago',
    creadaEn: new Date(),
  };

  await assertFails(updateDoc(salida, { asientosDisponibles: 39 }));

  const dosAsientos = writeBatch(db);
  dosAsientos.set(reserva, datos);
  dosAsientos.update(salida, { asientosDisponibles: 38 });
  await assertFails(dosAsientos.commit());

  const reservar = writeBatch(db);
  reservar.set(reserva, datos);
  reservar.update(salida, { asientosDisponibles: 39, actualizadoEn: new Date() });
  await assertSucceeds(reservar.commit());

  await assertFails(updateDoc(salida, { asientosDisponibles: 40 }));

  const cancelar = writeBatch(db);
  cancelar.update(reserva, { estado: 'cancelada' });
  cancelar.update(salida, { asientosDisponibles: 40, actualizadoEn: new Date() });
  await assertSucceeds(cancelar.commit());

  await assertFails(updateDoc(salida, { estado: 'cancelada' }));
});

// --- expediente del operador ------------------------------------------------

test('expediente: el operador sube sus documentos en revisión; no se aprueba a sí mismo', async () => {
  const opNuevo = 'op-nuevo';
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'usuarios', opNuevo), {
      email: 'op@correo.com',
      rol: 'operador',
      estadoVerificacion: 'pendiente',
      creadoEn: new Date(),
    });
  });
  const db = como(env, opNuevo);
  const licencia = doc(db, 'usuarios', opNuevo, 'expediente', 'licencia');
  const subido = {
    archivo: `expedientes/${opNuevo}/licencia/frente.jpg`,
    estado: 'enRevision',
    vence: new Date('2028-05-01'),
    subidoEn: new Date(),
  };

  await assertSucceeds(setDoc(licencia, subido));
  await assertSucceeds(getDoc(licencia));
  await assertFails(setDoc(licencia, { ...subido, estado: 'aprobado' }));
  await assertFails(setDoc(licencia, { ...subido, motivo: 'yo mismo' }));
  await assertFails(setDoc(doc(db, 'usuarios', opNuevo, 'expediente', 'cualquiera'), subido));
  await assertFails(setDoc(doc(db, 'usuarios', opNuevo, 'expediente', 'ine'), { ...subido, archivo: 'expedientes/otro/ine/a.jpg' }));

  // Otro usuario no lee ni escribe; el admin lee y decide.
  await assertFails(getDoc(doc(como(env, UIDS.estudiante), 'usuarios', opNuevo, 'expediente', 'licencia')));
  await assertFails(setDoc(doc(como(env, UIDS.estudiante), 'usuarios', opNuevo, 'expediente', 'ine'), subido));
  const comoAdmin = doc(como(env, UIDS.admin), 'usuarios', opNuevo, 'expediente', 'licencia');
  await assertSucceeds(getDoc(comoAdmin));
  await assertSucceeds(updateDoc(comoAdmin, { estado: 'aprobado' }));

  // Aprobado ya no lo cambia el operador.
  await assertFails(setDoc(licencia, subido));
  // Un estudiante no tiene expediente.
  await assertFails(
    setDoc(doc(como(env, UIDS.estudiante), 'usuarios', UIDS.estudiante, 'expediente', 'licencia'), {
      ...subido,
      archivo: `expedientes/${UIDS.estudiante}/licencia/a.jpg`,
    }),
  );
});

test('salidas: el admin solo asigna operadores aprobados', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'usuarios', 'op-pendiente'), {
      email: 'p@correo.com',
      rol: 'operador',
      estadoVerificacion: 'pendiente',
      creadoEn: new Date(),
    });
  });
  const db = como(env, UIDS.admin);
  const nueva = {
    rutaId: 'r1',
    fechaHoraSalida: new Date(),
    estado: 'programada',
    asientosTotales: 20,
    asientosDisponibles: 20,
  };
  await assertSucceeds(setDoc(doc(db, 'salidas', 's-ok'), { ...nueva, operadorId: UIDS.otroOperador }));
  await assertFails(setDoc(doc(db, 'salidas', 's-pend'), { ...nueva, operadorId: 'op-pendiente' }));
  await assertFails(setDoc(doc(db, 'salidas', 's-est'), { ...nueva, operadorId: UIDS.estudiante }));
  await assertFails(updateDoc(doc(db, 'salidas', 's1'), { operadorId: 'op-pendiente' }));
  // Cambios que no tocan al operador siguen permitidos.
  await assertSucceeds(updateDoc(doc(db, 'salidas', 's1'), { asientosTotales: 30 }));
});

// --- alertas de seguridad ----------------------------------------------------

test('alertas: las lee el admin y el operador de la salida; nadie las escribe desde la app', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'alertas', 'a1'), {
      tipo: 'desvio',
      salidaId: 's1',
      operadorId: UIDS.operador,
      estado: 'abierta',
      creadaEn: new Date(),
    });
  });
  await assertSucceeds(getDoc(doc(como(env, UIDS.admin), 'alertas', 'a1')));
  await assertSucceeds(getDoc(doc(como(env, UIDS.operador), 'alertas', 'a1')));
  await assertFails(getDoc(doc(como(env, UIDS.otroOperador), 'alertas', 'a1')));
  await assertFails(getDoc(doc(como(env, UIDS.estudiante), 'alertas', 'a1')));
  await assertFails(updateDoc(doc(como(env, UIDS.operador), 'alertas', 'a1'), { estado: 'cerrada' }));
  await assertFails(setDoc(doc(como(env, UIDS.admin), 'alertas', 'a2'), { tipo: 'desvio' }));
  // El estado de vigilancia de la salida solo lo escribe el servidor.
  await assertFails(updateDoc(doc(como(env, UIDS.operador), 'salidas', 's1'), { alertaActiva: null }));
});

test('viajesCompartidos: nadie los lee ni escribe desde la app', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'viajesCompartidos', 'tok'), { salidaId: 's1', creadoPor: UIDS.operador, activo: true });
  });
  await assertFails(getDoc(doc(como(env, UIDS.operador), 'viajesCompartidos', 'tok')));
  await assertFails(getDoc(doc(como(env, UIDS.admin), 'viajesCompartidos', 'tok')));
  await assertFails(setDoc(doc(como(env, UIDS.estudiante), 'viajesCompartidos', 'otro'), { salidaId: 's1' }));
});

test('reportes de viaje: solo el operador de la salida o un pasajero con reserva reporta en ella', async () => {
  const base = (uid) => ({
    reportadoPor: uid,
    salidaId: 's1',
    tipo: 'trafico',
    descripcion: 'Tráfico',
    estado: 'abierto',
    creadoEn: new Date(),
    ubicacion: new GeoPoint(18.85, -99.2),
  });
  // est-aprobado tiene reserva en s1 (sembrada); el operador asignado también reporta.
  await assertSucceeds(setDoc(doc(como(env, UIDS.estudiante), 'reportes', 'r-est'), base(UIDS.estudiante)));
  await assertSucceeds(setDoc(doc(como(env, UIDS.operador), 'reportes', 'r-op'), base(UIDS.operador)));
  // Otro operador sin la salida asignada, no.
  await assertFails(setDoc(doc(como(env, UIDS.otroOperador), 'reportes', 'r-otro'), base(UIDS.otroOperador)));
  // Sin salida sigue permitido (reporte general).
  const general = base(UIDS.otroOperador);
  delete general.salidaId;
  await assertSucceeds(setDoc(doc(como(env, UIDS.otroOperador), 'reportes', 'r-gral'), general));
});

test('eventosConduccion: solo los lee el admin', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'eventosConduccion', 'e1'), { tipo: 'exceso', operadorId: UIDS.operador });
  });
  await assertSucceeds(getDoc(doc(como(env, UIDS.admin), 'eventosConduccion', 'e1')));
  await assertFails(getDoc(doc(como(env, UIDS.operador), 'eventosConduccion', 'e1')));
  await assertFails(setDoc(doc(como(env, UIDS.operador), 'eventosConduccion', 'e2'), { tipo: 'exceso' }));
});

test('kpis: solo los lee el admin y nadie los escribe desde la app', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'kpis', '2026-12-03'), { fecha: '2026-12-03' });
  });
  await assertSucceeds(getDoc(doc(como(env, UIDS.admin), 'kpis', '2026-12-03')));
  await assertFails(getDoc(doc(como(env, UIDS.operador), 'kpis', '2026-12-03')));
  await assertFails(setDoc(doc(como(env, UIDS.admin), 'kpis', '2026-12-04'), { fecha: 'x' }));
});

// --- soporte ----------------------------------------------------------------

test('soporte: cada quien ve sus casos; soporte y admin ven y responden todos', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'usuarios', 'soporte-1'), {
      email: 's@utez.edu.mx',
      rol: 'soporte',
      estadoVerificacion: 'aprobada',
      creadoEn: new Date(),
    });
  });
  const caso = {
    creadoPor: UIDS.estudiante,
    tipo: 'ayuda',
    asunto: 'No veo mi pase',
    estado: 'abierto',
    creadoEn: new Date(),
  };
  const ref = (uid, id = 'c1') => doc(como(env, uid), 'casos', id);
  await assertSucceeds(setDoc(ref(UIDS.estudiante), caso));
  await assertFails(setDoc(ref(UIDS.estudiante, 'c2'), { ...caso, estado: 'cerrado' }));
  await assertFails(setDoc(ref(UIDS.operador, 'c3'), caso));

  await assertSucceeds(getDoc(ref(UIDS.estudiante)));
  await assertSucceeds(getDoc(ref('soporte-1')));
  await assertSucceeds(getDoc(ref(UIDS.admin)));
  await assertFails(getDoc(ref(UIDS.operador)));

  const msg = (uid, id) => doc(como(env, uid), 'casos', 'c1', 'mensajes', id);
  const texto = (uid) => ({ autor: uid, texto: 'Hola', creadoEn: new Date() });
  await assertSucceeds(setDoc(msg(UIDS.estudiante, 'm1'), texto(UIDS.estudiante)));
  await assertSucceeds(setDoc(msg('soporte-1', 'm2'), texto('soporte-1')));
  await assertFails(setDoc(msg(UIDS.operador, 'm3'), texto(UIDS.operador)));
  await assertFails(setDoc(msg(UIDS.estudiante, 'm4'), texto('soporte-1')));
  await assertFails(setDoc(msg(UIDS.estudiante, 'm5'), { ...texto(UIDS.estudiante), texto: '' }));
  await assertSucceeds(getDoc(msg(UIDS.estudiante, 'm2')));
  await assertFails(getDoc(msg(UIDS.operador, 'm2')));

  // Solo soporte o admin cambian el estado; el autor no se lo cierra.
  await assertSucceeds(updateDoc(ref('soporte-1'), { estado: 'enAtencion' }));
  await assertFails(updateDoc(ref(UIDS.estudiante), { estado: 'cerrado' }));

  // unidadDescompuesta solo con salida propia; no con salidaId ajeno.
  const casoUnidad = {
    creadoPor: UIDS.operador,
    tipo: 'unidadDescompuesta',
    asunto: 'Se descompuso',
    estado: 'abierto',
    salidaId: 's1',
    creadoEn: new Date(),
  };
  await assertSucceeds(setDoc(ref(UIDS.operador, 'c-unidad'), casoUnidad));
  await assertFails(
    setDoc(ref(UIDS.otroOperador, 'c-ajena'), { ...casoUnidad, creadoPor: UIDS.otroOperador }),
  );
  await assertSucceeds(
    setDoc(ref(UIDS.estudiante, 'c-pasajero'), {
      ...casoUnidad,
      creadoPor: UIDS.estudiante,
      asunto: 'El camión no arranca',
    }),
  );

  // Soporte cancela solo salidas con aviso de unidad descompuesta.
  await assertFails(updateDoc(doc(como(env, 'soporte-1'), 'salidas', 's1'), { estado: 'cancelada' }));
  await env.withSecurityRulesDisabled(async (ctx) => {
    await updateDoc(doc(ctx.firestore(), 'salidas', 's1'), {
      avisoRetraso: { texto: 'Unidad descompuesta', casoId: 'c-unidad' },
    });
  });
  await assertSucceeds(updateDoc(doc(como(env, 'soporte-1'), 'salidas', 's1'), { estado: 'cancelada' }));
  await assertFails(updateDoc(doc(como(env, 'soporte-1'), 'salidas', 's1'), { asientosTotales: 5 }));
  await assertFails(updateDoc(doc(como(env, 'soporte-1'), 'usuarios', UIDS.estudiante), { estadoVerificacion: 'aprobada' }));
  await assertFails(getDoc(doc(como(env, 'soporte-1'), 'pagos', 'pago1')));
});

// --- unidades ---------------------------------------------------------------

test('unidades: solo el admin las edita; una unidad no asignable no se pone en una salida', async () => {
  const unidad = {
    placas: 'ABC-123',
    numeroEconomico: '07',
    capacidad: 40,
    estado: 'activa',
    asignable: true,
  };
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'unidades', 'u-ok'), unidad);
    await setDoc(doc(ctx.firestore(), 'unidades', 'u-taller'), { ...unidad, estado: 'enTaller', asignable: false });
  });
  const admin = como(env, UIDS.admin);
  await assertSucceeds(setDoc(doc(admin, 'unidades', 'u-nueva'), unidad));
  await assertFails(setDoc(doc(como(env, UIDS.operador), 'unidades', 'u-x'), unidad));
  await assertSucceeds(getDoc(doc(como(env, UIDS.operador), 'unidades', 'u-ok')));
  // El admin no marca asignable a mano: lo calcula el servidor.
  await assertFails(updateDoc(doc(admin, 'unidades', 'u-taller'), { asignable: true }));

  await assertSucceeds(setDoc(doc(admin, 'unidades', 'u-ok', 'documentos', 'seguro'), { archivo: 'unidades/u-ok/seguro/a.pdf', vence: new Date() }));
  await assertSucceeds(setDoc(doc(admin, 'unidades', 'u-ok', 'mantenimientos', 'm1'), { fecha: new Date(), taller: 'Morelos', tipo: 'Afinación' }));
  await assertFails(getDoc(doc(como(env, UIDS.operador), 'unidades', 'u-ok', 'mantenimientos', 'm1')));

  await assertSucceeds(updateDoc(doc(admin, 'salidas', 's1'), { unidadId: 'u-ok' }));
  await assertFails(updateDoc(doc(admin, 'salidas', 's1'), { unidadId: 'u-taller' }));
});

test('un operador suspendido pierde el acceso a sus salidas (#126)', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await updateDoc(doc(ctx.firestore(), 'usuarios', UIDS.operador), { estadoVerificacion: 'pendiente' });
  });
  const db = como(env, UIDS.operador);
  await assertFails(updateDoc(doc(db, 'salidas', 's1'), { estado: 'enCurso' }));
  await assertFails(updateDoc(doc(db, 'reservas', `s1_${UIDS.estudiante}`), { estado: 'abordada', actualizadoEn: new Date() }));
  await assertFails(getDoc(doc(db, 'salidas', 's1', 'privado', 'qr')));
  await assertFails(getDoc(doc(db, 'reservas', `s1_${UIDS.estudiante}`)));
});

test('reportes: fotoUrl solo acepta Firebase Storage (#135)', async () => {
  const base = {
    reportadoPor: UIDS.otroOperador,
    tipo: 'otro',
    descripcion: 'x',
    estado: 'abierto',
    creadoEn: new Date(),
  };
  const db = como(env, UIDS.otroOperador);
  await assertSucceeds(
    setDoc(doc(db, 'reportes', 'f-ok'), {
      ...base,
      fotoUrl: 'https://firebasestorage.googleapis.com/v0/b/utebus/o/reportes%2Fa.jpg?alt=media',
    }),
  );
  await assertFails(setDoc(doc(db, 'reportes', 'f-js'), { ...base, fotoUrl: 'javascript:alert(1)' }));
  await assertFails(setDoc(doc(db, 'reportes', 'f-otro'), { ...base, fotoUrl: 'https://malo.example/x.jpg' }));
  await assertFails(updateDoc(doc(db, 'reportes', 'f-ok'), { fotoUrl: 'javascript:alert(1)' }));
});

test('auditoria: solo la lee el admin; nadie la escribe ni la borra (#24)', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'auditoria', 'a1'), { accion: 'cambiar_rol', usuarioId: UIDS.admin });
  });
  await assertSucceeds(getDoc(doc(como(env, UIDS.admin), 'auditoria', 'a1')));
  await assertFails(getDoc(doc(como(env, UIDS.operador), 'auditoria', 'a1')));
  await assertFails(setDoc(doc(como(env, UIDS.admin), 'auditoria', 'a2'), { accion: 'falsa' }));
  await assertFails(updateDoc(doc(como(env, UIDS.admin), 'auditoria', 'a1'), { accion: 'otra' }));
  await assertFails(deleteDoc(doc(como(env, UIDS.admin), 'auditoria', 'a1')));
});

// --- tarifas ---------------------------------------------------------------

test('tarifas: las cuentas aprobadas leen la fórmula; solo el admin la cambia y con valores válidos', async () => {
  const valida = { base: 10, costoKm: 1.5, porcentajeOperador: 0.7, actualizadoEn: new Date() };
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'config', 'tarifas'), valida);
  });
  await assertSucceeds(getDoc(doc(como(env, UIDS.estudiante), 'config', 'tarifas')));
  await assertSucceeds(getDoc(doc(como(env, UIDS.operador), 'config', 'tarifas')));
  await assertFails(getDoc(doc(como(env, UIDS.estudiantePendiente), 'config', 'tarifas')));
  await assertFails(getDoc(doc(anonimo(env), 'config', 'tarifas')));

  await assertFails(setDoc(doc(como(env, UIDS.estudiante), 'config', 'tarifas'), { ...valida, base: 1 }));
  await assertFails(setDoc(doc(como(env, UIDS.operador), 'config', 'tarifas'), valida));
  const admin = doc(como(env, UIDS.admin), 'config', 'tarifas');
  await assertSucceeds(setDoc(admin, { ...valida, base: 12 }));
  await assertFails(setDoc(admin, { ...valida, porcentajeOperador: 1.5 }));
  await assertFails(setDoc(admin, { ...valida, costoKm: -1 }));
  await assertFails(setDoc(admin, { base: 10 }));
  await assertFails(setDoc(doc(como(env, UIDS.admin), 'config', 'otro'), valida));
});

// --- pagos ------------------------------------------------------------------

test('pagos: los crea solo Cloud Functions; el cliente no crea ni actualiza (#133)', async () => {
  const base = {
    reservaId: `s1_${UIDS.estudiante}`,
    salidaId: 's1',
    estudianteId: UIDS.estudiante,
    monto: 15,
    creadoEn: new Date(),
  };
  const db = como(env, UIDS.estudiante);
  await assertFails(setDoc(doc(db, 'pagos', 'nuevo-pendiente'), { ...base, estado: 'pendiente' }));
  await assertFails(setDoc(doc(db, 'pagos', `s1_${UIDS.estudiante}`), { ...base, estado: 'pendiente', monto: 0.01 }));
  await assertSucceeds(getDoc(doc(db, 'pagos', 'pago1')));
  await assertFails(setDoc(doc(db, 'pagos', 'nuevo-aprobado'), { ...base, estado: 'aprobado' }));
  await assertFails(updateDoc(doc(db, 'pagos', 'pago1'), { estado: 'aprobado' }));
  await assertFails(updateDoc(doc(como(env, UIDS.admin), 'pagos', 'pago1'), { estado: 'aprobado' }));
  await assertFails(deleteDoc(doc(como(env, UIDS.admin), 'pagos', 'pago1')));
});

// --- reportes ---------------------------------------------------------------

test('reportes: el autor y el admin leen; el operador solo los de sus salidas', async () => {
  await assertSucceeds(getDoc(doc(como(env, UIDS.estudiante), 'reportes', 'rep-con-salida')));
  await assertSucceeds(getDoc(doc(como(env, UIDS.admin), 'reportes', 'rep-sin-salida')));
  await assertSucceeds(getDoc(doc(como(env, UIDS.operador), 'reportes', 'rep-con-salida')));
  await assertFails(getDoc(doc(como(env, UIDS.otroOperador), 'reportes', 'rep-con-salida')));
  await assertFails(getDoc(doc(como(env, UIDS.operador), 'reportes', 'rep-sin-salida')));
});

// --- cobertura adicional (#154) --------------------------------------------

test('paradas: cuentas aprobadas leen; pendientes y anónimos no; solo el admin escribe', async () => {
  await assertSucceeds(getDoc(doc(como(env, UIDS.estudiante), 'paradas', 'p1')));
  await assertSucceeds(getDoc(doc(como(env, UIDS.operador), 'paradas', 'p1')));
  await assertFails(getDoc(doc(como(env, UIDS.estudiantePendiente), 'paradas', 'p1')));
  await assertFails(getDoc(doc(anonimo(env), 'paradas', 'p1')));
  await assertFails(updateDoc(doc(como(env, UIDS.operador), 'paradas', 'p1'), { nombre: 'Otra' }));
  await assertFails(deleteDoc(doc(como(env, UIDS.estudiante), 'paradas', 'p1')));
  await assertSucceeds(updateDoc(doc(como(env, UIDS.admin), 'paradas', 'p1'), { nombre: 'Otra' }));
});

test('dispositivos: cada quien registra y lee solo los suyos', async () => {
  const mio = doc(como(env, UIDS.estudiante), 'usuarios', UIDS.estudiante, 'dispositivos', 'd1');
  await assertSucceeds(setDoc(mio, { token: 't1', plataforma: 'android' }));
  await assertSucceeds(getDoc(mio));
  await assertFails(setDoc(doc(como(env, UIDS.estudiante), 'usuarios', UIDS.operador, 'dispositivos', 'd1'), { token: 'x' }));
  await assertFails(getDoc(doc(como(env, UIDS.operador), 'usuarios', UIDS.estudiante, 'dispositivos', 'd1')));
  await assertFails(setDoc(doc(anonimo(env), 'usuarios', UIDS.estudiante, 'dispositivos', 'd2'), { token: 'x' }));
});

test('mensajes de soporte: autor del caso y admin escriben; otro usuario no; nadie edita ni borra', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'casos', 'c9'), { creadoPor: UIDS.estudiante, estado: 'abierto', tipo: 'ayuda', asunto: 'Hola' });
    await setDoc(doc(ctx.firestore(), 'casos', 'c9', 'mensajes', 'm0'), { autor: UIDS.estudiante, texto: 'Hola' });
  });
  const msg = (quien, id, extra = {}) =>
    setDoc(doc(como(env, quien), 'casos', 'c9', 'mensajes', id), { autor: quien, texto: 'Texto', ...extra });
  await assertSucceeds(msg(UIDS.estudiante, 'm1'));
  await assertSucceeds(msg(UIDS.admin, 'm2'));
  await assertFails(msg(UIDS.operador, 'm3'));
  // No se puede firmar como otra persona ni mandar texto vacío o enorme.
  await assertFails(setDoc(doc(como(env, UIDS.estudiante), 'casos', 'c9', 'mensajes', 'm4'), { autor: UIDS.admin, texto: 'x' }));
  await assertFails(msg(UIDS.estudiante, 'm5', { texto: '' }));
  await assertFails(msg(UIDS.estudiante, 'm6', { texto: 'x'.repeat(1001) }));
  await assertSucceeds(getDoc(doc(como(env, UIDS.estudiante), 'casos', 'c9', 'mensajes', 'm0')));
  await assertFails(getDoc(doc(como(env, UIDS.operador), 'casos', 'c9', 'mensajes', 'm0')));
  await assertFails(updateDoc(doc(como(env, UIDS.estudiante), 'casos', 'c9', 'mensajes', 'm0'), { texto: 'editado' }));
  await assertFails(deleteDoc(doc(como(env, UIDS.admin), 'casos', 'c9', 'mensajes', 'm0')));
});

test('casos: solo el autor, admin o soporte los leen', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'casos', 'c8'), { creadoPor: UIDS.estudiante, estado: 'abierto', tipo: 'ayuda', asunto: 'Hola' });
  });
  await assertSucceeds(getDoc(doc(como(env, UIDS.estudiante), 'casos', 'c8')));
  await assertSucceeds(getDoc(doc(como(env, UIDS.admin), 'casos', 'c8')));
  await assertFails(getDoc(doc(como(env, UIDS.operador), 'casos', 'c8')));
  await assertFails(getDoc(doc(anonimo(env), 'casos', 'c8')));
});

// --- lecturas que hace la app del estudiante ----------------------------------
// La app hidrata salidas y reservas; estas consultas se rompieron al endurecer las reglas.
test('estudiante: no lee el perfil del operador; su nombre viaja en la salida', async () => {
  const db = como(env, UIDS.estudiante);
  await assertFails(getDoc(doc(db, 'usuarios', UIDS.operador)));
});

test('estudiante: los pagos solo se consultan filtrando por su propio id', async () => {
  const db = como(env, UIDS.estudiante);
  await assertFails(getDocs(query(collection(db, 'pagos'), where('reservaId', '==', 'x'))));
  await assertSucceeds(
    getDocs(
      query(collection(db, 'pagos'), where('reservaId', '==', 'x'), where('estudianteId', '==', UIDS.estudiante)),
    ),
  );
});
