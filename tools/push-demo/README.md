# Emisor de demostración de Web Push

Herramienta local para comprobar de extremo a extremo la integración **real** de Push de la PWA (`apps/web`): Push API, `PushManager`, VAPID y el evento `push` del Service Worker. El mensaje viaja por el servicio push del navegador (FCM en Chrome), no se simula.

**Alcance.** Es un emisor de demostración que se ejecuta a mano en el equipo de quien presenta. No es el sistema de notificaciones de producción: no hay almacenamiento de suscripciones, envío automático, endpoint público ni cambios en `services/api`, PostgreSQL, contratos o Keycloak. Esa versión se describe en [propuesta-push-real.md](../../apps/web/docs/propuesta-push-real.md) (opción C) y requiere decisión del equipo.

**Dependencia.** `web-push` 4.0.0 (versión exacta) vive solo en esta carpeta. Implementa VAPID y el cifrado del mensaje; escribirlo a mano sería más código y más riesgo. No forma parte de `apps/web`, por lo que no entra al paquete de producción de la PWA.

## Seguridad

- La clave privada VAPID se genera en `.local/vapid.json` (modo 0600, ignorado por Git). Nunca va en la PWA, en Git ni en el chat.
- La suscripción (`endpoint` y claves) permite enviar notificaciones a ese navegador: trátala como secreto, guárdala en `.local/subscription.json` y no la subas.
- Solo la clave **pública** va en la PWA (`VITE_VAPID_PUBLIC_KEY`). Es pública por diseño.
- `send.mjs` imprime solo el host del servicio push y el código HTTP.

## Uso manual

```bash
cd tools/push-demo
npm ci
npm run keys                      # imprime la clave pública; crea .local/vapid.json una sola vez

cd ../../apps/web
VITE_VAPID_PUBLIC_KEY="<clave pública>" npm run build
npm run preview -- --host 127.0.0.1 --port 4173
```

1. Abre la PWA en Chrome, entra a **Ajustes → Dispositivos** y pulsa **Activar Push**; concede el permiso.
2. Abre **Herramientas para demostración** (sección plegada bajo las notificaciones), pulsa **Copiar suscripción** y guarda el JSON en `tools/push-demo/.local/subscription.json`.
3. Envía: `cd tools/push-demo && npm run send -- --title "Hola" --body "Mensaje remoto" --url /hoy`. Debe mostrar `HTTP 201`.
4. Debe aparecer la notificación del sistema. Con **clic** se enfoca o abre la PWA en la ruta `--url`.
5. Para probar recepción con la pestaña en segundo plano o cerrada, minimiza o cierra la ventana (Chrome debe seguir en ejecución) y repite el envío.
6. **Cancelar suscripción** en la PWA elimina la suscripción; un envío posterior devuelve `HTTP 410` o `404` y `send.mjs` lo explica.
7. Con el permiso bloqueado en Chrome, **Activar Push** muestra «Permiso de notificaciones denegado o bloqueado» y no suscribe.

## Prueba automatizada

`apps/web` incluye una comprobación real (no forma parte de `npm run test:e2e`):

```bash
cd apps/web
VITE_VAPID_PUBLIC_KEY="<clave pública>" npm run build
npm run test:e2e:push-real
```

Requiere internet, Google Chrome instalado y las claves en `.local`. Abre Chrome con ventana (Chrome rechaza suscripciones en sesiones marcadas como automatizadas y en perfiles temporales sin persistencia). Suscribe, envía con `send.mjs`, comprueba que el Service Worker mostró la notificación y cancela. A veces el primer intento falla porque un perfil nuevo tarda en registrarse en FCM; la configuración reintenta hasta dos veces.

## Límites

- La prueba automatizada comprueba la recepción en el Service Worker (`getNotifications`), no la ventana del sistema operativo ni el clic: eso se verifica a mano (pasos 4 y 5).
- Safari/iOS solo admite Push en la PWA instalada; no se ha probado.
- Sin conexión a internet no hay entrega.
