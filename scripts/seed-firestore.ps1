# Carga datos de ejemplo en Firestore (proyecto utebus-4435b).
# Requisito: `firebase login` en esta máquina o apps/firebase/env/firebase-admin-sa.json

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location (Join-Path $root "apps\firebase\tools")

if (-not (Test-Path "node_modules")) {
  npm install
}

$confirmacion = Read-Host "Esto escribe datos y cuentas de ejemplo en el proyecto real utebus-4435b. Escribe utebus-4435b para continuar"
if ($confirmacion -ne "utebus-4435b") { Write-Host "Cancelado."; exit 1 }
$env:SEED_CONFIRMAR_PROYECTO = "utebus-4435b"
node seed-datos-completos.mjs
