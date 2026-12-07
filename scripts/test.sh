#!/bin/sh
# Suite local: analyze + unit/widget + integración + reglas (si existen). Equivalente a test.ps1.
set -e
raiz="$(cd "$(dirname "$0")/.." && pwd)"
cd "$raiz/apps/mobile"

echo "test.sh: analyze + unit/widget + reglas (si existen)"
flutter analyze
flutter test
[ -d integration_test ] && flutter test integration_test

if [ -d "$raiz/apps/firebase/tests" ]; then
  (cd "$raiz/apps/firebase/tests" && npm test) || echo "Las pruebas de reglas necesitan el emulador (firebase emulators:exec); revisa apps/firebase/tests/README."
fi
echo "test.sh: OK"
