# Guía: conectar la PWA de Vercel con la API y Keycloak de Railway

Propuesta para revisar con el equipo. **No se ha aplicado ningún cambio remoto.** No incluye ni requiere compartir contraseñas, tokens ni secretos: los valores privados se escriben solo en los paneles de cada plataforma.

## Estado verificado (11/12/2026, solo lectura)

| Elemento | URL | Resultado |
|---|---|---|
| PWA en Vercel | `https://quantify-core-pwa.vercel.app` | 200; sin `VITE_*`: solo portada, instalación y demo |
| API (Railway) | `https://api-production-21201ca8.up.railway.app/api/v1` | `health/live` 200, `health/ready` `{"status":"ok"}`, `/me` sin token 401 |
| Keycloak (Railway) | `https://keycloak-production-f5fe3792.up.railway.app/realms/quantify` | metadata OIDC disponible, PKCE `S256` admitido |
| CORS de la API | preflight con `Origin` | permite `https://web-production-eb67217f.up.railway.app`; **no** permite `https://quantify-core-pwa.vercel.app` ni `http://localhost:5173` |

Las URLs proceden de la documentación de la rama móvil. Quién administra cada servicio no consta en el repositorio.

## Quién puede hacer cada paso

| Paso | Acceso necesario |
|---|---|
| A. CORS en Railway (servicio **api**) | Miembro del proyecto Railway con permiso de edición de variables |
| B. Cliente `quantify-web` en Keycloak | Administrador del realm `quantify` (consola del servicio **keycloak**) |
| C. Variables y redespliegue en Vercel | Dueño o miembro del proyecto Vercel `quantify-core-pwa` |
| D. Pruebas posteriores | Cualquier integrante con una cuenta de prueba |

Mientras A y B no estén hechos, **no** hagas C: la PWA mostraría errores de CORS o `Invalid redirect_uri`.

## A. CORS de la API (Railway, servicio `api`)

1. Railway → proyecto → servicio **api** → Variables.
2. Lee el valor actual de `CORS_ALLOWED_ORIGINS` (contiene hoy el origen del servicio `web` de Railway). **Conserva lo existente** y añade el origen de Vercel separado por coma, sin barra final ni comodines:
   `<valores actuales>,https://quantify-core-pwa.vercel.app`
3. Guarda y deja que Railway reinicie el servicio.
4. Comprueba (desde tu terminal, sin credenciales):
   `curl -s -D - -o /dev/null -X OPTIONS https://api-production-21201ca8.up.railway.app/api/v1/habits -H "Origin: https://quantify-core-pwa.vercel.app" -H "Access-Control-Request-Method: GET"` debe incluir `access-control-allow-origin: https://quantify-core-pwa.vercel.app`.

Variables que el servicio ya debe tener (no las cambies; verifica que existen): `DATABASE_URL` (secreto, no copiarlo), `KEYCLOAK_ISSUER` igual a `https://keycloak-production-f5fe3792.up.railway.app/realms/quantify`, `KEYCLOAK_AUDIENCE=quantify-api` y, para probar escrituras con datos sintéticos, `CORE_REVIEW_WRITES_ENABLED=1` (política provisional D-03/04; no equivale a aprobar datos personales reales). Referencia: [README de la API](../../services/api/README.md).

## B. Cliente `quantify-web` en Keycloak

Consola de administración → realm `quantify` → Clients → `quantify-web` (cliente **público**, Standard flow, PKCE S256, sin secreto). Añade, **sin quitar** los existentes:

| Campo | Valor a añadir |
|---|---|
| Valid redirect URIs | `https://quantify-core-pwa.vercel.app/auth/callback` (URI exacta; la app usa `/auth/callback`) |
| Valid post logout redirect URIs | `https://quantify-core-pwa.vercel.app/` (la app regresa a `${origin}/` al cerrar sesión) |
| Web origins | `https://quantify-core-pwa.vercel.app` |

