# Módulo: administrador

La implementación canónica es el panel web `admin-web/`. Las pantallas ya están, con datos de demostración en el navegador. Firebase y las Cloud Functions siguen aparte (Alison y Jesús).

`apps/mobile/lib/src/features/admin/` es opcional, un prototipo; no duplicar lógica de administración en Flutter salvo issue explícito.

## Responsabilidades

- Verificar cuentas de estudiantes y operadores.
- Mantener el catálogo de rutas y paradas; programar salidas.
- Monitorear reservas e incidencias.

## Dónde implementar

| Capa | Ruta en el repositorio | Estado |
|------|------------------------|--------|
| Reglas de Firestore y Storage | `apps/firebase/` | Hecho; mantenimiento continuo |
| Webhooks de pago, QR, notificaciones | `apps/firebase/functions/` | Pendiente |
| Interfaz de administración | `admin-web/` | Hecho (parcial): login, verificación de cuentas y catálogo (rutas, paradas, salidas) con Firebase; incidencias y usuarios con datos de demostración |

Datos y colecciones: [04-arquitectura.md](../04-arquitectura.md). Pagos: [funcionalidades/pagos.md](funcionalidades/pagos.md).
