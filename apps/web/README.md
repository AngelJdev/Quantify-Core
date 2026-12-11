# Frontend de Quantify Core V2

**Continuidad PWA · 11/12/2026:** entrada explícita `/demo` con rótulo de datos de ejemplo, independiente de la sesión Keycloak. En una cuenta, el formulario permite optar por conservar solo el avance si falla la red: IndexedDB mantiene el comando absoluto y su clave; se reenvía con la misma sesión al reconectar, sin tokens persistidos. Conflictos, fallos, caducidad y confirmaciones aparecen en la cola local; la evidencia sigue en el borrador de la pestaña. Los límites de 24 h/50 registros pertenecen a la prueba técnica [ADR-0011](../../docs/arquitectura/adr/0011-cola-checkins-pwa-prototipo.md). La configuración de cuenta admite HTTPS público para [Vercel](../../docs/despliegue/vercel-pwa.md). La auditoría local y los resultados nuevos se registran en [el avance](docs/continuidad-pwa-2026-12-11.md); los cortes siguientes son históricos.

**Unificación PWA · 11/12/2026:** se concilia `feature/pwa-completa-v2` (`a858408`, Jesús Alejandro Artiaga Morales) con `fix/web-consistencia-funcional` (`142128c`). Se incorporan manifest ampliado, shell inicial, SW personalizado con `injectManifest`, diagnóstico de cachés, cámara, ubicación del navegador, Wake Lock, compartir y notificaciones locales. Se conservan la sesión OIDC única, los contratos validados y los borradores/idempotencia de la rama funcional. La cola autenticada del aporte recibido queda sin conectar: no se persisten tokens ni se reenvían escrituras desde el SW. Push de servidor, despliegue HTTPS y auditoría Lighthouse siguen pendientes. [Revisión, conciliación y pendientes de la rúbrica](docs/integracion-pwa-2026-12-11.md).

**Apariencia y movimiento · 20/11/2026:** el botón **Apariencia** de la cabecera y **Perfil → Apariencia** permiten activar Liquid Glass, ajustar su intensidad y reducir movimiento. El material predeterminado es sólido. Solo estas preferencias visuales se guardan localmente; los fixtures siguen en memoria. La reducción de movimiento/transparencia del sistema tiene prioridad. [Entrega, revisión y capturas](docs/apariencia-2026-11-20.md) · [Reglas visuales](../../docs/diseno/materiales-movimiento.md).

**Fase actual · 18/11/2026: frontend según el prototipo en islas.** Bienvenida, login, registro, recuperación, información pública y dashboard siguen la [base visual vigente](../../docs/GUI/BASE-IMPLEMENTACION.md), la composición de entrada y la navegación de cuatro destinos. Cabecera independiente, rail de 208/72 px y píldora móvil flotante. La integración del 26/11 conserva la composición en islas y conecta los formularios de acceso, hábitos, avances, historial, logros y perfil incorporados en `develop`. La demostración sigue disponible por separado.

**Revisión visual:** http://localhost:5173/ para edición o http://localhost:4173/ para el build instalable. [Entrega de islas: rutas, archivos y comprobaciones](docs/frontend-islas-2026-11-18.md).

**Revisión de diseño PWA · 26/11/2026:** `src/app/presentation.css` establece una jerarquía más marcada en las pantallas públicas e internas: bienvenida editorial de dos columnas en escritorio, cabeceras internas como paneles destacados y adaptación apilada en móvil. El halo del indicador principal queda detrás del contenido para no ocultar texto. No cambia navegación, datos ni operaciones. Conserva Inter local, roles de `packages/design-tokens/themes.css` e iconos vectoriales de `src/shared/ui/Icon.tsx`; no añade fuentes, librerías, iconos ni colores de identidad. Las animaciones ambientales usan las preferencias existentes y movimiento reducido las desactiva.

