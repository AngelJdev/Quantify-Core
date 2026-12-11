# Plan de evidencias para la evaluación

Guía para preparar la demostración ante el docente. Cada evidencia se produce **después** de ejecutarla; ninguna se da por obtenida mientras no exista el archivo o la captura. Estado real y límites: [matriz-rubrica-pwa.md](matriz-rubrica-pwa.md). Referencia técnica: [pwa-referencia.md](pwa-referencia.md). Condiciones previas: la versión final debe estar desplegada en HTTPS (hoy el despliegue público no incluye esta rama) y, para 2.2 con cuenta, completada la [conexión con el backend](../../../docs/despliegue/conexion-vercel-railway.md).

Convención: guardar en `apps/web/qa/evidencias-<fecha>/` con nombre `<criterio>-<descripcion>.png|json|html`, indicando URL, fecha, navegador y SHA desplegado.

## 1.1 Entorno, fundamentos y requisitos PWA (15 %)

| | |
|---|---|
| Qué demostrar | Entorno profesional, HTTPS, diseño responsive, instalabilidad; ventajas de la PWA |
| Pantalla | Cualquier ruta en la URL pública; DevTools → Application → Manifest; `/instalar` |
| Pasos | 1) Mostrar `git log`/ramas y `package.json` (Node 24, npm 11). 2) Abrir la URL HTTPS (candado). 3) DevTools modo dispositivo 320/390/1440 px. 4) Application → Manifest sin errores y «Installability» sin advertencias. 5) Exponer la tabla de [§1](pwa-referencia.md#1-fundamentos-pwa-frente-a-nativa-y-web-tradicional) |
| Código | `apps/web/package.json`, `vercel.json`, `index.html` |
| Prueba | `tests/e2e/frontend.spec.ts` (reflujo y accesibilidad), `islands.spec.ts` |
| Evidencia | Capturas del candado, del panel Manifest y del modo responsive |
| Límites | Argumento teórico oral; texto de «Excelente» incompleto |

## 2.1 App Shell, manifiesto y renderizado (15 %)

| | |
|---|---|
| Qué demostrar | Shell separado del contenido; manifiesto completo; CSR justificado |
| Pantalla | `/`, DevTools → Application → Manifest y Cache Storage |
| Pasos | 1) Recargar con red lenta (Network → Slow 4G): se ve el shell antes del contenido. 2) Application → Manifest: `name`, `short_name`, iconos, `start_url`, `theme_color`, `display`. 3) Service Workers → Offline y recargar: abre el shell. 4) Explicar [§2](pwa-referencia.md#2-estrategia-de-renderizado-csr-frente-a-ssr-e-isr) |
| Código | `index.html` (`.app-shell-boot`), `vite.config.ts` (manifest), `src/sw.ts` (precache y `NavigationRoute`) |
| Prueba | `tests/e2e/pwa.spec.ts` «manifiesto, shell offline y exclusión…» |
| Evidencia | Captura del Manifest; captura del shell offline |
| Límites | No se implementó SSR/ISR; la comparación es de diseño |

## 2.2 Persistencia local, REST y sincronización (20 %)

| | |
|---|---|
| Qué demostrar | IndexedDB; consumo REST; captura offline y sincronización |
| Pantalla | Check-in de un hábito (`/check-ins/:id`), panel «Avances en este dispositivo», DevTools → Application → IndexedDB |
| Pasos | Con cuenta de prueba y backend conectado: 1) Registrar un avance en línea (Network: `POST …/check-ins` con `Authorization` e `Idempotency-Key`). 2) Network → Offline; registrar otro con la opción de conservarlo. 3) Mostrar IndexedDB `quantify-checkin-outbox` → `commands` (estado `pending`, sin token) y la insignia en el icono si está instalada. 4) Volver a Online: pasa a «Confirmado» y el contador se limpia. 5) Cerrar la pestaña con un pendiente, reabrir: persiste. 6) Explicar por qué el SW no reenvía ([§9](pwa-referencia.md#9-cola-offline-y-background-sync)) |
| Código | `src/app/pwa/checkinOutbox.ts`, `OutboxPanel.tsx`, `offlineDb.ts` (`registerBackgroundSync`), `src/shared/api/ports.ts` |
| Pruebas | `tests/checkin-outbox.test.ts`, `offline-queue.test.ts`, `ports.test.ts`, `app-badge.test.ts`; e2e de actualización (conserva el pendiente); `connected-e2e/outbox-storage.spec.ts` |
| Evidencia | Capturas de IndexedDB antes/después; HAR o captura de Network; salida de las pruebas |
| Límites | Solo avances de check-in; sin lectura offline de hábitos; sin sincronización con la app cerrada; Background Sync solo en Chromium; **requiere backend conectado** |

## 2.3 Service Worker, Push y APIs del dispositivo (30 %)

| | |
|---|---|
| Qué demostrar | Ciclo de vida, tres estrategias de caché, push, APIs del dispositivo |
| Pantalla | DevTools → Application → Service Workers y Cache Storage; `/ajustes` (notificaciones, compartir, vibración); `/check-ins/:id` (cámara, ubicación) |
| Pasos | 1) Service Workers: estado *activated*; Cache Storage: `quantify-static-media-v2` (Cache First), `quantify-ui-assets-v2` (Stale-While-Revalidate), `quantify-api-reads-v2` (Network First) y la caché de precache. 2) Network First: abrir `…/api/v1/health/ready` con backend y luego Offline; la copia lleva `x-quantify-cache: hit`. 3) Actualización: desplegar una versión nueva y mostrar «Hay una nueva versión»; «Conservar cambios» y «Descartar y actualizar». 4) Activar notificaciones y probar la local. 5) Cámara y ubicación en un check-in (procedimiento en [validacion-manual.md](validacion-manual.md), resultados en [informe-geolocalizacion.md](informe-geolocalizacion.md)); compartir y vibración en móvil. 6) **Push real** (opción A): seguir el [README del emisor](../../../tools/push-demo/README.md): Activar Push → Copiar suscripción → `npm run send` → notificación del sistema → clic → Cancelar suscripción; probar también permiso bloqueado y ventana minimizada/cerrada |
| Código | `src/sw.ts`, `src/app/pwa/healthCache.ts`, `deviceApis.ts`, `PwaProvider.tsx`, `PwaControls.tsx` |
| Pruebas | `pwa.spec.ts` (actualización real, Network First real), `health-cache.test.ts`, `pwa.test.tsx`, `push-subscription.test.ts`, `push-real.spec.ts` (`npm run test:e2e:push-real`) |
| Evidencia | Capturas de Service Workers y de cada caché; video corto del envío remoto con la notificación del sistema y el clic; salida `HTTP 201` del emisor; video de la actualización |
| Límites | Network First solo en `health` público (decisión de seguridad); Push con emisor de demostración, no automatizado desde el backend; la prueba automatizada no ve la ventana del sistema; compatibilidad depende del navegador |

