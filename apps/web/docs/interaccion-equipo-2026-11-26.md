# Interacción y vista de equipo · 26/11/2026

## Cambios

- La cabecera fija tiene un velo con desenfoque y degradado que cubre el espacio superior al hacer scroll. El límite del menú se calcula a partir de la altura real de la cabecera. Móvil oculta controles secundarios que provocaban desbordamiento; el cierre de sesión sigue en el menú.
- El menú conserva scroll con rueda, tacto y teclado, pero oculta las barras nativas, también al contraerlo.
- El detalle de la gráfica reserva espacio antes de mostrar datos. Pasar de un punto a otro no modifica el alto del contenedor. Las curvas se dibujan una vez al entrar; las áreas aparecen gradualmente. Puntos accesibles con teclado, gradientes únicos por instancia y valores vacíos sin fixtures de sustitución.
- Entrada con diálogo de carga: Quantify se presenta durante la consulta y confirma al terminar. Google muestra ambas marcas y las reúne antes de navegar. La ruta OIDC tiene su transición y coordina un solo intercambio incluso con StrictMode. Movimiento reducido desactiva las animaciones.
- Dashboard con seis indicadores: hábitos activos, metas completadas/programadas hoy, días de la semana con registros positivos, progreso de metas de hoy, minutos registrados y nivel. El resumen diario filtra fecha inicial y día programado; no usa el último check-in anterior como avance de hoy. No promete métricas históricas por versión a partir del estado actual.

## Entrada real y límites

La sincronización requiere que `/me` y `/habits` respondan correctamente. Ya no sustituye un error por perfil inventado ni siembra hábitos automáticamente en cuentas nuevas. Las cuentas vacías permanecen vacías. El cliente rechaza tokens del respaldo heredado `qc_local_fallback`; los datos de sesión persistidos no sustituyen una sesión autenticada. Los tokens se conservan en memoria: al recargar hay que reconectar mediante Keycloak. No se guardan contraseñas ni tokens en almacenamiento persistente del navegador.

**Acceso del equipo con Keycloak** usa el flujo Code+PKCE existente y la ruta `/auth/callback`. La sesión válida permite consultar `/administracion`, donde la API exige perfil activo y rol `admin`. Se muestran únicamente conteos de perfiles registrados/habilitados, hora de consulta y accesos al monitor/instalación; no se listan personas, hábitos ni biometría. «Perfiles habilitados» no equivale a usuarios conectados: estos últimos se miden en Grafana en ventana de 5 min.

Los formularios directos de login/registro provienen del merge anterior. Su backend contiene respaldos locales y una vía de contraseña distinta del flujo OIDC acordado; esta revisión no los certifica como autenticación de producto. La prueba de registro OTP usa respuestas interceptadas sin enviar correo. Para cuentas del equipo se verificó el acceso OIDC real; no utilizar respaldos locales para aparentar sesiones válidas.

**Google federado · actualización local:** el botón usa `startOidcFlow("google", { useGoogleIdpHint: true })` con Code+PKCE S256. Se retiraron el cliente Google público hardcodeado, el intercambio implícito por popup/hash, el listener de tokens y el selector de cuentas de ejemplo. El callback conserva la transición de ambas marcas y sincroniza con la API después de recibir tokens de Keycloak. Para una cuenta nueva, consulta `/me` y, únicamente ante `403 PROFILE_NOT_ACTIVE`, llama a la autoprovisión existente `POST /me` con zona e idempotencia; un perfil suspendido sigue rechazado por el servidor.

Las credenciales OAuth proporcionadas por el responsable se aplicaron mediante `node scripts/configure-mobile-identity.mjs --apply-local`; el proveedor `google` está habilitado en el realm local y el rol predeterminado `user` verificado. El secreto está únicamente en el `.env.local` privado y Keycloak, sin incluirse en el frontend ni en el export. Google Cloud usa el retorno exacto `http://localhost:8180/realms/quantify/broker/google/endpoint`. Se habilitó `CORE_REVIEW_WRITES_ENABLED=1` en el laboratorio local para aprovisionar perfiles mediante el contrato existente; esto también activa las escrituras de revisión del mismo entorno.

Verificación real desde Chrome limpio: el botón llegó a `accounts.google.com`, mostró «Ir a Quantify» y no mostró error de cliente/redirección. Completar el consentimiento y comprobar la validez del secreto en el intercambio final requiere que la persona usuaria inicie sesión con su cuenta. Las pruebas interceptadas cubren la redirección con PKCE y un callback de Google con una sola petición de token y autoprovisión de perfil; no sustituyen ese último acceso real.

El 06/12/2026 el responsable confirmó en su navegador que el acceso de Google funcionó. Es una confirmación manual del usuario; la comprobación automatizada del agente mantiene el alcance indicado arriba.

## Cuentas locales del equipo

Desde la raíz y con Keycloak/PostgreSQL iniciados:

```powershell
node scripts/seed-team-admins.mjs
```

El seed solo opera en `http://localhost:8180`, realm `quantify` y base Compose local. Crea `quantify-admin-01`, `quantify-admin-02`, `quantify-admin-03`, `quantify-admin-04` con contraseñas aleatorias y rol de aplicación `admin`. Sus claves quedan en `infrastructure/keycloak/private/team-admins.json`, excluido de Git. Un segundo arranque conserva cuentas y claves. Una colisión con una cuenta no administrada por este seed detiene el proceso. No concede `realm-admin`, no toca datos privados y no reactiva perfiles suspendidos.

Por solicitud del responsable se recuperó el operador Keycloak local mediante el [procedimiento oficial](https://www.keycloak.org/server/bootstrap-admin-recovery): parada del servidor, operador temporal de recuperación, restablecimiento y comprobación de la clave original, eliminación del operador temporal. La clave vigente del operador está en `infrastructure/docker/.env.local`; no se incluye en documentación, comandos ni capturas. Se conservaron volúmenes y cuentas existentes.

## Comprobaciones

```powershell
npm.cmd test --prefix apps/web
npm.cmd run build --prefix apps/web
npm.cmd run lint --prefix apps/web
npm.cmd run test:e2e --prefix apps/web -- tests/e2e/entry-refinements.spec.ts
npm.cmd test --prefix services/api
node scripts/check-docs.mjs
git diff --check
```

E2E focalizado: login confirmado, rechazo de perfil, registro OTP interceptado, combinación de marcas Google, movimiento reducido, vista móvil, scroll difuminado, menú contraído sin barras y posición estable de gráfica durante hover. La suite API verifica 401 sin token, 403 sin rol y respuesta agregada sin datos personales para admin. Las cuatro cuentas seed se comprobaron en Chrome con Code+PKCE real y lectura de `/admin/overview` desde la vista de equipo. Las capturas de pruebas se guardan como artefactos locales; no contienen contraseñas.

Resultado local: 94 pruebas frontend, 41 pruebas API y 5 E2E focalizados correctos; build, lint y validación documental correctos. Web y API reconstruidas en Docker, API con `status: ok`. Se verificó también que recargar requiere reconectar y que una segunda ejecución del seed no cambia las contraseñas. El build conserva la advertencia existente del bundle mayor de 500 kB.
