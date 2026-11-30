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
    identificador: uid.slice(0, 8),
    rol: "Administrador",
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
    documento: "Credencial",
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
        if (datos?.rol !== "administrador") {
          errorSesion = "Esta cuenta no tiene rol de administrador.";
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

  async decidir(uid, aprobar, motivo) {
    const s = await iniciar();
    const llamada = s.fn.httpsCallable(s.functions, aprobar ? "aprobarUsuario" : "rechazarUsuario");
    try {
      await llamada(aprobar ? { uid } : { uid, motivo });
    } catch (error) {
      throw new Error(error?.message || "No se pudo registrar la decisión.");
    }
  },
};
