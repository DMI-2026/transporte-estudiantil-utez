// Copia admin-web/ a .hosting/ antes de desplegar: Firebase Hosting solo
// publica carpetas dentro de apps/firebase.
const { cpSync, rmSync } = require("node:fs");
const path = require("node:path");

const destino = path.join(__dirname, ".hosting");
rmSync(destino, { recursive: true, force: true });
cpSync(path.join(__dirname, "..", "..", "admin-web"), destino, { recursive: true });
console.log("admin-web copiado a .hosting");
