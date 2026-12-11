# Propuesta: notificaciones push reales

> **Estado:** la opción A (emisor de demostración local) está implementada en [tools/push-demo](../../../tools/push-demo/README.md). La opción C (backend) sigue siendo propuesta y requiere decisión del equipo.

Estado: **propuesta para revisión; nada de lo descrito está implementado.** No modifica contratos, base de datos, dependencias ni infraestructura. Antes de ejecutarla hay que confirmar con el equipo y con el texto completo de la rúbrica que es necesaria.

## 1. ¿Es necesaria para la rúbrica?

Del criterio 2.3 solo se lee «Integra notificaciones Push (FCM/Push API)» en Excelente; el resto de la celda está cortado. «Bueno» menciona «características del dispositivo (ej. Geolocalización)» y «Suficiente» habla de «notificaciones Push emuladas/incompletas». Eso sugiere que Push real separa Excelente de Bueno, pero **hay que confirmar el texto**. Hoy existe el lado cliente completo (permiso, suscripción, receptor en el SW) y el envío local; falta el envío desde un servidor.

## 2. Alternativas, de menor a mayor modificación

| Opción | Qué requiere | Qué demuestra | Cambios en API/BD |
|---|---|---|---|
| **A. Prueba de extremo a extremo sin tocar la API** | Un script local (`web-push` fuera del proyecto o en `tools/`) que envía a una suscripción copiada de DevTools, con la clave VAPID privada solo en tu máquina | SW recibe `push` real a través del servicio push del navegador, con la app cerrada | Ninguno |
| **B. Servicio mínimo aparte** | Función serverless o proceso pequeño que guarda suscripciones y envía | Push de extremo a extremo con suscripciones persistidas, sin tocar `services/api` | Ninguno en la API; nuevo servicio |
| **C. Integrado en `services/api` (esta propuesta)** | Contrato, tabla, endpoints, dependencia `web-push`, secreto VAPID | Flujo de producto completo con autenticación y propiedad | Sí |
| D. FCM | Proyecto Firebase y credenciales de cuenta de servicio | Igual que C con la infraestructura de Google | Sí, más un tercero |

Recomendación: **A para la demostración académica** (cumple «Push real» con menor riesgo y sin cambios estructurales) y C solo si el equipo quiere producto. B y D añaden infraestructura nueva sin ventaja clara.

## 3. Flujo completo (opción C)

1. **Suscripción.** Con sesión y permiso concedido, `activatePushNotifications()` ya crea la suscripción `PushManager` con `VITE_VAPID_PUBLIC_KEY`. Nuevo: enviarla a `PUT /me/push-subscriptions` (autenticado, con `Idempotency-Key`).
2. **Almacenamiento.** La API valida el cuerpo contra el contrato y guarda `endpoint`, claves `p256dh`/`auth`, propietario y agente (para depurar).
3. **Disparo.** Un trabajo envía recordatorios según las reglas existentes de `/workspace/reminders` (canal nuevo `push`, hoy `in-app | email`) cuando falta un avance de hoy.
4. **Envío.** `web-push` firma con la clave VAPID privada y llama al servicio push del navegador.
5. **Recepción.** El manejador `push` de `src/sw.ts` (ya existe) muestra la notificación; `notificationclick` abre `/hoy` o enfoca la ventana.
6. **Revocación.** `DELETE` al desactivar o al cerrar sesión; 404/410 del servicio push elimina la suscripción.

## 4. Casos de uso reales

Recordatorio diario de un hábito pendiente a la hora configurada; aviso de racha en riesgo; aviso de logro desbloqueado (`NoticeKind` ya incluye `reminder`, `achievement`, `system`). No enviar contenido sensible: título y texto genéricos («Te falta registrar tu hábito de hoy»), sin valores ni notas.

## 5. Contrato y endpoints

En `packages/contracts/openapi.json` (y su generación en `apps/web/scripts/generate-contracts.mjs`):

| Método y ruta | Uso | Respuestas |
|---|---|---|
| `PUT /me/push-subscriptions` | Registrar o actualizar (idempotente por `endpoint`) | 200/201, 401, 422 |
| `DELETE /me/push-subscriptions/{id}` | Revocar | 204, 404 |
| `GET /me/push-subscriptions` | Listar las propias | 200 |

