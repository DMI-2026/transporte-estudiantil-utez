// Debe importarse antes que cualquier módulo que use Admin SDK.
import { getApps, initializeApp } from "firebase-admin/app";

if (getApps().length === 0) initializeApp();
