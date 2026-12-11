# Referencia técnica de la PWA

Documento canónico de la PWA de `apps/web`. Describe lo que el código hace hoy; cada afirmación remite al archivo o a la prueba que la respalda. Los cortes anteriores (18/11 y 11/12) se conservan en el historial de Git y en [continuidad-pwa-2026-12-11.md](continuidad-pwa-2026-12-11.md) y [integracion-pwa-2026-12-11.md](integracion-pwa-2026-12-11.md). La relación entre cada criterio de la rúbrica y su evidencia está en [matriz-rubrica-pwa.md](matriz-rubrica-pwa.md); el plan de demostración, en [plan-evidencias-rubrica.md](plan-evidencias-rubrica.md); las propuestas pendientes, en [propuesta-push-real.md](propuesta-push-real.md) y la [guía de conexión con el backend](../../../docs/despliegue/conexion-vercel-railway.md).

Estado resumido: build con `injectManifest` y `src/sw.ts`; shell público disponible sin conexión; cola local de avances con reenvío desde una ventana autenticada; Network First solo para sondas públicas de salud; Push real con emisor de demostración (sin servidor de producción). **No existe envío Push automatizado desde el backend ni sincronización con la aplicación cerrada** (ver [Notificaciones push](#notificaciones-push-estado-real) y [Cola offline](#cola-offline-y-background-sync)).

## 1. Fundamentos: PWA frente a nativa y web tradicional

| Aspecto | PWA (este proyecto) | Web tradicional | Nativa (Kotlin/Swift) | Multiplataforma (Flutter, React Native; `apps/mobile` usa Flutter) |
|---|---|---|---|---|
| Distribución | URL HTTPS; instalación desde el navegador, sin tienda | URL, sin instalación | Tienda, con revisión y comisiones | Tienda, como la nativa |
| Código | Una base web (React/Vite) para escritorio y móvil | Una base web | Una base por plataforma | Una base compartida, con puentes nativos para casos especiales |
| Actualización | Inmediata al publicar; el SW la aplica al confirmar la persona | Inmediata, sin control de versión en el cliente | Depende de la tienda y del usuario | Depende de la tienda y del usuario |
| Sin conexión | Shell público y cola local (secciones 7 y 9) | No, salvo caché del navegador | Acceso completo a almacenamiento y segundo plano | Como la nativa |
| APIs del dispositivo | Solo las que expone el navegador, con permiso y HTTPS | Las mismas, sin SW | Acceso amplio al sistema | Amplio, vía plugins |
| Segundo plano y push | Limitado por navegador (sección 10) | No | Completo (FCM/APNs) | Completo (FCM/APNs) |
| Rendimiento | Bueno; limitado por el motor del navegador | Bueno | El mejor | Cercano al nativo |
| Coste y alcance | Bajo; cualquier navegador moderno con degradación | Bajo | Alto (equipos o bases por plataforma) | Medio |

**Ventajas aplicables aquí:** un solo despliegue estático en Vercel; instalación sin tienda; shell que abre sin red; actualización controlada por el usuario; reutiliza el mismo contrato REST que la app Flutter.

**Desventajas que el proyecto asume:** Safari/iOS limita push, Background Sync y vibración; el almacenamiento puede ser desalojado por el navegador; no hay acceso a sensores del reloj (Wear OS pertenece al producto móvil); sin servicios remotos la sesión de cuenta no funciona, por lo que la PWA solo ofrece portada, instalación y demostración.

## 2. Estrategia de renderizado: CSR frente a SSR e ISR

La aplicación usa **CSR** (React 19 + Vite, `createBrowserRouter`). Decisión y motivos:

1. **El contenido valioso es privado y por persona.** Tras la autenticación OIDC (Authorization Code + PKCE, `features/identity`), hábitos, avances y métricas dependen de un token en memoria. SSR no puede renderizar esos datos sin recibir credenciales en un servidor adicional; ISR solo sirve contenido idéntico para todos.
2. **El hosting es estático.** `vercel.json` publica solo `apps/web/dist`. SSR/ISR exigirían un runtime Node en Vercel o en otra infraestructura, con coste operativo y una segunda superficie de seguridad que el alcance académico no justifica. La API de negocio ya existe como servicio aparte (`services/api`).
3. **Encaja con App Shell y offline.** Un shell estático puede precachearse por completo; una respuesta SSR por navegación no.
4. **El SEO público es mínimo.** Solo la portada es indexable; usa metadatos en `index.html`. Lighthouse SEO obtuvo 100 en las mediciones de [`qa/`](../qa/).

**Coste real de CSR:** el primer contenido depende de ejecutar JavaScript. Se mitiga con `index.html` que pinta un cuerpo de arranque inmediato, rutas con `lazy()`, validación de contratos diferida (AJV se carga solo al usar la API) y una fuente Inter dividida (sección 12). SSR/ISR no se implementaron ni se midieron; la comparación es de diseño, no un experimento.

## 3. App Shell

- **Shell:** `index.html` incluye un estado de carga estático (`.app-shell-boot`) que se ve antes de que React monte; después `main.tsx` monta `ThemeProvider → DemoProvider → PwaProvider → AppRouter`.
- **Separación interfaz/contenido:** el shell (HTML, JS, CSS, fuente, iconos) es público e idéntico para todos y se precachea; los datos viajan por la API autenticada y nunca pasan por la caché del SW.
- **Precache:** `precacheAndRoute(self.__WB_MANIFEST)`; `vite-plugin-pwa` inyecta la lista del build (56 entradas, ~3.2 MiB en la última compilación local) y `cleanupOutdatedCaches()` retira versiones anteriores.
- **Navegación offline:** `NavigationRoute` responde con `/index.html` solo para las rutas enumeradas (`/`, `/demo`, `/conexion`, `/instalar`, vistas públicas y vistas de la aplicación). Excluye `/auth`, `/sesion`, `/api`, `/realms` y parámetros OIDC (`code`, `state`, `access_token`…). El callback de identidad siempre necesita red.

## 4. Web App Manifest

Generado desde `vite.config.ts` (`VitePWA({ manifest })`) y servido como `manifest.webmanifest` con tipo `application/manifest+json` ([vercel.json](../../../vercel.json)). Campos: `id` y `start_url` y `scope` `/`; `name` «Quantify Core · Hábitos y Constancia»; `short_name` «Quantify»; `description`; `lang` `es-MX`; `display` `standalone`; `orientation` `portrait-primary`; `theme_color` `#275BC0`; `background_color` `#0B0F17`; `categories`; iconos PNG 192, 512 y maskable 512 (generados del SVG con `node scripts/generate-pwa-icons.mjs`, que requiere Chrome); tres `shortcuts` (`/hoy`, `/analisis`, `/logros`). `index.html` añade `theme-color`, icono Apple y metadatos iOS. La prueba `pwa.spec.ts` verifica manifiesto e iconos.

## 5. Service Worker

Archivo: [src/sw.ts](../src/sw.ts) (Workbox 7.4.1, `injectManifest`; los paquetes `workbox-*` que importa están declarados en `package.json`).

| Fase | Comportamiento |
|---|---|
| Registro | `useRegisterSW` en `PwaProvider`; `registerType: "prompt"`; en desarrollo está desactivado. |
| Instalación | Precache del build. El worker nuevo queda en *waiting*; no se activa solo. |
| Actualización | `PwaControls` muestra «Hay una nueva versión disponible». «Descartar y actualizar» envía `SKIP_WAITING`; el worker nuevo se activa, se espera `controllerchange` y se recarga esa ventana. «Conservar cambios» o «Más tarde» la aplazan. Cada ventana confirma la suya. |
| Activación | `clientsClaim()`; las cachés de versiones anteriores se limpian. |
| Mensajes | `GET_SW_DIAGNOSTICS` devuelve las estrategias y el número de entradas por caché; `QC_NAVIGATE` y `QC_BG_SYNC_REQUESTED` se envían a las ventanas. |
| Desarrollo | Un SW heredado de prototipos anteriores se retira al comprobar su actualización (`vite.config.ts`, solo servidor de desarrollo). No borra Cache Storage, almacenamiento de cuenta ni credenciales. |

El hosting debe servir `sw.js` sin caché HTTP y la SPA con `index.html` como respaldo (`vercel.json`, `netlify.toml`, `firebase.json`).

## 6. Estrategias de caché

| Estrategia | Qué cubre | Caché | Límites |
|---|---|---|---|
| Precache | Build público: HTML, JS, CSS, fuentes, imágenes, licencia | caché Workbox | Versionada por revisión |
| Cache First | Mismo origen, sin `Authorization` ni parámetros OIDC, rutas `/assets/`, `/pwa-*`, `/icon.svg`, `/apple-touch-icon.png` (fuentes e imágenes) | `quantify-static-media-v2` | 60 entradas, 30 días |
| Stale-While-Revalidate | Mismo origen, sin `Authorization`: JS, CSS, `.webmanifest`, `.txt` (excluye `/api`, `/auth`, `/realms`) | `quantify-ui-assets-v2` | 80 entradas, 7 días |
| **Network First** | Solo `GET /api/v1/health/ready` y `GET /api/v1/health/live`, sin `Authorization`, en el origen de la PWA o en el origen de `VITE_API_BASE_URL` | `quantify-api-reads-v2` | Espera de red 3 s, solo respuestas 200, 4 entradas, 24 h |
| Sin caché | API autenticada, identidad (OIDC), escrituras, cualquier solicitud con `Authorization` | — | Nunca se almacenan tokens ni datos personales |

**Network First y disponibilidad real.** Una copia de caché no demuestra que el backend esté activo. Cuando el worker responde desde caché añade `x-quantify-cache: hit` ([healthCache.ts](../src/app/pwa/healthCache.ts)); una respuesta de la red no lleva esa cabecera. `checkApiHealth()` ([health.ts](../src/shared/api/health.ts)) trata una respuesta con esa cabecera como `unavailable` (`network`), nunca como `available`. Un 503 de la red se devuelve tal cual y no se sustituye por la copia.

Cómo demostrarlo: la prueba `pwa.spec.ts` «Network First…» levanta un servidor sintético, comprueba la respuesta de red, apaga el backend y exige la copia marcada, y verifica que una solicitud con `Authorization` falla en vez de recibir caché y que la caché contiene solo la ruta pública. En DevTools: Application → Cache Storage → `quantify-api-reads-v2`, y Network con *Offline*. Pruebas unitarias en `tests/health-cache.test.ts`.

## 7. Persistencia local

| Almacén | Contenido | Quién lo usa |
|---|---|---|
| IndexedDB `quantify-checkin-outbox` (`commands`) | Avances pendientes: comando, clave idempotente, estado, intentos. Sin cabeceras, URL ni tokens. | `checkinOutbox.ts`, `OutboxPanel.tsx`, `DemoProvider.tsx` |
| IndexedDB `quantify-core-pwa-db` (`pwa_settings`) | Estado de notificaciones/suscripción Push local | `deviceApis.ts` |
| `sessionStorage` | Borradores de formularios por identidad y pestaña (`draftStorage.ts`); bandera de demostración explícita | Se borra al cerrar la pestaña |
| `localStorage` | Preferencias de interfaz (apariencia, tema, estado visual de hábitos) | `appearance/`, `DemoProvider.tsx` |
| Memoria | Tokens OIDC | Nunca se persisten |

Límites explícitos: **no hay caché local de lectura de hábitos** (los datos de cuenta requieren red y sesión). `offlineDb.ts` conserva además utilidades de una versión anterior (`workspace_snapshot`, cola HTTP genérica) que hoy no usa ningún componente; la cola genérica rechaza cabeceras de credenciales. Con IndexedDB bloqueado la interfaz informa y no declara el cambio como conservado.

## 8. Consumo REST

Cliente: [src/shared/api/ports.ts](../src/shared/api/ports.ts) (`fetch`, sin Axios), contratos desde `packages/contracts/openapi.json`.

- Cada respuesta se valida contra su esquema con AJV, cargado de forma diferida al primer uso de la API.
- Autenticación `Authorization: Bearer` obtenida de la sesión OIDC; un 401 intenta una renovación y repite una sola vez; si falla, la sesión expira.
- Tiempo máximo de 10 s por solicitud (`AbortSignal.timeout`) y cancelación por cambio de sesión.
- Escrituras con `Idempotency-Key`; actualizaciones con `If-Match` (ETag fuerte). Los conflictos (409) se muestran, no se resuelven por último reloj.
- Errores normalizados en `ApiClientError` (`http`, `network`, `timeout`, `response`, `session`, `cancelled`) con mensajes en español.
- Configuración: `VITE_API_BASE_URL`, `VITE_OIDC_ISSUER`, `VITE_OIDC_CLIENT_ID`. Fuera de la topología local exige HTTPS en origen, API e identidad ([config.ts](../src/shared/api/config.ts)). Sin esas variables la PWA publica portada, instalación y demostración (caso del despliegue actual).

## 9. Cola offline y Background Sync

Decisión: [ADR-0011](../../../docs/arquitectura/adr/0011-cola-checkins-pwa-prototipo.md).

**Captura.** Si el registro de un avance falla por red o tiempo de espera y la persona marcó la opción de conservarlo, `DemoProvider` guarda el *comando de dominio* (valor absoluto, fecha de negocio, zona, instante, revisión esperada) con su clave idempotente en IndexedDB y lanza `QueuedCheckIn`. Máximo 50 registros por cuenta; un avance pendiente por hábito y fecha; Web Locks serializa las inserciones entre ventanas.

**Registro de Background Sync.** Tras encolar, `DemoProvider` llama a `registerBackgroundSync()` ([offlineDb.ts](../src/app/pwa/offlineDb.ts)), que pide `registration.sync.register("quantify-offline-sync")`. Si el navegador no tiene `SyncManager`, devuelve `unsupported` sin error. Cubierto por `tests/offline-queue.test.ts`.

**Al recuperar conectividad** (por este orden de causas posibles):
1. El evento `online` de la ventana o el botón de sincronizar de `OutboxPanel` inician el reenvío (también al abrir la aplicación con la misma identidad).
2. Si el navegador soporta Background Sync, dispara `sync` en el SW; el SW **solo** envía `QC_BG_SYNC_REQUESTED` a las ventanas abiertas, y la ventana con sesión reenvía.

**Gestión de pendientes** (`createCheckinOutbox.flush`): se reenvía en orden con el mismo comando y la misma clave. `synced` = respuesta aceptada y validada. Un 401, 408, 429 o fallo de red/5xx conserva `pending` y detiene el reenvío para respetar el orden. 409 → `conflict`; otros 4xx → `failed`; ambos quedan visibles. Pasadas 24 h el registro se marca `failed` pero **no se borra**. Cerrar sesión elimina los registros de esa cuenta; borrar todos exige confirmación. Un reintento no duplica el avance: la clave idempotente y la revisión esperada hacen que el servidor lo reconozca.

**Sin ventanas abiertas.** El SW no puede reenviar: no tiene credenciales. Los avances permanecen en IndexedDB y se envían la próxima vez que se abra la aplicación e inicie sesión. **No existe sincronización con la aplicación cerrada.**

**Por qué.** Reenviar desde el SW exigiría guardar el token de acceso en IndexedDB, expuesto a cualquier script del origen y vencido al reanudarse. La versión anterior hacía eso y además descartaba cualquier 4xx; se sustituyó para no exponer credenciales ni perder operaciones por una sesión vencida. El reenvío en primer plano reutiliza la sesión OIDC viva y su renovación.

**Compatibilidad** (verificar en MDN/caniuse antes de afirmarlo en la defensa): Background Sync lo implementan los navegadores Chromium (Chrome, Edge, Opera, Android); Firefox y Safari/iOS no. En ellos la cola funciona igual con los desencadenantes 1; solo falta el aviso del SW.

**Mejoras evaluadas y descartadas.** (1) Caché de lectura de hábitos en el SW o IndexedDB: guardaría datos personales y exigiría decidir retención y borrado (políticas D-03/04/09 pendientes); contradice ADR-0011. (2) Reenvío desde el SW con token guardado: expone credenciales. (3) `Periodic Background Sync`: solo Chromium instalado y tampoco tiene credenciales. No hay alternativa compatible con la arquitectura vigente; se conserva el comportamiento y se declaran los límites. Lo viable sin riesgo ya está: cola de comandos sin credenciales, insignia de pendientes y reenvío en primer plano.

## 10. APIs del dispositivo

| API | Uso | Archivo | Notas |
|---|---|---|---|
| Notificaciones / Push | Permiso, suscripción `PushManager` con `VITE_VAPID_PUBLIC_KEY`, copia y cancelación de la suscripción, notificación local de prueba | `deviceApis.ts`, `ProfilePage.tsx` | Ver sección siguiente |
| Cámara (`getUserMedia`) | Foto como evidencia del check-in | `CheckInPage.tsx` | Requiere HTTPS y permiso |
| Geolocalización | Coordenadas del check-in, con reintento de precisión baja | `deviceApis.ts`, `CheckInPage.tsx` | Solo con la API del navegador; no hay servicio de IP. Detalle y pruebas en [informe-geolocalizacion.md](informe-geolocalizacion.md) |
| Vibración | Retroalimentación háptica | `CheckInPage.tsx`, `ProfilePage.tsx` | No existe en iOS |
| Web Share / portapapeles | Compartir progreso | `ProfilePage.tsx` | Si no hay `navigator.share`, copia el texto |
| Wake Lock | Mantiene la pantalla durante la captura | `CheckInPage.tsx` | Opcional; sin soporte se omite |
| Badging | `updateAppBadge()` muestra en el icono el número de avances pendientes de sincronizar; se limpia al llegar a 0 y al cerrar sesión | `OutboxPanel.tsx`, `deviceApis.ts` | Solo un número, sin datos personales. Requiere app instalada y Badging API (Chromium; Safari en apps instaladas); sin soporte se ignora. Prueba: `tests/app-badge.test.ts` (no se verificó en un dispositivo real) |
| Instalación | `beforeinstallprompt`, `appinstalled`, modo `standalone` | `PwaProvider.tsx`, `InstallPage.tsx` | Sin prompt nativo se muestra ayuda manual |

Todas fallan de forma controlada cuando no hay soporte o permiso. La compatibilidad por navegador cambia; confirmar en MDN o caniuse al preparar la defensa.

### Notificaciones push (estado real)

Es una integración **real** de Push API con un **emisor de demostración**; no es el sistema de notificaciones de producción.

Existe y está implementado:

- Permiso de notificaciones y suscripción `PushManager` con la clave VAPID **pública** (`VITE_VAPID_PUBLIC_KEY`, se fija al compilar). En Ajustes → Dispositivos, **Activar Push** suscribe, **Cancelar suscripción** (visible solo con suscripción activa) y, dentro de la sección plegable «Herramientas para demostración», **Copiar suscripción** y **Probar alerta**; la primera entrega el JSON y hace `unsubscribe()` y borra el registro local ([deviceApis.ts](../src/app/pwa/deviceApis.ts), [ProfilePage.tsx](../src/features/profile/ui/ProfilePage.tsx)).
- En el SW, los manejadores `push` y `notificationclick` ([sw.ts](../src/sw.ts)): muestran la notificación del sistema y, al hacer clic, enfocan o abren la ruta indicada.
- Emisor local en [tools/push-demo](../../../tools/push-demo/README.md): `web-push` con la clave privada VAPID guardada fuera de Git, ejecutado a mano. El mensaje viaja por el servicio push del navegador (FCM en Chrome).
- Prueba real `npm run test:e2e:push-real` ([push-real.spec.ts](../tests/push-real/push-real.spec.ts)): suscribe en Chrome, envía con el emisor, comprueba que el SW mostró la notificación y cancela; y una segunda prueba de permiso denegado. Necesita internet, Chrome con ventana y las claves locales; a veces requiere un reintento al registrar un perfil nuevo en FCM.

No existe, por decisión (sin cambios en `services/api`, PostgreSQL, contratos ni Keycloak): almacenamiento de suscripciones por usuario, envío automático desde un servidor, recordatorios programados ni endpoint público de envío. Eso es la opción C de [propuesta-push-real.md](propuesta-push-real.md).

Lo que la prueba automatizada **no** verifica y se comprueba a mano ([README del emisor](../../../tools/push-demo/README.md)): la ventana del sistema operativo, el clic, la recepción con todas las ventanas cerradas y el comportamiento en iOS/Android.

## 11. Actualización de la aplicación

Descrita en la sección 5. Garantías verificadas por `pwa.spec.ts` («una actualización real…»): el aviso aparece en **cada** ventana abierta; «Conservar cambios» mantiene el borrador; confirmar descarta el borrador solo de esa ventana; un avance pendiente en IndexedDB sigue intacto tras la actualización. La prueba espera a que la segunda ventana reciba su aviso antes de actualizar la primera: Workbox emite `waiting` unos 200 ms después de `installed` (más en pestañas en segundo plano), y activar el worker antes impide que esa ventana se entere. Una ventana en segundo plano que no llegó a recibir el aviso lo verá en la siguiente carga.

## 12. Rendimiento y fuente Inter

Medición con Lighthouse 13.8.0 (emulación móvil). Las cifras de la rama anterior (rendimiento 60, LCP 3.9 s, TBT 1.7 s en la URL pública) se obtuvieron en otra máquina (benchmarkIndex 1756 frente a ~4150 en la de esta revisión); el TBT no se reprodujo. Desde la máquina de esta revisión la URL pública dio 90, 91 y 90 antes del cambio ([qa](../qa/fuente-inter-subconjunto-2026-12-11.json)).

**Causa del LCP:** el elemento es el párrafo de bienvenida; su pintura final depende de descargar Inter completa (352 KB, con alfabetos que la interfaz no usa).

**Cambio:** se genera un subconjunto latino (117 KB) con los mismos ejes (`wght`, `opsz`) y todas las características tipográficas. `docs/GUI/assets/inter.woff2` queda intacta y sigue sirviéndose, con `unicode-range` disjunto, solo para caracteres que únicamente ella aporta (griego, cirílico, vietnamita…). Ambos archivos se precachean, así que offline cubre los dos.

| Variante (8 ejecuciones, servidor local) | Rendimiento | LCP | CLS | Accesib./B. prácticas/SEO |
|---|---|---|---|---|
| Fuente completa | 87 (min 87, máx 87) | 4.06 s | 0 | 100/100/100 |
| Subconjunto con `unicode-range` disjunto | 96 (min 96, máx 96) | 2.86 s | 0 | 100/100/100 |

Un primer intento sin `unicode-range` en la fuente completa empeoró (83, CLS 0.009) porque el navegador descargaba ambas; se descartó. La simulación local es determinista y no sustituye medir la URL pública tras desplegar. Comprobación visual: captura idéntica byte a byte en una rejilla de caracteres españoles, números, monedas y símbolos (9 pesos × 6 tamaños) y 20 capturas de interfaz (10 rutas × 2 anchos) con una sola portada móvil con 69 de 1 964 430 píxeles distintos, fuera del texto de los titulares. `--glyph-names` es obligatorio: sin él Chrome en macOS rasteriza texto de 14 px con diferencias de subpíxel.

**Regenerar el subconjunto** (herramienta local, no es dependencia del proyecto): `python3 -m venv /tmp/qc-font && /tmp/qc-font/bin/pip install fonttools brotli`, luego desde `apps/web`: `PYFTSUBSET=/tmp/qc-font/bin/pyftsubset PYTHON=/tmp/qc-font/bin/python sh scripts/subset-inter.sh`. Produce `src/app/fonts/inter-latin.woff2` y `src/app/fonts/inter.css`. La licencia SIL OFL 1.1 se publica en `dist/inter-license.txt`; el subconjunto conserva la tabla `name` con el aviso de derechos.

## 13. Instalación y revisión local

`/instalar` explica la instalación según navegador ([Chrome](https://support.google.com/chrome/answer/9658361), [Edge](https://support.microsoft.com/es-es/edge/install-manage-or-uninstall-apps-in-microsoft-edge), [Safari](https://support.apple.com/es-es/guide/iphone/iphea86e5236/ios)) y distingue navegador, *standalone*, instalación confirmada, shell disponible y conexión. Aceptar el diálogo solo indica «solicitud enviada»; se confirma con `appinstalled` o modo *standalone*. Revisión local: `npm run pwa:preview` y abrir `http://localhost:4173/instalar`.

## 14. Comprobar

Desde `apps/web`: `npm run build` (incluye contratos y TypeScript), `npm run lint`, `npm test`, `npm run test:e2e` (Chrome y loopback), `npm run test:e2e:connected` (IndexedDB y lecturas, requiere `localhost:5173`; las lecturas necesitan la API local), `npm run test:e2e:dev` (recuperación de SW heredado) y `npm run test:e2e:deployed` (URL pública HTTPS). Lighthouse: `npx lighthouse@13.8.0 <url> --output=json`. Las pruebas no demuestran compatibilidad con todos los dispositivos; la oferta nativa de instalación y el aspecto por plataforma se revisan manualmente. En DevTools → Application se inspeccionan SW, Cache Storage e IndexedDB.
