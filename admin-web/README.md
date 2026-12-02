# Panel de administración

Panel web del rol administrador. Inicio de sesión y **Verificaciones** usan Firebase (Auth, Firestore, Storage y las callables `aprobarUsuario` y `rechazarUsuario`). **Rutas y paradas** y **Salidas** también leen y escriben en Firestore (`rutas`, `paradas`, `salidas`). Incidencias y usuarios siguen con datos de demostración.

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
