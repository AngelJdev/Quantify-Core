// Generates the VAPID pair once. The private key stays in .local/ (ignored by Git, mode 0600);
// only the PUBLIC key is printed, to be used as VITE_VAPID_PUBLIC_KEY when building the PWA.
import * as webpush from "web-push";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";

const file = new URL("./.local/vapid.json", import.meta.url);
if (existsSync(file)) {
  console.error("Ya existe .local/vapid.json. Borra el archivo solo si aceptas invalidar las suscripciones actuales.");
  process.exit(1);
}
mkdirSync(new URL("./.local/", import.meta.url), { recursive: true });
const keys = webpush.generateVAPIDKeys();
writeFileSync(file, JSON.stringify(keys), { mode: 0o600 });
console.log("Clave pública VAPID (VITE_VAPID_PUBLIC_KEY):\n" + keys.publicKey);
