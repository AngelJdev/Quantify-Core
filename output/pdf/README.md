# Documentos para Padlet

**Integración al repositorio · 11/12/2026:** se conservan como entrega histórica con corte del 07/12/2026 y revisión fuente del manifiesto. La incorporación a Git no actualiza los PDF ni acredita publicación en Padlet/Drive. El estado posterior de la PWA se consulta en [la revisión de integración](../../apps/web/docs/integracion-pwa-2026-12-11.md). Se verificaron las seis huellas SHA-256 frente a `validacion.json` y la hoja renderizada de las 16 páginas. Los renderizados intermedios de `tmp/` permanecen locales.

Preparación: 07/12/2026. Se entregan seis PDF (16 páginas en total), sus versiones HTML y un [texto para copiar](Texto_Para_Padlet.txt) que conserva las secciones del listado original. Los PDF son adjuntos locales: no tienen enlaces públicos nuevos ni se han subido a Drive, Padlet o GitHub.

| Archivo | Contenido |
|---|---|
| [API](Documentacion_API_NestJS.pdf) | Alcance NestJS, contratos, instalación, seguridad y comprobaciones disponibles. |
| [Móvil](Documentacion_Movil_Flutter.pdf) | Entradas Flutter, modo conectado, sesión, compilación y límites de evidencia. |
| [Web](Documentacion_PWA_React.pdf) | React/Vite, conexión local, instalación PWA y shell offline. |
| [Acta](Acta_Cierre_Proyecto_Para_Revision.pdf) | Balance, transferencia, condiciones y aprobaciones por completar; sin cierre efectivo declarado. |
| [Monitoreo](Monitoreo_Gantt_y_Observabilidad.pdf) | Origen Jira del Gantt y alcance de la evidencia local de observabilidad. |
| [Pitch](Guion_Pitch_Para_Grabacion.pdf) | Guion propuesto y condiciones para seleccionar/grabar el video oficial. |

La revisión base y el inventario están en [manifiesto.json](manifiesto.json). Se conservan los enlaces externos del usuario; no se acredita su disponibilidad actual. El videojuego independiente, las firmas de recepción y el video oficial no se sustituyen con documentos generados.

## Regeneración y validación

Desde la raíz, con las dependencias existentes de `apps/web` y Google Chrome instalado:

```powershell
node tools/docs/generate-padlet.cjs
powershell -NoProfile -ExecutionPolicy Bypass -File tools/docs/render-padlet.ps1
node scripts/check-docs.mjs
git diff --check
```

El generador valida que el contenido no invada los pies de página. El segundo script renderiza cada página del PDF guardado mediante Windows.Data.Pdf para inspección visual; las imágenes quedan en `tmp/pdfs/rendered/`. El ZIP se prepara con los seis PDF, el texto y el manifiesto. Las comprobaciones de producto que aparecen en los manuales son instrucciones, no ejecuciones de esta actividad.
