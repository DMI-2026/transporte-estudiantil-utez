# Generar el APK

Pasos para compilar la app Android a partir del repositorio. Los archivos de Firebase y las llaves no se versionan (ver [contribucion-repositorio.md](contribucion-repositorio.md)), por eso hay que generarlos en cada máquina.

## Requisitos

- Git, Flutter estable (Dart 3) y el Android SDK (Android Studio o las herramientas de línea de comandos).
- Node y Firebase CLI: `npm install -g firebase-tools`.
- Acceso al proyecto `utebus-4435b` en Firebase. Pídelo a quien administra el proyecto antes de `firebase login`.
- Estar en `develop` actualizado, con los PR de la app ya mezclados.

## Pasos

Desde la raíz del repositorio:

```sh
git checkout develop && git pull
firebase login
sh scripts/setup-local.sh --flutterfire     # en Windows: .\scripts\setup-local.ps1 -RunFlutterfire
cd apps/mobile
flutter pub get
flutter build apk --release --dart-define-from-file=env/dev.json
```

El APK queda en `apps/mobile/build/app/outputs/flutter-apk/app-release.apk`.

## Antes de compilar, revisa

- `apps/mobile/env/dev.json` debe tener `"USE_FIREBASE": true`. El script lo deja así solo si existen `google-services.json` y `firebase_options.dart`.
- `ORS_API_KEY` va vacío por defecto: sin ella el mapa dibuja la línea recta entre paradas en lugar del trazo por calles. Si el equipo tiene la llave, se pone en `env/dev.json` (no se sube a Git).
- El build de release usa la firma de debug (`android/app/build.gradle.kts`): sirve para pruebas e instalación directa, no para publicar en Play Store.

## Instalar y probar

Copia el APK al teléfono y ábrelo permitiendo la instalación de orígenes desconocidos.

Cuentas demo (la contraseña la tiene quien corrió el seed, está en `apps/firebase/env/seed.env`, que no se versiona):

| Rol | Correo |
|-----|--------|
| Estudiante | `ana.sofia@utez.edu.mx` |
| Operador | `luis.ramirez@utez.edu.mx` |

Flujo para probar el QR: el estudiante reserva y paga; el operador inicia el recorrido y toca **Mostrar QR de abordaje**; el estudiante abre su pase; el operador lo escanea.
