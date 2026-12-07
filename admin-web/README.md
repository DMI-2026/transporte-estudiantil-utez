# Panel de administración

Panel web del rol administrador. Inicio de sesión y **Verificaciones** usan Firebase (Auth, Firestore, Storage y las callables `aprobarUsuario` y `rechazarUsuario`). **Rutas y paradas** y **Salidas** también leen y escriben en Firestore (`rutas`, `paradas`, `salidas`). Incidencias, usuarios, unidades, soporte, auditoría y monitoreo también salen de Firebase.

## Configuración

1. Copia `js/firebase-config.example.js` como `js/firebase-config.js` y pega la configuración web del proyecto `utebus-4435b` (el archivo está en `.gitignore`).
2. Entra con una cuenta cuyo `usuarios/{uid}.rol` sea `administrador`; cualquier otro rol se rechaza.
3. Las callables y la regla de Storage que deja leer `credenciales/` al administrador deben estar desplegadas.

## Cómo abrirlo

Desde esta carpeta:

```bash
python3 -m http.server 4173
```

Abre `http://127.0.0.1:4173`.

## Pantallas

| Ruta | Pantalla |
|------|----------|
| `#/` | Dashboard |
| `#/verificaciones` | Solicitudes pendientes |
| `#/verificaciones/VER-018` | Detalle y decisión |
| `#/rutas` | Rutas y paradas |
| `#/rutas/{id}` | Editar ruta y paradas |
| `#/salidas` | Salidas (incluye el estado de carga) |
| `#/salidas/nueva` | Crear salida |
| `#/salidas/editar/{id}` | Editar salida programada |
| `#/incidencias` | Incidencias |
| `#/incidencias/INC-024` | Detalle de incidencia |
| `#/usuarios` | Usuarios |
| `#/usuarios/202601234` | Detalle de usuario |
| `#/perfil` | Perfil de la administradora |

## Publicado

El panel se publica en **https://utebus-4435b.web.app** con Firebase Hosting (configurado en `apps/firebase/firebase.json`). Desde `apps/firebase`:

```
firebase deploy --only hosting --project utebus-4435b
```

Antes debe existir `admin-web/js/firebase-config.js` (no se versiona; se copia de `firebase-config.example.js` con la configuración web del proyecto). Sin él, el panel publicado no puede iniciar sesión.

Desde la app, la cuenta de administrador ve un resumen de lo pendiente y el botón **Abrir panel web**.


## Estructura del código

`js/panel.js` solo arranca: registra los eventos y escucha la sesión. El resto está dividido:

| Archivo | Contenido |
|---------|-----------|
| `estado.js` | El objeto `estado` que comparten todas las pantallas |
| `util.js` | `esc` (escape de HTML, único punto), fechas, iconos, dinero y encabezados |
| `layout.js` | Marco común (menú, barra superior, campana) |
| `vista.js` | Elige la pantalla según la ruta (`#/…`) |
| `render.js` | `pintar()`: vuelca la vista en el DOM conservando el foco |
| `acciones.js` | `manejar()`: respuesta a cada botón, formulario y filtro |
| `paginas/*.js` | Una pantalla por archivo, junto con su carga de datos |
| `firebase.js`, `monitoreo.js`, `seguro.js` | Acceso a Firebase y utilidades puras |

Todo texto de usuario que se inserta con `innerHTML` pasa por `esc()` de `util.js`.

## Paginación y búsqueda global

- `js/paginador.js`: todas las tablas usan `paginar(clave, lista)`; devuelve las filas de la página y el pie con el selector de registros por página (10, 25, 50, 100). Al filtrar, las tablas vuelven a la página 1.
- `js/busqueda.js`: buscador del encabezado (atajo Ctrl/⌘ + K). Busca en secciones, estudiantes, operadores, rutas, salidas, unidades, verificaciones e incidencias con lo que el panel ya cargó. Enter abre el primer resultado y Esc lo cierra.
- El título de cada vista va en el encabezado; el logo está en `img/` (el favicon sin el texto pequeño).

## Ver el panel en local

```
python3 admin-web/servir-local.py        # http://127.0.0.1:8090, sin caché del navegador
```

No uses `python3 -m http.server`: no manda `Cache-Control` y el navegador puede mezclar módulos viejos y nuevos de `js/`, lo que deja la página en blanco. En producción, `firebase.json` manda `no-cache` para `.js`, `.css` y `.html` por la misma razón.
