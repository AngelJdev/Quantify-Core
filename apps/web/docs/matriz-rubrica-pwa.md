# Matriz de cumplimiento de la rúbrica de PWA

Revisión local del 11/12/2026 sobre la rama `feature/pwa-finalizacion-rubrica` (sin publicar). Fuente de requisitos: la imagen de la rúbrica oficial de la asignatura (Aplicaciones Web Progresivas, UTXJ, sept–dic 2026). **No asigna calificación**: relaciona cada requisito legible con su implementación, prueba y evidencia.

**Texto ilegible.** En la imagen las celdas «Excelente» de 1.1, 2.1, 2.2, 2.3 y 2.4 aparecen cortadas. Solo se usan las partes visibles; lo demás está marcado *pendiente de texto*. De 2.4 se lee «Bueno: Lighthouse aceptable (75 % – 89 %)» y «Suficiente: 60 % – 74 %»; el umbral de «Excelente» y los indicadores exactos no son legibles y **no se asumen**.

Estados: **Cumple** (implementado y probado), **Parcial** (existe con límites declarados), **Pendiente** (falta o requiere acción externa).

| Criterio (peso) | Requisito visible | Implementación | Prueba / evidencia | Estado |
|---|---|---|---|---|
| 1.1 Entorno y requisitos PWA (15 %) | Entorno profesional (VS Code, Node, Git/GitHub, DevTools); pilares: HTTPS, responsive, instalabilidad; fundamentar ventajas frente a otras alternativas | Node 24/npm 11 fijados en `package.json`; Git Flow (`docs/guias/git-flow.md`); HTTPS en Vercel; responsive y accesibilidad probados a 320/390/1440 px | `tests/e2e/frontend.spec.ts`, `islands.spec.ts`; [pwa-referencia §1](pwa-referencia.md#1-fundamentos-pwa-frente-a-nativa-y-web-tradicional) | Cumple lo visible; resto *pendiente de texto* |
| 2.1 App Shell, manifiesto, renderizado (15 %) | App Shell separando interfaz y contenido; `manifest.json` con `name`, `short_name`, `icons`, `start_url`, `theme_color`, `display`; estrategia CSR/SSR/ISR aplicada y justificada | `index.html` con shell de arranque, precache y `NavigationRoute`; manifiesto en `vite.config.ts`; justificación en [pwa-referencia §2–4](pwa-referencia.md#2-estrategia-de-renderizado-csr-frente-a-ssr-e-isr) | `tests/e2e/pwa.spec.ts` (manifiesto, iconos, shell offline) | Cumple lo visible |
| 2.2 Persistencia, REST, sincronización (20 %) | IndexedDB/LocalStorage; consumo REST con fetch/Axios; Background Sync para capturar operaciones offline y sincronizarlas | IndexedDB `quantify-checkin-outbox`; cliente `ports.ts` (fetch, AJV, idempotencia, ETag); `registerBackgroundSync()` tras encolar; reenvío desde ventana autenticada | `tests/checkin-outbox.test.ts`, `offline-queue.test.ts`, `ports.test.ts`; e2e de actualización conserva el pendiente; `connected-e2e/outbox-storage.spec.ts`; [pwa-referencia §7–9](pwa-referencia.md#9-cola-offline-y-background-sync) | **Parcial**: la cola solo cubre avances de check-in; sin lectura offline de hábitos; el SW no reenvía (decisión ADR-0011 por seguridad); sin sincronización con la app cerrada; la API pública no está conectada al build desplegado |
| 2.3 Service Worker, Push, APIs (30 %) | Ciclo de vida completo; Cache First, Network First, Stale-While-Revalidate; Push (FCM/Push API); APIs del dispositivo | `src/sw.ts` con las tres estrategias, actualización con confirmación; cámara, geolocalización, vibración, Web Share, Wake Lock, notificaciones | `pwa.spec.ts` (ciclo de actualización, Network First real, exclusiones), `health-cache.test.ts`; [pwa-referencia §5–6, 10](pwa-referencia.md#6-estrategias-de-caché) | **Parcial**: Network First solo para `health` público (por seguridad); **Push remoto pendiente** (sin envío de servidor); Badging sin conectar |
| 2.4 Publicación, Lighthouse, pruebas (20 %) | Hosting HTTPS público con instalación y actualización comprobadas; informe de pruebas y auditoría Lighthouse; Bueno: 75–89 %; Suficiente: 60–74 % | `quantify-core-pwa.vercel.app` (carga estática de AngelJdev); `vercel.json`; Lighthouse en `qa/` | `test:e2e:deployed` 2/2 sobre la URL pública; Lighthouse de AngelJdev 60/100/100/100 (otra máquina) y 90/91/90 desde esta revisión ([qa](../qa/fuente-inter-subconjunto-2026-12-11.json)); mejora local a 96 con el subconjunto de fuente | **Parcial**: el despliegue público aún **no** incluye los cambios de esta rama; falta redesplegar y medir la URL pública; actualización automática desde Git sin configurar; umbral de Excelente *pendiente de texto* |

## Verificación de esta revisión

| Comprobación | Resultado |
|---|---|
| `npm run build` (contratos + TypeScript + Vite + SW) | Correcto, 56 entradas de precache |
| `npm run lint` | 0 advertencias |
| `npm test` (Vitest) | 124 de 124 en 14 archivos |
| `npm run test:e2e` (Playwright, Chrome 158) | 13 de 13, tres ejecuciones consecutivas |
| `npm run test:e2e:deployed` | 2 de 2 contra la URL pública actual (compilación anterior) |
| `connected-e2e/outbox-storage.spec.ts` | 1 de 1 (IndexedDB real entre recargas) |
| Lighthouse local, 8 ejecuciones por variante | 87 → 96 de rendimiento, LCP 4.06 → 2.86 s; accesibilidad, buenas prácticas y SEO en 100 |

La falla que mostraba `pwa.spec.ts` («actualización real…») era una carrera dentro de la prueba, no un defecto de la aplicación: activaba el worker nuevo en una ventana antes de que la segunda recibiera su aviso. Se añadió una espera por evento; las validaciones originales se conservan y se agregó la comprobación del pendiente en IndexedDB.

## Pendientes

1. Texto completo de las celdas «Excelente» (1.1, 2.1, 2.2, 2.3, 2.4).
2. Redespliegue en Vercel con los cambios de esta rama y Lighthouse sobre la URL pública (acción remota; requiere autorización).
3. Push de extremo a extremo: requiere contrato, almacenamiento y envío en la API (cambio estructural; requiere propuesta y autorización).
4. Variables `VITE_API_BASE_URL`, `VITE_OIDC_*`, callback de Keycloak y CORS para conectar la cuenta desde Vercel (acción remota).
5. Evidencias no verificables por código: instalación en dispositivo real, exposición y trabajo en equipo.
