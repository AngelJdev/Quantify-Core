# Despliegue de la PWA en el proyecto de Vercel existente

Se reutiliza el proyecto `quantify-core-pwa` (dominio `https://quantify-core-pwa.vercel.app`, conectado a `AngelJdev/Quantify-Core`, plan Hobby). **No hace falta crear otro proyecto, duplicar el repositorio ni cambiar de dominio.** Complementa la [guía de conexión con Railway y Keycloak](conexion-vercel-railway.md). El nombre del archivo se conserva por los enlaces existentes. Este documento no despliega nada: las acciones remotas las hace quien administra cada servicio.

Integrar código en `develop` no actualiza el dominio público. Con `main` como Production Branch, un push a `develop` solo puede generar un *Preview Deployment* con una URL propia; el dominio de producción solo cambia con un despliegue de producción.

## 1. Configuración observada frente al repositorio

| Campo | Proyecto existente (capturas del equipo) | Repositorio | Resultado |
|---|---|---|---|
| Framework Preset | Other | `vercel.json`: `"framework": "vite"` | `vercel.json` prevalece sobre el preset del panel; se puede dejar «Other» o cambiarlo a Vite sin efecto práctico. |
| Root Directory | `./` | El build importa `../../packages/contracts`, `../../packages/design-tokens` y `../../docs/GUI/assets` | **Correcto.** No uses `apps/web` como raíz. |
| Install Command | sin override | `vercel.json`: `npm ci --prefix apps/web` | Se aplica el de `vercel.json`. |
| Build Command | sin override | `vercel.json`: `npm run build --prefix apps/web` (ejecuta `typecheck` y `vite build`) | Ídem. |
| Output Directory | sin override | `vercel.json`: `apps/web/dist` | Ídem. |
| Node.js | 26.x | `apps/web/package.json`: `node >=24 <25`, `npm >=11 <12`; probado con Node 24.13 y npm 11.6 | **Recomendado: 24.x.** Node 26 no se ha probado con este proyecto. No hay `engine-strict`, así que npm solo avisaría, pero conviene no depender de una versión sin probar. |
| Production Branch | `main` | — | No cambiarla. |
| Preview | ramas no asignadas | — | `develop` y las ramas de trabajo generan *Preview*. |
| Ignored Build Step | Automatic | — | Sin cambios. |
| Origen del despliegue actual | Vercel Drop | — | Ese despliegue es una carga estática de `dist`; no contiene el código nuevo hasta que se despliegue otro. |

`vercel.json` ya define cabeceras (`sw.js` sin caché y `Service-Worker-Allowed`, `manifest.webmanifest`, `/auth/callback` sin caché) y la regla para que las rutas de la SPA devuelvan `index.html`. No define `Permissions-Policy`, por lo que no bloquea geolocalización, cámara ni notificaciones.

## 2. Pasos para quien administra el proyecto de Vercel

1. **Revisar** Settings → General: Root Directory `./`; sin overrides de Install, Build y Output. Cambiar **Node.js Version a 24.x**.
2. **Variables de entorno** (Settings → Environment Variables). No están verificadas todavía: revisa que existan, con el ámbito que corresponda (*Production*, y *Preview* si quieres probar con cuenta real en un preview). Son públicas y no llevan secretos:

   | Variable | Valor |
   |---|---|
   | `VITE_API_BASE_URL` | `https://api-production-21201ca8.up.railway.app/api/v1` |
   | `VITE_OIDC_ISSUER` | `https://keycloak-production-f5fe3792.up.railway.app/realms/quantify` |
   | `VITE_OIDC_CLIENT_ID` | `quantify-web` |
   | `VITE_API_HEALTH_PATH` | `health/ready` (opcional; sonda de `/conexion`) |
   | `VITE_VAPID_PUBLIC_KEY` | Clave pública del emisor de demostración (opcional; ver abajo) |

   Se leen al compilar: cambiarlas exige un nuevo despliegue. Sin las tres primeras la PWA arranca solo con portada, instalación y demostración. Recuperar la clave pública VAPID sin generar otra: `node -p "JSON.parse(require('fs').readFileSync('tools/push-demo/.local/vapid.json','utf8')).publicKey"` desde la raíz del repositorio; no imprime la privada, que no se sube a ningún sitio. Debe corresponder a la privada del emisor con el que se envíen las notificaciones.
3. **Preview de `develop`:** Deployments → filtra por la rama `develop` y abre el despliegue más reciente. Comprueba que el *commit* mostrado es el del merge en `develop` y que el build termina en *Ready*. Ese preview tiene una URL distinta del dominio público y, si Vercel activa protección de despliegues, puede pedir iniciar sesión.
4. **Validar el build** del preview (revisar el log: `npm ci --prefix apps/web`, `typecheck`, `vite build`, sin errores).
5. **Publicar en el dominio existente** solo cuando el equipo lo acuerde, con el mecanismo que Vercel permita sin cambiar la rama de producción: promover ese despliegue a producción desde Deployments (*Promote to Production*) o redesplegar con `vercel --prod`. El despliegue anterior queda para revertir. Registra el SHA desplegado.
6. **Backend** (lo hacen sus responsables, conservando los orígenes actuales): Railway → `CORS_ALLOWED_ORIGINS` debe incluir `https://quantify-core-pwa.vercel.app`; Keycloak → cliente `quantify-web`: redirect URI `https://quantify-core-pwa.vercel.app/auth/callback`, post-logout `https://quantify-core-pwa.vercel.app/` y Web origin `https://quantify-core-pwa.vercel.app`. Un URL de *preview* distinta del dominio público no puede iniciar sesión salvo que también se añada su origen.
7. **Pruebas en producción:** sección siguiente.

## 3. Verificaciones pendientes tras el despliegue

Ninguna se ha realizado todavía. Las manuales están en [validacion-manual.md](../../apps/web/docs/validacion-manual.md) y el procedimiento con cuenta en la sección D de la [guía de conexión](conexion-vercel-railway.md).

- Inicio de sesión real con Keycloak y cierre de sesión.
- Comunicación autenticada con la API REST y CORS sin errores.
- Creación y edición de hábitos y persistencia de datos.
- Geolocalización real y envío de la ubicación (dentro de la nota) al backend.
- Cámara.
- Funcionamiento sin conexión y sincronización al recuperarla, con una ventana autenticada abierta.
- App Badging con pendientes.
- Push real con el emisor de demostración.
- Instalación de la PWA y actualización del Service Worker.
- iPhone: zonas seguras, teclado virtual y modo standalone; Android.
- Modal de borrador de sugerencias (necesita sesión y backend; no se probó).
- Lighthouse de producción con las cuatro categorías por encima de 90.
