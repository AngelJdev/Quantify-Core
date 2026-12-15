# Informe final: PWA móvil y tarjetas para compartir

Rama `feature/pwa-movil-compartir-logros`, creada desde `origin/develop` (base `afde537`). Todo el trabajo está en commits locales. No se hizo push ni merge.

## Resumen ejecutivo

Se optimizó Quantify para uso móvil (navegación inferior, pantallas Hoy, Hábitos, Progreso, Historial, Logros y Perfil, PWA instalada y estado de conexión) y se añadieron tarjetas de logros y estadísticas exportables como PNG real, con Web Share y descarga como alternativa. No se añadieron dependencias.

## Fases completadas

- Fases 0–1: auditoría base, fundamentos móviles, cabecera compacta y `BottomSheet`.
- Fase 2: barra inferior, Hoy, Hábitos y formulario, selects de 44 px en WebKit, Perfil.
- Fase 3: Progreso (gráfica táctil, mapa de calor), Historial agrupado por día, Logros con detalle en hoja.
- Fase 4A: PWA instalada (theme-color por tema, banda de zona segura, aviso que no bloquea toques).
- Fase 4B: estado de conexión con pendientes y confirmación al recuperar la red; pruebas de que los reintentos no duplican registros. No se tocó el service worker ni la cola.
- Fase 5: tarjetas medalla, racha y semana.
- Fase 6: tarjetas de mes, constancia (mapa de calor 28 días) y récords, sobre la misma arquitectura sin duplicar lógica de imagen.
- Fase 7: validación integral (abajo).

## Tarjetas para compartir

Arquitectura, privacidad y limitaciones: ver «Tarjetas para compartir» en `docs/diseno/sistema-diseno.md`. Formatos 1080×1920, 1080×1080 y 1080×1350, estilos claro y oscuro. Puntos de entrada: detalle de logro desbloqueado, sección Compartir en Progreso y acción «Compartir tarjeta» del botón ＋.

Ejemplos exportados reales (24 PNG): `apps/web/qa/fase-5-tarjetas/` (local, sin versionar). Capturas de fases anteriores: `apps/web/qa/fase-*/`.

## Resultados de pruebas reales

| Verificación | Resultado |
|---|---|
| TypeScript (`tsc --noEmit`) | OK |
| ESLint (`src tests`) | OK |
| Build de producción | OK |
| Vitest completo | 148 de 148 |
| E2E Chromium completo | 96 pasan; 3 fallaron en la corrida completa por conexión rechazada al solapar dos ejecuciones sobre el puerto 4180 (`appearance:71`, `frontend:9`, `frontend:136`); al repetirlas solas, las 3 pasan |
| E2E WebKit completo | 90 pasan, 9 fallan; ver abajo |
| `share-cards` (Chromium) | 9 de 9 |
| Auditoría responsive y axe (Fase 2, 240 páginas) | 0 desbordes, 0 violaciones |

Fallos en WebKit, todos por límites del entorno y ya presentes en la base `afde537`: `newCDPSession` solo existe en Chromium (`appearance:7`, `appearance:51`, `frontend:9`), y el service worker está bloqueado en WebKit de Playwright (`pwa.spec.ts` ×3, `ui-polish:98`). `mobile-pwa:17` y `mobile-pwa:31`, nuevos, fallan por la misma causa (el aviso muestra «No se pudo preparar el modo sin conexión»). No hay regresiones atribuibles al cambio. `frontend:9` falló una vez en Chromium en una corrida anterior y pasó al repetirse: se registra como posible intermitente.

No se ejecutó Lighthouse en esta ronda final ni la auditoría de anchos 320–768 px se repitió tras la Fase 5; la última es la de la Fase 2. Quedan pendientes las pruebas en iPhone y Android reales.

## Problemas corregidos

Vista previa que no aparecía (hoja monta contenido un fotograma tarde), casilla gigante por estilo global de inputs, textos largos en tarjetas (`fitLines`), solape de la etiqueta de la medalla, selects de WebKit, pie fijo que perdía toques, aviso PWA que interceptaba toques.

## Pendiente y limitaciones

- No hay tarjeta de «desafíos completados»: no existen datos reales de desafíos terminados en el cliente.
- Compartir archivos exige HTTPS y navegador compatible; si no, se descarga.
- Sin integración directa con Instagram o WhatsApp.
- Verificación en dispositivos físicos pendiente (lista iPhone en `docs/diseno/pwa-movil-validacion.md`; en Android: instalar, compartir una tarjeta, cancelar el menú, descargar).
- `background_color` del manifiesto sigue en `#0B0F17`.

## Commits

Desde `afde537`, de más antiguo a más reciente: fd46351, 31dd679, 62867cf, adf0894, 2780da5, fd61c5e, e5ce16e, 1f2dad0, 6800bd4, c01e2f1, 3bd3cfa y el de este informe.

## Estado de Git

Rama de trabajo limpia salvo `apps/web/qa/` sin versionar a propósito. `develop`, `main` y el checkout original (`Quantify-Core`, rama `develop`, `b4b8435`) no se tocaron.

## Cómo ejecutar

Desde `apps/web`: `npm install`, `npm run dev` (o `npm run build && npm run preview`). Modo demo: en la consola del navegador, `sessionStorage.setItem("qc_demo_mode","explicit")` y recargar.

## Guía breve de demostración

1. Abrir en móvil o con ancho ≤ 800 px; mostrar la barra inferior.
2. En Hoy, completar un hábito.
3. En Logros, abrir un logro desbloqueado y pulsar «Compartir logro»; cambiar formato y estilo; descargar.
4. En Progreso, usar la sección Compartir (semana, racha, constancia, récords).
5. Pulsar ＋ y elegir «Compartir tarjeta».
6. Poner el navegador sin conexión y mostrar el aviso de pendientes y la confirmación al volver.

## Integración futura con develop

Rebase o merge de `develop` en la rama, revisando conflictos en `MainLayout.tsx`, `AnalyticsPage.tsx` y `AchievementsPage.tsx`; repetir tsc, lint, build, Vitest y E2E; abrir PR con revisión humana. Nada de esto se hizo.
