# Modelo Firestore — UTEBus

Proyecto Firebase: **utebus-4435b**. Reglas versionadas en `apps/firebase/firestore.rules`.

## Colecciones raíz

| Colección | ID documento | Descripción |
|-----------|--------------|-------------|
| `usuarios` | `{uid}` Auth | Perfil, rol, verificación |
| `rutas` | auto | Catálogo de rutas |
| `paradas` | auto | Paradas por ruta |
| `salidas` | auto | Viajes programados / en curso |
| `reservas` | `{salidaId}_{uid}` | Cupo por estudiante |
| `pagos` | auto | Checkout Mercado Pago (MVP) |
| `reportes` | auto | Incidencias |
| `config` | `tarifas` | Fórmula de tarifas; solo el admin escribe |
| `alertas` | auto | Pánico, desvíos, detenciones y posibles accidentes; las crea Cloud Functions |
| `eventosConduccion` | auto | Excesos de velocidad (más de 80 km/h, o `config/seguridad.limiteVelocidadKmh`, por 30 s); solo los lee el admin |
| `unidades` | auto | Autobuses con documentos y mantenimientos; ver abajo |
| `casos` | auto | Soporte: `{ creadoPor, tipo, asunto, estado, salidaId?, ultimoMensaje, creadoEn, actualizadoEn }` con subcolección `mensajes` `{ autor, texto, creadoEn }` |
| `auditoria` | auto | Bitácora: `{ usuarioId, accion, entidad, entidadId, datosPrevios, datosNuevos, timestamp }`; la escriben triggers de Cloud Functions al cambiar roles, verificaciones, rutas, paradas, salidas (reasignar, cancelar), tarifas o unidades. Solo la lee el admin; nadie la edita ni la borra |
| `kpis` | `AAAA-MM-DD` | KPIs del día (salidas, puntualidad, ocupación, no presentados, ingresos, incidentes); los calcula `calcularKpis` cada noche o `recalcularKpis`; solo los lee el admin |
| `viajesCompartidos` | token aleatorio | Enlace público de un viaje en curso: `{ salidaId, creadoPor, activo, creadoEn }`; solo Cloud Functions |

## Subcolecciones

| Ruta | Uso |
|------|-----|
| `usuarios/{uid}/dispositivos/{deviceId}` | Tokens FCM |
| `usuarios/{uid}/expediente/{tipo}` | Documentos del operador nuevo; ver abajo |
| `salidas/{salidaId}/privado/qr` | Documento con secreto QR (operador/admin; escritura Functions) |

## Campos por colección

### `usuarios`

| Campo | Tipo | Notas |
|-------|------|--------|
| `email` | string | |
| `nombreCompleto` | string | opcional al registro |
| `rol` | string | `estudiante` \| `operador` \| `administrador` \| `soporte` (lo crea el admin con `crearCuentaSoporte`; usa el panel web: responde casos y cancela salidas, no verifica cuentas ni ve pagos) |
| `estadoVerificacion` | string | `pendiente` \| `aprobada` \| `rechazada` |
| `creadoEn` | timestamp | |
| `actualizadoEn` | timestamp | opcional |
| `matricula` | string | opcional; UI de perfil estudiante |
| `carrera` | string | opcional; UI de perfil estudiante |
| `telefono` | string | editable por el propio usuario |
| `contactoEmergencia` | map | `{ nombre, parentesco, telefono }`; editable |
| `preferenciasNotificacion` | map | `{ recordatoriosSalida, estadoReportes, avisosGenerales }` (bool) |
| `credencialAprobadaEl` | timestamp | opcional; informativo en UI |
| `fotoCredencialUrl` | string | opcional |
| `terminosVersion` | string | versión de términos aceptada al registrarse; si cambia, la app pide aceptar de nuevo |
| `terminosAceptadosEn` | timestamp | |

