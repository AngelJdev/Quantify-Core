# Matriz de cumplimiento de la rúbrica de PWA

Revisión local del 11/12/2026 sobre la rama `feature/pwa-finalizacion-rubrica` (sin publicar). Fuente de requisitos: la imagen de la rúbrica oficial de la asignatura (Aplicaciones Web Progresivas, UTXJ, sept–dic 2026). **No asigna calificación**: relaciona cada requisito legible con su implementación, prueba y evidencia.

**Requisitos «Excelente» confirmados** con el PDF oficial (transcritos por el equipo). Solo la parte final de 2.4 sigue cortada («puntajes >90 % en Rendimiento, Accesibilidad…»); como objetivo conservador se exige **estrictamente más de 90 en las cuatro categorías** de Lighthouse (Rendimiento, Accesibilidad, Buenas prácticas, SEO). Una puntuación de exactamente 90 no cumple.

Estados: **Cumple** (implementado y probado), **Parcial** (existe con límites declarados), **Pendiente** (falta o requiere acción externa).

| Criterio (peso) | Requisito oficial «Excelente» | Implementación | Prueba / evidencia | Estado |
|---|---|---|---|---|
| 1.1 Entorno y requisitos PWA (15 %) | Entorno profesional (VS Code, Node, Git/GitHub, DevTools); pilares al 100 % (HTTPS, responsivo, instalabilidad); ventajas frente a web tradicional, nativa y multiplataforma | Node 24/npm 11 fijados; Git Flow; HTTPS en Vercel; responsivo y accesible a 320/390/1440 px; comparación de las tres alternativas en [pwa-referencia §1](pwa-referencia.md#1-fundamentos-pwa-frente-a-nativa-y-web-tradicional) | `tests/e2e/frontend.spec.ts`, `islands.spec.ts`; instalación por demostrar en dispositivo ([plan](plan-evidencias-rubrica.md)) | Cumple en código y documentación; falta evidencia de instalación en dispositivo real |
| 2.1 App Shell, manifiesto, renderizado (15 %) | App Shell separando interfaz y contenido; `manifest.json` con `name`, `short_name`, `icons`, `start_url`, `theme_color`, `display`; estrategia CSR/SSR/ISR aplicada y justificada | `index.html` (shell de arranque), precache y `NavigationRoute`; manifiesto en `vite.config.ts`; CSR justificado en [§2](pwa-referencia.md#2-estrategia-de-renderizado-csr-frente-a-ssr-e-isr) | `tests/e2e/pwa.spec.ts` (manifiesto, iconos, shell offline) | Cumple |
| 2.2 Persistencia, REST, Background Sync (20 %) | IndexedDB/LocalStorage robusto; REST eficiente (fetch/Axios); Background Sync que captura operaciones offline y las sincroniza automáticamente al recuperar la conexión | IndexedDB `quantify-checkin-outbox`; `ports.ts` (fetch, AJV, idempotencia, ETag); `registerBackgroundSync()` tras encolar; reenvío automático con `online`/`sync` desde una ventana autenticada | `checkin-outbox.test.ts`, `offline-queue.test.ts`, `ports.test.ts`, `app-badge.test.ts`; e2e de actualización conserva el pendiente; `connected-e2e/outbox-storage.spec.ts` | **Parcial**: automático con una ventana autenticada abierta; **no** hay sincronización con la app cerrada (ADR-0011); solo avances de check-in; la API de producción aún no está conectada al build público |
| 2.3 Service Worker, Push, APIs (30 %) | Ciclo de vida completo; Cache First, Network First, Stale-While-Revalidate; Push (FCM/Push API); APIs del dispositivo (geolocalización, cámara…) | `src/sw.ts` con las tres estrategias y actualización confirmada; geolocalización, cámara, vibración, Web Share, Wake Lock, notificaciones, Badging | `pwa.spec.ts` (actualización real, Network First real), `health-cache.test.ts`, `app-badge.test.ts`, `geolocation.test.ts`, `geolocation.spec.ts` ([informe](informe-geolocalizacion.md)) | **Parcial**: Network First solo en `health` público (seguridad); **Push real con emisor de demostración** (`test:e2e:push-real`, [tools/push-demo](../../../tools/push-demo/README.md)); falta confirmar a mano la ventana del sistema, el clic y la recepción con la app cerrada; sin envío automático desde el backend |
| 2.4 Publicación, Lighthouse, pruebas (20 %) | Hosting HTTPS público; instalación y actualización automática vía SW comprobadas; informe de pruebas y Lighthouse con >90 (texto final cortado) | `quantify-core-pwa.vercel.app`; `vercel.json`; Lighthouse en `qa/` | `test:e2e:deployed` 2/2; local: Rendimiento 96 y 100/100/100 ([qa](../qa/fuente-inter-subconjunto-2026-12-11.json)); AngelJdev midió 60 en otra máquina | **Parcial**: el despliegue público no incluye esta rama; falta medir la URL pública con varias ejecuciones (>90 en las cuatro); sin despliegue automático desde Git |

## Verificación de esta revisión

| Comprobación | Resultado |
|---|---|
| `npm run build` (contratos + TypeScript + Vite + SW) | Correcto, 56 entradas de precache |
| `npm run lint` | 0 advertencias |
| `npm test` (Vitest) | 133 de 133 en 17 archivos (incluye `geolocation.test.ts`) |
| `npm run test:e2e:push-real` (Chrome con ventana, internet, claves locales) | 2 de 2 con reintentos: 3 ejecuciones consecutivas, 2 necesitaron un reintento del registro en FCM |
| `npm run test:e2e` (Playwright, Chrome 158) | 38 de 38 (13 previas + 7 de geolocalización + 18 de pulido de interfaz); las 13 previas pasaron tres ejecuciones consecutivas |
| `npm run test:e2e:deployed` | 2 de 2 contra la URL pública actual (compilación anterior) |
| `connected-e2e/outbox-storage.spec.ts` | 1 de 1 (IndexedDB real entre recargas) |
| Lighthouse local, 8 ejecuciones por variante | 87 → 96 de rendimiento, LCP 4.06 → 2.86 s; accesibilidad, buenas prácticas y SEO en 100 |

La falla que mostraba `pwa.spec.ts` («actualización real…») era una carrera dentro de la prueba, no un defecto de la aplicación: activaba el worker nuevo en una ventana antes de que la segunda recibiera su aviso. Se añadió una espera por evento; las validaciones originales se conservan y se agregó la comprobación del pendiente en IndexedDB.

## Pendientes

1. Parte final del criterio 2.4 (texto cortado en el PDF): confirmar los indicadores restantes.
2. Redespliegue en Vercel con esta rama y Lighthouse sobre la URL pública (acción remota; requiere autorización).
3. Verificación manual del Push real en un dispositivo: ventana del sistema, clic y ventanas cerradas (opción A de [propuesta-push-real.md](propuesta-push-real.md), implementada).
4. Conexión de la cuenta desde Vercel: [guía](../../../docs/despliegue/conexion-vercel-railway.md) (acciones remotas por los responsables).
5. Evidencias no verificables por código: instalación en dispositivo real, exposición y trabajo en equipo.
