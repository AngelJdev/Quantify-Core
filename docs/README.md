**Ubicación:** [Quantify-Core](../README.md) → docs · **Nivel 1**

# Documentación del proyecto · Quantify Core

**Explorar en el sitio:** [Centro del proyecto](../index.html) · [Workflow conectado a GitHub](../index.html#workflow) · [Biblioteca con buscador](../index.html#biblioteca) · [EDT interactiva](../index.html#edt) · [Flujo de hábitos](../index.html#flujo) · [Diseño y prototipos](../index.html#diseno). La lectura conserva sus fuentes en este índice; [mantenimiento del portal](portal/README.md).

**Levantar el proyecto en local:** [guía completa de instalación](Installation/README.md), con requisitos, Docker, datos/identidad, Node, Flutter y extensiones opcionales. La [base técnica para el equipo](guias/base-tecnica.md) conserva los cortes de validación de API NestJS, contratos, Keycloak y monitoreo. [Estado de tareas y bloqueos](gestion/estado-base-tecnica.md); integración y aceptación según su registro efectivo.

Mapa de referencia para que el equipo y sus agentes implementen el mismo producto con contratos, reglas y diseño coherentes. Empezar por [incorporación](guias/incorporacion.md), [contribución](../CONTRIBUTING.md) y el README del componente que se modificará.

**Estado:** base de desarrollo y contratos propuestos. La [base frontend web](../apps/web/README.md) es ejecutable con fixtures explícitos; su integración de identidad, servicios, persistencia y PWA sigue pendiente. El prototipo académico y la [simulación sintética QUANCORE-35](datos-ia/telemetria-simulada.md), ampliada por [QUANCORE-22](datos-ia/eventos-mongodb.md) y el [lector de estadísticas QUANCORE-25](datos-ia/estadisticas-dashboard.md), conservan sus alcances independientes. Los servicios generales del producto siguen pendientes de integración. Cada módulo debe identificar evidencia y límites de lo que implementa.

## Identidad local (QUANCORE-17)

**Entrega documental para Padlet (07/12/2026):** [manuales PDF de API, móvil y web, acta para revisión, nota de monitoreo y guion de pitch](../output/pdf/README.md). Incluye el listado para copiar y distingue archivos preparados, aceptación formal y materiales externos pendientes. Son adjuntos locales; su creación no acredita publicación ni cierre del proyecto.

[Guía única de Keycloak](../infrastructure/keycloak/README.md): configuración, operación, pruebas y diez evidencias descritas al pie. Export auditado e importable; la integración final de clientes y backend sigue pendiente.

## Documentación por área

Este índice reúne producto, planificación, ingeniería, diseño, calidad y operación sin mover sus fuentes canónicas. **Revisión documental: 16/11/2026**, asociada a [QUANCORE-13](https://utxicotepec-team-q5ufett6.atlassian.net/browse/QUANCORE-13). La documentación final sigue En curso según el [corte de base técnica](gestion/estado-base-tecnica.md); el estado actual se consulta en Jira. Versionar documentos no acredita implementación ni aprobación.

### Producto y requisitos

| Propósito | Fuente y estado |
|---|---|
| Visión, problema, valor y alcance | [Presentación del producto](../README.md), [Charter](gestion/acta-constitucion.md) y [requerimientos](requerimientos/README.md); alcance del Charter propuesto para revisión. |
| Especificación y reglas | [Catálogo RF-01..10 / RNF-01..10](requerimientos/catalogo.md), [reglas](requerimientos/reglas-negocio.md) y [trazabilidad](requerimientos/aceptacion.md); conservan sus identificadores y definiciones. |
| Historias y aceptación | [HU-01..10](UHs/README.md), [primer recorrido](UHs/primer-flujo.md) y [AC/CA](requerimientos/aceptacion.md); las fichas precisan alcance y dependencias, sin equiparar propuesta, implementación y aceptación. |

### Planificación y gestión

| Propósito | Fuente y estado |
|---|---|
| Constitución y gobierno | [Project Charter](gestion/acta-constitucion.md); propósito, alcance, riesgos, hitos y referencias Jira. Patrocinio y autorización pendientes. |
| Paquetes y seguimiento | [EDT/WBS y diccionario](gestion/edt.md); resultados, criterios de salida y dependencias. Fechas y seguimiento en Jira, sin porcentajes deducidos de commits. |
| Responsabilidades | [Matriz RACI](gestion/raci.md); propuesta contrastada con README y Jira, sin reasignar personas ni sustituir aceptación. |
| Recursos y costos | [Estimación preliminar](gestion/presupuesto.md); rubros, método y escenarios. Faltan horas, tarifas, destino y aprobación; no hay total ni gasto confirmado. |
| Coevaluación del equipo | [Coevaluación Nexus Core](gestion/coevaluacion/README.md); resultados oficiales (11/12/2026), cuatro PDFs contestados, formatos base sin contestar y [evaluación interactiva](../index.html#coevaluacion). |

### Arquitectura e ingeniería

| Propósito | Fuente y estado |
|---|---|
| Límites, componentes e integraciones | [Arquitectura](arquitectura/README.md), [componentes](arquitectura/componentes.md) y [flujos](arquitectura/flujos.md). La integración general sigue pendiente. |
| Decisiones y alternativas | [Registro ADR](arquitectura/adr/README.md) y [decisiones abiertas](arquitectura/decisiones-pendientes.md). ADR-0001..0008 están integrados en esta base; cada registro conserva su alcance, estado y decisiones pendientes. |
| Contratos y datos | [OpenAPI y eventos](../packages/contracts/README.md), [referencia API](api/README.md) y [modelo de datos](datos-ia/modelo-datos.md); los consumidores deben verificar compatibilidad antes de integrar. |
| Seguridad y configuración | [Seguridad](seguridad/README.md), [Keycloak](../infrastructure/keycloak/README.md), [configuración compartida](../packages/config/README.md) e [instalación](Installation/README.md). La sesión OIDC real de clientes sigue pendiente. |

### Diseño y experiencia de usuario

| Propósito | Fuente y estado |
|---|---|
| Identidad y estilos | [GUI](GUI/README.md), [sistema de diseño](diseno/sistema-diseno.md) y [tokens](../packages/design-tokens/README.md); recursos existentes verificados por pruebas GUI, sin otra paleta ni definición paralela. |
| Pantallas y fidelidades | [33 wireframes por formato](GUI/practica-07.html?fidelity=wireframe) y [sketches correspondientes](GUI/practica-07.html?fidelity=sketch) con islas y medidas; [especificación](GUI/ISLAS.md). PWA provisional con referencias de video revisadas; los [33 mockups por formato](GUI/MOCKUPS.md) aplican la identidad en claro y oscuro. No equivalen a producto conectado. |
| Prototipo y navegación | [Figma oficial](https://www.figma.com/design/L6ePtwcmyBeiC2xI1iDGM3), [entradas y validación estructural](GUI/README.md#prototipo-interactivo-en-figma) y [recorridos](diseno/recorridos.md). El [recorrido HTML vigente](practica-07/index.html) usa las láminas del catálogo en las tres fidelidades; la [simulación anterior](practica-07/demo.html) es histórica. Figma conserva su inventario previo. |
| Accesibilidad | [Criterios de diseño](diseno/README.md) y [plan de verificación](../tests/plan-pruebas.md); una comprobación estructural o automatizada no acredita por sí sola toda la experiencia. |

### Calidad y verificación

| Propósito | Fuente y estado |
|---|---|
| Estrategia y ejecución | [Estrategia](../tests/README.md) y [plan operativo](../tests/plan-pruebas.md): entornos, niveles, criterios y tratamiento de incidencias; sin SLO inventados. |
| Casos y resultados esperados | [CA-01..20 y pasos](requerimientos/aceptacion.md); precondiciones y procedimientos sobre la fuente existente, pendientes de ejecución integrada. |
| Resultados y evidencias | [Informe del 09/11/2026](../tests/informe-ejecucion-2026-11-09.md) y [validación documental](guias/validacion-documental.md); comandos, revisión y salidas reales. Se distingue trabajo de compañeros, simulaciones y producto pendiente. |

### Operaciones y liberaciones

| Propósito | Fuente y estado |
|---|---|
| Entornos y servicios | [Infraestructura](../infrastructure/README.md), [Docker](../infrastructure/docker/README.md) y [despliegue](despliegue/README.md); plataforma y publicación de producto pendientes de acreditar. |
| CI/CD y observabilidad | [Configuración de GitHub](../.github/CONFIGURACION.md) y [observabilidad](../infrastructure/observability/README.md); revisar automatizaciones y señales ejecutables antes de declararlas operativas. |
| Publicación y recuperación | [Procedimiento de publicación](despliegue/publicacion.md) y [recuperación](despliegue/recuperacion.md); completar ambiente, responsables y comandos verificados para el destino elegido. |
| Criterios y cierre de versión | [Registro preliminar de cierre y liberación](gestion/acta-cierre.md) y [expediente firmado QC-REL-11 (PDF)](gestion/Acta_Cierre_Version_Firmada.pdf) · [ver en el portal](../index.html#acta-cierre). |

### Líneas base y revisión pendiente

La rama documental se inició en `0272ed8ea8fe729b42a54ad8031b16f616636a4e`. La rama independiente `feature/QUANCORE-42-consolidacion-frontend` contiene seis commits propios respecto a esa base y mantiene ADR-0005/0006 propuestos. La revisión previa comprobó ocho archivos entre `5a02680` (cuatro documentos de arquitectura) y `4a8d9a8` (cuatro del diagnóstico HTTP). Sus propuestas pueden consultarse sin mezclarlas con esta rama:

```powershell
git show feature/QUANCORE-42-consolidacion-frontend:docs/arquitectura/adr/0005-consolidacion-frontend.md
git show feature/QUANCORE-42-consolidacion-frontend:docs/arquitectura/adr/0006-integracion-api-identidad-http.md
```

El [PR #1](https://github.com/AngelJdev/Quantify-Core/pull/1) y el tag `v2.0.0-design-baseline` identifican la línea base visual integrada. Los commits posteriores de telemetría, MongoDB y dashboard conservan la autoría de Al Farias; no acreditan la integración general.

Falta aprobar alcance institucional, RACI, estimación de recursos y cierre; resolver arquitectura, sesión e historial en QUANCORE-43; demostrar E2E conectado en QUANCORE-38; validar destino y correcciones en QUANCORE-16/39; y realizar la demo QUANCORE-40. Los hitos y dependencias se mantienen en Jira y el Charter. Los documentos formales conservan estilo institucional; la bitácora personal se entrega fuera del repositorio.

## Carpetas por tipo de documento

| Carpeta | Contenido y referencia |
|---|---|
| [BRs](BRs/README.md) | Reglas de negocio y enlace a su definición `RN-P`. |
| [FRs](FRs/README.md) | Requisitos funcionales `RF-01` a `RF-10`. |
| [GUI](GUI/README.md) | Pantallas, estados, prototipo y diseño del producto. |
| [Installation](Installation/README.md) | Guía de arranque local, requisitos por tecnología, persistencia, diagnóstico y ayuda para agentes. |
| [Manual](Manual/README.md) | Guía técnica para diseñar, programar y entregar cambios. |
| [NFRs](NFRs/README.md) | Requisitos no funcionales `RNF-01` a `RNF-15`. |
| [UHs](UHs/README.md) | Historias de usuario y [primer recorrido](UHs/primer-flujo.md). |
| [UserManual](UserManual/README.md) | Uso del prototipo disponible y alcance del manual futuro. |

Estas carpetas organizan la lectura solicitada. Los requisitos, reglas y contratos mantienen sus fuentes canónicas enlazadas desde cada README; la misma definición no se vuelve a editar en ocho lugares.

## Recursos interactivos y publicación

**Práctica 07 · revisión de la rama actual:** [Guía de entrega](practica-07/README.md) · [33 fichas y bocetos](practica-07/README.md#fichas) · [Matriz de cumplimiento](practica-07/README.md#cumplimiento). La nueva entrada `practica-07/entrega.html` reúne la galería, el prototipo, los mapas y las evidencias; consultar el README para abrirla localmente antes de su publicación.

[Galería visual de Quantify Core](https://angeljdev.github.io/Quantify-Core/docs/GUI/) · [Documentación completa de diseño](GUI/README.md). Cuatro lienzos de identidad y prototipos en tres fidelidades, con la familia Inter unificada.

- [Portal principal](https://angeljdev.github.io/Quantify-Core/)
- [Práctica 04 — Business Model Canvas Interactivo](https://angeljdev.github.io/Quantify-Core/docs/Practica04/business-model-canvas.html)
- [Práctica 05 — Diagrama de Roles de Usuario Interactivo](https://angeljdev.github.io/Quantify-Core/docs/Practica05/diagrama-roles-quantify.html)
- [Examen de arquitectura — Plano interactivo](https://angeljdev.github.io/Quantify-Core/docs/examen/index.html)
- [Práctica 07 — Prototipo Interactivo de Sketches](https://angeljdev.github.io/Quantify-Core/docs/practica-07/)
- [Práctica 07 — Mapa de Navegación de Sketches](https://angeljdev.github.io/Quantify-Core/docs/practica-07/navegacion.html)
- [Coevaluación del equipo — Resultados oficiales, biblioteca y evaluación interactiva](https://angeljdev.github.io/Quantify-Core/#coevaluacion)
- [Acta de cierre — Registro de cierre de versión firmado QC-REL-11](https://angeljdev.github.io/Quantify-Core/#acta-cierre)
- [Aplicación móvil interactiva en Appetize.io](https://appetize.io/app/b_3zbsnf2vdatzzi6cuwalrzdh7m) · [Documentación móvil](../apps/mobile/README.md)

## Cómo se conectan las decisiones

```mermaid
flowchart TB
    R[Requisitos y reglas] --> A[Arquitectura y decisiones]
    A --> C[Contratos API y eventos]
    A --> D[Modelo de datos y seguridad]
    R --> U[Diseño y recorridos]
    C --> I[Clientes y servicios]
    D --> I
    U --> I
    I --> T[Pruebas de aceptación]
    T --> O[Despliegue y operación]
    O --> V[Observabilidad y mejora]
```

Los diagramas usan [Mermaid compatible con Markdown de GitHub](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/creating-diagrams). Los bloques desplegables permiten consultar detalles sin perder la ruta principal; su formato está descrito en la [documentación de GitHub](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/organizing-information-with-collapsed-sections).

## Ruta según tu trabajo

| Área | Leer primero | Continuar con |
|---|---|---|
| Todo el equipo | [Requerimientos](requerimientos/README.md), [arquitectura](arquitectura/README.md), [estándares](guias/estandares-desarrollo.md). | [Decisiones pendientes](arquitectura/decisiones-pendientes.md) y [pruebas](../tests/README.md). |
| Frontend web | [Web](../apps/web/README.md), [sistema de diseño](diseno/sistema-diseno.md). | [Recorridos](diseno/recorridos.md), [contrato API](../packages/contracts/README.md). |
| Móvil y wearable | [Flutter](../apps/mobile/README.md), [Wear OS](../apps/wear/README.md). | [Consentimiento y datos](datos-ia/README.md), [seguridad](seguridad/README.md). |
| Backend | [API NestJS](../services/api/README.md), [referencia API](api/README.md). | [Workers](../services/workers/README.md), [modelo de datos](datos-ia/modelo-datos.md). |
| Datos e IA | [Datos e IA](datos-ia/README.md), [analítica FastAPI](../services/analytics/README.md). | [Calidad y ciclo de vida](datos-ia/calidad-ciclo-vida.md), [reglas](requerimientos/reglas-negocio.md). |
| Infraestructura | [Infraestructura](../infrastructure/README.md), [Docker](../infrastructure/docker/README.md). | [Operación](despliegue/README.md), [observabilidad](../infrastructure/observability/README.md). |
| Agentes | [AGENTS.md](../AGENTS.md), [contribución](../CONTRIBUTING.md). | README del área, contrato y criterio de aceptación de la tarea. |

## Fuentes de referencia

Las fuentes canónicas se agrupan en [documentación por área](#documentación-por-área). Complementan ese mapa [analítica e IA](datos-ia/analitica-ia.md), [amenazas](seguridad/amenazas.md) y [Git Flow](guias/git-flow.md). No copiar una regla para crear una segunda definición en otro módulo: enlazar su fuente. Los desacuerdos entre código, contrato y documentación se resuelven con una decisión y cambios coordinados, sin esconder la discrepancia.

<details>
<summary><strong>Si solo vas a implementar el primer flujo</strong></summary>

El recorrido inicial es identidad → perfil → hábito → check-in → métricas, relacionado con RF-01 a RF-05. Leer sus criterios y el contrato antes de crear pantallas, tablas o endpoints. Recordatorios, recomendaciones, Wear OS y administración tienen fases y dependencias propias; no se presumen listos por aparecer en el prototipo.

</details>

<details>
<summary><strong>Qué significan los estados de documentación</strong></summary>

- **Propuesto / borrador:** diseño para orientar el trabajo, pendiente de validaciones indicadas.
- **Implementado:** existe código o configuración; debe identificarse dónde y con qué alcance.
- **Verificado:** hay evidencia reproducible, entorno y límites de la comprobación.
- **Histórico / académico:** material de referencia de una entrega; no reemplaza decisiones vigentes del producto.

Un documento aceptado define una decisión; no demuestra por sí mismo que la implementación la cumpla.

</details>

## Antecedentes del proyecto

- [Práctica 04 — Business Model Canvas](Practica04/README.md).
- [Práctica 05 — Roles y funcionalidades](Practica05/README.md).
- [Examen de arquitectura — plano y memoria técnica](examen/README.md).
- [Práctica 07 — Prototipo y navegación](practica-07/README.md).
- [Centro del proyecto](index.html).

Las prácticas conservan su contexto. Paletas, cuentas demo, modelos de almacenamiento local y umbrales ilustrativos se interpretan según su alcance; la implementación sigue los contratos y decisiones de esta base. Consultar la [validación de la documentación](guias/validacion-documental.md) para conocer las comprobaciones realizadas y sus límites.
