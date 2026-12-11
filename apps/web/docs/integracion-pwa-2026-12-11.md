# Unificación de la PWA y revisión de la rúbrica

Fecha de revisión: 11/12/2026. Alcance: integración de código existente y evaluación de pendientes del prototipo académico. No certifica producto desplegado ni asigna una calificación.

## Procedencia

`git fetch origin --prune` encontró `feature/pwa-completa-v2` en `a858408`, con siete commits de Jesús Alejandro Artiaga Morales del 09/12/2026. Su base común con la rama local es `c13d07e`, entonces punta de `develop`; el aporte no estaba integrado ni tenía PR abierto al consultar GitHub.

La rama local `fix/web-consistencia-funcional`, en `142128c`, aportaba cinco commits posteriores a `develop`, cuatro aún no publicados: sesión OIDC única, contratos, conexión de módulos, borradores y recuperación de conflictos. La integración conserva ambos historiales mediante merge, sin rebase ni squash. Los cambios de Padlet sin commit (`docs/README.md`, `output/`, `tmp/`, `tools/docs/`) quedan fuera de esta integración y se conservan localmente.

## Conciliación

- Se reciben manifest con accesos directos, HTML de carga inicial, SW personalizado, diagnóstico de cachés, ajustes de instalación, mejoras de gráficas y configuraciones de hosting. Las rutas ya diferidas de la rama funcional se conservan.
- Cámara, geolocalización del navegador, Wake Lock, vibración, compartir y alertas locales se incorporan sin sustituir los contratos de cuenta. La ubicación se añade a la nota enviada explícitamente y a su huella idempotente. No se estiman coordenadas mediante un tercero ni se inventan coordenadas desde la zona horaria.
- Se conserva `session` y el cliente con AJV; no se recupera la autenticación paralela anterior del aporte remoto. Los borradores y la resolución explícita de conflictos continúan funcionando.
- La cola remota persistía cabeceras Bearer y su SW eliminaba también comandos rechazados con 401/409. Esa conexión se deja pendiente. El SW integrado solo notifica un evento de sincronización a ventanas; no reproduce comandos ni confirma guardados. La utilidad de cola rechaza cabeceras de credenciales y devuelve fallo si no puede persistir.
- Se conserva caché exclusivamente para recursos públicos. No se guarda una respuesta de salud como disponibilidad actual. Los enlaces de notificaciones quedan limitados al origen de la aplicación.
- La prueba local de notificación y el permiso del navegador no se anuncian como recordatorios remotos entregados. Una suscripción Push necesita configuración VAPID y un backend que registre y envíe mensajes.
- Workbox se declara como dependencia directa de desarrollo para los módulos importados por el nuevo SW. Vercel conserva el callback SPA `/auth/callback`; los archivos de hosting son configuración preparada, sin publicación realizada.

## Revisión contra la imagen de la rúbrica

| Criterio | Peso | Evidencia de código recibida/unificada | Pendiente para sustentar la entrega |
|---|---|---|---|
| 1.1 Entorno, fundamentos y requisitos PWA | 15% | React/TypeScript/Vite, lockfile, guías de ejecución, separación de demo e identidad | Evidencias del entorno y explicación de HTTPS, instalación, offline y ventajas; no basta con commits |
| 2.1 App Shell, manifest y renderizado | 15% | HTML inicial, SPA CSR con rutas diferidas, manifest con iconos any/maskable y shortcuts | Instalación real en dispositivos y medición de carga; documentar la elección CSR frente a SSR |
| 2.2 Almacenamiento, REST y sincronización | 20% | REST con validación de contratos, borradores por cuenta/pestaña, utilidades IndexedDB y evento `sync` | Cola autenticada durable sin tokens, caducidad/retención, estados pending/synced/conflict/failed, concurrencia, logout, reintentos e interrupciones; no se declara sincronización automática terminada |
| 2.3 SW, notificaciones y APIs de dispositivo | 30% | Precache, Cache First y Stale While Revalidate públicos, receptor Push/clic, notificación local, cámara, ubicación y Wake Lock | Suscripción registrada y entrega Push desde backend, decisiones D-05/D-10, permisos/denegación en dispositivos reales; Wear OS sigue siendo demo |
| 2.4 Lighthouse, pruebas y publicación | 20% | Build y pruebas existentes; configuraciones Vercel/Netlify/Firebase | Hosting HTTPS real, callback/CORS/Keycloak del entorno, auditorías Lighthouse exportadas con fecha/URL y resultados, correcciones y evidencias de instalación/actualización |

No se deduce el puntaje Lighthouse ni una calificación a partir del build. La nueva rama `feature/pwa-pendientes-rubrica` debe salir de `develop` después de integrar esta conciliación. El alcance de esa actividad es resolver los pendientes anteriores en unidades revisables, empezando por RN-P14/15/16 y las decisiones D-05/D-10.

También debe conciliarse el acceso a la demostración: la rama funcional ya protegía `MainLayout` exigiendo sesión, mientras pruebas históricas y documentación esperan abrir las rutas internas sin sesión. La integración no crea una cuenta simulada para resolver esa discrepancia. Hay que definir una entrada explícita de demo separada del acceso a datos de cuenta y actualizar las pruebas visuales/de recorridos que todavía buscan formularios de contraseña en React.

## Validación

| Comprobación | Resultado |
|---|---|
| `npm.cmd run lint` en `apps/web` | Sin errores ni advertencias ESLint |
| `npm.cmd test` en `apps/web` | 95 pruebas aprobadas, 11 archivos; incluye rechazo de credenciales en cola y fallo explícito sin IndexedDB |
| `npm.cmd run build` en `apps/web` | Compilación TypeScript, contratos y build PWA aprobados; aviso de deprecación `inlineDynamicImports` del plugin |
| `npx.cmd playwright test tests/e2e/pwa.spec.ts --timeout=30000` | 3 aprobadas: manifest/offline/exclusiones, primera visita sin red y actualización real entre dos ventanas |
| `npm.cmd run test:e2e:connected` | 3 aprobadas con protocolo y REST interceptados |
| `npm.cmd run test:e2e:dev` | 2 aprobadas: entrada heredada y retirada del SW antiguo |
| `npm.cmd test` en `services/api` | 38 aprobadas, incluidas persistencia PostgreSQL 18.6, propiedad, idempotencia y concurrencia; avisos existentes sobre tipo de módulo de tests JS |
| `git diff --cached --check` | Sin errores de espacios al cerrar la integración |
| `npm.cmd audit --omit=dev --json --prefix apps/web` | 0 vulnerabilidades en dependencias de producción; la instalación informa 7 en herramientas de desarrollo, sin aplicar actualizaciones automáticas |

La suite general `npm.cmd run test:e2e` se inició e interrumpió al detectar esperas en recorridos históricos incompatibles con la sesión única. No se declara aprobada ni se cuenta como cobertura; se sustituyó para esta integración por las suites focalizadas indicadas. La prueba de actualización usa el formulario público de contacto, sin enviarlo, y se corrigió su servidor fixture para servir la raíz en Windows. No se acredita instalación manual, entrega Push, Lighthouse ni despliegue público. Los tests de protocolo interceptado no acreditan una sesión contra servicios desplegados.
