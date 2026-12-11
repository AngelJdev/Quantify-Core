# PWA en Vercel

**Publicación del 11/12/2026:** [quantify-core-pwa.vercel.app](https://quantify-core-pwa.vercel.app/), mediante carga de build estático en la sesión Vercel del responsable. Portada, instalación y demo están publicadas; cuenta API/OIDC no configurada en ese build. [Evidencia y límites](../../apps/web/docs/continuidad-pwa-2026-12-11.md). El proyecto aún no tiene despliegue automático desde Git. La configuración siguiente prepara ese flujo reproducible desde el repositorio.

Importar `AngelJdev/Quantify-Core` con directorio raíz del repositorio (`.`). `vercel.json` instala el lockfile mediante `npm ci --prefix apps/web`, compila la web y publica únicamente `apps/web/dist`. Se necesita Node 24.x y npm 11.x, según `apps/web/package.json`. Las rutas SPA, incluido `/auth/callback`, devuelven `index.html`; API y realms no se convierten en páginas. El SW se sirve sin caché HTTP y el callback con `no-store`.

Estos ajustes se apoyan en la [configuración estática de Vercel](https://vercel.com/docs/project-configuration/vercel-json) y su [configuración de builds](https://vercel.com/docs/builds/configure-a-build). Conservar la raíz del monorepo permite acceder a los contratos y tokens compartidos fuera de `apps/web`.

## Variables públicas del build

| Variable | Uso |
|---|---|
| `VITE_API_BASE_URL` | API NestJS pública por HTTPS, terminada en `/api/v1` |
| `VITE_OIDC_ISSUER` | Emisor Keycloak público HTTPS y realm exacto |
| `VITE_OIDC_CLIENT_ID` | Cliente público OIDC de la web; nunca un secreto |
| `VITE_VAPID_PUBLIC_KEY` | Clave pública opcional para la suscripción Push; no habilita por sí sola el envío del servidor |

Sin las tres primeras variables, la web publica portada, instalación y demo; la sesión queda sin configurar. Con ellas, la web exige HTTPS para su origen, API e identidad. Se conserva exclusivamente la topología HTTP local documentada `localhost:5173 → localhost:3000/api/v1 + localhost:8180/realms/quantify`. No se deben poner URLs localhost en el entorno público. No copiar archivos `.env` al repositorio.

Registrar en el cliente Keycloak el callback exacto `https://<dominio-pwa>/auth/callback`, su origen web y el retorno de logout. Habilitar el origen exacto en CORS de NestJS. Para previews, acordar dominios/callbacks explícitos; no ampliar permisos a todos los orígenes para evitar configurar cada entorno. La publicación estática no despliega NestJS, PostgreSQL ni Keycloak.

## Comprobaciones posteriores a publicar

1. Confirmar build exitoso, URL HTTPS y SHA desplegado.
2. Abrir directamente `/instalar`, `/demo` y `/auth/callback`; revisar manifest, iconos y `sw.js` con tipo/cabeceras correctos.
3. Si se configura cuenta, probar login/logout PKCE, CORS, propiedad y una escritura idempotente con datos sintéticos. Un preview solo de demo no demuestra integración de API.
4. Instalar la PWA en un dispositivo, abrir el shell offline y confirmar una actualización sin perder datos hasta aceptarla.
5. Ejecutar Lighthouse sobre la URL pública y conservar HTML/JSON con fecha y SHA. Los informes locales en `apps/web/qa/` no sustituyen esa evidencia.

## Push pendiente

La web muestra notificaciones locales y dispone de receptor Push. La entrega remota requiere registrar la suscripción con la cuenta en un contrato canónico, conservarla en el servidor y enviar con la clave VAPID privada guardada como secreto del backend. No introducir esa clave en variables `VITE_*`. No se declara operativo el recordatorio remoto mientras falten registro, envío, revocación y comprobación del dispositivo.

## Reversión

Usar la versión anterior del proyecto Vercel y conservar el SHA/URL del despliegue. No borrar IndexedDB ni forzar actualización del SW para simular una reversión exitosa. Los cambios de API/base de datos requieren su propio procedimiento de recuperación.
