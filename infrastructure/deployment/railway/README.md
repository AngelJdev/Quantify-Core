# Despliegue en Railway (HTTPS sin cable USB)

Esta carpeta contiene el empaquetado mínimo para publicar **PostgreSQL**, **Keycloak 26.8.1**, **API NestJS** y **Web PWA** en Railway con HTTPS automático, permitiendo que `apps/mobile` se conecte por Wi-Fi o datos móviles sin `adb reverse`.

## Servicios del proyecto

| Servicio | Origen / Dockerfile | Puerto | Propósito |
|---|---|---|---|
| `Postgres` | Template oficial PostgreSQL de Railway | `5432` (privado) | Datos transaccionales de Quantify (`public`, `dashboard_read`) y esquema separado `keycloak`. |
| `api` | [api.Dockerfile](../../docker/api.Dockerfile) (`preDeployCommand`: `node db/deploy-migrate.cjs`) | `3000` | API NestJS `/api/v1` + asistente Gemini (`AssistantModule`). Crea el esquema `keycloak` y ejecuta migraciones antes de arrancar. |
| `keycloak` | [keycloak.Dockerfile](keycloak.Dockerfile) | `8080` | Identidad OIDC/PKCE (`realm-export.json` importado al inicio), respaldada por PostgreSQL (`KC_DB_SCHEMA=keycloak`). |
| `web` | [web.Dockerfile](../../docker/web.Dockerfile) | `8080` | Aplicación web / PWA estática compilada con las URLs HTTPS de `api` y `keycloak`. |

## Entorno desplegado en Railway (`production`, verificado 08/12/2026)

- **Keycloak OIDC (`quantify`):** `https://keycloak-production-f5fe3792.up.railway.app/realms/quantify`
- **API NestJS (`/api/v1`):** `https://api-production-21201ca8.up.railway.app/api/v1` (salud: `/api/v1/health/ready`)
- **Web PWA:** `https://web-production-eb67217f.up.railway.app/`
- **Demostración móvil en emulador web:** [Appetize.io](https://appetize.io/app/b_3zbsnf2vdatzzi6cuwalrzdh7m)

## Variables requeridas (sin valores reales en Git)

- **`api`**: `DATABASE_URL`, `KEYCLOAK_ISSUER` (`https://<keycloak>/realms/quantify`), `KEYCLOAK_AUDIENCE=quantify-api`, `HOST=0.0.0.0`, `PORT=3000`, `CORS_ALLOWED_ORIGINS` (`https://<web>`), `CORE_REVIEW_WRITES_ENABLED=1`, `CORE_AUTO_PROVISION_PROFILES=1`, `OBSERVABILITY_ENABLED=0`, `GEMINI_API_KEY`, `GEMINI_MODEL`.
- **`keycloak`**: `KC_DB=postgres`, `KC_DB_URL`, `KC_DB_SCHEMA=keycloak`, `KC_DB_USERNAME`, `KC_DB_PASSWORD`, `KC_HOSTNAME` (`https://<keycloak>`), `KC_PROXY_HEADERS=xforwarded`, `KC_HTTP_ENABLED=true`, `KC_HTTP_PORT=8080`, `KC_BOOTSTRAP_ADMIN_USERNAME`, `KC_BOOTSTRAP_ADMIN_PASSWORD`, `JAVA_OPTS_APPEND=-Xms256m -Xmx512m`.
- **`web`**: `VITE_API_BASE_URL` (`https://<api>/api/v1`), `VITE_OIDC_ISSUER` (`https://<keycloak>/realms/quantify`), `VITE_OIDC_CLIENT_ID=quantify-web`, `VITE_API_HEALTH_PATH=health/ready`.

## Configuración de proveedores OAuth y clientes

1. Registrar en **Google Cloud Console** y **Meta for Developers** las URIs HTTPS del broker:
   - `https://<keycloak>/realms/quantify/broker/google/endpoint`
   - `https://<keycloak>/realms/quantify/broker/facebook/endpoint`
2. Ejecutar desde la raíz (pasando las credenciales administrativas del Keycloak de Railway por entorno):
   ```powershell
   node scripts/configure-mobile-identity.mjs --apply-remote --base-url https://<keycloak> --web-origin https://<web>
   ```
3. Compilar el APK móvil independiente del cable:
   ```powershell
   cd apps/mobile
   flutter build apk --release --target lib/main.dart --dart-define=OIDC_ISSUER=https://<keycloak>/realms/quantify --dart-define=API_BASE_URL=https://<api>/api/v1
   ```