La bienvenida incorpora una [evolución visual inspirada en V1](../../docs/diseno/bienvenida-web.md): fondo con luz suave, vista de rutina en capas, indicadores ilustrativos y tres islas con contenido visual propio. Conserva la distribución acordada, los tokens V2 y el alcance de demostración.

Para revisar la PWA instalable sin depender de API o Keycloak, desde `apps/web`: **`npm.cmd run pwa:preview`** y abrir **http://localhost:4173/instalar**. Compila y sirve el frontend localmente; no publica nada. `npm.cmd run dev` sigue en 5173 para edición y conserva el SW desactivado/retirada de versiones antiguas.

[Entrega frontend del 18/11: archivos, comprobaciones y límites](docs/frontend-pwa-2026-11-18.md).

**Integración local (17/11/2026):** [primer recorrido conectado](docs/integracion-lectura.md): Keycloak → perfil propio → hábitos paginados en `/conexion`, solo lectura y separado de las pantallas de demo. La topología del prototipo es SPA pública Code+PKCE según [ADR-0007](../../docs/arquitectura/adr/0007-base-tecnica-prototipo.md). No hay sesión Flutter ni despliegue público.

**Integración funcional PWA · rama `fix/web-consistencia-funcional`:** identidad única con Keycloak OIDC Code + PKCE S256 (tokens solo en memoria), un cliente autenticado común con AJV 2020, y carga diferida de rutas. En sesión autenticada, hábitos, check-ins, métricas, perfil extendido/evidencias, consentimiento, recordatorios, avisos y derechos de datos usan la API. El asistente requiere consentimiento y solo crea un hábito después de revisar y confirmar el borrador. Sin sesión, las vistas de demostración siguen usando fixtures locales y no simulan una escritura confirmada.

La PWA conserva un shell público offline, pero las operaciones de cuenta necesitan conexión. Los formularios de hábitos, check-ins y sugerencias conservan borradores en `sessionStorage` por cuenta y pestaña (sin tokens); no hay cola de escrituras ni sincronización offline automática. El emparejamiento de dispositivos y algunas preferencias visuales siguen siendo locales/de demostración.

[Validación del 17/11: archivos cambiados, comandos, resultados y pendientes](docs/validacion-integracion-2026-11-17.md).

**Estado técnico:** aplicación React modular con Keycloak OIDC (`Code + PKCE S256`) y API NestJS (`/api/v1`), además de modo demostración explícito. La PWA ofrece instalación y shell estático offline; identidad y datos personales requieren red.


## Ejecutar y verificar

### Desarrollo con Docker

Desde la raíz del repositorio, con Docker Desktop iniciado y la configuración local base preparada:

```powershell
node scripts/dev-base.mjs web-docker
node scripts/dev-base.mjs status
```

Abrir **http://localhost:5173/**. `web-docker` construye la imagen e inicia solo `web`; se puede usar junto al entorno API/monitoreo ya iniciado. Detener antes cualquier Vite del host que ocupe 5173. Node y las dependencias web se ejecutan en el contenedor como usuario sin privilegios. Los fuentes y recursos canónicos se montan en solo lectura; las dependencias Linux quedan en la imagen, separadas de `node_modules` de Windows. Polling de 500 ms permite detectar cambios al guardar en Windows/OneDrive. Después de cambiar `package.json` o el lockfile, repetir `web-docker` para reconstruir.

Compose proporciona exclusivamente las cuatro variables públicas de API/Keycloak de la topología local; no monta los `.env.local`. Las solicitudes parten del navegador hacia `localhost:3000` y `localhost:8180`, conservando callback y CORS de 5173. `/conexion` sigue requiriendo servicios activos y cuenta/perfil habilitados. Para modificar esos valores en esta modalidad, editar `environment` de `web` y repetir `web-docker`.

```powershell
node scripts/dev-base.mjs web-stop
```

