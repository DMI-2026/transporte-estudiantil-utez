#!/bin/sh
# Prepara la app para correr en local. Equivalente a setup-local.ps1.
# Sin --flutterfire solo copia plantillas (la app compila y muestra el aviso de Firebase).
# Con --flutterfire genera firebase_options.dart, google-services.json y GoogleService-Info.plist.
set -e
mobile="$(cd "$(dirname "$0")/../apps/mobile" && pwd)"
dev_json="$mobile/env/dev.json"
options="$mobile/lib/firebase_options.dart"
google_services="$mobile/android/app/google-services.json"
ios_plist="$mobile/ios/Runner/GoogleService-Info.plist"

[ -f "$dev_json" ] || { cp "$mobile/env/example.json" "$dev_json"; echo "Creado apps/mobile/env/dev.json desde example.json"; }
[ -f "$options" ] || { cp "$mobile/lib/firebase_options.example.dart" "$options"; echo "Creado apps/mobile/lib/firebase_options.dart desde plantilla."; }

if [ "$1" = "--flutterfire" ]; then
  command -v firebase >/dev/null 2>&1 || { echo "Falta Firebase CLI. Instala con: npm install -g firebase-tools"; exit 1; }
  firebase login:list 2>&1 | grep -q "Logged in as" || { echo "No hay sesión de Firebase. Ejecuta: firebase login"; exit 1; }
  dart pub global activate flutterfire_cli
  (cd "$mobile" && dart pub global run flutterfire_cli:flutterfire configure \
    --project=utebus-4435b --yes --platforms=android,ios,web \
    --android-package-name=mx.edu.utez.transporte_estudiantil \
    --ios-bundle-id=mx.edu.utez.transporteEstudiantil \
    --android-out=android/app/google-services.json \
    --ios-out=ios/Runner/GoogleService-Info.plist \
    --overwrite-firebase-options)
fi

if [ -f "$google_services" ] && [ -f "$ios_plist" ] && ! grep -q "REEMPLAZAR" "$options"; then
  listo=true
else
  listo=false
fi
sed -i.bak -E "s/\"USE_FIREBASE\"[[:space:]]*:[[:space:]]*(true|false)/\"USE_FIREBASE\": $listo/" "$dev_json" && rm -f "$dev_json.bak"
echo "apps/mobile/env/dev.json: USE_FIREBASE=$listo"

if [ "$listo" = true ]; then
  echo ""
  echo "Firebase local listo (utebus-4435b)."
  echo "  cd apps/mobile && flutter run --dart-define-from-file=env/dev.json"
else
  echo ""
  echo "Firebase aún no está generado. La app compila y muestra el aviso de login."
  echo "  firebase login"
  echo "  ./scripts/setup-local.sh --flutterfire"
fi
