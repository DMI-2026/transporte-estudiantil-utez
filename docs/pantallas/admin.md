# Pantalla: Panel de administración (web)

Panel web para que el administrador verifique cuentas, gestione el catálogo de rutas y salidas. Las pantallas viven en `admin-web/` con datos de demostración. Aún no leen Firebase.

---

## Ruta y acceso

| Atributo | Valor |
|----------|-------|
| Ruta | `#/`, `#/verificaciones`, `#/rutas`, `#/salidas`, `#/incidencias`, `#/usuarios`, `#/perfil` |
| Rol | Administrador |
| Acceso | Solo con sesión de administrador |
| Layout | Panel web sobre el mismo Firebase |
| Registro de ruta | — |

---

## Estado de implementación

**Hecho (parcial)** — Pantallas del panel en `admin-web/index.html`, con datos de demostración en el navegador. No está en la app Flutter y no aprueba cuentas reales.

---

## Diseño y secciones

- Verificación de cuentas de estudiantes y operadores (aprobar / rechazar).
- Gestión del catálogo: rutas, paradas y salidas.
- Visualización de reservas y abordajes.
- Auditoría de acciones administrativas.

---

## Archivos involucrados

```text
admin-web/         # index.html, css/panel.css, js/datos.js, js/panel.js
apps/firebase/
  firestore.rules  # Reglas para administrador
  storage.rules    # Reglas de Storage
```

---

## Datos y contratos

| Colección | Documento | Campos relevantes |
|-----------|-----------|-------------------|
| `usuarios` | `{uid}` | `rol`, `estadoVerificacion` |
| `rutas` | automático | Catálogo de rutas |
| `paradas` | automático | Paradas de cada ruta |
| `salidas` | automático | `programada`, `enCurso`, `finalizada`, `cancelada` |

---

## Guía de construcción

1. Definir alcance del panel web en un issue de GitHub.
2. Elegir tecnología del panel web (no está definida aún).
3. Implementar verificación de cuentas con reglas de Firestore de privilegio mínimo.
4. Implementar gestión de catálogo (rutas, paradas, salidas).
5. Revisar [arquitectura-y-datos/reglas-seguridad.md](../arquitectura-y-datos/reglas-seguridad.md).

---

## Documentación relacionada

- [../estado.md](../estado.md) — Administración: pendiente.
- [../modulos/administrador.md](../modulos/administrador.md) — Módulo administrador.
- [../04-arquitectura.md](../04-arquitectura.md) — Backend: `admin-web/` pendiente.
- [../03-integraciones.md](../03-integraciones.md) — Administración: panel web sobre Firebase (pendiente).
