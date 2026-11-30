# Panel de administración

Pantallas del rol administrador, con datos de demostración en el navegador. No consultan Firebase ni aprueban cuentas de verdad.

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
| `#/rutas/R01` | Editar ruta |
| `#/salidas` | Salidas (incluye el estado de carga) |
| `#/salidas/nueva` | Crear salida |
| `#/incidencias` | Incidencias |
| `#/incidencias/INC-024` | Detalle de incidencia |
| `#/usuarios` | Usuarios |
| `#/usuarios/202601234` | Detalle de usuario |
| `#/perfil` | Perfil de la administradora |
