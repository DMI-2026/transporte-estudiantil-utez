import { test, before, after, beforeEach } from 'node:test';
import { assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { getBytes, listAll, ref, uploadBytes } from 'firebase/storage';
import { doc, setDoc } from 'firebase/firestore';

import { UIDS, crearEntorno } from './helpers.mjs';

let env;
const imagen = new Uint8Array([137, 80, 78, 71]);

before(async () => {
  env = await crearEntorno();
});

beforeEach(async () => {
  await env.clearStorage();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const st = ctx.storage();
    await uploadBytes(ref(st, `credenciales/${UIDS.estudiante}/credencial.png`), imagen, {
      contentType: 'image/png',
    });
    await uploadBytes(ref(st, 'documentacion/publico/aviso-privacidad.pdf'), imagen, {
      contentType: 'application/pdf',
    });
    await uploadBytes(ref(st, `documentacion/${UIDS.estudiante}/constancia.pdf`), imagen, {
      contentType: 'application/pdf',
    });
  });
});

after(async () => {
  await env.cleanup();
});

const storageDe = (uid) => env.authenticatedContext(uid).storage();

test('credenciales: solo el dueño lee y sube; solo imágenes', async () => {
  const propia = `credenciales/${UIDS.estudiante}/credencial.png`;
  await assertSucceeds(getBytes(ref(storageDe(UIDS.estudiante), propia)));
  await assertFails(getBytes(ref(storageDe(UIDS.operador), propia)));
  await assertFails(getBytes(ref(env.unauthenticatedContext().storage(), propia)));

  await assertSucceeds(
    uploadBytes(ref(storageDe(UIDS.estudiante), `credenciales/${UIDS.estudiante}/otra.png`), imagen, {
      contentType: 'image/png',
    }),
  );
  await assertFails(
    uploadBytes(ref(storageDe(UIDS.estudiante), `credenciales/${UIDS.estudiante}/doc.pdf`), imagen, {
      contentType: 'application/pdf',
    }),
  );
  await assertFails(
    uploadBytes(ref(storageDe(UIDS.operador), `credenciales/${UIDS.estudiante}/intruso.png`), imagen, {
      contentType: 'image/png',
    }),
  );
});

test('expedientes: el operador sube imágenes de su expediente; lo leen él y el admin', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'usuarios', UIDS.admin), { rol: 'administrador' });
    await setDoc(doc(ctx.firestore(), 'usuarios', UIDS.operador), { rol: 'operador' });
    await setDoc(doc(ctx.firestore(), 'usuarios', UIDS.estudiante), { rol: 'estudiante' });
  });
  const ruta = `expedientes/${UIDS.operador}/ine/frente.jpg`;
  await assertSucceeds(uploadBytes(ref(storageDe(UIDS.operador), ruta), imagen, { contentType: 'image/jpeg' }));
  await assertSucceeds(getBytes(ref(storageDe(UIDS.operador), ruta)));
  await assertSucceeds(getBytes(ref(storageDe(UIDS.admin), ruta)));
  await assertFails(getBytes(ref(storageDe(UIDS.estudiante), ruta)));

  await assertFails(
    uploadBytes(ref(storageDe(UIDS.operador), `expedientes/${UIDS.operador}/ine/doc.pdf`), imagen, {
      contentType: 'application/pdf',
    }),
  );
  await assertFails(
    uploadBytes(ref(storageDe(UIDS.estudiante), `expedientes/${UIDS.operador}/ine/intruso.jpg`), imagen, {
      contentType: 'image/jpeg',
    }),
  );
  await assertFails(
    uploadBytes(ref(storageDe(UIDS.estudiante), `expedientes/${UIDS.estudiante}/ine/a.jpg`), imagen, {
      contentType: 'image/jpeg',
    }),
  );
});

test('imágenes: no se aceptan SVG ni otros formatos con código (#147)', async () => {
  const svg = new TextEncoder().encode('<svg onload="alert(1)"/>');
  await assertFails(
    uploadBytes(ref(storageDe(UIDS.estudiante), `credenciales/${UIDS.estudiante}/x.svg`), svg, {
      contentType: 'image/svg+xml',
    }),
  );
  await assertFails(
    uploadBytes(ref(storageDe(UIDS.estudiante), `reportes/${UIDS.estudiante}/r1/x.svg`), svg, {
      contentType: 'image/svg+xml',
    }),
  );
  await assertSucceeds(
    uploadBytes(ref(storageDe(UIDS.estudiante), `reportes/${UIDS.estudiante}/r1/foto.png`), imagen, {
      contentType: 'image/png',
    }),
  );
});

test('documentacion/publico: cualquier autenticado lee; nadie escribe; un anónimo no lee', async () => {
  const archivo = 'documentacion/publico/aviso-privacidad.pdf';
  await assertSucceeds(getBytes(ref(storageDe(UIDS.estudiante), archivo)));
  await assertSucceeds(getBytes(ref(storageDe(UIDS.operador), archivo)));
  await assertFails(getBytes(ref(env.unauthenticatedContext().storage(), archivo)));
  await assertFails(
    uploadBytes(ref(storageDe(UIDS.admin), 'documentacion/publico/nuevo.pdf'), imagen, {
      contentType: 'application/pdf',
    }),
  );
});

test('documentacion/{uid}: solo el dueño lee; otro usuario no; nadie escribe', async () => {
  const propia = `documentacion/${UIDS.estudiante}/constancia.pdf`;
  await assertSucceeds(getBytes(ref(storageDe(UIDS.estudiante), propia)));
  await assertFails(getBytes(ref(storageDe(UIDS.operador), propia)));
  await assertFails(getBytes(ref(storageDe(UIDS.admin), propia)));
  await assertFails(
    uploadBytes(
      ref(storageDe(UIDS.estudiante), `documentacion/${UIDS.estudiante}/otro.pdf`),
      imagen,
      { contentType: 'application/pdf' },
    ),
  );
});

test('reportes: el autor sube fotos en su carpeta; otro usuario no', async () => {
  const propia = `reportes/${UIDS.estudiante}/rep1/foto.png`;
  await assertSucceeds(
    uploadBytes(ref(storageDe(UIDS.estudiante), propia), imagen, { contentType: 'image/png' }),
  );
  await assertFails(
    uploadBytes(ref(storageDe(UIDS.operador), propia), imagen, { contentType: 'image/png' }),
  );
});

test('credenciales: el administrador las lee; un operador no', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const perfil = (rol) => ({
      email: `${rol}@utez.edu.mx`,
      rol,
      estadoVerificacion: 'aprobada',
      creadoEn: new Date(),
    });
    await setDoc(doc(ctx.firestore(), 'usuarios', UIDS.admin), perfil('administrador'));
    await setDoc(doc(ctx.firestore(), 'usuarios', UIDS.operador), perfil('operador'));
  });
  const ajena = `credenciales/${UIDS.estudiante}/credencial.png`;
  await assertSucceeds(getBytes(ref(storageDe(UIDS.admin), ajena)));
  await assertFails(getBytes(ref(storageDe(UIDS.operador), ajena)));
});

test('credenciales: el administrador y el dueño listan la carpeta; otro usuario no', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'usuarios', UIDS.admin), { rol: 'administrador' });
  });
  const carpeta = `credenciales/${UIDS.estudiante}`;
  await assertSucceeds(listAll(ref(storageDe(UIDS.admin), carpeta)));
  await assertSucceeds(listAll(ref(storageDe(UIDS.estudiante), carpeta)));
  await assertFails(listAll(ref(storageDe(UIDS.operador), carpeta)));
});
