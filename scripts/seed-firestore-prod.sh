#!/bin/sh
# Datos de ejemplo en Firestore producción (utebus-4435b). Equivalente a seed-firestore-prod.ps1.
# Usa credenciales de administrador (service account en
# apps/firebase/env/firebase-admin-sa.json o GOOGLE_APPLICATION_CREDENTIALS).
# Las reglas no se tocan.
set -e
raiz="$(cd "$(dirname "$0")/.." && pwd)"
cd "$raiz"

printf 'Esto escribe datos y cuentas de ejemplo en el proyecto real utebus-4435b. Escribe utebus-4435b para continuar: '
read -r confirmacion
[ "$confirmacion" = "utebus-4435b" ] || { echo "Cancelado."; exit 1; }

sa="$raiz/apps/firebase/env/firebase-admin-sa.json"
if [ ! -f "$sa" ] && { [ -z "$GOOGLE_APPLICATION_CREDENTIALS" ] || [ ! -f "$GOOGLE_APPLICATION_CREDENTIALS" ]; }; then
  echo "No hay service account (apps/firebase/env/firebase-admin-sa.json o GOOGLE_APPLICATION_CREDENTIALS)."
  echo "Descarga una en Firebase Console > Configuración > Cuentas de servicio y vuelve a ejecutar."
  exit 1
fi

echo "Usando credenciales de administrador; las reglas no se modifican."
cd "$raiz/apps/firebase/tools"
[ -d node_modules ] || npm install
SEED_CONFIRMAR_PROYECTO=utebus-4435b node seed-datos-completos.mjs
