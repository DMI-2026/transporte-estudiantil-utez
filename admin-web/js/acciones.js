import { FB } from "./firebase.js";
import { mensajeError } from "./seguro.js";
import { estado } from "./estado.js";
import { cambiarPagina, reiniciarPaginas } from "./paginador.js";
import { cargarIncidencias } from "./paginas/incidencias.js";
import { cargarMonitoreo } from "./paginas/monitoreo.js";
import { borradorDeRegreso, cargarCatalogo, errorDeRuta, leerBorradorRuta } from "./paginas/rutas.js";
import { errorDeSalida, leerBorradorSalida } from "./paginas/salidas.js";
import { cargarDetalleUnidad, cargarUnidades, nombreUnidad } from "./paginas/unidades.js";
import { cargarUsuarios } from "./paginas/usuarios.js";
import { cargarExpediente, cargarVerificaciones } from "./paginas/verificaciones.js";
import { pintar, repintarSinPerder } from "./render.js";
import { parseRuta } from "./util.js";

/**
 * Pide confirmación con un modal del panel (no con el cuadro del navegador).
 * Devuelve true solo cuando la acción se vuelve a lanzar ya confirmada.
 */
function confirmado(accion, datos, opciones) {
  if (datos.confirmado) return true;
  estado.confirmar = { accion, datos: { ...datos }, ...opciones };
  pintar();
  return false;
}

