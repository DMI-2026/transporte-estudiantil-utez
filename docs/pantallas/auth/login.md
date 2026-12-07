# Pantalla: Inicio de sesión (`/login`)

Permite que un usuario existente acceda a su área según su rol (estudiante o operador).

---

## Ruta y acceso

| Atributo | Valor |
|----------|-------|
| Ruta | `/login` |
| Rol | Estudiante y operador |
| Acceso | Solo sin sesión (redirige a `/inicio` si ya hay sesión aprobada) |
| Layout | Pantalla de autenticación (sin sidebar) |
| Registro de ruta | `apps/mobile/lib/src/core/router/app_routes.dart` |

Si ya hay sesión activa y aprobada, el router redirige al home correspondiente.

---

## Estado de implementación

**Activo** — Implementado con Firebase Auth, `AuthRepositoryImpl`, `AuthSessionCubit` y pruebas en `apps/mobile/test/`.

---

## Diseño y secciones

- Formulario con campos: correo electrónico y contraseña.
- Botón de "Iniciar sesión".
- Enlace a "¿No tienes cuenta? Regístrate" → `/registro`.
- Mensajes de error genéricos para el usuario (sin detalles técnicos).
- Estado de carga en el botón y avisos en línea con `AppAlert`.

---

## Archivos involucrados

```text
lib/src/features/auth/
├── domain/
│   ├── AuthRepository.dart           # Contrato del repositorio
│   └── AppUser.dart                  # Entidad de usuario
├── data/
│   ├── FirebaseAuthGateway.dart      # Datasource de Firebase Auth
│   ├── FirestoreUserRemoteDataSource.dart  # Datasource de Firestore (usuarios)
│   └── AuthRepositoryImpl.dart       # Implementación del repositorio
├── presentation/
│   ├── login_cubit.dart              # Cubit de login
│   ├── login_state.dart              # Estado del Cubit (Equatable)
│   └── login_page.dart               # Widget de la pantalla
test/
└── features/auth/
    └── login_cubit_test.dart         # Pruebas del Cubit
```

Dependencias registradas en `apps/mobile/lib/src/core/di/injection.dart`.

---

## Datos y contratos

| Colección | Documento | Campos relevantes |
|-----------|-----------|-------------------|
| `usuarios` | `{uid}` | `rol`, `estadoVerificacion`, `creadoEn` |

- `rol`: `estudiante` o `operador`.
- `estadoVerificacion`: `pendiente`, `aprobada`, `rechazada`.
- Un rol o estado de verificación desconocido se trata como perfil inválido.

---

## Guía de construcción

1. El usuario envía correo y contraseña.
2. `LoginCubit` llama al `AuthRepository`.
3. `AuthRepositoryImpl` usa `FirebaseAuthGateway` para autenticar.
4. Tras el login, se lee el documento `usuarios/{uid}` en Firestore.
5. Si el perfil es válido y aprobado, `AuthSessionCubit` emite la sesión y el router redirige a `/inicio`.
6. Si el estado es `pendiente` o `rechazada`, se redirige a `/verificacion`.

---

## Si aparece `PASSWORD_LOGIN_DISABLED` en la red

El proyecto Firebase no tiene activo el proveedor **Correo/Contraseña**. En [Firebase Console](https://console.firebase.google.com/) → proyecto `utebus-4435b` → **Authentication** → **Sign-in method** → **Correo electrónico/Contraseña** → **Habilitar** → Guardar.

Sin ese paso, ningún login con correo funcionará aunque las cuentas demo existan.

---

## Credenciales de prueba

| Rol | Correo | Nota |
|-----|--------|------|
| Estudiante | `ana.sofia@utez.edu.mx` | uid `est-ana`, cuenta aprobada |
| Operador | `luis.ramirez@utez.edu.mx` | uid `op-luis`, cuenta aprobada |
| Soporte | `soporte@utez.edu.mx` | uid `soporte-mesa` |
| Administrador | la de cada admin | sin cuenta de ejemplo; el cliente no puede crear este rol |

La contraseña no se escribe en el repo (#125): el seed la toma de `SEED_PASSWORD` (variable o `apps/firebase/env/seed.env`, ignorado por git; ver `tools/seed.env.example`) y la app, para el botón "Datos de demostración" (solo en desarrollo), de `DEMO_PASSWORD` en `env/dev.json`. Para la cuenta de administrador real, cada admin usa su propio correo. Las tres cuentas se crean en Authentication y en `usuarios/{uid}` con `scripts/seed-firestore.ps1` o `scripts/seed-firestore-prod.ps1`. Hace falta la service account local (no se versiona). La contraseña de la app exige 8 caracteres.

---

## Documentación relacionada

- [../../estado.md](../../estado.md) — Hecho frente a pendiente.
- [../../04-arquitectura.md](../../04-arquitectura.md) — Router y redirección por sesión.
- [../../reglas-desarrollo.md](../../reglas-desarrollo.md) — Seguridad y mensajes de error.
- [../../flujos/auth/flujo-autenticacion.md](../../flujos/auth/flujo-autenticacion.md) — Flujo completo de autenticación.
