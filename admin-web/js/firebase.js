// Acceso a Firebase para el panel. Solo Auth, Firestore, Storage y callables de
// administración (D-03, D-06). Sin firebase-config.js el panel no inicia sesión.
const SDK = "https://www.gstatic.com/firebasejs/10.14.1";

let servicios = null;
let errorSesion = "";

async function iniciar() {
  if (servicios) return servicios;
  let config;
  try {
    ({ firebaseConfig: config } = await import("./firebase-config.js"));
  } catch {
    return null;
  }
  if (!config?.apiKey) return null;
  const [app, auth, fs, st, fn] = await Promise.all([
    import(`${SDK}/firebase-app.js`),
    import(`${SDK}/firebase-auth.js`),
    import(`${SDK}/firebase-firestore.js`),
    import(`${SDK}/firebase-storage.js`),
    import(`${SDK}/firebase-functions.js`),
  ]);
  const instancia = app.initializeApp(config);
  servicios = {
    auth, fs, st, fn,
    a: auth.getAuth(instancia),
    db: fs.getFirestore(instancia),
    storage: st.getStorage(instancia),
    functions: fn.getFunctions(instancia),
  };
  return servicios;
}

function mensajeAuth(error) {
  const codigo = error?.code || "";
  if (["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found", "auth/invalid-email"].includes(codigo)) {
    return "Correo o contraseña incorrectos.";
  }
  if (codigo === "auth/too-many-requests") return "Demasiados intentos. Espera unos minutos.";
  if (codigo === "auth/network-request-failed") return "Sin conexión con Firebase.";
  return "No se pudo iniciar sesión.";
}

function perfilDe(uid, datos) {
  const nombre = datos.nombreCompleto || datos.email;
  const palabras = nombre.split(/\s+/).filter(Boolean);
  return {
    uid,
    nombre,
    corto: palabras.slice(0, 2).join(" "),
    iniciales: palabras.slice(0, 2).map((p) => p[0]).join("").toUpperCase(),
    correo: datos.email,
    telefono: datos.telefono || "",
    identificador: uid.slice(0, 8),
    rol: datos.rol === "soporte" ? "Soporte" : "Administrador",
    esSoporte: datos.rol === "soporte",
  };
}

function aVerificacion(uid, d) {
  const operador = d.rol === "operador";
  const fecha = d.creadoEn?.toDate ? d.creadoEn.toDate() : null;
  const estadoTexto = { pendiente: "Pendiente", aprobada: "Aprobada", rechazada: "Rechazada" }[d.estadoVerificacion];
  return {
    id: uid,
    uid,
    folio: uid.slice(0, 6).toUpperCase(),
    nombre: d.nombreCompleto || d.email,
    rol: operador ? "Operador" : "Estudiante",
    documento: operador ? "Expediente" : "Credencial",
    recibida: fecha ? fecha.toLocaleString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—",
    estado: estadoTexto,
    matricula: d.matricula || "—",
    correo: d.email,
    carrera: d.carrera || "—",
    motivo: d.motivoRechazo || "",
  };
}

