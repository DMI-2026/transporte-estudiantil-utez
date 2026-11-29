# Flujo del Operador

Recorrido del operador desde que inicia sesión hasta completar un recorrido: ver salidas, lista de abordaje y validar QR.

---

## Diagrama de navegación

```
/operador (Mis salidas)
        │
        ├─► /operador/recorrido/:salidaId (recorrido en curso por paradas)
        │         │
        │         └─► /operador/recorrido/:salidaId/finalizar
        │
        ├─► /operador/abordaje (validar QR del estudiante)
        │         │
        │         ├─► /operador/abordaje/:salidaId/lista (lista de abordaje)
        │         └─► /operador/abordaje/:salidaId/no-valido (QR no válido)
        │
        ├─► /operador/reportes ─► /operador/reportes/nuevo
        │
        ├─► /operador/perfil
        │
        └─► (ubicación en primer plano durante el recorrido, pendiente #84)
```

---

## Pantallas involucradas

| Pantalla | Ruta | Estado | Propósito |
|----------|------|--------|-----------|
| Mis salidas | `/operador` | Activo (demo) | Salidas asignadas e iniciar recorrido |
| Recorrido en curso | `/operador/recorrido/:salidaId` | Activo (demo) | Paradas del recorrido |
| Finalizar recorrido | `/operador/recorrido/:salidaId/finalizar` | Activo (demo) | Resumen y cierre del recorrido |
| Validar abordaje | `/operador/abordaje` | Activo (demo, lectura simulada) | Escanear el QR del estudiante |
| Lista de abordaje | `/operador/abordaje/:salidaId/lista` | Activo (demo) | Estudiantes de la salida y su estado |
| QR no válido | `/operador/abordaje/:salidaId/no-valido` | Activo (demo) | Motivo del rechazo |
| Mis reportes | `/operador/reportes` | Activo (demo) | Reportes del operador |
| Reportar incidente | `/operador/reportes/nuevo` | Activo (demo) | Alta de reporte con validación |
| Mi perfil | `/operador/perfil` | Activo (demo) | Datos, documentos y cerrar sesión |

Solo el rol operador puede abrir estas rutas (guard en `redirectWithRole`); otro rol autenticado vuelve a `/inicio`.

---

## Reglas de negocio

| Regla | Descripción |
|-------|-------------|
| Salidas del operador | Solo las salidas asignadas al operador autenticado |
| Lista de abordaje | Estudiantes con reserva `reservada` en la salida |
| Validación QR | El estudiante muestra su pase y el operador lo escanea; la validación ocurre en `validarQrAbordaje` (Cloud Functions) |
| Secreto QR | Vive en `salidas/{salidaId}/privado/qr`; cliente solo lee |
| Ubicación | Operador transmite posición en primer plano durante el recorrido |

---

## Archivos clave

- `apps/mobile/lib/src/features/auth/presentation/auth_session_cubit.dart` — Sesión global y rol.
- `apps/mobile/lib/src/core/router/app_routes.dart` — Rutas del operador.
- `apps/mobile/lib/src/core/router/operator_routes.dart` — Subrutas del operador.
- `apps/mobile/lib/src/features/operator/presentation/` — Pantallas y Cubits del operador.
- `apps/mobile/lib/src/features/operator/data/` — Repositorio del operador con fuente demo.

---

## Flujo paso a paso

1. Operador inicia sesión y llega a `/operador`.
2. Ve la lista de salidas asignadas para hoy.
3. Selecciona una salida para ver la ruta, paradas y lista de abordaje.
4. En la lista de abordaje, ve los estudiantes con reserva `reservada` y su QR.
5. Valida el QR de cada estudiante al subir a la combi; la reserva pasa a `abordada`.
6. Durante el recorrido, comparte su ubicación en primer plano.

---

## Documentación relacionada

- [../../pantallas/operator.md](../../pantallas/operator.md)
- [../../modulos/operador.md](../../modulos/operador.md)
- [../../modulos/funcionalidades/qr.md](../../modulos/funcionalidades/qr.md)
- [../../modulos/funcionalidades/reservas.md](../../modulos/funcionalidades/reservas.md)
- [../../03-integraciones.md](../../03-integraciones.md) — Cámara, ubicación, QR (pendientes).
- [../../referencia-dmi.md](../../referencia-dmi.md) — Historias de usuario del operador.
