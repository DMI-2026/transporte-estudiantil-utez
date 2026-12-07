import { estado } from "./estado.js";
import { nombreUnidad } from "./paginas/unidades.js";
import { esc, icono } from "./util.js";

const MAX_POR_GRUPO = 5;

function normal(t) {
  return String(t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Secciones del menú, para que el buscador también lleve a una pantalla. */
export function seccionesVisibles() {
  if (estado.perfil.esSoporte) return [["/soporte", "Soporte"]];
  return [
    ["/", "Dashboard"],
    ["/monitoreo", "Monitoreo"],
    ["/salidas", "Salidas"],
    ["/rutas", "Rutas y paradas"],
    ["/incidencias", "Incidencias"],
    ["/soporte", "Soporte"],
    ["/verificaciones", "Verificaciones"],
    ["/usuarios", "Usuarios"],
    ["/unidades", "Unidades"],
    ["/tarifas", "Tarifas"],
    ["/auditoria", "Auditoría"],
    ["/perfil", "Mi perfil"],
  ];
}

/**
 * Busca en secciones, estudiantes, operadores, rutas, salidas, unidades,
 * solicitudes de verificación e incidencias. Devuelve grupos con enlaces.
 */
export function buscarGlobal(texto) {
  const q = normal(texto).trim();
  if (q.length < 1) return [];
  const coincide = (...campos) => normal(campos.join(" ")).includes(q);
  const grupos = [];
  const agregar = (titulo, items) => {
    if (items.length) grupos.push({ titulo, items: items.slice(0, MAX_POR_GRUPO), total: items.length });
  };
  const usuarios = estado.usuarios.filter((u) => coincide(u.nombre, u.correo, u.identificador));
  const enlaceUsuario = (u) => ({ href: `#/usuarios/${encodeURIComponent(u.id)}`, texto: u.nombre, detalle: u.correo || u.identificador });
  agregar("Estudiantes", usuarios.filter((u) => u.rol === "Estudiante").map(enlaceUsuario));
  agregar("Operadores", usuarios.filter((u) => u.rol === "Operador").map(enlaceUsuario));
  agregar("Administración", usuarios.filter((u) => u.rol === "Administradora").map(enlaceUsuario));
  agregar("Rutas", estado.rutas
    .filter((r) => coincide(r.nombre, r.descripcion, ...r.paradas.map((p) => p.nombre)))
    .map((r) => ({ href: `#/rutas/${encodeURIComponent(r.id)}`, texto: r.nombre, detalle: `${r.paradas.length} paradas` })));
  agregar("Salidas", estado.salidas
    .filter((s) => coincide(s.ruta, s.operador, s.hora, s.fecha))
    .map((s) => ({ href: "#/salidas", texto: `${s.hora} · ${s.ruta}`, detalle: `${s.fecha} · ${s.operador}` })));
  agregar("Unidades", estado.unidades
    .filter((u) => coincide(u.numeroEconomico, u.placas))
    .map((u) => ({ href: "#/unidades", texto: nombreUnidad(u), detalle: `${u.capacidad ?? ""} asientos` })));
  agregar("Verificaciones", estado.verificaciones
    .filter((v) => coincide(v.nombre, v.folio, v.id))
    .map((v) => ({ href: `#/verificaciones/${encodeURIComponent(v.id)}`, texto: v.nombre, detalle: `${v.rol} · ${v.estado}` })));
  agregar("Incidencias", estado.incidencias
    .filter((i) => coincide(i.id, i.categoria, i.ruta, i.autor))
    .map((i) => ({ href: `#/incidencias/${encodeURIComponent(i.id)}`, texto: `${i.id} · ${i.categoria}`, detalle: i.ruta })));
  const secciones = seccionesVisibles().filter(([, nombre]) => coincide(nombre));
  if (secciones.length) grupos.unshift({
    titulo: "Secciones",
    items: secciones.map(([ruta, nombre]) => ({ href: `#${ruta}`, texto: nombre, detalle: "" })),
    total: secciones.length,
  });
  return grupos;
}

export function primerResultado(texto) {
  return buscarGlobal(texto)[0]?.items[0]?.href ?? "";
}

export function htmlBusqueda() {
  const b = estado.busqueda;
  const grupos = b.abierta ? buscarGlobal(b.texto) : [];
  const panel = !b.abierta || !b.texto.trim()
    ? ""
    : `<div class="resultados-busqueda" role="listbox">${grupos.map((g) => `
        <p class="grupo-resultados">${esc(g.titulo)}${g.total > g.items.length ? ` · ${g.total}` : ""}</p>
        ${g.items.map((i) => `<a class="resultado" role="option" href="${esc(i.href)}"><span>${esc(i.texto)}</span>${i.detalle ? `<small>${esc(i.detalle)}</small>` : ""}</a>`).join("")}`).join("") || `<p class="nota sin-resultados">Sin resultados para «${esc(b.texto)}».</p>`}</div>`;
  return `<div class="busqueda-global">
    <input id="busca-global" type="search" data-filtro="busca-global" placeholder="Buscar estudiantes, rutas, operadores…" value="${esc(b.texto)}" autocomplete="off" aria-label="Búsqueda global">
    ${b.texto ? `<button type="button" class="busqueda-limpiar" data-accion="busqueda-limpiar" aria-label="Borrar la búsqueda" title="Borrar">${icono("cerrar")}</button>` : ""}
    ${panel}
  </div>`;
}