## 2.4 Publicación, Lighthouse y pruebas (20 %)

| | |
|---|---|
| Qué demostrar | Hosting HTTPS público, instalación y actualización comprobadas, informe de pruebas y Lighthouse |
| Pantalla | URL pública; DevTools → Lighthouse |
| Pasos | 1) Registrar SHA y URL desplegados. 2) `npm run test:e2e:deployed`. 3) Lighthouse móvil, **varias ejecuciones** (p. ej. 5) en una ventana de incógnito sin extensiones, anotando máquina, red y versión; guardar HTML/JSON y la mediana. 4) Instalar y abrir como app; publicar una versión nueva y comprobar que se actualiza tras confirmar |
| Código | `vercel.json`, `apps/web/playwright.deployed.config.ts` |
| Pruebas | Suite completa: `npm run build`, `lint`, `npm test`, `npm run test:e2e` (13 pruebas), `test:e2e:deployed` |
| Evidencia | `apps/web/qa/lighthouse-*.report.html/json`; salida de las pruebas; [medición previa de fuente](../qa/fuente-inter-subconjunto-2026-12-11.json) |
| Límites | Lighthouse varía con la máquina (60 en la de AngelJdev, 90 en otra, 96 local tras la optimización); el umbral de «Excelente» está por confirmar; no hay despliegue automático desde Git |

## Demostrar instalación y funcionamiento en dispositivos reales