El usuario solo cambia `telefono`, `contactoEmergencia`, `preferenciasNotificacion`, `terminosVersion`, `terminosAceptadosEn` y `actualizadoEn`. Mientras su cuenta no está aprobada también puede corregir `nombreCompleto`, `matricula`, `carrera` y `fotoCredencialUrl`; ya aprobado, esos datos solo los cambia el administrador (#134). Todo lo demás solo el administrador. Un valor desconocido en `rol` o `estadoVerificacion` hace que la app trate el perfil como inválido.

### `usuarios/{uid}/expediente/{tipo}`

`tipo`: `licencia`, `ine`, `selfie`, `psicometrico` (obligatorios) y `medico`, `antecedentes`, `domicilio` (opcionales).

| Campo | Tipo | Notas |
|-------|------|--------|
| `archivo` | string | ruta en Storage `expedientes/{uid}/{tipo}/…` (solo imágenes, < 5 MB) |
| `estado` | string | `enRevision` \| `aprobado` \| `rechazado`; el operador solo escribe `enRevision` |
| `motivo` | string | lo escribe el admin al rechazar |
| `vence` | timestamp | licencia |
| `subidoEn` | timestamp | |

Un documento `aprobado` ya no lo cambia el operador. Lo leen él y el administrador.

El admin revisa cada documento en el panel web. `aprobarUsuario` rechaza aprobar a un operador mientras falte algún obligatorio por aprobar. `revisarLicencias` corre a diario: con la licencia vencida, la cuenta vuelve a `pendiente` y la licencia queda `rechazado` para que suba la vigente.

### `rutas`

| Campo | Tipo |
|-------|------|
| `nombre` | string |
| `descripcion` | string |
| `activa` | bool |
| `polyline` | string | encoded polyline (Routes API) |
| `toleranciaMinutos` | number | espera en cada parada; 3 si falta |
| `creadoEn`, `actualizadoEn` | timestamp |

### `paradas`

| Campo | Tipo |
|-------|------|
| `rutaId` | string |
| `nombre` | string |
| `orden` | number |
| `ubicacion` | geopoint |
| `activa` | bool |

### `salidas`

| Campo | Tipo |
|-------|------|
| `rutaId` | string |
| `operadorId` | string (uid) | solo un operador con `estadoVerificacion = aprobada` (reglas) |
| `fechaHoraSalida` | timestamp |
| `estado` | string | `programada` \| `enCurso` \| `finalizada` \| `cancelada` |
| `asientosTotales` | number |
| `asientosDisponibles` | number |
| `unidadId`, `unidad` | string | unidad asignada y su nombre ("07 · ABC-123"); solo una unidad `asignable` |
| `ubicacionActual` | geopoint | operador durante `enCurso`; se envía si avanzó 30 m o pasaron 30 s |
| `ubicacionEn` | timestamp | hora de la última ubicación |
| `velocidadKmh` | number | velocidad del GPS con cada ubicación |
| `conduccion` | map | estado interno de exceso de velocidad (solo servidor) |
| `verificacionBienestar` | map | `{ desde }` tras una parada brusca; el operador responde con `confirmarBienestar` |
| `vigilancia` | map | estado interno de `onUbicacionSalida` (solo servidor) |
| `avisoRetraso` | map | `{ texto, reporteId, creadoEn }`; lo pone `onReporteDeViaje` con tráfico o calle cerrada |
| `alertaActiva` | map | `{ id, tipo }` de la alerta abierta; se limpia al justificarla |
| `paradaActual` | number | índice de la parada en curso; el operador solo lo pone en 0 al iniciar; avanzar lo hace `registrarLlegada` si el GPS está a menos de 150 m de la parada (o con motivo manual, guardado en `llegadasManuales`) |
| `iniciadaEn`, `finalizadaEn` | timestamp | los escribe el operador al iniciar y finalizar |
| `llegadaParadaEn` | timestamp | llegada a la parada actual; el botón de seguir espera la tolerancia |
| `actualizadoEn` | timestamp |

### `reservas`

| Campo | Tipo |
|-------|------|
| `salidaId` | string |
| `estudianteId` | string (uid) |
| `paradaId` | string |
| `estado` | string | `pendientePago` \| `reservada` \| `cancelada` \| `abordada` \| `noShow`; solo el webhook de pago pasa a `reservada`; `noShow` lo pone `onParadaAvanzada` al dejar atrás la parada sin abordar (no se reembolsa) |
| `motivoCancelacion` | string | opcional; "Pago no recibido a tiempo" si vence |
| `creadaEn` | timestamp |
| `actualizadoEn` | timestamp |

Creación atómica con decremento de `asientosDisponibles` (app o Function).

### `pagos`

| Campo | Tipo |
|-------|------|
| `reservaId` | string |
| `salidaId` | string |
| `estudianteId` | string |
| `monto` | number |
| `moneda` | string | ej. `MXN` |
| `estado` | string | `pendiente` \| `aprobado` \| … — **`aprobado` solo Admin SDK** |
| `proveedor` | string | `mercadoPago` |
| `externalId` | string | id preferencia MP |
| `pagoOperador` | number | parte del operador, calculada al crear el pago |
| `montoPagado` | number | lo reporta Mercado Pago |
| `requiereReembolso` | bool | pago aprobado que no confirmó la reserva (vencida o monto incompleto) |
| `creadoEn` | timestamp |

### `reportes`

| Campo | Tipo |
|-------|------|
| `reportadoPor` | string (uid) |
| `salidaId` | string | opcional |
| `tipo` | string | durante el viaje: `accidente`, `trafico`, `calleCerrada`, `unidadDescompuesta` |
| `descripcion` | string |
| `estado` | string | `abierto` \| `enRevision` \| `cerrado` |
| `fotoUrl` | string | Storage |
| `ubicacion` | geopoint | opcional; la manda el reporte rápido del viaje |
| `creadoEn` | timestamp |

### `config/tarifas`

| Campo | Tipo | Notas |
|-------|------|--------|
| `base` | number | MXN, ≥ 0 |
| `costoKm` | number | MXN por km, ≥ 0 |
| `porcentajeOperador` | number | 0 a 1 |
| `actualizadoEn` | timestamp | |

Precio = `redondear(base + km × costoKm)`; km = línea recta de la parada a la última parada de la ruta (campo `paradas.ubicacion`). La app lo muestra (`ReglaTarifa`) y Cloud Functions lo cobra (`utils/cobro.ts`). Sin este documento se cobra $20 fijo.

### `alertas`

| Campo | Tipo | Notas |
|-------|------|--------|
| `tipo` | string | `posibleAccidente` (iba a 40 km/h o más, quedó detenido fuera de parada y no respondió "¿Todo bien?" en 60 s) \| `panico` (botón de pánico, prioridad máxima; guarda quién lo activó, su teléfono y contacto de emergencia) \| `desvio` (más de 2 min a más de 300 m del trazo; 600 m si la ruta no tiene `polyline` y se mide contra la línea entre paradas) \| `detenido` (más de 10 min quieto a más de 100 m de toda parada) |
| `salidaId`, `rutaId`, `operadorId` | string | |
| `ubicacion` | geopoint | donde se detectó |
| `estado` | string | `abierta` \| `justificada` (operador) \| `cerrada` (admin) |
| `motivo`, `atendidaPor`, `atendidaEn` | | al atenderla con `justificarAlerta`; quien activó el pánico puede cerrarlo como falsa alarma |

Las leen el admin y el operador de la salida; nadie las escribe desde la app. Al crearse se avisa por push al admin y a los pasajeros a bordo.

### Viaje compartido

`compartirViaje` (operador de la salida o estudiante con reserva `reservada`/`abordada`, salida `enCurso`) crea el token y devuelve el enlace a `verViaje?t=…`. Esa página pública muestra mapa (OpenStreetMap), ruta, unidad, nombre de pila del operador y siguiente parada, y se actualiza cada 15 s. No muestra datos de otros pasajeros. Deja de mostrar la ubicación al finalizar la salida o con `dejarDeCompartir`.

### `unidades`

| Campo | Tipo | Notas |
|-------|------|--------|
| `numeroEconomico`, `placas`, `marca`, `modelo` | string | |
| `anio`, `capacidad` | number | la capacidad propone el cupo de la salida |
| `estado` | string | `activa` \| `enTaller` \| `baja` |
| `asignable` | bool | activa y sin documentos vencidos; lo calcula Cloud Functions |
| `vencimientos` | map | `{ vencidos, porVencer, faltantes }` (listas de tipos); lo calcula Cloud Functions |

Subcolecciones: `documentos/{tipo}` (`tarjetaCirculacion`, `refrendo`, `seguro`, `verificacion`, `permiso`) con `{ archivo, vence }`, y `mantenimientos` con `{ fecha, taller, tipo, kilometraje, costo, evidencias[] }`. Archivos en Storage `unidades/{id}/…` (imagen o PDF, < 10 MB). Solo el admin escribe; soporte lee documentos y mantenimientos. `revisarUnidades` avisa cada mañana lo vencido o por vencer en 30 días.

### Soporte

`tipo`: `ayuda` \| `reporteUnidad` \| `reporteOperador` \| `unidadDescompuesta`. `estado`: `abierto` \| `enAtencion` \| `cerrado` (solo lo cambian soporte o admin). Cada quien lee sus casos; soporte y admin leen y responden todos. Un caso de unidad descompuesta pone `avisoRetraso` en la salida y avisa a los pasajeros (`onCasoCreado`); cada mensaje avisa a la otra parte (`onMensajeCaso`).

## Índices compuestos

Definidos en `apps/firebase/firestore.indexes.json` (consultas por ruta, operador, estudiante, verificación).

## Datos de ejemplo

En el proyecto `utebus-4435b` hay datos de ejemplo con aspecto real (rutas de ida y de regreso, paradas, unidades, operadores, estudiantes, salidas de dos semanas, reservas, pagos, reportes, casos de soporte, tarifas, KPIs y bitácora de auditoría). Todos los documentos llevan `semilla: true`, así se distinguen de los datos reales.

Carga local o en el proyecto compartido (pide la contraseña de las cuentas de acceso en `SEED_PASSWORD` o en `apps/firebase/env/seed.env`):

```powershell
.\scripts\seed-firestore.ps1
```

El script `apps/firebase/tools/seed-datos-completos.mjs` escribe Firestore y crea o actualiza tres cuentas de acceso en Authentication (estudiante, operador y soporte). Opciones: `--borrar` (borra lo sembrado), `--solo-cuentas` (cambia la contraseña) y `--borrar-anterior` (limpia lo que dejó la versión anterior del script). Requiere `apps/firebase/env/firebase-admin-sa.json` o `firebase login`. No usar reglas abiertas en producción.