No uses `*`. Si el cliente es compartido con la web local, deja también `http://localhost:5173/*`. El realm debe seguir emitiendo la audiencia `quantify-api` y el rol en `realm_access.roles` (el export del repositorio ya lo define; `node scripts/check-keycloak.mjs` comprueba un laboratorio local, no el remoto).

## C. Vercel

1. Proyecto `quantify-core-pwa` → Settings → Environment Variables (entorno **Production**):

| Variable | Valor |
|---|---|
| `VITE_API_BASE_URL` | `https://api-production-21201ca8.up.railway.app/api/v1` |
| `VITE_OIDC_ISSUER` | `https://keycloak-production-f5fe3792.up.railway.app/realms/quantify` |
| `VITE_OIDC_CLIENT_ID` | `quantify-web` |
| `VITE_API_HEALTH_PATH` | `health/ready` (opcional, para la sonda de `/conexion`) |

   Son públicas por diseño (se incrustan en el JavaScript). **Nunca** pongas secretos en `VITE_*`. `config.ts` rechaza API o emisor que no sean HTTPS y una base que no termine en `/api/v1`.
2. Configuración de compilación (ya está en [`vercel.json`](../../vercel.json)): raíz del repositorio `.`; Install `npm ci --prefix apps/web`; Build `npm run build --prefix apps/web`; Output `apps/web/dist`; Node 24.x. Las rutas SPA devuelven `index.html`; `sw.js` sin caché.
3. Las variables `VITE_*` se leen **al compilar**: hay que redesplegar después de cambiarlas.

## Redespliegue

El despliegue actual proviene de una carga estática (Vercel Drop); el proyecto ya está conectado a `AngelJdev/Quantify-Core` y `main` es su rama de producción. Pasos concretos en [nuevo-proyecto-vercel.md](nuevo-proyecto-vercel.md). Opciones: (a) promover a producción un despliegue de `develop` tras el merge; (b) generar el build localmente con las variables y volver a cargarlo, como se hizo el 11/12. Con (b): exportar las tres variables en la terminal (no en un archivo versionado), `npm run build --prefix apps/web`, y subir `apps/web/dist`. Registra el SHA desplegado. Reversión: promover el despliegue anterior desde Vercel.

## D. Pruebas posteriores (cuenta de prueba, datos sintéticos)

1. **Preflight y salud:** el comando de A.4; `https://quantify-core-pwa.vercel.app/conexion` muestra la API disponible.
2. **Autenticación:** «Iniciar sesión» redirige a Keycloak, vuelve a `/auth/callback` sin errores y la URL queda sin `code`/`state`. Cerrar sesión vuelve a `/`. Consola del navegador sin errores de CORS ni `Invalid redirect_uri`.
3. **REST:** `GET /me`, lista de hábitos y detalle responden 200; crear un hábito y registrar un avance; en Network confirmar `Authorization: Bearer` y `Idempotency-Key`. Repetir el avance: no debe duplicarse.
4. **Sincronización:** con la sesión abierta, DevTools → Network → *Offline*, registrar un avance con la opción de conservarlo; ver «Avances en este dispositivo» (Pendiente) e insignia en el icono si está instalada; volver a *Online*: pasa a Confirmado y el contador se limpia.
5. **Sin ventana abierta:** cerrar la pestaña con un pendiente y reabrir: sigue ahí (no se envía solo; ver [referencia](../../apps/web/docs/pwa-referencia.md#9-cola-offline-y-background-sync)).
6. **Aislamiento:** dos cuentas distintas no ven los pendientes ni hábitos de la otra.
7. Después, medir Lighthouse sobre la URL pública (varias ejecuciones, registrando condiciones).

## Riesgos

- Un `CORS_ALLOWED_ORIGINS` mal escrito reemplaza el valor y deja sin acceso al servicio `web` de Railway: conserva lo existente.
- La política de escritura D-03/04 sigue provisional: usar solo cuentas y datos sintéticos.
- Keycloak en Railway debe cumplir lo pendiente de producción de [infrastructure/keycloak](../../infrastructure/keycloak/README.md) antes de usarse con personas reales.
