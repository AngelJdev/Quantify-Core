/* Genera documentos de entrega desde contenido revisado y fuentes locales.
 * Requiere las dependencias existentes de apps/web y Google Chrome instalado.
 * Ejecutar desde la raíz: node tools/docs/generate-padlet.cjs
 */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('../../apps/web/node_modules/playwright');
const root = path.resolve(__dirname, '../..');
const out = path.join(root, 'output/pdf');
const preview = path.join(root, 'tmp/pdfs/padlet');
const revision = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const tokens = JSON.parse(fs.readFileSync(path.join(root, 'packages/design-tokens/preview.json'), 'utf8'));
const esc = s => String(s).replace(/[&<>\"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const p = s => `<p>${esc(s)}</p>`;
const h = s => `<h3>${esc(s)}</h3>`;
const list = items => `<ul>${items.map(s => `<li>${esc(s)}</li>`).join('')}</ul>`;
const code = s => `<pre>${esc(s)}</pre>`;
const table = (headers, rows) => `<table><thead><tr>${headers.map(s=>`<th>${esc(s)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(s=>`<td>${esc(s)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const refs = files => h('Fuentes canónicas') + list(files.map(f => f));
const docs = [
  {name:'Documentacion_API_NestJS', title:'Documentación técnica de la API', subtitle:'Node.js · TypeScript · NestJS', status:'Núcleo local; aceptación y despliegue productivo pendientes', pages:[
    ['Alcance y arquitectura',
      p('La API de negocio de Quantify Core V2 centraliza perfiles, hábitos personales, avances diarios y métricas. NestJS organiza el servicio; PostgreSQL conserva las transacciones y Keycloak concentra identidad. FastAPI pertenece a la analítica prevista: no sustituye esta API ni se acredita aquí como servicio integrado.')+
      h('Organización comprobada')+list(['services/api/src/main.ts: arranque del servicio y prefijo /api/v1.', 'src/module.ts: composición de Platform, Profiles, Habits, CheckIns, Metrics y Workspace.', 'src/platform: configuración, autorización, salud, escrituras y señales operativas.', 'services/api/db: migraciones y aprovisionamiento explícito de perfiles.', 'packages/contracts/openapi.json: fuente REST canónica; conserva su estado de borrador.'])+
      h('Selección de rutas del núcleo')+table(['Método y ruta bajo /api/v1','Responsabilidad'],[
        ['GET /health/live · /health/ready','Disponibilidad del proceso y preparación SQL; no certifica todos los servicios.'],
        ['GET /me · POST /me','Perfil propio y alta idempotente del perfil de negocio.'],
        ['GET /habits · GET /habits/:id','Consulta personal, paginación y revisión del recurso.'],
        ['POST /habits · PATCH /habits/:id','Alta y modificación con control de idempotencia/concurrencia.'],
        ['GET y POST /habits/:id/check-ins','Historial confirmado y valor diario absoluto.'],
        ['GET /habits/:id/metrics','Rachas y oportunidades cerradas de una ventana.'],
        ['GET /me/dashboard/{progress,calendar,trends}','Proyecciones personales del dashboard.']])+
      p('Esta selección no sustituye el inventario OpenAPI ni documenta como implementadas todas las capacidades futuras. El host telemetry es una simulación sintética independiente y opt-in.')],
    ['Instalación y configuración',
      p('Para el entorno completo, seguir docs/Installation/README.md. La guía fija PostgreSQL 18.6 y Keycloak 26.8.1 en Compose. Para trabajar fuera de Docker se requiere Node 24.x, npm 11.x y una base dedicada; los lockfiles fijan las dependencias.')+
      h('Compilación local (desde services/api)')+code('npm ci\nnpm run build\n# Preparar .env.local desde el ejemplo, con valores privados.\nnode --env-file=.env.local db/migrate.cjs\nnode --env-file=.env.local build/src/main.js')+
      p('El arranque no crea tablas ni carga fixtures automáticamente. Para una base nueva con separación de roles, seguir el procedimiento de migración de la guía; no ejecutar pruebas o migraciones iniciales sobre una base compartida.')+
      table(['Configuración','Uso y restricción'],[
        ['DATABASE_URL','Solo servidor. Conexión PostgreSQL; nunca exponer en cliente o logs.'],
        ['KEYCLOAK_ISSUER / KEYCLOAK_AUDIENCE','Emisor exacto y audiencia quantify-api. En Compose local el acceso del navegador usa localhost:8180.'],
        ['CORS_ALLOWED_ORIGINS','Orígenes explícitos; CORS no concede permisos.'],
        ['CORE_REVIEW_WRITES_ENABLED','Desactivado por defecto; opt-in de revisión con datos de prueba.'],
        ['HOST / PORT','Dirección de escucha; referencia local 127.0.0.1:3000.'],
        ['OBSERVABILITY_ENABLED','Activa señales operativas opt-in en puerto separado; revisar runbook.']])+
      h('Identidad y persistencia')+p('La API verifica JWT de Keycloak y resuelve el perfil activo. Un subject existente puede aprovisionarse con db/provision-profile.cjs después de configurar PROFILE_SUBJECT y PROFILE_TIME_ZONE privadamente; no crea una cuenta del IdP. No publicar credenciales de ejemplo ni material de sesión.')],
    ['Reglas, pruebas y operación',
      list(['Propiedad: cada persona accede únicamente a sus recursos; el rol administrador no concede acceso general a hábitos privados.', 'Idempotencia: conservar Idempotency-Key en el reintento de una misma intención. El check-in envía el valor acumulado absoluto, no un incremento.', 'Concurrencia: PATCH usa If-Match fuerte; las correcciones de avances respetan la versión conocida y el motivo auditable del contrato.', 'Tiempo: validar fecha de negocio y zona IANA del hábito; cambiar la zona del perfil no reclasifica el histórico.', 'Pausa y archivo conservan registros. Metas y programación tienen vigencia; no recalcular historia silenciosamente.', 'Errores minimizados application/problem+json. Tokens inválidos: 401; perfil no habilitado: 403; recurso personal ajeno: 404.'])+
      h('Comprobaciones disponibles, no ejecutadas en esta entrega')+code('npm run typecheck\nnpm run validate:openapi\nnpm test')+
      p('Ejecutar desde services/api con dependencias y entorno de pruebas preparados. Esta entrega verifica los documentos generados; no atribuye una nueva ejecución de estas pruebas ni amplía resultados históricos a producción.')+
      h('Evidencia y limitaciones')+p('tests/evidencias/2026-11-16/observabilidad.json registra un ensayo local aprobado de métricas, logs, alertas y recuperación. La integración general, privacidad de producto, retención, carga, respaldo/restauración del destino y aceptación requieren evidencias específicas. IA, Wear OS y despliegue público conservan su estado pendiente.')+
      refs(['services/api/README.md', 'services/api/src/module.ts', 'packages/contracts/README.md y openapi.json', 'docs/requerimientos/reglas-negocio.md', 'docs/Installation/README.md', 'docs/despliegue/runbook-observabilidad.md'])]
  ]},
  {name:'Documentacion_Movil_Flutter', title:'Documentación del prototipo móvil', subtitle:'Flutter · Dart · Android', status:'Prototipo con acceso REST; iOS y publicación pendientes', pages:[
    ['Entradas y capacidades',
      p('El repositorio conserva dos entradas diferentes. lib/main.dart es la demo heredada del colaborador. lib/main_prototype.dart es la entrada V2 con interfaz, sesión Keycloak y modo conectado. Documentar ambas evita presentar registros simulados como información confirmada.')+
      table(['Modo','Comportamiento'],[
        ['Demostración','Sin API_BASE_URL o mediante la entrada explícita de exploración: ejemplos locales separados.'],
        ['Conectado','API_BASE_URL válido y sesión Keycloak: perfil, hábitos, check-ins, historial y métricas por REST.'],
        ['Google federado','kc_idp_hint=google a través de Keycloak; requiere proveedor configurado en el entorno.'],
        ['Flutter Web','Revisión de diseño; no sustituye AppAuth nativo ni la PWA React.']])+
      h('Archivos principales')+list(['lib/main_prototype.dart y lib/prototype/: entrada, pantallas y presentación V2.', 'lib/identity/mobile_session.dart: configuración OIDC, sesión y almacén seguro.', 'lib/api/mobile_api.dart y http_transport*: transporte y operaciones REST.', 'tool/generate_prototype_assets.py: recursos desde tokens, isotipo y fuente canónicos.'])+
      h('Evolución documental')+p('El corte del 23/11/2026 documentaba tokens en memoria. La actualización del 25/11 y la integración del 26/11 lo sustituyen: flutter_secure_storage, renovación de sesión y acceso REST. Las notas históricas no anulan esas actualizaciones; tampoco acreditan por sí mismas todas las pruebas nativas de la versión actual.')],
    ['Preparación y ejecución',
      p('Referencia del README: Flutter 3.47.8 y Dart 3.13.7; pubspec.yaml exige Dart compatible con 3.13.3. Android mínimo 24 por AppAuth. Comprobar SDK, licencias y dispositivo antes de compilar. iOS necesita macOS y validación propia.')+
      h('Demostración local, desde apps/mobile')+code('flutter pub get\nflutter devices\nflutter run -d ID_DEL_DISPOSITIVO --target lib/main_prototype.dart\nflutter build apk --debug --target lib/main_prototype.dart')+
      h('Conexión local Android por USB')+p('Preparar API/SQL/Keycloak según la guía de instalación. Configurar el cliente público quantify-mobile con PKCE y retorno exacto com.quantify.app:/oauth2redirect. La excepción HTTP solo se admite en debug, con bandera USB y emisor loopback exacto.')+
      code('adb reverse tcp:8180 tcp:8180\nadb reverse tcp:3000 tcp:3000\nflutter run -d ID_DEL_DISPOSITIVO --target lib/main_prototype.dart --dart-define=OIDC_ISSUER=http://localhost:8180/realms/quantify --dart-define=OIDC_USB_DEBUG=true --dart-define=API_BASE_URL=http://localhost:3000/api/v1')+
      p('El teléfono y la API deben usar un issuer coherente; seguir apps/mobile/docs/sesion-keycloak.md. Para otra topología, definir HTTPS alcanzable y callbacks exactos. localhost del teléfono no apunta a la PC sin el túnel correspondiente.')+
      h('Artefacto')+p('El APK debug se genera en build/app/outputs/flutter-apk/app-debug.apk. Su generación no equivale a publicación, firma de distribución ni validación de todos los dispositivos. Ningún secreto de Google debe empaquetarse mediante --dart-define.')],
    ['Sesión, datos y validación',
      list(['OIDC Authorization Code + PKCE con navegador del sistema mediante flutter_appauth. La API propia no recibe contraseñas.', 'La sesión actual persiste material mediante flutter_secure_storage y renueva access tokens; Android excluye backups. Validar cada plataforma antes de distribuir.', 'El perfil usa GET /me y alta idempotente mediante POST /me cuando corresponde; los hábitos consumen GET/POST/PATCH del contrato.', 'Pausar o archivar conserva el historial. Registrar avance transmite valor absoluto; correcciones y revisiones pertenecen al servidor.', 'La demostración no debe ocultar un error de red del modo conectado ni confirmar una escritura sin respuesta de la API.', 'Preferencias visuales respetan tokens, alto contraste, reducción de movimiento y fuente Inter. No introducir otra identidad.'])+
      h('Comprobaciones disponibles, no ejecutadas ahora')+code('flutter analyze\nflutter test\npython tool/generate_prototype_assets.py --check')+
      h('Evidencias previas y pendientes')+p('La guía del 23/11 registra análisis sin incidencias, 20 pruebas y cinco escenarios reales de Keycloak/AppAuth en OPPO CPH2239 Android 11. Esa evidencia corresponde al corte inicial: no se reutiliza como certificación de la persistencia/REST posterior. Faltan evidencia nativa de renovación y reanudación completa del corte actual, iOS, HTTPS público, cola offline, recordatorios, IA conectada, Facebook y Apple ID.')+
      refs(['apps/mobile/README.md', 'apps/mobile/docs/sesion-keycloak.md', 'apps/mobile/lib/identity/mobile_session.dart', 'apps/mobile/lib/api/mobile_api.dart', 'docs/arquitectura/adr/0009-sesion-movil-prototipo.md', 'docs/arquitectura/adr/0010-persistencia-renovacion-google-movil.md'])]
  ]},
  {name:'Documentacion_PWA_React', title:'Documentación de la aplicación web', subtitle:'React · TypeScript · Vite · PWA', status:'Aplicación local e instalación PWA; despliegue público pendiente', pages:[
    ['Arquitectura y recorridos',
      p('La web se construye con React, TypeScript y Vite. BrowserRouter gestiona navegación; app/features/shared organiza composición, funciones y recursos. La identidad y el transporte consumen Keycloak y la API NestJS, sin acceso directo a bases de datos.')+
      table(['Recorrido','Alcance'],[
        ['Bienvenida y demo','Entrada explícita a fixtures; cambios de ejemplo en memoria.'],
        ['/conexion','Lectura autenticada de referencia, perfil propio y hábitos paginados.'],
        ['Sesión de trabajo','El README del 26/11 registra integración de formularios, hábitos, avances, historial, logros y perfil. La existencia de UI no acredita respaldo de cada función en el núcleo.'],
        ['/instalar','Estado de instalación, apertura offline e instrucciones por navegador.'],
        ['/auth/callback','Retorno OIDC con red; requiere configuración exacta y fallback de la SPA.']])+
      h('Código y diseño')+list(['src/app: router, providers, shell y preferencias visuales.', 'src/features: hábitos, avances, dashboard, identidad, perfil y vistas complementarias.', 'src/shared/api: tipos derivados del contrato, validación, configuración y transporte.', 'src/shared/fixtures: datos sintéticos explícitos.', 'packages/design-tokens: colores, temas, materiales y movimiento canónicos.'])+
      p('La actualización del 26/11 mantiene composición en islas e Inter local. Las métricas y avisos de la demo son ilustrativos; logros visibles y sugerencias de catálogo no prueban un motor de gamificación ni IA operativa.')],
    ['Instalación y conexión local',
      p('Requisitos del package.json: Node >=24 y <25, npm >=11 y <12. Instalar desde el lockfile. Los comandos siguientes se ejecutan desde apps/web; no publican el sitio.')+
      code('npm ci\nnpm run dev\n# Compilar y servir la PWA para revisar instalación:\nnpm run pwa:preview')+
      table(['Destino local','Propósito'],[
        ['http://localhost:5173/','Vite para desarrollo y topología conectada de referencia.'],
        ['http://localhost:4173/instalar','Build/preview instalable. No equivale a sesión conectada en 5173.'],
        ['http://localhost:3000/api/v1','API de negocio local.'],
        ['http://localhost:8180/realms/quantify','Issuer Keycloak del laboratorio.']])+
      h('Variables públicas del flujo de referencia')+code('VITE_API_BASE_URL=http://localhost:3000/api/v1\nVITE_OIDC_ISSUER=http://localhost:8180/realms/quantify\nVITE_OIDC_CLIENT_ID=quantify-web')+
      p('src/shared/api/config.ts limita ese adaptador a la topología local y al callback http://localhost:5173/auth/callback. Un preview en 4173 no certifica login en ese adaptador. Los valores VITE_* se incorporan al build y no deben contener secretos.')+
      h('Preparación del entorno')+p('Levantar PostgreSQL, Keycloak, migraciones y API con docs/Installation/README.md. Keycloak conserva cuentas y contraseñas. Configurar CORS y redirect URI exactos. El hosting futuro debe devolver index.html para rutas profundas y usar HTTPS con configuración OIDC del destino.')],
    ['PWA, calidad y límites',
      h('Instalación y uso sin red')+p('El build registra un service worker y precachea exclusivamente recursos públicos. Después de una visita con red puede abrir el shell offline. API, identidad, tokens y datos privados quedan fuera del cache; no existe cola de escrituras offline. En desarrollo el worker se desactiva o retira para evitar versiones heredadas.')+
      h('Sesión y propiedad')+p('El adaptador de referencia usa Keycloak Code+PKCE S256 y mantiene tokens fuera de la persistencia del navegador. Los permisos los decide la API. Cambiar de cuenta o cerrar sesión no debe mezclar datos privados; una consulta fallida no se reemplaza con fixtures silenciosamente.')+
      h('Comprobaciones disponibles, no ejecutadas ahora')+code('npm run typecheck\nnpm run lint\nnpm test\nnpm run build\nnpm run test:e2e\nnpm run test:e2e:connected\nnpm run test:e2e:dev')+
      p('test:e2e requiere build previo y Chrome. test:e2e:connected intercepta OIDC/API: no usa cuentas ni BD reales. Los reportes históricos y capturas conservan su fecha; accesibilidad automatizada no equivale a conformidad WCAG completa.')+
      h('Pendientes de aceptación')+p('Validar E2E del corte actual con servicios reales, carga, privacidad, recuperación, accesibilidad manual y operación del destino. Cola offline, IA, Wear OS y publicación productiva siguen fuera de la evidencia acreditada por este PDF.')+
      refs(['apps/web/README.md y package.json', 'apps/web/src/shared/api/config.ts', 'apps/web/src/features/identity/data/session.ts', 'apps/web/docs/pwa-referencia.md', 'apps/web/docs/integracion-lectura.md', 'docs/Installation/README.md'])]
  ]},
  {name:'Acta_Cierre_Proyecto_Para_Revision', title:'Acta de cierre del proyecto', subtitle:'Nexus Core · Quantify Core V2', status:'PARA REVISIÓN Y FIRMA · Sin cierre efectivo declarado', pages:[
    ['Identificación y balance documental',
      table(['Campo','Registro'],[['Proyecto','Quantify Core V2 · equipo Nexus Core'],['Fecha de preparación','07/12/2026, America/Mexico_City'],['Fecha de cierre efectivo','Pendiente de acuerdo y aceptación formal'],['Versión revisada',revision],['Carácter','Acta preparada para revisión; no firmada ni aprobada']])+
      p('Objeto: dejar constancia de los entregables disponibles, las limitaciones conocidas y las condiciones para aceptar o diferir el cierre. Esta acta complementa docs/gestion/acta-cierre.md; no sustituye decisiones institucionales ni declara finalizado el producto.')+
      table(['Paquete','Situación documentada'],[
        ['Gestión y requisitos','Charter, EDT, RACI, presupuesto, requisitos e historias disponibles; aprobación y costos reales deben conciliarse.'],
        ['Diseño','Guía visual, sketches, wireframes, mockups y referencias Figma disponibles.'],
        ['Implementación','Núcleo NestJS, web React y prototipo Flutter con evolución local documentada.'],
        ['Calidad y monitoreo','Plan, casos y resultados fechados; observabilidad local del 16/11. No certifican todo el producto actual.'],
        ['Documentación de entrega','Tres manuales PDF y nota de monitoreo preparados en esta actividad.'],
        ['Exclusiones','Videojuego independiente; sin integración Unity en V2. IA, Wear OS y otras capacidades diferidas mantienen su alcance.']])+
      p('Los archivos disponibles acreditan una entrega documental y de prototipo local, condicionada a revisión; no equivalen a aceptación de producción. La firma deberá precisar exactamente qué paquete se recibe.')],
    ['Condiciones y transferencia',
      table(['Condición de cierre','Evidencia o acuerdo requerido'],[
        ['Alcance aceptado','Requisitos y criterios revisados; lista explícita de entregado, diferido y excluido.'],
        ['Demostración','Fecha real, participantes, ambiente, revisión ejecutada y recorrido observado.'],
        ['Pruebas integradas','Informe actualizado con aprobadas, fallidas, bloqueadas e incidencias del alcance aceptado.'],
        ['Riesgos e incidencias','Severidad, responsable confirmado, verificación o aceptación explícita del riesgo.'],
        ['Recursos y presupuesto','Horas/costos reales o declaración de ausencia de desembolsos validada; sin inventar un total.'],
        ['Seguridad y datos','Consentimiento, retención, respaldos, recuperación y ausencia de secretos en la entrega.'],
        ['Entrega técnica','Repositorio, SHA/tag autorizado, instrucciones y responsables de mantenimiento.'],
        ['Recepción','Firmas, fecha efectiva y enlace o registro de aceptación.']])+
      h('Transferencia disponible')+list(['Fuentes de API, web y móvil en el repositorio; contratos en packages/contracts y diseño en packages/design-tokens.', 'Instalación local en docs/Installation/README.md; operación y recuperación en docs/despliegue/.', 'Evidencias conservadas por fecha y revisión. No borrar volúmenes ni alterar historia para aparentar un cierre.', 'La publicación, merge y tag quedan a cargo del responsable, conforme a docs/guias/git-flow.md.'])+
      h('Lecciones documentadas')+p('Conservar autoría y respaldos, separar demo y producto, mantener un contrato compartido y vincular evidencias a una revisión. Las lecciones de recepción final deben añadirse después de la demostración y revisión efectivas.')],
    ['Acuerdos y aprobaciones',
      p('Completar esta sección durante la revisión formal. La generación del PDF no concede permisos, modifica Jira, acepta ADR ni representa firmas de integrantes o autoridades.')+
      table(['Pendiente','Responsable y fecha'],[
        ['Validar alcance y evidencia integrada del corte recibido','Por confirmar en revisión.'],
        ['Conciliar presupuesto y recursos a conservar o cancelar','Por confirmar en revisión.'],
        ['Acordar incidencias diferidas, riesgos y mantenimiento','Por confirmar en revisión.'],
        ['Seleccionar video oficial y registrar recepción académica','Por confirmar en revisión.'],
        ['Definir versión/tag autorizado y cierre efectivo','Por confirmar por el responsable.']])+
      h('Decisión de recepción')+p('Seleccionar y describir en la reunión: aceptación del paquete definido / aceptación condicionada / revisión adicional. Decisión registrada: pendiente. Alcance y condiciones de la decisión: pendientes.')+
      table(['Participación','Nombre / firma','Fecha / evidencia'],[
        ['Autoridad académica o receptora','Por confirmar','Pendiente'],['Coordinación del proyecto','Por confirmar','Pendiente'],['Representación técnica','Por confirmar','Pendiente']])+
      p('Hasta que exista aceptación verificable, este documento permanece PARA REVISIÓN Y FIRMA. Puede adjuntarse como acta preparada; no rotularlo como cierre formal concluido.')+
      refs(['docs/gestion/acta-cierre.md', 'docs/gestion/acta-constitucion.md', 'docs/gestion/edt.md', 'docs/gestion/presupuesto.md', 'docs/gestion/raci.md', 'tests/plan-pruebas.md'])]
  ]},
  {name:'Monitoreo_Gantt_y_Observabilidad', title:'Nota de monitoreo y evidencias', subtitle:'Gantt de Jira · historial GitHub · laboratorio de observabilidad', status:'Revisión documental; sin certificación GitLog ni SLA', pages:[
    ['Origen del cronograma',
      p('La implementación del Gantt carga assets/portal/gantt-data.json. Su fuente declarada es una consulta autenticada de Jira, con fecha de corte 17/11/2026. Las barras usan fechas de inicio y vencimiento; el estado de una incidencia no acredita por sí mismo integración, pruebas o aceptación.')+
      table(['Recurso','Qué permite afirmar'],[
        ['assets/portal/gantt.js y gantt-data.json','Cronograma interactivo de Jira con corte fechado.'],
        ['assets/portal/github.js y github-snapshot.json','Consulta de una instantánea del historial y actividad de GitHub en el portal.'],
        ['workflow.html#workflow?vista=gantt','Entrada al cronograma según la implementación local.'],
        ['Integración específica con GitLog','No acreditada por estas fuentes; requiere identificar herramienta, flujo y evidencia.']])+
      h('Texto recomendado para Padlet')+p('Diagrama de Gantt interactivo con datos de Jira. El portal también conserva una instantánea de actividad de GitHub. Integración específica con GitLog no acreditada.')+
      h('Qué falta para confirmar GitLog')+list(['Identificar si GitLog significa una herramienta concreta o solo historial Git.', 'Documentar el vínculo entre commits, tickets, fechas y tareas del cronograma.', 'Aportar ejecución reproducible y evidencia del flujo de actualización.', 'Mostrar fecha de corte, límites y manejo de tareas sin relación con commits.'])+
      refs(['assets/portal/gantt.js', 'assets/portal/gantt-data.json', 'assets/portal/github.js', 'assets/portal/github-snapshot.json', 'docs/portal/README.md'])],
    ['Observabilidad local registrada',
      p('El archivo tests/evidencias/2026-11-16/observabilidad.json registra resultado passed en entorno local-review, con árbol limpio en su revisión de origen. La revisión de ese ensayo es ea643e09cb1aa0507f66b9c3821ce569611290bc. No se ha repetido el ensayo al generar este documento.')+
      table(['Comprobación histórica','Resultado o límite'],[
        ['Prometheus/API','Scrape real y preparación SQL.'],
        ['Grafana','Autenticación, dashboard aprovisionado y dos fuentes; captura sin credenciales.'],
        ['Loki','Logs operativos reales y minimizados, correlación sin secretos de solicitudes.'],
        ['Alertmanager','Recepción de disparo, deduplicación y silencio de API.'],
        ['Fallo/recuperación','Parada real de API y resolución al reiniciar.'],
        ['Mediciones del ensayo','Detección: 27.11 s; recuperación del proceso: 14.26 s. No son SLO ni garantías.'],
        ['Retención','Muestra de 26 h rechazada bajo política de 24 h; no se acredita envejecimiento físico por compactación.']])+
      h('Alcance de la evidencia')+p('La captura grafana-local.png y el JSON prueban un laboratorio concreto. No acreditan disponibilidad pública, carga de producción, sesión Flutter ni monitoreo operativo permanente. La indisponibilidad de Loki no bloqueó la API en ese ensayo; los logs descartados se contabilizaron.')+
      refs(['tests/evidencias/2026-11-16/observabilidad.json', 'tests/evidencias/2026-11-16/grafana-local.png', 'docs/despliegue/runbook-observabilidad.md', 'docs/arquitectura/adr/0008-observabilidad-local.md'])]
  ]},
  {name:'Guion_Pitch_Para_Grabacion', title:'Guion de apoyo para el pitch', subtitle:'Nexus Core · Quantify Core V2 · propuesta de 90 segundos', status:'Guion preparado; no sustituye video oficial ni convocatoria', pages:[
    ['Narración y apoyos visuales',
      p('Propuesta para revisión del equipo. Ajustar duración y requisitos a la convocatoria antes de grabar; no se recibieron sus bases. Utilizar únicamente datos ficticios y pantallas autorizadas.')+
      table(['Tiempo orientativo','Narración propuesta / apoyo visual'],[
        ['0-15 s · problema','Crear un hábito requiere constancia, pero contar días no siempre ayuda a comprender el progreso. Quantify Core propone reunir rutina, avances e historial en una misma experiencia. Visual: marca y problema cotidiano.'],
        ['15-35 s · solución','Somos Nexus Core. Desarrollamos una experiencia web y móvil para organizar hábitos, registrar avances y consultar tendencias personales. Visual: pantallas reales del prototipo, rotuladas como entorno local.'],
        ['35-55 s · demostración','En el entorno local podemos recorrer el acceso con Keycloak y el flujo personal de hábitos. El núcleo registra valores diarios y conserva el historial al pausar o archivar. Visual: recorrido efectivamente comprobado antes de grabar.'],
        ['55-75 s · ingeniería','La solución combina React, Flutter y una API NestJS, con contratos compartidos y PostgreSQL. El monitoreo se ha ensayado en un laboratorio local. Visual: arquitectura y evidencia fechada.'],
        ['75-90 s · siguiente paso','Buscamos validar la experiencia y consolidar la entrega. El asistente de IA, Wear OS y la sincronización offline forman parte del trabajo futuro. Quantify: convierte tu rutina en progreso que puedas revisar. Visual: próximos pasos y cierre con marca.']])+
      h('Preparación de grabación')+list(['Repetir el recorrido que se vaya a mostrar y registrar versión, ambiente y fecha.', 'No mostrar contraseñas, tokens, correos reales ni configuraciones privadas.', 'Rotular demos, logros de interfaz y planes futuros con su alcance.', 'Evitar cifras comerciales, de salud o rendimiento sin una fuente verificada.'])],
    ['Material disponible y publicación',
      p('media-production/output/README.md inventaría cuatro videos: teaser (~15 s), lanzamiento (75 s), experiencia (~97 s) e innovación/impacto (118 s). El repositorio indica distribución mediante un Release media-v1.0.0; los MP4 no se versionan. Esta revisión no pudo verificar el acceso público del Release ni su aceptación como pitch oficial.')+
      h('Criterio para reutilizar un video')+list(['Confirmar que el archivo existe y se puede abrir sin cuenta desde el enlace final.', 'Revisar duración, contenido, créditos, derechos y requisitos reales de la convocatoria.', 'Comprobar que los rótulos separan producto local, interfaz, simulación y capacidades futuras.', 'Elegir el video con el responsable y publicar o enlazarlo solo bajo el alcance autorizado.', 'Actualizar Padlet con la URL pública verificada y conservar el registro de selección.'])+
      h('Texto de estado para Padlet')+p('Guion de pitch disponible para revisión y grabación. Enlace al video público oficial pendiente de selección y verificación. El video existente del prototipo no sustituye automáticamente el pitch de la convocatoria.')+
      p('El videojuego mencionado en el listado original es un proyecto independiente de Quantify Core V2. No se genera un prototipo Unity ni se le atribuye implementación dentro de este repositorio.')+
      refs(['media-production/README.md', 'media-production/output/README.md', 'media-production/docs/veracidad.md', 'media-production/storyboards/video-03-innovacion-impacto.md', 'README.md: alcance de V2.0'])]
  ]}
];

const css = `@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;color:${tokens.colors.obsidian};font:11pt Arial,sans-serif;background:white}.page{width:210mm;height:297mm;padding:17mm 18mm 18mm;position:relative;page-break-after:always;overflow:hidden}.page:last-child{page-break-after:auto}.brand{font-size:9pt;letter-spacing:2px;color:${tokens.colors.laserBlue};font-weight:bold;border-bottom:2px solid ${tokens.colors.laserBlue};padding-bottom:10px}h1{font-size:25pt;line-height:1.12;margin:17px 0 6px}h2{font-size:18pt;margin:18px 0 12px;color:${tokens.colors.deepCobalt}}h3{font-size:11.5pt;margin:15px 0 6px;color:${tokens.colors.deepCobalt}}.subtitle{color:${tokens.colors.steel};font-size:11pt}.status{margin-top:12px;padding:9px 11px;background:${tokens.colors.mist};border-left:3px solid ${tokens.colors.laserBlue};font-size:9pt}.meta{font-size:8pt;color:#536175;margin:8px 0 14px}.content p,.content li{font-size:10pt;line-height:1.42}p{margin:7px 0}ul{padding-left:18px;margin:7px 0}li{margin-bottom:6px}table{width:100%;border-collapse:collapse;margin:10px 0;font-size:9pt;line-height:1.35}th{text-align:left;background:${tokens.colors.deepCobalt};color:white;padding:8px}td{padding:7px 8px;border-bottom:1px solid #d8dfe9;vertical-align:top;overflow-wrap:anywhere}th:first-child,td:first-child{width:36%}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:8.7pt/1.5 Consolas,monospace;background:${tokens.colors.mist};padding:11px;border-radius:5px}.footer{position:absolute;bottom:10mm;left:18mm;right:18mm;display:flex;justify-content:space-between;border-top:1px solid #d8dfe9;padding-top:7px;font-size:8pt;color:#536175}.content{padding-bottom:10px}`;

async function main(){
 fs.mkdirSync(out,{recursive:true}); fs.mkdirSync(preview,{recursive:true});
 const browser = await chromium.launch({channel:'chrome',headless:true});
 const page = await browser.newPage({viewport:{width:794,height:1123},deviceScaleFactor:1});
 const manifest=[];
 try {
  for(const doc of docs){
   const html='<!doctype html><html lang="es"><meta charset="utf-8"><title>'+esc(doc.title)+'</title><style>'+css+'</style><body>'+doc.pages.map(([title,body],i)=>`<section class="page"><div class="brand">NEXUS CORE / QUANTIFY CORE V2</div>${i===0?`<h1>${esc(doc.title)}</h1><div class="subtitle">${esc(doc.subtitle)}</div><div class="status">${esc(doc.status)}</div><div class="meta">Preparado: 07/12/2026 · Base: ${revision.slice(0,12)} · Revisión documental</div>`:''}<h2>${i+1}. ${esc(title)}</h2><div class="content">${body}</div><div class="footer"><span>Quantify Core · 07/12/2026 · ${revision.slice(0,12)}</span><span>${i+1} / ${doc.pages.length}</span></div></section>`).join('')+'</body></html>';
   fs.writeFileSync(path.join(out,doc.name+'.html'),html);
   await page.setContent(html); await page.emulateMedia({media:'print'});
   const overflow=await page.locator('.page').evaluateAll(els=>els.map((el,i)=>({page:i+1,contentBottom:el.querySelector('.content').getBoundingClientRect().bottom-el.getBoundingClientRect().top,footerTop:el.querySelector('.footer').getBoundingClientRect().top-el.getBoundingClientRect().top})).filter(v=>v.contentBottom>v.footerTop-8));
   if(overflow.length) throw new Error(doc.name+' overflow '+JSON.stringify(overflow));
   await page.pdf({path:path.join(out,doc.name+'.pdf'),printBackground:true,preferCSSPageSize:true});
   for(let i=0;i<doc.pages.length;i++)await page.locator('.page').nth(i).screenshot({path:path.join(preview,doc.name+'-'+(i+1)+'.png')});
   manifest.push({file:doc.name+'.pdf',title:doc.title,pages:doc.pages.length,status:doc.status});
  }
 } finally {await browser.close();}
 fs.writeFileSync(path.join(out,'manifiesto.json'),JSON.stringify({date:'2026-12-07',sourceRevision:revision,scope:'Revisión documental; pruebas de producto no ejecutadas en esta actividad',documents:manifest},null,2)+'\n');
 console.log(JSON.stringify(manifest,null,2));
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
