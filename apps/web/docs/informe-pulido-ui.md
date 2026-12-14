# Pulido de interfaz (diciembre de 2026)

Resumen de la fase de pulido tras la auditoría de UI/UX. Las capturas antes y después no se versionan (pueden contener datos de demostración); se generaron con Chrome y Playwright en 22 rutas, 8 tamaños (320×568 a 1920×1080) y modos claro y oscuro.

| Propuesta | Cambio | Archivos |
|---|---|---|
| A. Portada móvil | Botones apilados a ancho completo en ≤800 px; antes quedaban de 27–46 px de ancho | `welcome.css` |
| B. Palabras partidas | `main` pasa de `overflow-wrap: anywhere` a `break-word`; `anywhere` solo en texto escrito por la persona (`.habit-copy`, `.form-note`, `.caption`) | `consolidation.css` |
| C. Mapa de calor | Rejilla `minmax(0, 1fr)` y columna mínima de 220 px: se apila en vez de comprimir las celdas | `consolidation.css`, `AnalyticsPage.tsx` |
| D. Avisos PWA | El aviso informativo es una franja compacta que se cierra sola a los 8 s; actualizaciones, errores e instalación siguen fijos | `PwaControls.tsx`, `pwa.css` |
| E. Áreas seguras | `viewport-fit=cover` y márgenes con `env(safe-area-inset-*)` | `index.html`, `islands.css` |
| F. Herramientas de demostración | «Copiar suscripción» y «Probar alerta» van en una sección plegable | `ProfilePage.tsx`, `consolidation.css` |
| G. Contraste | Insignias Oro y Diamante en tema claro | `consolidation.css` |
| H. Banner | Espacio entre texto y enlace, y separación del hero | `MainLayout.tsx` |
| I. Texto de decimales | Ver [informe-geolocalizacion.md](informe-geolocalizacion.md) | `CheckInPage.tsx` |
| J. Pie de página | Enlaces de 44 px de alto | `consolidation.css`, `islands.css` |
| K. Encabezados | `h2` accesible en `/habitos` | `HabitsPage.tsx` |
| L. Pulido | Selector de archivo con los tokens del sistema; titular «Tu ritmo hoy»; gráfica centrada en su tarjeta; textos de 9–10 px subidos a 11–12 px | `consolidation.css`, `islands.css` |

Pruebas de regresión: `tests/e2e/ui-polish.spec.ts` (18 casos: portada a 320 y 390 px, escritorio, `/analisis` a 4 anchos, controles de check-in, pie, banner, aviso PWA, herramientas de Push, jerarquía de encabezados y modales, incluido el de previsualización del editor de hábitos).

Lo que no se puede dar por verificado con emulación: zonas seguras de iPhone, teclado virtual y modo standalone. Se comprueban con [validacion-manual.md](validacion-manual.md) en un dispositivo.
