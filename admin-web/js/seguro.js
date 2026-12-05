// URLs que el panel puede poner en enlaces e imágenes (#135).

const HOSTS = ["firebasestorage.googleapis.com", "storage.googleapis.com"];

/**
 * Devuelve la URL solo si es https y de Firebase Storage (o de
 * `*.firebaseapp.com`, para el enlace de contraseña); si no, "".
 * Así un `javascript:` o un sitio ajeno guardado en Firestore no llega al HTML.
 */
export function urlSegura(valor) {
  let url;
  try {
    url = new URL(String(valor ?? ""));
  } catch {
    return "";
  }
  if (url.protocol !== "https:") return "";
  const host = url.hostname.toLowerCase();
  if (HOSTS.includes(host) || host.endsWith(".firebaseapp.com")) return url.href;
  return "";
}

const MENSAJES_ERROR = {
  "permission-denied": "No tienes permiso para hacer esto.",
  unauthenticated: "Tu sesión expiró. Vuelve a iniciar sesión.",
  "not-found": "El registro ya no existe.",
  "already-exists": "Ese registro ya existe.",
  "invalid-argument": "Revisa los datos capturados.",
  "failed-precondition": "No se puede hacer en el estado actual del registro.",
  "resource-exhausted": "Demasiadas solicitudes. Espera un momento.",
  unavailable: "Sin conexión con el servidor. Inténtalo de nuevo.",
  "deadline-exceeded": "El servidor tardó demasiado. Inténtalo de nuevo.",
  "wrong-password": "La contraseña actual no es correcta.",
  "invalid-credential": "La contraseña actual no es correcta.",
  "weak-password": "La contraseña nueva es muy débil.",
  "requires-recent-login": "Vuelve a iniciar sesión e inténtalo de nuevo.",
  "too-many-requests": "Demasiados intentos. Espera unos minutos.",
  "network-request-failed": "Sin conexión con el servidor. Inténtalo de nuevo.",
};

/**
 * Mensaje en español para un error de Firebase (#159). Las Cloud Functions
 * propias ya responden en español con `invalid-argument` o
 * `failed-precondition`; en ese caso se respeta su texto.
 */
export function mensajeError(error, respaldo = "No se pudo completar la operación.") {
  const codigo = String(error?.code || "").replace(/^(functions|auth|firestore|storage)\//, "");
  const propio = ["invalid-argument", "failed-precondition", "not-found", "already-exists"].includes(codigo)
    && String(error?.code || "").startsWith("functions/");
  if (propio && error.message) return error.message;
  return MENSAJES_ERROR[codigo] || respaldo;
}

