# Módulo: operador (app Flutter)

Feature: `apps/mobile/lib/src/features/operator/` (activo con datos demo).

Estado: las pantallas del Figma "02 App Operador" están implementadas con Cubits y una fuente de demostración en memoria (`DemoOperatorDataSource`). Detalle de pantallas y rutas: [../pantallas/modulo-operador.md](../pantallas/modulo-operador.md).

## Responsabilidades

- Ver las salidas asignadas; iniciar y finalizar una salida.
- Transmitir ubicación durante el recorrido (también en segundo plano con notificación persistente).
- Escanear el QR del pase del estudiante y validarlo con `validarQrAbordaje` (ver [funcionalidades/qr.md](funcionalidades/qr.md)). Hoy la lectura es simulada.
- Ver la lista de abordaje en tiempo real.

## Relacionado

- Validación del QR: [funcionalidades/qr.md](funcionalidades/qr.md)
- Estados de salida: [README, sección Estados de dominio](README.md#estados-de-dominio)
- Historias del operador: [referencia-dmi.md](../referencia-dmi.md)

## Estructura actual

- `domain/`: entidades (`SalidaOperador`, `Pasajero`, `PerfilOperador`) y `OperatorRepository`.
- `data/`: `OperatorDataSource`, `DemoOperatorDataSource` (demo en memoria) y `OperatorRepositoryImpl`.
- `presentation/`: salidas, recorrido, abordaje, reportes y perfil, cada pantalla con su Cubit y `UiState`.
- Rutas en `core/router/operator_routes.dart`; el guard de rol en `redirectWithRole` solo deja entrar al operador a `/operador` y sus subrutas.

## Pendiente

Conectar Firestore y la función callable del QR cambiando la fuente demo en `injection.dart` (`_configureOperador`): issues #83 a #87.
