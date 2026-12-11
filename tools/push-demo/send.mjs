// Sends ONE real Web Push message through the browser vendor's push service.
// Usage: node send.mjs [--title "..."] [--body "..."] [--url /hoy] [--subscription path]
// Local use only: reads the private key and the subscription from .local/ (never committed).
import * as webpush from "web-push";
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

const { values } = parseArgs({ options: {
  title: { type: "string", default: "Quantify · Push remoto (demo)" },
  body: { type: "string", default: "Notificación enviada por Web Push desde el emisor de demostración." },
  url: { type: "string", default: "/hoy" },
  subscription: { type: "string", default: new URL("./.local/subscription.json", import.meta.url).pathname },
  subject: { type: "string", default: process.env.VAPID_SUBJECT ?? "mailto:demo@example.invalid" },
} });
if (!values.url.startsWith("/")) { console.error("--url debe ser una ruta relativa de la PWA."); process.exit(1); }

let vapid, subscription;
try {
  vapid = JSON.parse(readFileSync(new URL("./.local/vapid.json", import.meta.url), "utf8"));
  subscription = JSON.parse(readFileSync(values.subscription, "utf8"));
} catch {
  console.error("Falta .local/vapid.json (npm run keys) o la suscripción (.local/subscription.json o --subscription).");
  process.exit(1);
}
if (!subscription?.endpoint?.startsWith("https://") || !subscription.keys?.p256dh || !subscription.keys?.auth) {
  console.error("La suscripción no tiene el formato de PushSubscription.toJSON().");
  process.exit(1);
}

try {
  const res = await webpush.sendNotification(subscription,
    JSON.stringify({ title: values.title, body: values.body, url: values.url, tag: "quantify-push-remote" }),
    { vapidDetails: { subject: values.subject, publicKey: vapid.publicKey, privateKey: vapid.privateKey }, TTL: 60, urgency: "normal" });
  // Only host and status are printed: the full endpoint identifies the device.
  console.log(`Enviado a ${new URL(subscription.endpoint).host}: HTTP ${res.statusCode}`);
} catch (error) {
  const status = error.statusCode;
  if (status === 404 || status === 410) console.error(`HTTP ${status}: la suscripción expiró o fue cancelada. Vuelve a activar Push en la PWA. ${String(error.body ?? "").slice(0, 200)}`);
  else console.error(`No se pudo enviar${status ? ` (HTTP ${status})` : ""}: ${error.body ?? error.message}`.slice(0, 300));
  process.exit(1);
}