Esquema `PushSubscriptionInput`: `endpoint` (https, ≤ 2 048), `keys.p256dh`, `keys.auth`, `userAgent` opcional. Ningún endpoint de administrador: propiedad estricta, como el resto de la API.

## 6. Esquema mínimo y migración reversible

Migración nueva `003_push_subscriptions.sql` (la API usa un ledger con checksums; las migraciones existentes no se tocan):

```sql
CREATE TABLE push_subscriptions (
  id uuid PRIMARY KEY,
  profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  endpoint text NOT NULL,
  p256dh text NOT NULL,
  auth text NOT NULL,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_success_at timestamptz,
  failure_count int NOT NULL DEFAULT 0,
  UNIQUE (endpoint)
);
CREATE INDEX push_subscriptions_profile_idx ON push_subscriptions(profile_id);
```

Es solo aditiva (no altera tablas existentes). Reversión: `DROP TABLE push_subscriptions;` ejecutado a mano tras respaldo; el ledger de la API no tiene «down» automático, por lo que el `DROP` debe revisarlo la persona responsable de la base. Nombre real de la tabla de perfiles y permisos del rol runtime deben confirmarse contra `001_core.sql` antes de escribirla.

## 7. Claves VAPID

Generar el par una sola vez (`npx web-push generate-vapid-keys`, en local). Pública → `VITE_VAPID_PUBLIC_KEY` en Vercel (es pública). **Privada** → variable secreta del servicio **api** en Railway (`VAPID_PRIVATE_KEY`), más `VAPID_SUBJECT` (`mailto:` del equipo). Nunca en Git, logs, `VITE_*` ni capturas. Rotar invalida todas las suscripciones: la PWA debe resuscribirse.

## 8. Autenticación, duplicados y limpieza

- **Autorización:** JWT válido y perfil activo; solo se leen/borran suscripciones propias.
- **Duplicados:** `UNIQUE(endpoint)` evita suscripciones repetidas; el envío usa una clave de deduplicación por (perfil, hábito, fecha) y la `tag` de la notificación hace que el navegador reemplace en vez de apilar.
- **Expiradas:** 404/410 del servicio push → borrar; `failure_count` ≥ 5 consecutivos → borrar; tarea periódica elimina las sin éxito en 60 días.
- **Límites:** tasa por perfil (p. ej. 3 al día) para no saturar.

## 9. Compatibilidad

Web Push funciona en Chrome, Edge y Firefox (escritorio y Android). En iOS/iPadOS y macOS Safari solo con la web instalada en la pantalla de inicio y versiones recientes; en otros navegadores iOS depende de ello. No existe en WebViews sin soporte. Confirmar en MDN/caniuse y **probar en los dispositivos de la defensa**. Sin soporte la app conserva las notificaciones locales y los avisos internos.

## 10. Archivos a modificar (opción C)

`packages/contracts/openapi.json`; `services/api/db/migrations/003_*.sql`; `services/api/src/modules/workspace/module.ts` (o un módulo `push` nuevo, preferible); `services/api/package.json` (+`web-push`); `apps/web/src/app/pwa/deviceApis.ts` (enviar/borrar suscripción); `apps/web/src/shared/api/ports.ts` y `schema.ts`; `apps/web/src/features/profile/ui/ProfilePage.tsx` (solo conectar el botón existente); documentación.

## 11. Pruebas necesarias

Unitarias de validación del contrato y de propiedad; pruebas de integración de la API contra PostgreSQL (como las existentes); prueba de limpieza ante 410 con un servicio push simulado; e2e con el SW real recibiendo un `push` sintético (Playwright permite emularlo con CDP); prueba manual en Android Chrome y, si aplica, iPhone con la app instalada.

## 12. Impacto en la infraestructura

Una variable secreta nueva y una migración en el servicio **api**; una dependencia de producción; salida HTTPS hacia los servicios push de cada navegador; un trabajo programado (cron del propio proceso o servicio de Railway). Sin cambios en Keycloak ni en Vercel salvo `VITE_VAPID_PUBLIC_KEY`.

## 13. Riesgos

Pérdida de suscripciones si se rota la clave; notificaciones duplicadas si el trabajo corre en dos instancias (usar bloqueo en BD); privacidad del contenido; dependencia de que el equipo acepte una migración en una base compartida.
