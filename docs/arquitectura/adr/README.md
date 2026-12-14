# Decisiones de arquitectura (ADR)

Un ADR conserva el motivo de una decisión que afecta arquitectura, datos, seguridad u operación. No reemplaza el contrato ni el requisito; enlaza ambos y deja visible su revisión.

| ADR | Asunto | Estado |
|---|---|---|
| [0001](0001-limites-y-propiedad-de-datos.md) | Límites de componentes y propiedad de datos | Propuesto |
| [0002](0002-simulacion-telemetria-aislada.md) | Aislamiento de ingesta sintética QUANCORE-35 hasta integrar QUANCORE-22/43 | Propuesto; prueba técnica local |
| [0003](0003-proyeccion-mongodb-telemetria-sintetica.md) | Proyección MongoDB y separación de autoridad QUANCORE-22 | Propuesto; revisión QUANCORE-43 pendiente |
| [0004](0004-dashboard-lectura-versionada.md) | Dashboard agregado con lectura SQL versionada | Propuesto; integración de backend pendiente |
| [0005](0005-consolidacion-frontend.md) | Base única, versiones, router y fixtures del frontend | Propuesto; implementado en rama de consolidación |
| [0006](0006-integracion-api-identidad-http.md) | Integración NestJS, identidad, HTTP, salud y autoridad de datos | Propuesto; revisión QUANCORE-43 pendiente |
| [0007](0007-base-tecnica-prototipo.md) | Base ejecutable, topología OIDC y entorno del equipo | Implementado y verificado localmente; revisión del equipo pendiente |
| [0008](0008-observabilidad-local.md) | API contenerizada, señales operativas y observabilidad local | Implementado; ensayo aislado, sin SLA ni operación pública |
| [0009](0009-sesion-movil-prototipo.md) | Sesión móvil Keycloak y prueba Android por USB | Verificado en Android local; revisión del equipo pendiente |
| [0010](0010-persistencia-renovacion-google-movil.md) | Persistencia cifrada de sesión, renovación OIDC y acceso con Google en móvil | Propuesto; verificación automática local pendiente |
| [0011](0011-cola-checkins-pwa-prototipo.md) | Cola optativa de avances sin tokens, idempotencia y conflictos | Propuesto; prueba técnica del prototipo |
| [0012](0012-asistente-conversacional-gemini-movil.md) | Integración del asistente conversacional Gemini para móvil mediante API NestJS | Propuesto; implementado en rama móvil con pruebas locales |

Copiar la [plantilla](plantilla.md), usar el siguiente número libre y abrir PR hacia `develop` desde la rama correspondiente al cambio. Una propuesta puramente documental usa `docs/<tema>`; una decisión incluida en una funcionalidad puede acompañar su rama y PR.

```mermaid
stateDiagram-v2
    [*] --> propuesto
    propuesto --> aceptado: Evidencia y revisión registradas
    propuesto --> rechazado: Motivo registrado
    aceptado --> reemplazado: Nuevo ADR enlazado
```

No cambiar a `aceptado` sin evidencia de revisión del equipo. Una decisión reemplazada conserva su contexto y enlaza a la nueva; no se reescribe el pasado para simular aprobación.

Consultar el [registro de pendientes](../decisiones-pendientes.md) antes de añadir tecnologías, proveedores o parámetros globales.