export function manejar(accion, datos) {
  if (accion === "busqueda-limpiar") {
    estado.busqueda = { texto: "", abierta: false };
    estado.foco = "busca-global";
    pintar();
    return;
  }
  if (accion === "clave-ver") {
    const campo = document.getElementById("login-clave");
    if (campo) campo.type = campo.type === "password" ? "text" : "password";
    return;
  }
  if (accion === "confirmar-no") {
    estado.confirmar = null;
    pintar();
    return;
  }
  if (accion === "confirmar-si") {
    const c = estado.confirmar;
    estado.confirmar = null;
    if (c) manejar(c.accion, { ...c.datos, confirmado: true });
    return;
  }
  if (accion === "usr-editar") {
    estado.usuarioForm = { id: datos.id };
    if (location.hash === `#/usuarios/${encodeURIComponent(datos.id)}`) pintar();
    else location.hash = `#/usuarios/${encodeURIComponent(datos.id)}`;
    return;
  }
  if (accion === "usr-editar-cerrar") {
    estado.usuarioForm = null;
    pintar();
    return;
  }
  if (accion === "usr-guardar") {
    const u = estado.usuarios.find((x) => x.id === estado.usuarioForm?.id);
    const leer = (id) => (document.getElementById(id)?.value || "").trim();
    if (!u || estado.procesando) return;
    if (!leer("usr-nombre")) {
      estado.aviso = "Escribe el nombre.";
      pintar();
      return;
    }
    const campos = { nombreCompleto: leer("usr-nombre"), telefono: leer("usr-tel") };
    if (u.rol === "Estudiante") Object.assign(campos, { matricula: leer("usr-matricula"), carrera: leer("usr-carrera") });
    estado.procesando = true;
    pintar();
    FB.actualizarUsuario(u.id, campos)
      .then(() => cargarUsuarios())
      .then(() => { estado.aviso = "Datos guardados."; estado.usuarioForm = null; })
      .catch((error) => { estado.aviso = mensajeError(error); })
      .finally(() => { estado.procesando = false; pintar(); });
    return;
  }
  if (accion === "usr-suspender") {
    estado.suspender = { id: datos.id };
    pintar();
    return;
  }
  if (accion === "usr-suspender-cerrar") {
    estado.suspender = null;
    pintar();
    return;
  }
  if (accion === "usr-suspender-confirmar" || accion === "usr-restablecer") {
    const suspender = accion === "usr-suspender-confirmar";
    const id = suspender ? estado.suspender?.id : datos.id;
    const u = estado.usuarios.find((x) => x.id === id);
    if (!u || estado.procesando) return;
    const motivo = suspender ? (document.getElementById("susp-motivo")?.value || "").trim() : "";
    if (suspender && !motivo) {
      estado.aviso = "Escribe el motivo de la suspensión.";
      pintar();
      return;
    }
    if (!suspender && !confirmado("usr-restablecer", datos, { titulo: "Restablecer acceso", mensaje: `${u.nombre} podrá volver a iniciar sesión.`, etiqueta: "Restablecer" })) return;
    estado.procesando = true;
    pintar();
    FB.cambiarAcceso(u.id, suspender, motivo)
      .then(() => cargarUsuarios())
      .then(() => { estado.aviso = suspender ? `${u.nombre}: acceso suspendido.` : `${u.nombre}: acceso restablecido.`; estado.suspender = null; })
      .catch((error) => { estado.aviso = mensajeError(error); })
      .finally(() => { estado.procesando = false; pintar(); });
    return;
  }
  if (accion === "pantalla-completa") {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else document.documentElement.requestFullscreen?.().catch(() => { estado.aviso = "El navegador no permitió la pantalla completa."; pintar(); });
    return;
  }
  if (accion === "barra-min") {
    estado.barraMin = !estado.barraMin;
    try { localStorage.setItem("panel.barraMin", estado.barraMin ? "1" : "0"); } catch { /* sin almacenamiento: solo dura la sesión */ }
    pintar();
    // El mapa de monitoreo cambia de ancho: se le avisa para que se redibuje.
    window.setTimeout(() => estado.monitoreo.mapa?.invalidateSize(), 250);
    return;
  }
  if (accion === "nuevo-menu") {
    estado.menuNuevo = !estado.menuNuevo;
    pintar();
    return;
  }
  if (accion === "nuevo-ir") {
    estado.menuNuevo = false;
    if (location.hash === datos.href) pintar();
    else location.hash = datos.href;
    return;
  }
  if (accion === "nuevo-soporte") {
    estado.menuNuevo = false;
    estado.soporte.creando = true;
    estado.soporte.enlace = "";
    if (parseRuta().path === "/usuarios") pintar();
    else location.hash = "#/usuarios";
    return;
  }
  if (accion === "soporte-cerrar") {
    estado.soporte.creando = false;
    estado.soporte.enlace = "";
    pintar();
    return;
  }
  if (accion === "nuevo-unidad") {
    estado.menuNuevo = false;
    estado.unidad.seleccion = "";
    estado.unidad.borrador = { id: "", estado: "activa" };
    if (parseRuta().path === "/unidades") pintar();
    else location.hash = "#/unidades";
    return;
  }
  if (accion === "pag") {
    cambiarPagina(datos.clave, datos.delta);
    pintar();
    return;
  }
  if (accion.startsWith("tab-")) reiniciarPaginas();
  if (accion === "menu") {
    estado.menu = !estado.menu;
    pintar();
    return;
  }
  if (accion === "campana") {
    estado.campana = !estado.campana;
    pintar();
    return;
  }
  if (accion === "ir") {
    location.hash = datos.href;
    return;
  }
  if (accion === "entrar") {
    const correo = document.getElementById("login-correo")?.value.trim();
    const clave = document.getElementById("login-clave")?.value;
    if (!correo || !clave || estado.procesando) return;
    estado.procesando = true;
    estado.errorLogin = "";
    FB.iniciarSesion(correo, clave)
      .catch((error) => { estado.errorLogin = error.message; })
      .finally(() => { estado.procesando = false; pintar(); });
    return;
  }
  if (accion === "salir") {
    FB.cerrarSesion();
    return;
  }
  if (accion === "ruta-regreso") {
    leerBorradorRuta();
    if (!estado.borradorRuta || estado.borradorRuta.id === "nueva") return;
    estado.borradorRuta = borradorDeRegreso(estado.borradorRuta);
    estado.aviso = "Revisa el nombre y las paradas, y guarda la ruta de regreso.";
    location.hash = "#/rutas/nueva";
    return;
  }
  if (accion === "ver-ruta") {
    estado.filtros.rutas.seleccion = datos.id;
    pintar();
    return;
  }
  if (accion === "tab-uni-estado") {
    estado.filtros.unidades.estado = datos.valor;
    pintar();
    return;
  }
  if (accion === "tab-inc-estado") {
    estado.filtros.incidencias.estado = datos.valor;
    pintar();
    return;
  }
  if (accion === "tab-ver-rol") {
    estado.filtros.verificaciones.rol = datos.rol;
    pintar();
    return;
  }
  if (accion === "tab-ver") {
    estado.filtros.verificaciones.tab = datos.tab;
    pintar();
    return;
  }
  if (accion === "doc-aprobar" || accion === "doc-rechazar") {
    const e = estado.expediente;
    const aprobar = accion === "doc-aprobar";
    const motivo = aprobar ? "" : (document.getElementById(`motivo-${datos.tipo}`)?.value || "").trim();
    if (!aprobar && !motivo) {
      estado.aviso = "Escribe el motivo para rechazar el documento.";
      pintar();
      return;
    }
    if (estado.procesando || !e.uid) return;
    estado.procesando = true;
    pintar();
    FB.decidirDocumento(e.uid, datos.tipo, aprobar, motivo)
      .then(() => { estado.aviso = aprobar ? "Documento aprobado." : "Documento rechazado."; })
      .catch(() => { estado.aviso = "No se pudo guardar la decisión."; })
      .finally(() => { estado.procesando = false; cargarExpediente(); });
    return;
  }
  if (accion === "rechazar") {
    const item = estado.verificaciones.find((v) => v.id === datos.id);
    if (!item || item.estado !== "Pendiente" || estado.procesando) return;
    estado.rechazo = { abierto: true, id: item.id, motivo: DATOS.motivosRechazo[0], otro: "" };
    pintar();
    return;
  }
  if (accion === "rechazo-cerrar") {
    estado.rechazo.abierto = false;
    pintar();
    return;
  }
  if (accion === "aprobar" || accion === "rechazo-confirmar") {
    const item = estado.verificaciones.find((v) => v.id === (accion === "aprobar" ? datos.id : estado.rechazo.id));
    if (!item || item.estado !== "Pendiente" || estado.procesando) return;
    const aprobar = accion === "aprobar";
    const r = estado.rechazo;
    const motivo = aprobar ? "" : (r.motivo === "__otro__" ? r.otro.trim() : r.motivo);
    if (!aprobar && !motivo) {
      estado.aviso = "Escribe el motivo del rechazo.";
      pintar();
      return;
    }
    if (aprobar && !confirmado("aprobar", datos, { titulo: "Aprobar cuenta", mensaje: `${item.nombre} (${item.rol}) podrá usar el servicio.`, etiqueta: "Aprobar" })) return;
    estado.procesando = true;
    pintar();
    FB.decidir(item.uid, aprobar, motivo)
      .then(() => cargarVerificaciones())
      .then(() => {
        estado.rechazo.abierto = false;
        estado.aviso = aprobar ? `${item.nombre} aprobada.` : `${item.nombre} rechazada.`;
        location.hash = "#/verificaciones";
      })
      .catch((error) => { estado.aviso = mensajeError(error); })
      .finally(() => { estado.procesando = false; pintar(); });
    return;
  }
  if (accion === "aud-abrir") {
    estado.auditoria.abierto = datos.id;
    pintar();
    return;
  }
  if (accion === "aud-cerrar") {
    estado.auditoria.abierto = "";
    pintar();
    return;
  }
  if (accion === "uni-nueva") {
    estado.unidad.seleccion = "";
    estado.unidad.borrador = { id: "", estado: "activa" };
    pintar();
    return;
  }
  if (accion === "uni-modal-doc" || accion === "uni-modal-mant") {
    estado.unidad.modal = accion === "uni-modal-doc" ? "doc" : "mant";
    pintar();
    return;
  }
  if (accion === "uni-modal-cerrar") {
    estado.unidad.modal = null;
    pintar();
    return;
  }
  if (accion === "uni-cancelar") {
    estado.unidad.borrador = null;
    pintar();
    return;
  }
  if (accion === "uni-editar") {
    const u = estado.unidades.find((x) => x.id === estado.unidad.seleccion);
    if (u) estado.unidad.borrador = { ...u };
    pintar();
    return;
  }
  if (accion === "uni-guardar") {
    const leer = (id) => (document.getElementById(id)?.value || "").trim();
    const b = estado.unidad.borrador;
    const capacidad = Number(leer("uni-cap"));
    const anio = Number(leer("uni-anio"));
    if (!leer("uni-num") || !leer("uni-placas") || !Number.isInteger(capacidad) || capacidad < 1 || !Number.isInteger(anio)) {
      estado.aviso = "Revisa número económico, placas, año y capacidad.";
      pintar();
      return;
    }
    if (estado.procesando) return;
    estado.procesando = true;
    FB.guardarUnidad({ id: b?.id || "", numeroEconomico: leer("uni-num"), placas: leer("uni-placas").toUpperCase(), marca: leer("uni-marca"), modelo: leer("uni-modelo"), anio, capacidad, estado: leer("uni-estado") || "activa" })
      .then(async (id) => {
        await cargarUnidades();
        const eraNueva = !b?.id;
        estado.unidad.borrador = null;
        estado.aviso = "Unidad guardada.";
        if (eraNueva) location.hash = `#/unidades/${id}`;
        else cargarDetalleUnidad(id);
      })
      .catch(() => { estado.aviso = "No se pudo guardar la unidad."; })
      .finally(() => { estado.procesando = false; pintar(); });
    return;
  }
  if (accion === "uni-doc") {
    const id = estado.unidad.seleccion;
    const archivo = document.getElementById("doc-archivo")?.files?.[0];
    const vence = document.getElementById("doc-vence")?.value;
    const tipo = document.getElementById("doc-tipo")?.value;
    if (!id || !archivo || !vence || estado.procesando) return;
    estado.procesando = true;
    pintar();
    FB.guardarDocumentoUnidad(id, tipo, archivo, new Date(`${vence}T12:00`))
      .then(() => { estado.aviso = "Documento subido."; estado.unidad.modal = null; cargarDetalleUnidad(id); })
      .catch(() => { estado.aviso = "No se pudo subir el documento (imagen o PDF de menos de 10 MB)."; })
      .finally(() => { estado.procesando = false; cargarUnidades().then(pintar); });
    return;
  }
  if (accion === "uni-mant") {
    const id = estado.unidad.seleccion;
    const leer = (x) => (document.getElementById(x)?.value || "").trim();
    if (!id || !leer("mant-fecha") || !leer("mant-taller") || !leer("mant-tipo") || estado.procesando) return;
    const archivos = [...(document.getElementById("mant-evid")?.files || [])];
    estado.procesando = true;
    pintar();
    FB.agregarMantenimiento(id, {
      fecha: new Date(`${leer("mant-fecha")}T12:00`),
      taller: leer("mant-taller"),
      tipo: leer("mant-tipo"),
      kilometraje: Number(leer("mant-km")) || null,
      costo: Number(leer("mant-costo")) || null,
    }, archivos)
      .then(() => { estado.aviso = "Mantenimiento registrado."; estado.unidad.modal = null; cargarDetalleUnidad(id); })
      .catch(() => { estado.aviso = "No se pudo registrar el mantenimiento."; })
      .finally(() => { estado.procesando = false; pintar(); });
    return;
  }
  if (accion === "caso-sel") {
    const so = estado.soporte;
    so.seleccion = datos.id;
    so.mensajes = [];
    if (so.dejarChat) so.dejarChat();
    FB.escucharMensajes(datos.id, (m) => {
      if (so.seleccion !== datos.id) return;
      so.mensajes = m;
      repintarSinPerder();
    }).then((dejar) => { so.dejarChat = dejar; });
    pintar();
    return;
  }
  if (accion === "caso-responder") {
    const so = estado.soporte;
    const texto = (document.getElementById("respuesta")?.value || "").trim();
    if (!texto || !so.seleccion || estado.procesando) return;
    estado.procesando = true;
    const caso = so.casos.find((c) => c.id === so.seleccion);
    FB.responderCaso(so.seleccion, texto.slice(0, 1000))
      .then(() => (caso?.estado === "abierto" ? FB.estadoCaso(so.seleccion, "enAtencion") : null))
      .catch(() => { estado.aviso = "No se pudo enviar la respuesta."; })
      .finally(() => { estado.procesando = false; pintar(); });
    return;
  }
  if (accion === "caso-estado") {
    FB.estadoCaso(estado.soporte.seleccion, datos.estado)
      .catch(() => { estado.aviso = "No se pudo cambiar el estado."; });
    return;
  }
  if (accion === "caso-cancelar-salida") {
    if (estado.procesando) return;
    if (!confirmado("caso-cancelar-salida", datos, { titulo: "Cancelar la salida", mensaje: "Los pasajeros verán que se canceló.", etiqueta: "Cancelar salida", peligro: true })) return;
    estado.procesando = true;
    FB.cancelarSalida(datos.id)
      .then(() => { estado.aviso = "Salida cancelada."; })
      .catch(() => { estado.aviso = "No se pudo cancelar la salida."; })
      .finally(() => { estado.procesando = false; pintar(); });
    return;
  }
  if (accion === "crear-soporte") {
    const nombre = (document.getElementById("sop-nombre")?.value || "").trim();
    const correo = (document.getElementById("sop-correo")?.value || "").trim();
    const rol = document.getElementById("sop-rol")?.value || "soporte";
    if (!nombre || !correo || estado.procesando) return;
    estado.procesando = true;
    pintar();
    FB.crearCuentaPersonal(correo, nombre, rol)
      .then(async (r) => { estado.soporte.enlace = r.enlace; estado.aviso = "Cuenta creada."; await cargarUsuarios(); })
      .catch((error) => { estado.aviso = mensajeError(error); })
      .finally(() => { estado.procesando = false; pintar(); });
    return;
  }
  if (accion === "mon-pasajeros" || accion === "mon-pasajeros-cerrar") {
    estado.monitoreo.modalPasajeros = accion === "mon-pasajeros";
    pintar();
    return;
  }
  if (accion === "mon-sel") {
    const m = estado.monitoreo;
    m.modalPasajeros = false;
    m.seleccion = datos.id;
    m.detalle = null;
    pintar();
    FB.detalleSalida(datos.id)
      .then((d) => { if (m.seleccion === datos.id) m.detalle = d; })
      .catch(() => { estado.aviso = "No se pudo cargar el detalle."; })
      .finally(pintar);
    return;
  }
  if (accion === "mon-recalcular") {
    if (estado.procesando) return;
    estado.procesando = true;
    pintar();
    FB.recalcularKpisDeHoy()
      .then(() => cargarMonitoreo())
      .then(() => { estado.aviso = "KPIs de hoy calculados."; })
      .catch(() => { estado.aviso = "No se pudieron calcular los KPIs."; })
      .finally(() => { estado.procesando = false; pintar(); });
    return;
  }
  if (accion === "guardar-tarifas") {
    const numero = (id) => Number(document.getElementById(id)?.value);
    const base = numero("tar-base");
    const costoKm = numero("tar-km");
    const porcentaje = numero("tar-op");
    const t = estado.tarifas;
    if (![base, costoKm, porcentaje].every(Number.isFinite) || base < 0 || costoKm < 0 || porcentaje < 0 || porcentaje > 100) {
      t.error = "Revisa los valores: no pueden ser negativos y el porcentaje va de 0 a 100.";
      pintar();
      return;
    }
    if (estado.procesando) return;
    estado.procesando = true;
    t.error = "";
    pintar();
    const regla = { base, costoKm, porcentajeOperador: porcentaje / 100 };
    FB.guardarTarifas(regla)
      .then(() => { t.regla = regla; estado.aviso = "Fórmula guardada."; })
      .catch(() => { t.error = "No se pudo guardar la fórmula."; })
      .finally(() => { estado.procesando = false; pintar(); });
    return;
  }
  if (accion === "agregar-parada") {
    leerBorradorRuta();
    estado.borradorRuta.paradas.push({ nombre: "", lat: "", lng: "" });
    pintar();
    return;
  }
  if (accion === "quitar-parada") {
    leerBorradorRuta();
    if (estado.borradorRuta.paradas.length <= 2) {
      estado.borradorRuta.error = "Se requieren al menos 2 paradas.";
      pintar();
      return;
    }
    const aQuitar = estado.borradorRuta.paradas[Number(datos.indice)];
    if (!confirmado("quitar-parada", datos, { titulo: "Quitar parada", mensaje: `Se quitará la parada ${Number(datos.indice) + 1}${aQuitar?.nombre ? ` («${aQuitar.nombre}»)` : ""}. Se desactiva para no romper reservas existentes.`, etiqueta: "Quitar parada", peligro: true })) return;
    const [quitada] = estado.borradorRuta.paradas.splice(Number(datos.indice), 1);
    if (quitada.id) estado.borradorRuta.eliminadas.push(quitada.id);
    pintar();
    return;
  }
  if (accion === "mover-parada") {
    leerBorradorRuta();
    const i = Number(datos.indice);
    const j = i + Number(datos.dir);
    const paradas = estado.borradorRuta.paradas;
    if (j >= 0 && j < paradas.length) [paradas[i], paradas[j]] = [paradas[j], paradas[i]];
    pintar();
    return;
  }
  if (accion === "guardar-ruta") {
    leerBorradorRuta();
    const b = estado.borradorRuta;
    b.error = errorDeRuta(b);
    if (b.error || estado.procesando) {
      pintar();
      return;
    }
    estado.procesando = true;
    pintar();
    FB.guardarRuta({
      id: b.id === "nueva" ? "" : b.id,
      nombre: b.nombre,
      descripcion: b.descripcion,
      activa: b.activa,
      rutaInversaId: b.rutaInversaId,
      paradas: b.paradas.map((p) => ({ id: p.id, nombre: p.nombre, lat: Number(p.lat), lng: Number(p.lng) })),
      eliminadas: b.eliminadas,
    })
      .then(async (rutaId) => {
        estado.borradorRuta = null;
        estado.filtros.rutas.seleccion = rutaId;
        await cargarCatalogo();
        estado.aviso = "Ruta guardada.";
        location.hash = "#/rutas";
      })
      .catch((error) => { b.error = mensajeError(error, "No se pudo guardar la ruta."); })
      .finally(() => { estado.procesando = false; pintar(); });
    return;
  }
  if (accion === "tab-salida") {
    estado.filtros.salidas.tab = datos.tab;
    pintar();
    return;
  }
  if (accion === "sel-salida") {
    estado.filtros.salidas.seleccion = datos.id;
    pintar();
    return;
  }
  if (accion === "publicar-salida") {
    leerBorradorSalida();
    const b = estado.borradorSalida;
    if (errorDeSalida(b) || estado.procesando) {
      pintar();
      return;
    }
    estado.procesando = true;
    pintar();
    const unidadSel = estado.unidades.find((u) => u.id === b.unidadId);
    FB.guardarSalida({ id: b.id, rutaId: b.rutaId, operadorId: b.operadorId, operadorNombre: estado.operadores.find((o) => o.uid === b.operadorId)?.nombre || "", fecha: new Date(`${b.fecha}T${b.hora}`), total: Number(b.capacidad), unidadId: b.unidadId, unidad: unidadSel ? nombreUnidad(unidadSel) : "" })
      .then(async () => {
        estado.filtros.salidas.fecha = b.fecha;
        estado.borradorSalida = null;
        await cargarCatalogo();
        estado.aviso = b.id ? "Salida actualizada." : "Salida publicada.";
        location.hash = "#/salidas";
      })
      .catch((error) => { estado.aviso = mensajeError(error, "No se pudo guardar la salida."); })
      .finally(() => { estado.procesando = false; pintar(); });
    return;
  }
  if (accion === "cancelar-salida") {
    if (estado.procesando) return;
    if (!confirmado("cancelar-salida", datos, { titulo: "Cancelar la salida", mensaje: "Los estudiantes ya no podrán reservarla.", etiqueta: "Cancelar salida", peligro: true })) return;
    estado.procesando = true;
    pintar();
    FB.cancelarSalida(datos.id)
      .then(() => cargarCatalogo())
      .then(() => { estado.aviso = "Salida cancelada."; })
      .catch((error) => { estado.aviso = mensajeError(error, "No se pudo cancelar la salida."); })
      .finally(() => { estado.procesando = false; pintar(); });
    return;
  }
  if (accion === "guardar-estado-reporte") {
    const item = estado.incidencias.find((i) => i.id === datos.id);
    const nuevo = document.getElementById("inc-estado")?.value;
    if (!item || !nuevo || estado.procesando) return;
    estado.procesando = true;
    pintar();
    FB.actualizarReporte(item.id, nuevo)
      .then(() => cargarIncidencias())
      .then(() => { estado.aviso = "Estado del reporte actualizado."; })
      .catch((error) => { estado.aviso = mensajeError(error, "No se pudo actualizar el reporte."); })
      .finally(() => { estado.procesando = false; pintar(); });
    return;
  }
  if (accion === "cerrar-reporte") {
    const item = estado.incidencias.find((i) => i.id === datos.id);
    if (!item || estado.procesando) return;
    estado.procesando = true;
    pintar();
    FB.actualizarReporte(item.id, "Cerrado")
      .then(() => cargarIncidencias())
      .then(() => { estado.aviso = `${item.id} cerrado.`; })
      .catch((error) => { estado.aviso = mensajeError(error, "No se pudo cerrar el reporte."); })
      .finally(() => { estado.procesando = false; pintar(); });
    return;
  }
  if (accion === "tab-usuario") {
    estado.filtros.usuarios.tab = datos.tab;
    pintar();
    return;
  }
  if (accion === "guardar-perfil") {
    const nombre = document.getElementById("per-nombre").value.trim();
    const tel = document.getElementById("per-tel").value.trim();
    if (nombre.length < 3 || tel.replace(/\D/g, "").length < 10) {
      estado.aviso = "Revisa el nombre y que el teléfono tenga 10 dígitos.";
      pintar();
      return;
    }
    FB.guardarPerfil(nombre, tel)
      .then(() => {
        const palabras = nombre.split(/\s+/).filter(Boolean);
        estado.perfil.nombre = nombre;
        estado.perfil.corto = palabras.slice(0, 2).join(" ");
        estado.perfil.iniciales = palabras.slice(0, 2).map((x) => x[0]).join("").toUpperCase();
        estado.perfil.telefono = tel;
        estado.aviso = "Datos guardados.";
      })
      .catch((error) => { estado.aviso = mensajeError(error, "No se pudieron guardar tus datos."); })
      .finally(pintar);
    return;
  }
  if (accion === "cambiar-clave") {
    const actual = document.getElementById("per-actual").value;
    const nueva = document.getElementById("per-nueva").value;
    const confirma = document.getElementById("per-confirma").value;
    if (!actual || nueva.length < 8 || nueva !== confirma) {
      estado.aviso = "Escribe tu contraseña actual; la nueva debe tener 8 caracteres y coincidir.";
      pintar();
      return;
    }
    FB.cambiarClave(actual, nueva)
      .then(() => { estado.aviso = "Contraseña actualizada."; })
      .catch((error) => { estado.aviso = mensajeError(error, "No se pudo cambiar la contraseña."); })
      .finally(pintar);
  }
}