export const FB = {
  async disponible() {
    return (await iniciar()) !== null;
  },

  /** Avisa con (perfil | null, mensaje). Solo deja pasar al rol administrador. */
  async alCambiarSesion(callback) {
    const s = await iniciar();
    if (!s) return callback(null, "");
    s.auth.onAuthStateChanged(s.a, async (user) => {
      if (!user) {
        const mensaje = errorSesion;
        errorSesion = "";
        return callback(null, mensaje);
      }
      try {
        const snap = await s.fs.getDoc(s.fs.doc(s.db, "usuarios", user.uid));
        const datos = snap.exists() ? snap.data() : null;
        if (datos?.rol !== "administrador" && datos?.rol !== "soporte") {
          errorSesion = "Esta cuenta no tiene rol de administrador ni de soporte.";
          await s.auth.signOut(s.a);
          return;
        }
        callback(perfilDe(user.uid, datos), "");
      } catch {
        errorSesion = "No se pudo comprobar el rol de la cuenta.";
        await s.auth.signOut(s.a);
      }
    });
  },

  async iniciarSesion(correo, clave) {
    const s = await iniciar();
    try {
      await s.auth.signInWithEmailAndPassword(s.a, correo, clave);
    } catch (error) {
      throw new Error(mensajeAuth(error));
    }
  },

  /** Cambia la contraseña confirmando la actual (#160). */
  async cambiarClave(actual, nueva) {
    const s = await iniciar();
    const user = s.a.currentUser;
    if (!user?.email) throw Object.assign(new Error(), { code: "unauthenticated" });
    const credencial = s.auth.EmailAuthProvider.credential(user.email, actual);
    await s.auth.reauthenticateWithCredential(user, credencial);
    await s.auth.updatePassword(user, nueva);
  },

  /** Guarda nombre y teléfono del administrador en su perfil (#160). */
  async guardarPerfil(nombre, telefono) {
    const s = await iniciar();
    const uid = s.a.currentUser?.uid;
    if (!uid) throw Object.assign(new Error(), { code: "unauthenticated" });
    await s.fs.updateDoc(s.fs.doc(s.db, "usuarios", uid), {
      nombreCompleto: nombre,
      telefono,
      actualizadoEn: s.fs.serverTimestamp(),
    });
  },

  async cerrarSesion() {
    const s = await iniciar();
    await s.auth.signOut(s.a);
  },

  /** Estudiantes y operadores con su estado de verificación. */
  async listarVerificaciones() {
    const s = await iniciar();
    const salida = [];
    for (const valor of ["pendiente", "aprobada", "rechazada"]) {
      const q = s.fs.query(s.fs.collection(s.db, "usuarios"), s.fs.where("estadoVerificacion", "==", valor));
      const snap = await s.fs.getDocs(q);
      snap.forEach((d) => {
        if (d.data().rol !== "administrador") salida.push({ orden: d.data().creadoEn?.toMillis?.() ?? 0, item: aVerificacion(d.id, d.data()) });
      });
    }
    return salida.sort((a, b) => b.orden - a.orden).map((x) => x.item);
  },

  /** URLs de las imágenes de credencial en Storage (credenciales/{uid}/). */
  async urlsCredencial(uid) {
    const s = await iniciar();
    const lista = await s.st.listAll(s.st.ref(s.storage, `credenciales/${uid}`));
    return Promise.all(lista.items.map((item) => s.st.getDownloadURL(item)));
  },

  /** Documentos del expediente de un operador, con la URL de cada foto. */
  async listarExpediente(uid) {
    const s = await iniciar();
    const snap = await s.fs.getDocs(s.fs.collection(s.db, "usuarios", uid, "expediente"));
    return Promise.all(snap.docs.map(async (d) => {
      const data = d.data();
      let url = "";
      try {
        if (data.archivo) url = await s.st.getDownloadURL(s.st.ref(s.storage, data.archivo));
      } catch {
        url = "";
      }
      return {
        tipo: d.id,
        estado: data.estado || "enRevision",
        motivo: data.motivo || "",
        vence: data.vence?.toDate ? data.vence.toDate() : null,
        url,
      };
    }));
  },

  /** Aprueba o rechaza un documento del expediente. */
  async decidirDocumento(uid, tipo, aprobar, motivo) {
    const s = await iniciar();
    await s.fs.updateDoc(s.fs.doc(s.db, "usuarios", uid, "expediente", tipo), {
      estado: aprobar ? "aprobado" : "rechazado",
      motivo: aprobar ? s.fs.deleteField() : motivo,
      revisadoEn: s.fs.serverTimestamp(),
    });
  },

  /** Datos de contacto de una cuenta, editados por administración. */
  async actualizarUsuario(uid, campos) {
    const s = await iniciar();
    await s.fs.updateDoc(s.fs.doc(s.db, "usuarios", uid), { ...campos, actualizadoEn: s.fs.serverTimestamp() });
  },

  /** Suspende o restablece el acceso de una cuenta (callable cambiarAccesoUsuario). */
  async cambiarAcceso(uid, suspendido, motivo) {
    const s = await iniciar();
    const llamada = s.fn.httpsCallable(s.functions, "cambiarAccesoUsuario");
    try {
      await llamada({ uid, suspendido, motivo });
    } catch (error) {
      throw new Error(error?.message || "No se pudo cambiar el acceso.");
    }
  },

  async decidir(uid, aprobar, motivo) {
    const s = await iniciar();
    const llamada = s.fn.httpsCallable(s.functions, aprobar ? "aprobarUsuario" : "rechazarUsuario");
    try {
      await llamada(aprobar ? { uid } : { uid, motivo });
    } catch (error) {
      throw new Error(error?.message || "No se pudo registrar la decisión.");
    }
  },

  /** Rutas con sus paradas activas, salidas y operadores, tal como están en Firestore. */
  async cargarCatalogo() {
    const s = await iniciar();
    const { fs, db } = s;
    const [rs, ps, ss, us] = await Promise.all([
      fs.getDocs(fs.collection(db, "rutas")),
      fs.getDocs(fs.collection(db, "paradas")),
      fs.getDocs(fs.collection(db, "salidas")),
      fs.getDocs(fs.query(fs.collection(db, "usuarios"), fs.where("rol", "==", "operador"))),
    ]);
    const paradasPorRuta = {};
    ps.forEach((d) => {
      const p = d.data();
      if (p.activa === false) return;
      (paradasPorRuta[p.rutaId] ||= []).push({
        id: d.id,
        nombre: p.nombre || "",
        orden: p.orden ?? 0,
        lat: p.ubicacion?.latitude ?? "",
        lng: p.ubicacion?.longitude ?? "",
      });
    });
    return {
      rutas: rs.docs.map((d) => ({
        id: d.id,
        nombre: d.data().nombre || "(sin nombre)",
        descripcion: d.data().descripcion || "",
        activa: d.data().activa !== false,
        polyline: d.data().polyline || "",
        rutaInversaId: d.data().rutaInversaId || "",
        paradas: (paradasPorRuta[d.id] || []).sort((a, b) => a.orden - b.orden),
      })),
      salidas: ss.docs.map((d) => ({
        id: d.id,
        rutaId: d.data().rutaId,
        operadorId: d.data().operadorId,
        fecha: d.data().fechaHoraSalida?.toDate() ?? null,
        estado: d.data().estado,
        total: d.data().asientosTotales ?? 0,
        disponibles: d.data().asientosDisponibles ?? 0,
        unidadId: d.data().unidadId ?? "",
        regresoAuto: d.data().regresoAuto?.estado === "omitido" && !["fueraDeHorario", "sinRutaInversa"].includes(d.data().regresoAuto.motivo) ? { texto: d.data().regresoAuto.texto || "" } : null,
      })),
      operadores: us.docs.map((d) => ({
        uid: d.id,
        nombre: d.data().nombreCompleto || d.data().email,
        aprobada: d.data().estadoVerificacion === "aprobada",
      })),
    };
  },

  /** Crea o edita una ruta y sus paradas. Las paradas quitadas quedan con activa=false. */
  async guardarRuta({ id, nombre, descripcion, activa, rutaInversaId, paradas, eliminadas }) {
    const s = await iniciar();
    const { fs, db } = s;
    const batch = fs.writeBatch(db);
    const rutaRef = id ? fs.doc(db, "rutas", id) : fs.doc(fs.collection(db, "rutas"));
    const ahora = fs.serverTimestamp();
    const datos = { nombre, descripcion, activa, rutaInversaId: rutaInversaId || "", actualizadoEn: ahora };
    if (id) batch.update(rutaRef, datos);
    else batch.set(rutaRef, { ...datos, creadoEn: ahora });
    paradas.forEach((p, i) => {
      const ref = p.id ? fs.doc(db, "paradas", p.id) : fs.doc(fs.collection(db, "paradas"));
      batch.set(ref, {
        rutaId: rutaRef.id,
        nombre: p.nombre,
        orden: i + 1,
        ubicacion: new fs.GeoPoint(p.lat, p.lng),
        activa: true,
      }, { merge: true });
    });
    eliminadas.forEach((paradaId) => batch.set(fs.doc(db, "paradas", paradaId), { activa: false }, { merge: true }));
    // El vínculo va en los dos sentidos: ida ↔ regreso.
    if (rutaInversaId) batch.update(fs.doc(db, "rutas", rutaInversaId), { rutaInversaId: rutaRef.id, actualizadoEn: ahora });
    await batch.commit();
    return rutaRef.id;
  },

  /** Crea una salida o edita una programada, ajustando los asientos disponibles. */
  async guardarSalida({ id, rutaId, operadorId, operadorNombre, fecha, total, unidadId, unidad }) {
    const s = await iniciar();
    const { fs, db } = s;
    const ahora = fs.serverTimestamp();
    // El nombre del operador viaja en la salida: un estudiante no puede leer su perfil.
    const campos = { rutaId, operadorId, operadorNombre: operadorNombre || "", fechaHoraSalida: fs.Timestamp.fromDate(fecha), asientosTotales: total };
    if (unidadId) Object.assign(campos, { unidadId, unidad });
    if (!id) {
      await fs.setDoc(fs.doc(fs.collection(db, "salidas")), {
        ...campos,
        estado: "programada",
        asientosDisponibles: total,
        actualizadoEn: ahora,
      });
      return;
    }
    const ref = fs.doc(db, "salidas", id);
    await fs.runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const actual = snap.data();
      if (!snap.exists() || actual.estado !== "programada") throw new Error("Solo se editan salidas programadas.");
      const disponibles = actual.asientosDisponibles + (total - actual.asientosTotales);
      if (disponibles < 0) throw new Error("Ya hay más lugares reservados que el cupo indicado.");
      tx.update(ref, { ...campos, asientosDisponibles: disponibles, actualizadoEn: ahora });
    });
  },

  async cancelarSalida(id) {
    const s = await iniciar();
    await s.fs.updateDoc(s.fs.doc(s.db, "salidas", id), { estado: "cancelada", actualizadoEn: s.fs.serverTimestamp() });
  },

  /**
   * Escucha en vivo las salidas de hoy (#121). Devuelve la función para dejar
   * de escuchar.
   */
  async escucharSalidasDeHoy(callback) {
    const s = await iniciar();
    const { fs, db } = s;
    const inicio = new Date();
    inicio.setHours(0, 0, 0, 0);
    const fin = new Date(inicio.getTime() + 24 * 60 * 60 * 1000);
    const q = fs.query(
      fs.collection(db, "salidas"),
      fs.where("fechaHoraSalida", ">=", fs.Timestamp.fromDate(inicio)),
      fs.where("fechaHoraSalida", "<", fs.Timestamp.fromDate(fin)),
    );
    return fs.onSnapshot(q, (snap) => {
      callback(snap.docs.map((d) => {
        const x = d.data();
        return {
          id: d.id,
          estado: x.estado,
          rutaId: x.rutaId,
          operadorId: x.operadorId,
          fecha: x.fechaHoraSalida?.toDate?.() ?? null,
          iniciadaEn: x.iniciadaEn?.toDate?.() ?? null,
          finalizadaEn: x.finalizadaEn?.toDate?.() ?? null,
          ubicacion: x.ubicacionActual ? { lat: x.ubicacionActual.latitude, lng: x.ubicacionActual.longitude } : null,
          ubicacionEn: x.ubicacionEn?.toDate?.() ?? null,
          velocidad: x.velocidadKmh ?? null,
          paradaActual: x.paradaActual ?? 0,
          total: x.asientosTotales ?? 0,
          disponibles: x.asientosDisponibles ?? 0,
          unidad: x.unidad ?? "",
          alertaActiva: x.alertaActiva ?? null,
          avisoRetraso: x.avisoRetraso ?? null,
        };
      }));
    });
  },

  /** Bitácora de auditoría de los últimos `dias` (#24), lo más reciente primero. */
  async listarAuditoria(dias) {
    const s = await iniciar();
    const { fs, db } = s;
    const desde = fs.Timestamp.fromDate(new Date(Date.now() - dias * 24 * 60 * 60 * 1000));
    const q = fs.query(
      fs.collection(db, "auditoria"),
      fs.where("timestamp", ">=", desde),
      fs.orderBy("timestamp", "desc"),
      fs.limit(500),
    );
    const snap = await fs.getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data(), fecha: d.data().timestamp?.toDate?.() ?? null }));
  },

  /** Unidades (#124). */
  async listarUnidades() {
    const s = await iniciar();
    const snap = await s.fs.getDocs(s.fs.collection(s.db, "unidades"));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => String(a.numeroEconomico).localeCompare(String(b.numeroEconomico)));
  },

  async guardarUnidad({ id, ...datos }) {
    const s = await iniciar();
    const { fs, db } = s;
    const campos = { ...datos, actualizadoEn: fs.serverTimestamp() };
    if (id) {
      await fs.updateDoc(fs.doc(db, "unidades", id), campos);
      return id;
    }
    const ref = await fs.addDoc(fs.collection(db, "unidades"), { ...campos, asignable: false, creadoEn: fs.serverTimestamp() });
    return ref.id;
  },

  async detalleUnidad(id) {
    const s = await iniciar();
    const { fs, db } = s;
    const [docs, mant] = await Promise.all([
      fs.getDocs(fs.collection(db, "unidades", id, "documentos")),
      fs.getDocs(fs.query(fs.collection(db, "unidades", id, "mantenimientos"), fs.orderBy("fecha", "desc"))),
    ]);
    const url = async (ruta) => {
      try {
        return await s.st.getDownloadURL(s.st.ref(s.storage, ruta));
      } catch {
        return "";
      }
    };
    return {
      documentos: await Promise.all(docs.docs.map(async (d) => ({
        tipo: d.id,
        vence: d.data().vence?.toDate?.() ?? null,
        url: d.data().archivo ? await url(d.data().archivo) : "",
      }))),
      mantenimientos: await Promise.all(mant.docs.map(async (d) => ({
        id: d.id,
        ...d.data(),
        fecha: d.data().fecha?.toDate?.() ?? null,
        evidencias: await Promise.all((d.data().evidencias || []).map(url)),
      }))),
    };
  },

  async subirArchivoUnidad(id, carpeta, archivo) {
    const s = await iniciar();
    const ruta = `unidades/${id}/${carpeta}/${Date.now()}-${archivo.name.replace(/[^A-Za-z0-9._-]/g, "_")}`;
    await s.st.uploadBytes(s.st.ref(s.storage, ruta), archivo, { contentType: archivo.type });
    return ruta;
  },

  async guardarDocumentoUnidad(id, tipo, archivo, vence) {
    const s = await iniciar();
    const ruta = await this.subirArchivoUnidad(id, "documentos", archivo);
    await s.fs.setDoc(s.fs.doc(s.db, "unidades", id, "documentos", tipo), {
      archivo: ruta,
      vence: s.fs.Timestamp.fromDate(vence),
      subidoEn: s.fs.serverTimestamp(),
    });
  },

  async agregarMantenimiento(id, datos, archivos) {
    const s = await iniciar();
    const evidencias = [];
    for (const a of archivos) evidencias.push(await this.subirArchivoUnidad(id, "mantenimientos", a));
    await s.fs.addDoc(s.fs.collection(s.db, "unidades", id, "mantenimientos"), {
      ...datos,
      fecha: s.fs.Timestamp.fromDate(datos.fecha),
      evidencias,
      creadoEn: s.fs.serverTimestamp(),
    });
  },

  /** Casos de soporte en vivo (#122), los más recientes primero. */
  async escucharCasos(callback) {
    const s = await iniciar();
    const { fs, db } = s;
    const q = fs.query(fs.collection(db, "casos"), fs.orderBy("actualizadoEn", "desc"), fs.limit(100));
    return fs.onSnapshot(q, (snap) => callback(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
  },

  async escucharMensajes(casoId, callback) {
    const s = await iniciar();
    const { fs, db } = s;
    const q = fs.query(fs.collection(db, "casos", casoId, "mensajes"), fs.orderBy("creadoEn"));
    return fs.onSnapshot(q, (snap) => callback(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
  },

  async responderCaso(casoId, texto) {
    const s = await iniciar();
    const { fs, db } = s;
    await fs.addDoc(fs.collection(db, "casos", casoId, "mensajes"), {
      autor: s.a.currentUser.uid,
      texto,
      creadoEn: fs.serverTimestamp(),
    });
  },

  async estadoCaso(casoId, estadoNuevo) {
    const s = await iniciar();
    await s.fs.updateDoc(s.fs.doc(s.db, "casos", casoId), { estado: estadoNuevo, actualizadoEn: s.fs.serverTimestamp() });
  },

  /** El admin crea una cuenta (administrador, operador o soporte); devuelve el enlace para poner contraseña. */
  async crearCuentaPersonal(correo, nombre, rol) {
    const s = await iniciar();
    try {
      return (await s.fn.httpsCallable(s.functions, "crearCuentaPersonal")({ correo, nombre, rol })).data;
    } catch (error) {
      throw new Error(error?.message || "No se pudo crear la cuenta.");
    }
  },

  /** Pasajeros y alertas de una salida para el detalle del monitoreo. */
  async detalleSalida(salidaId) {
    const s = await iniciar();
    const { fs, db } = s;
    const [reservas, alertas] = await Promise.all([
      fs.getDocs(fs.query(fs.collection(db, "reservas"), fs.where("salidaId", "==", salidaId))),
      fs.getDocs(fs.query(fs.collection(db, "alertas"), fs.where("salidaId", "==", salidaId))),
    ]);
    const nombres = {};
    await Promise.all(reservas.docs.map(async (d) => {
      const uid = d.data().estudianteId;
      const u = await fs.getDoc(fs.doc(db, "usuarios", uid));
      nombres[uid] = u.data()?.nombreCompleto || u.data()?.email || uid;
    }));
    return {
      pasajeros: reservas.docs.map((d) => ({ nombre: nombres[d.data().estudianteId], estado: d.data().estado })),
      alertas: alertas.docs.map((d) => ({ id: d.id, tipo: d.data().tipo, estado: d.data().estado, motivo: d.data().motivo || "" })),
    };
  },

  /** KPIs diarios de los últimos `dias` (colección `kpis`). */
  async leerKpis(dias) {
    const s = await iniciar();
    const { fs, db } = s;
    const desde = new Date(Date.now() - dias * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const snap = await fs.getDocs(fs.query(fs.collection(db, "kpis"), fs.where("fecha", ">=", desde)));
    return snap.docs.map((d) => d.data()).sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
  },

  async recalcularKpisDeHoy() {
    const s = await iniciar();
    await s.fn.httpsCallable(s.functions, "recalcularKpis")({});
  },

  /** Fórmula de tarifas (`config/tarifas`); null si aún no existe. */
  async leerTarifas() {
    const s = await iniciar();
    const snap = await s.fs.getDoc(s.fs.doc(s.db, "config", "tarifas"));
    return snap.exists() ? snap.data() : null;
  },

  async guardarTarifas({ base, costoKm, porcentajeOperador }) {
    const s = await iniciar();
    await s.fs.setDoc(s.fs.doc(s.db, "config", "tarifas"), {
      base, costoKm, porcentajeOperador, actualizadoEn: s.fs.serverTimestamp(),
    });
  },

  /** Cobrado, pagado a operadores y comisión de los últimos `dias`. */
  async resumenIngresos(dias) {
    const s = await iniciar();
    const llamada = s.fn.httpsCallable(s.functions, "resumenIngresos");
    return (await llamada({ dias })).data;
  },

  /** Reportes de incidencias (colección `reportes`). */
  async listarReportes() {
    const s = await iniciar();
    const { fs, db } = s;
    const [reportesSnap, usuariosSnap, salidasSnap, rutasSnap] = await Promise.all([
      fs.getDocs(fs.collection(db, "reportes")),
      fs.getDocs(fs.collection(db, "usuarios")),
      fs.getDocs(fs.collection(db, "salidas")),
      fs.getDocs(fs.collection(db, "rutas")),
    ]);
    const nombres = {};
    usuariosSnap.forEach((d) => {
      const data = d.data();
      nombres[d.id] = data.nombreCompleto || data.email || d.id.slice(0, 8);
    });
    const rutas = {};
    rutasSnap.forEach((d) => {
      rutas[d.id] = d.data().nombre || d.id;
    });
    const salidas = {};
    salidasSnap.forEach((d) => {
      const data = d.data();
      salidas[d.id] = {
        ruta: rutas[data.rutaId] || data.rutaId || "—",
        etiqueta: d.id,
      };
    });
    const estadoUi = {
      abierto: "Abierto",
      enRevision: "En revisión",
      cerrado: "Cerrado",
    };
    const lista = reportesSnap.docs.map((d) => {
      const data = d.data();
      const fecha = data.creadoEn?.toDate ? data.creadoEn.toDate() : null;
      const fechaCorta = fecha
        ? fecha.toLocaleString("es-MX", { day: "numeric", month: "short" })
        : "—";
      const fechaLarga = fecha
        ? fecha.toLocaleString("es-MX", {
          day: "numeric",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        })
        : "—";
      const autor = nombres[data.reportadoPor] || data.reportadoPor || "—";
      const salidaInfo = data.salidaId ? salidas[data.salidaId] : null;
      const estado = estadoUi[data.estado] || data.estado || "Abierto";
      return {
        id: d.id,
        fecha: fechaCorta,
        fechaLarga,
        categoria: data.tipo || "Sin categoría",
        ruta: salidaInfo?.ruta || "—",
        unidad: "—",
        autor: autor.split(/\s+/).slice(0, 2).join(" "),
        autorLargo: autor,
        salida: data.salidaId || "—",
        estado,
        descripcion: data.descripcion || "",
        fotoUrl: data.fotoUrl || "",
        seguimiento: [
          {
            titulo: "Reporte recibido",
            cuando: fechaLarga,
            detalle: "Registrado en Firestore.",
          },
        ],
        orden: data.creadoEn?.toMillis?.() ?? 0,
      };
    });
    return lista.sort((a, b) => b.orden - a.orden);
  },

  /** Cambia el estado de un reporte (`abierto` | `enRevision` | `cerrado`). */
  async actualizarReporte(id, estadoUi) {
    const s = await iniciar();
    const mapa = {
      Abierto: "abierto",
      "En revisión": "enRevision",
      Cerrado: "cerrado",
    };
    const estado = mapa[estadoUi];
    if (!estado) throw new Error("Estado de reporte no válido.");
    await s.fs.updateDoc(s.fs.doc(s.db, "reportes", id), { estado });
  },

  /** Todos los usuarios (estudiante, operador, administrador). */
  async listarUsuarios() {
    const s = await iniciar();
    const snap = await s.fs.getDocs(s.fs.collection(s.db, "usuarios"));
    const rolUi = {
      estudiante: "Estudiante",
      operador: "Operador",
      administrador: "Administradora",
      soporte: "Soporte",
    };
    const verUi = {
      pendiente: "Pendiente",
      aprobada: "Aprobada",
      rechazada: "Rechazada",
    };
    return snap.docs.map((d) => {
      const data = d.data();
      const verificacion = verUi[data.estadoVerificacion] || "Pendiente";
      const contacto = data.contactoEmergencia || {};
      const registro = data.creadoEn?.toDate
        ? data.creadoEn.toDate().toLocaleDateString("es-MX")
        : "—";
      const aprobacion = data.aprobadoEn?.toDate
        ? data.aprobadoEn.toDate().toLocaleString("es-MX")
        : verificacion === "Aprobada"
          ? "—"
          : "—";
      return {
        id: d.id,
        nombre: data.nombreCompleto || data.email || d.id,
        identificador: data.matricula || d.id.slice(0, 8).toUpperCase(),
        correo: data.email || "—",
        rol: rolUi[data.rol] || data.rol || "—",
        suspendido: data.suspendido === true,
        motivoSuspension: data.motivoSuspension || "",
        suspendidoEn: data.suspendidoEn?.toDate ? data.suspendidoEn.toDate().toLocaleString("es-MX") : "",
        matricula: data.matricula || "",
        acceso: data.suspendido === true ? "Suspendido" : verificacion === "Aprobada" ? "Activo" : "Limitado",
        verificacion,
        carrera: data.carrera || "—",
        registro,
        aprobacion,
        telefono: data.telefono || "—",
        direccion: "—",
        documento: data.fotoCredencialUrl
          ? "Credencial en Storage"
          : "Sin credencial",
        emergencia: contacto.nombre
          ? `${contacto.nombre} · ${contacto.parentesco || "—"} · ${contacto.telefono || "—"}`
          : "—",
        actividad: [],
        reservas: [],
        reportes: "—",
      };
    }).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  },
};
