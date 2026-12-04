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
