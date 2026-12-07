# Datos de ejemplo en Firestore producción (utebus-4435b).
#
# Usa credenciales de administrador (service account en
# apps/firebase/env/firebase-admin-sa.json o GOOGLE_APPLICATION_CREDENTIALS).
# Las reglas no se tocan: el modo que abría Firestore se eliminó (#164).

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
$confirmacion = Read-Host "Esto escribe datos y cuentas de ejemplo en el proyecto real utebus-4435b. Escribe utebus-4435b para continuar"
if ($confirmacion -ne "utebus-4435b") { Write-Host "Cancelado."; exit 1 }
$env:SEED_CONFIRMAR_PROYECTO = "utebus-4435b"

$saPath = Join-Path $root "apps\firebase\env\firebase-admin-sa.json"
$tieneAdmin = (Test-Path $saPath) -or ($env:GOOGLE_APPLICATION_CREDENTIALS -and (Test-Path $env:GOOGLE_APPLICATION_CREDENTIALS))

function Invoke-Seed {
  Push-Location (Join-Path $root "apps\firebase\tools")
  try {
    if (-not (Test-Path "node_modules")) {
      npm install
    }
    node seed-datos-completos.mjs
    if ($LASTEXITCODE -ne 0) { throw "seed-datos-completos.mjs terminó con código $LASTEXITCODE" }
  }
  finally {
    Pop-Location
  }
}

if ($tieneAdmin) {
  Write-Host "Usando credenciales de administrador; las reglas no se modifican." -ForegroundColor Green
  Invoke-Seed
  exit 0
}

Write-Host "No hay service account (apps/firebase/env/firebase-admin-sa.json o GOOGLE_APPLICATION_CREDENTIALS)." -ForegroundColor Yellow
Write-Host "Descarga una en Firebase Console > Configuración > Cuentas de servicio y vuelve a ejecutar." -ForegroundColor Yellow
exit 1
