// Compartir un viaje en vivo con un enlace (#117).
import { onCall, onRequest, HttpsError } from "firebase-functions/v2/https";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { randomBytes } from "crypto";
import { puedeCompartir, viajePublico } from "../utils/compartir";
import { COL } from "../constants";

const db = getFirestore();
const REGION = "us-central1";

function urlDe(token: string): string {
  const proyecto = process.env.GCLOUD_PROJECT ?? "utebus-4435b";
  return `https://${REGION}-${proyecto}.cloudfunctions.net/verViaje?t=${token}`;
}

/** Crea un enlace que caduca al terminar la salida. Cliente: httpsCallable('compartirViaje'). */
export const compartirViaje = onCall<{ salidaId?: string }>(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "No autenticado");
  const salidaId = request.data?.salidaId;
  if (typeof salidaId !== "string" || !salidaId) throw new HttpsError("invalid-argument", "Falta la salida");

  const [salidaSnap, reservaSnap] = await Promise.all([
    db.collection(COL.salidas).doc(salidaId).get(),
    db.collection(COL.reservas).doc(`${salidaId}_${uid}`).get(),
  ]);
  const salida = salidaSnap.data();
  if (!salida) throw new HttpsError("not-found", "Salida no encontrada");
  if (!puedeCompartir({ uid, salida, estadoReserva: reservaSnap.data()?.estado })) {
    throw new HttpsError("failed-precondition", "Solo se comparte un viaje en curso tuyo.");
  }
  const token = randomBytes(18).toString("base64url");
  await db.collection(COL.viajesCompartidos).doc(token).set({
    salidaId,
    creadoPor: uid,
    activo: true,
    creadoEn: FieldValue.serverTimestamp(),
  });
  return { token, url: urlDe(token) };
});

/** El dueño deja de compartir. */
export const dejarDeCompartir = onCall<{ token?: string }>(async (request) => {
  const uid = request.auth?.uid;
  const token = request.data?.token;
  if (!uid) throw new HttpsError("unauthenticated", "No autenticado");
  if (typeof token !== "string" || !token) throw new HttpsError("invalid-argument", "Falta el enlace");
  const ref = db.collection(COL.viajesCompartidos).doc(token);
  const doc = (await ref.get()).data();
  if (!doc || doc.creadoPor !== uid) throw new HttpsError("not-found", "Enlace no encontrado");
  await ref.update({ activo: false, revocadoEn: FieldValue.serverTimestamp() });
  return { ok: true };
});

async function cargar(token: string) {
  const compartido = (await db.collection(COL.viajesCompartidos).doc(token).get()).data();
  if (!compartido) return null;
  const salida = (await db.collection(COL.salidas).doc(compartido.salidaId).get()).data();
  const [ruta, operador, paradas] = await Promise.all([
    salida?.rutaId ? db.collection(COL.rutas).doc(salida.rutaId).get() : null,
    salida?.operadorId ? db.collection(COL.usuarios).doc(salida.operadorId).get() : null,
    salida?.rutaId
      ? db.collection(COL.paradas).where("rutaId", "==", salida.rutaId).orderBy("orden").get()
      : null,
  ]);
  return viajePublico({
    activo: compartido.activo === true,
    salida,
    ruta: ruta?.data(),
    operador: operador?.data(),
    paradas: paradas ? paradas.docs.map((d) => d.data()) : [],
  });
}

const PAGINA = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Viaje en curso · Transporte UTEZ</title>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<style>body{margin:0;font-family:system-ui,sans-serif;color:#183050}#mapa{height:60vh}main{padding:16px}h1{font-size:1.2rem;margin:0 0 8px}.nota{color:#5A6B7A}</style>
</head><body><div id="mapa"></div><main><h1 id="titulo">Cargando viaje…</h1><p id="detalle" class="nota"></p></main>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
const t=new URLSearchParams(location.search).get("t");
const mapa=L.map("mapa").setView([18.85,-99.2],13);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{attribution:"© OpenStreetMap"}).addTo(mapa);
let bus=null,dibujado=false;
const texto=(id,v)=>{document.getElementById(id).textContent=v;};
async function actualizar(){
  const r=await fetch("?t="+encodeURIComponent(t)+"&json=1");
  const v=await r.json();
  if(v.terminado){texto("titulo","Viaje terminado");texto("detalle","Este enlace ya no muestra la ubicación.");return;}
  texto("titulo",v.ruta+" · "+v.unidad);
  texto("detalle","Operador: "+v.operador+(v.siguienteParada?" · Siguiente parada: "+v.siguienteParada:" · Llegando al destino"));
  if(!dibujado){const pts=v.paradas.filter(p=>p.lat!==null).map(p=>[p.lat,p.lng]);
    if(pts.length){L.polyline(pts,{color:"#008070"}).addTo(mapa);pts.forEach(p=>L.circleMarker(p,{radius:5}).addTo(mapa));mapa.fitBounds(pts,{padding:[24,24]});}
    dibujado=true;}
  if(v.ubicacion){const p=[v.ubicacion.lat,v.ubicacion.lng];if(!bus)bus=L.marker(p).addTo(mapa);else bus.setLatLng(p);}
  setTimeout(actualizar,15000);
}
actualizar().catch(()=>texto("titulo","No se pudo cargar el viaje."));
</script></body></html>`;

/** Página pública del viaje compartido (y su JSON con ?json=1). */
export const verViaje = onRequest({ region: REGION }, async (req, res) => {
  const token = typeof req.query.t === "string" ? req.query.t : "";
  res.set("Cache-Control", "no-store");
  res.set("Referrer-Policy", "no-referrer");
  if (!/^[A-Za-z0-9_-]{10,64}$/.test(token)) {
    res.status(404).send("Enlace no válido");
    return;
  }
  if (req.query.json === "1") {
    const datos = await cargar(token);
    res.status(datos ? 200 : 404).json(datos ?? { terminado: true });
    return;
  }
  res.status(200).type("html").send(PAGINA);
});
