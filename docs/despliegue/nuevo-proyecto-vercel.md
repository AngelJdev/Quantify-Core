# Nuevo proyecto de Vercel para la PWA

Instrucciones para crear desde el Dashboard un proyecto de Vercel independiente de los existentes. Complementa la [guía de conexión con Railway y Keycloak](conexion-vercel-railway.md), que explica por qué cada configuración remota es necesaria. Este documento no despliega nada: las acciones remotas las hace quien administra cada servicio.

## 1. Valores de configuración (verificados en el repositorio)

| Campo | Valor | Por qué |
|---|---|---|
| Repositorio | `JesuuusArt/Quantify-Core` | Es el `origin`. La cuenta de Vercel debe tener acceso a ese repositorio de GitHub (si no eres propietario, pide que instalen la app de Vercel o que te den acceso). |
| Framework Preset | `Vite` | `vercel.json` declara `"framework": "vite"`. |
| Root Directory | **Raíz del repositorio** (vacío o `./`). **No** `apps/web` | `apps/web` importa archivos fuera de su carpeta: `../../packages/contracts/openapi.json`, `../../packages/design-tokens` y `../../docs/GUI/assets` (fuente Inter, tokens, imágenes). Con `apps/web` como raíz no existirían en la compilación. `npm run build` ejecuta antes `typecheck`, que también lee `packages/contracts`. |
| Install Command | `npm ci --prefix apps/web` | Viene de `vercel.json`; deja el campo sin sobrescribir. |
| Build Command | `npm run build --prefix apps/web` | Ídem. |
| Output Directory | `apps/web/dist` | Ídem. |
| Node.js Version | `24.x` | `apps/web/package.json` exige `node >=24 <25` y `npm >=11 <12`. Settings → General → Node.js Version. |
| Workspaces | No hay | No existe `package.json` en la raíz: `apps/web` tiene su propio `package-lock.json`. `tools/push-demo` no se instala en Vercel. |
| `vercel.json` | El de la raíz, sin cambios | Define cabeceras (`sw.js` sin caché y `Service-Worker-Allowed`, `manifest.webmanifest`, `/auth/callback` sin caché) y que las rutas de la SPA devuelvan `index.html`. No define `Permissions-Policy`, así que no bloquea geolocalización, cámara ni notificaciones. |

## 2. Crear el proyecto y desplegar la rama de trabajo

1. Vercel → **Add New… → Project** → importa `JesuuusArt/Quantify-Core`. Ponle un nombre nuevo (define el dominio `https://<nombre>.vercel.app`).
2. En **Configure Project** comprueba la tabla anterior. Todavía **no** pulses Deploy.
3. Abre **Environment Variables** y carga las de la sección 3.
4. **Production Branch.** Vercel usa `main` por defecto, y no hay que tocar `main`. Para probar la rama de trabajo con un dominio estable, tras el primer despliegue entra en Settings → Environments → Production → Branch Tracking y escribe `feature/pwa-finalizacion-rubrica`. Esto solo cambia qué rama publica el dominio principal del proyecto; no modifica el repositorio. (Las ramas que no son la de producción generan URL de *preview* distintas en cada despliegue y no sirven para CORS ni Keycloak, que exigen un origen exacto.)
5. Despliega esa rama (Deployments → Redeploy, o un push posterior) y anota el dominio de producción.

La rama debe estar publicada en GitHub antes de poder desplegarla.

## 3. Variables de entorno (todas públicas; entorno Production)

Se incrustan en el JavaScript al compilar, por lo que **no llevan secretos**, y cambiarlas exige redesplegar.

| Variable | Valor |
|---|---|
| `VITE_API_BASE_URL` | `https://api-production-21201ca8.up.railway.app/api/v1` |
| `VITE_OIDC_ISSUER` | `https://keycloak-production-f5fe3792.up.railway.app/realms/quantify` |
| `VITE_OIDC_CLIENT_ID` | `quantify-web` |
| `VITE_API_HEALTH_PATH` | `health/ready` (opcional: sonda de `/conexion`) |
| `VITE_VAPID_PUBLIC_KEY` | Clave pública VAPID del emisor de demostración (abajo) |

Son las únicas cinco que lee el código (`grep` de `VITE_` en `apps/web/src` y `vite.config.ts`). Sin las tres primeras la PWA arranca solo con portada, instalación y demostración.

**Recuperar la clave pública VAPID sin generar otra:** desde la raíz del repositorio en tu Mac, `node -p "JSON.parse(require('fs').readFileSync('tools/push-demo/.local/vapid.json','utf8')).publicKey"`. Imprime solo la clave pública (87 caracteres). La privada no se copia a Vercel ni a ningún sitio. Si pierdes `.local/vapid.json` hay que generar otro par y las suscripciones anteriores dejan de servir. La clave pública debe corresponder a la privada del emisor con el que vas a enviar.

## 4. Configuración de un dominio nuevo en el backend

Quien administre cada servicio **añade** el origen nuevo `https://<nombre>.vercel.app` y **conserva** los existentes (el de `quantify-core-pwa.vercel.app`, el de Railway `web` y los locales), para no afectar a nadie.

| Dónde | Qué añadir | Notas |
|---|---|---|
| Railway, servicio de la API, variable `CORS_ALLOWED_ORIGINS` | `,https://<nombre>.vercel.app` al final del valor actual | Sin barra final ni comodines. Sustituir el valor en lugar de añadir deja sin acceso a los demás. |
| Keycloak → realm `quantify` → cliente `quantify-web` → Valid redirect URIs | `https://<nombre>.vercel.app/auth/callback` | URI exacta. |
| Ídem → Valid post logout redirect URIs | `https://<nombre>.vercel.app/` | La app vuelve a `${origin}/` al cerrar sesión. |
| Ídem → Web origins | `https://<nombre>.vercel.app` | Sin barra final. |
| Cualquier otro | Nada en el código depende del dominio; el emisor Push funciona con cualquier origen porque la suscripción se crea en el navegador | La suscripción Push es por origen: en el dominio nuevo hay que volver a activar Push. |

**Qué se puede probar antes de esas configuraciones:** instalación, App Shell, offline del shell, manifiesto, modo `/demo`, geolocalización y cámara (demo), Push real, Lighthouse. **Qué las necesita:** iniciar sesión, lecturas y escrituras REST, la cola de avances con reenvío y el contador de pendientes con cuenta real. Sin ellas verás errores de CORS o `Invalid redirect_uri`.

**HTTPS, Permissions Policy y navegador.** Vercel sirve solo HTTPS, que es lo que exigen geolocalización, cámara, Service Worker y Push. No hay `Permissions-Policy` ni `iframe` que restrinjan esas APIs. Los permisos son por origen: en el dominio nuevo el navegador volverá a preguntar. En iOS, la PWA instalada conserva permisos aparte de Safari.

## 5. Cuando la rama esté integrada en `develop`

1. Settings → Environments → Production → Branch Tracking → `develop`.
2. Redeploy de `develop`. Los orígenes no cambian, así que CORS y Keycloak no se tocan.
3. Verifica con [validacion-manual.md](../../apps/web/docs/validacion-manual.md), `npm run test:e2e:deployed` y Lighthouse sobre el dominio.
