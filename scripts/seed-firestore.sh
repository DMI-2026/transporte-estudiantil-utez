#!/bin/sh
# Carga datos de ejemplo en Firestore (proyecto utebus-4435b). Equivalente a seed-firestore.ps1.
# Requisito: `firebase login` en esta máquina o apps/firebase/env/firebase-admin-sa.json
set -e
cd "$(dirname "$0")/../apps/firebase/tools"
[ -d node_modules ] || npm install

printf 'Esto escribe datos y cuentas de ejemplo en el proyecto real utebus-4435b. Escribe utebus-4435b para continuar: '
read -r confirmacion
[ "$confirmacion" = "utebus-4435b" ] || { echo "Cancelado."; exit 1; }
SEED_CONFIRMAR_PROYECTO=utebus-4435b node seed-datos-completos.mjs