Esta modalidad ejecuta Vite de desarrollo. Para revisar el frontend compilado/PWA en Docker, ejecutar desde la raíz `node scripts/dev-base.mjs web-static`: detiene la alternativa de desarrollo y sirve el build con Nginx en el mismo puerto 5173. `web-docker` permite volver a Vite; `web-stop` detiene ambas alternativas. El build estático no monta fuentes y debe reconstruirse después de cambios. Las variables públicas OIDC/API se fijan con argumentos de build de `web.Dockerfile`; no se leen secretos ni `.env.local`. Las operaciones conectadas requieren API; no habilita sincronización offline. [Arranque completo, instalación, acceso real y capturas](../../README.md#instalación-y-ejecución).

Node.js 24.x (validado con 24.14.1) y npm 11.x (validado con 11.11.0). Desde `apps/web`:

```powershell
npm ci
npm run dev
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
npm run test:e2e:connected
npm run test:e2e:dev
```

`test:e2e` inicia preview en `127.0.0.1:4180`, usa Google Chrome instalado y lo cierra al terminar. Requiere build previo; `QC_CHROME` permite indicar otra ruta del ejecutable. `test:e2e:connected` inicia Vite en `localhost:5173` con OIDC/API interceptados, sin cuentas ni BD reales. La demo y PWA no necesitan `.env`; la conexión real requiere los valores públicos y servicios descritos en la [guía](docs/integracion-lectura.md). No hay credenciales predeterminadas. En PowerShell con scripts restringidos usar `npm.cmd`.

`test:e2e:dev` reproduce la carga de HTML anterior y la recuperación de un worker heredado en puertos temporales. Si una visita anterior dejó el frontend en blanco, el servidor de desarrollo redirige la antigua ruta de entrada y retira el SW al comprobar su actualización; no borra almacenamiento de cuenta. [Alcance y recuperación](docs/pwa-referencia.md).

Versiones fijadas: React/DOM 19.3.1, React Router DOM 7.18.5, Vite 8.3.6, TypeScript 5.9.3, Vitest 5.1.0 y ESLint 9.39.5. Un único `package.json`, `package-lock.json`, entrypoint `src/app/main.tsx` y BrowserRouter. [Decisión, alternativas, excepción de seguridad y límites](../../docs/arquitectura/adr/0005-consolidacion-frontend.md).

## Estructura implementada

```text
src/
  app/                    # Composición, router, providers y layout responsive
  features/
    habits/               # Modelo de presentación, formulario, lista, detalle
    checkins/             # Edición de valor absoluto de ejemplo
    dashboard/            # Rutina y resumen ilustrativo
    history/ analytics/   # Historial local y métricas de muestra
    identity/ profile/    # Entrada de acceso, estados de sesión y preferencias
    notices/ suggestions/ # Avisos y vacíos de referencia
  shared/
    api/                  # Puertos HTTP autenticados, AJV 2020, borradores de formularios
    fixtures/             # Datos sintéticos, fecha, métricas y perfil de ejemplo
    ui/                   # Brand, Icon y estados reutilizados
tests/                    # Reducer, formularios, navegación y Chrome/axe
scripts/                  # Generación/check de tipos canónicos
qa/                       # Resultados y capturas verificadas
```

El contexto de `app/DemoProvider.tsx` conserva fixtures para la demo y sincroniza datos de cuenta con la API cuando hay sesión. `shared/api/client.ts` es una fachada sobre `ports.ts`; las respuestas se validan en runtime con AJV 2020 contra `packages/contracts/openapi.json`. `features/habits/data/model.ts` adapta recursos a `HabitView` con alias como `target`; ese alias no se envía a la API. Los tipos de `shared/api/schema.ts` se generan desde el contrato con `contracts:generate` y se verifican con `contracts:check`.

## Pantallas y navegación

| Ruta | Alcance disponible |
|---|---|
| `/` | Bienvenida y entrada explícita a la demostración |
| `/instalar` | Estado local de instalación, conexión, apertura offline e instrucciones por navegador |
| `/hoy` | Dashboard, agenda y métricas de fixtures |
| `/habitos` | Búsqueda, filtros activo/pausado/archivado y vacío |
| `/nuevo` | Formulario validado con días, meta, unidad, momento e intención; preview modal |
| `/detalle/:habitId` | Detalle, pausa/reanudación y confirmación de archivo local |
| `/editar/:habitId` | Conserva programación e intención al navegar y editar |
| `/check-ins/:habitId?` | Valor absoluto por fecha de negocio mediante API en sesión; borrador local por pestaña, clave idempotente y recarga/reintento explícito ante conflicto. Demo sin sesión permanece en memoria |
| `/historial` | Historial conectado a los check-ins sincronizados en sesión; fixtures en demo |
| `/analisis` | Métricas cargadas de API en sesión; ejemplos ilustrativos en demo |
| `/sugerencias` | Asistente API sujeto a consentimiento; borrador editable, cancelar no guarda y confirmar crea con idempotencia. Alternativa manual disponible |
| `/avisos` | Configuración de recordatorios y lectura de avisos mediante API en sesión |
| `/ajustes?seccion=Privacidad` | Consentimientos versionados, exportación y solicitud trazable de eliminación mediante API |
| `/ajustes` (perfil/dispositivos) | Perfil y evidencia según conexión; emparejamiento Wear OS todavía es demostración |
| `/login`, `/auth` | Login Keycloak OIDC; no hay formularios de contraseña en Quantify |
| `/registro`, `/register` | Redirección de alta a Keycloak |
| `/recuperar` | Acción de recuperación de credenciales en Keycloak |
| `/conoce`, `/equipo` | Información pública sin navegación de sesión |
| `/dashboard` | Alias de `/hoy`, con cuatro indicadores y paneles en islas |
| `/conexion` | Sesión Keycloak, perfil propio, hábitos paginados y estados reales de carga/vacío/error |
| `/auth/callback` | Procesa Code+PKCE y elimina parámetros antes del router; necesita red |
| `/sesion/pendiente`, `/sesion/sin-sesion`, `/sesion/vencida`, `/sesion/error` | Estados de interfaz, sin afirmar una sesión real |
| Otras rutas o hábito inexistente | Mensaje seguro con retorno útil |

El hosting deberá servir `index.html` para rutas de aplicación, incluidos los enlaces profundos y `/auth/callback`; no se ha configurado ni publicado un hosting. No registrar un redirect URI con fragmento. Las seis vistas de autenticación de [GUI](../../docs/GUI/prototipos/movil/autenticacion/README.md) son referencia del proveedor: login, registro, verificar correo, recuperar, nueva contraseña y confirmación. React muestra campos de acceso/registro desactivados para revisión visual; no implementa un sistema de contraseñas. La sesión real conserva su recorrido independiente en `/conexion`.

## Diseño, fixtures y límites

Se recuperaron selectivamente Brand, Icon, layout, navegación, fuente Inter, estilos, formulario/preview, búsqueda, vacíos y elementos de hábitos/métricas del prototipo. Se usa la organización `app/features/shared` del scaffold; no se copiaron sus hooks de falsa sesión/idempotencia ni los dos `App.tsx`. La paleta y los tokens canónicos permanecen en `packages/design-tokens/`.

Inter se importa desde la fuente canónica, sin otro `.woff2` mantenido en `public`. El build incluye su licencia SIL OFL en `dist/inter-license.txt`. La fotografía y las marcas reutilizan los recursos existentes. No se añaden descargas de Google Fonts.

En modo demostración, hábitos y check-ins siguen siendo locales y no acreditan persistencia del servidor. En sesión, las operaciones de hábito y progreso usan revisiones e idempotencia de API; los conflictos no se sustituyen por estado local. Pausar/archivar conserva el historial. Cambiar la zona del perfil no reclasifica fechas anteriores. La fecha de los fixtures es fija y está rotulada como ejemplo.

PWA registra un SW en el build, con actualización confirmada y precache exclusivamente público. Después de una visita con red abre el shell offline; no cachea API, identidad ni datos privados. Los avances de check-in pueden conservarse en una cola local (IndexedDB) y reenviarse desde una ventana con sesión al recuperar la red; no hay sincronización con la aplicación cerrada ([detalle](docs/pwa-referencia.md#9-cola-offline-y-background-sync)). Los borradores de formularios se guardan en `sessionStorage` por identidad y pestaña, sin tokens; cerrar la pestaña los elimina. Los fixtures de demostración siguen siendo volátiles. Ver [alcance, exclusiones y pruebas](docs/pwa-referencia.md).

[Evidencia histórica de validación](qa/README.md). Las ejecuciones nuevas guardan capturas en `test-results/frontend-evidence`, sin sobrescribir esa evidencia. La revisión automatizada de accesibilidad no equivale a conformidad WCAG global. La prueba del cliente con cuentas y servicios reales, la escritura, políticas offline y métricas conectadas siguen pendientes; ver [validación y límites del flujo](docs/integracion-lectura.md#validación-y-límites).


## Diagnóstico HTTP opcional (QUANCORE-42)

`src/shared/api/health.ts` expone `checkApiHealth()` como diagnóstico explícito e independiente del recorrido conectado. La aplicación no lo invoca al importar ni al navegar. Requiere `VITE_API_BASE_URL` y `VITE_API_HEALTH_PATH`: si falta cualquiera devuelve `unconfigured` sin solicitudes. Ambas son públicas y se incorporan al build. La base admite HTTP(S) o ruta absoluta del mismo origen, sin credenciales, query ni fragmento; la ruta admite segmentos alfanuméricos, guion y guion bajo separados por `/`, sin barra inicial, `..`, escapes ni URL externa. `.env.example` las deja vacías; pueden definirse en `.env.local` y reiniciar Vite.

Con base y ruta confirmadas, el diagnóstico hace un único `GET <base>/<ruta>`, sin cookies ni autorización, sin cache, sin seguir redirecciones y con timeout de cinco segundos. Devuelve `available` únicamente para una respuesta HTTP exitosa con JSON `status: "ok"`; normaliza errores de configuración, HTTP, respuesta, red y timeout sin mostrar el cuerpo ni detalles internos. Ese resultado solo acredita la comprobación seleccionada, no una sesión ni todas las dependencias. El consumidor puede mostrar carga mientras espera la promesa. Un HTML de fallback de la SPA no se acepta como API disponible.

Para invocarlo manualmente en la consola de Chrome durante `npm run dev`:

```javascript
const { checkApiHealth } = await import('/src/shared/api/health.ts');
await checkApiHealth();
```

No hay ruta predeterminada: para el núcleo existente seleccionar `health/ready` o `health/live`. No usar el alias legado `health`. Las pruebas de `tests/health.test.ts` usan respuestas controladas de timeout, red, HTTP y HTML inesperado; no acreditan una API desplegada ni autenticación. La composición vigente se describe en [ADR-0007](../../docs/arquitectura/adr/0007-base-tecnica-prototipo.md).

## Pendientes de producto y despliegue

- Validar login, flujos OIDC, permisos y escrituras con servicios/cuentas de entorno; el `test:e2e:connected` interceptado no certifica una instalación real.
- Resolver decisiones D-02/D-07 y políticas de retención/proveedor del asistente. La UI presenta abstención del servidor y no sustituye la definición funcional pendiente.
- Acordar política de outbox, vigencia de comandos, reintentos y reconciliación antes de permitir escrituras offline. Por ahora solo se preservan borradores en la pestaña; no se envían automáticamente.
- Completar la integración de dispositivos Wear OS y confirmar la experiencia de accesibilidad en dispositivos reales.
- El navegador nunca se conecta directamente a PostgreSQL ni al servicio de analítica; permisos y propiedad permanecen en la API.

[Aplicaciones](../README.md) · [Contratos](../../packages/contracts/README.md) · [Recorridos](../../docs/diseno/recorridos.md) · [Decisiones pendientes](../../docs/arquitectura/decisiones-pendientes.md)