Requisitos: URL HTTPS pública, dispositivo con el navegador indicado, y una persona que registre el resultado real (modelo, sistema, navegador, versión). No se declara compatibilidad de un dispositivo que no se probó.

**Android (Chrome)**
1. Abrir la URL; menú ⋮ → «Instalar aplicación» (o el botón de `/instalar`). Capturar el icono en la pantalla de inicio.
2. Abrir desde el icono: debe verse sin barra del navegador (`standalone`).
3. Modo avión: abrir de nuevo; debe cargar el shell y mostrar el aviso de sin conexión.
4. Con cuenta conectada: registrar un avance en modo avión, observar la insignia con el número de pendientes, volver a conectar y ver que se confirma y se limpia.
5. Probar cámara, ubicación, vibración y compartir; permitir notificaciones.
6. Publicar una versión nueva y comprobar el aviso de actualización.

**iPhone/iPad (Safari)**: «Compartir» → «Añadir a pantalla de inicio»; probar offline, cámara y ubicación. Anotar qué no funciona (Background Sync y vibración no existen; push solo con la app añadida y en versiones recientes).

**Escritorio (Chrome/Edge)**: icono de instalación en la barra de direcciones; mismas comprobaciones 2–3 y 6.

Registrar cada prueba en una tabla `dispositivo · navegador · resultado · captura · fecha` dentro de `qa/evidencias-<fecha>/`.

## Evidencias que no salen del código

Exposición oral y argumentos de §1 y §2, trabajo en equipo (historial de Git, PR, actas), firma y retroalimentación de la rúbrica, y asistencia: las aporta el equipo; no se generan aquí.

## Evidencia de cola offline y Background Sync (ADR-0011)

Qué se puede demostrar, con backend conectado y sesión iniciada:

1. **Captura sin conexión**: DevTools → Network → Offline; registrar un avance. Aparece en el panel de pendientes y la insignia de la app muestra el número.
2. **Persistencia en IndexedDB**: Application → IndexedDB → `quantify-checkin-outbox`; el comando está guardado sin token.
3. **Sobrevive a la recarga**: recargar la página estando sin conexión; el pendiente sigue.
4. **Recuperación**: volver a Online. Con una ventana autenticada abierta, el reenvío ocurre solo (eventos `online`, `sync` o el temporizador), sin pulsar nada.
5. **Sin pérdida ni duplicados**: cada comando lleva clave de idempotencia; un reintento no suma dos veces ([checkin-outbox.test.ts](../tests/checkin-outbox.test.ts), [offline-queue.test.ts](../tests/offline-queue.test.ts)).
6. **Token vencido o error**: el comando queda pendiente con su motivo; no se descarta ni se guardan tokens en IndexedDB; se reintenta al iniciar sesión de nuevo.

Límites reales que se declaran: la sincronización exige una ventana de la PWA abierta y autenticada (el SW solo avisa a las ventanas con `QC_BG_SYNC_REQUESTED`); **no** hay sincronización con la aplicación cerrada; Background Sync solo existe en Chromium; solo cubre avances de check-in.

## Configuraciones pendientes en el backend (las hacen sus responsables; esta rama no cambia nada remoto)

| Dónde | Qué | Responsable a coordinar |
|---|---|---|
| Railway (API) | Añadir `https://quantify-core-pwa.vercel.app` a `CORS_ALLOWED_ORIGINS` (hoy solo permite el origen de Railway) | Quien administra Railway |
| Keycloak, cliente `quantify-web` | Redirect URI `https://quantify-core-pwa.vercel.app/auth/callback`, post-logout `https://quantify-core-pwa.vercel.app/` y Web origin del mismo dominio | Quien administra Keycloak |
| Vercel | Variables `VITE_API_BASE_URL`, `VITE_OIDC_ISSUER`, `VITE_OIDC_CLIENT_ID` (y opcional `VITE_VAPID_PUBLIC_KEY`) y redespliegue desde esta rama | Quien administra Vercel |
| Después | Repetir Lighthouse y `test:e2e:deployed` sobre la URL pública | Equipo web |

Valores y razones en la [guía de conexión](../../../docs/despliegue/conexion-vercel-railway.md).
