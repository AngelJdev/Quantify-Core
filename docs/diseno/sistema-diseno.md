# Sistema de diseño

**Movimiento y material opcional · 20/11/2026:** [Liquid Glass configurable, presentación sólida y preferencias de accesibilidad](materiales-movimiento.md). La PWA mantiene la estructura y colores canónicos; los tokens de experiencia se centralizan junto a los de identidad.

**Revisión Flutter en OPPO · 23/11/2026:** `mobile-effects.json` versión 4 aumenta presencia del cristal mediante opacidades, fondo y reflejos, con intensidad inicial 75 %. Conserva superficies sólidas en alto contraste y solo dos filtros de desenfoque. Icono y splash Android proceden de la Q canónica; la Q centrada se desplaza y revela UANTIFY para formar QUANTIFY durante dos segundos y da paso a la bienvenida con un fundido de 600 ms y se omite con movimiento reducido. [Alcance y verificación móvil](../../apps/mobile/README.md). Es una revisión del prototipo, pendiente de feedback visual; no redefine la identidad ni acredita rendimiento nativo.

**Distribución general del 17/11/2026:** [composición de las 33 pantallas](../GUI/COMPOSICION-GENERAL.md), con login editorial, columnas adaptadas al rail y paneles de contexto por tarea. Los valores nuevos de geometría y titular de acceso se centralizan en tokens 0.4.2.

**Composición de entrada · 17/11/2026:** [bienvenida, carga y vistas breves](../GUI/ENTRADA.md). La extensión de titulares y movimiento del prototipo está centralizada en `packages/design-tokens/preview.json.prototypeEntry`; no redefine la paleta ni los ocho estilos base de la guía. La actualización del archivo remoto de Figma sigue pendiente.

**Estado: guía de implementación propuesta para V2.0.** Los colores base proceden de la identidad del proyecto; los componentes descritos todavía no son una biblioteca instalada. Las decisiones abiertas se indican para que desarrolladores y agentes no generen estilos incompatibles.

## Principios de experiencia

1. La acción principal de una pantalla debe ser reconocible y tener un resultado verificable. Mostrar “Guardado” solo tras confirmación; usar “Pendiente de sincronizar” para datos locales.
2. Mantener consistencia de lenguaje y comportamiento entre React y Flutter. Adaptar la distribución al espacio disponible, sin ocultar acciones esenciales por plataforma.
3. Pedir consentimiento específico, comprensible y revocable. Una autorización del sistema operativo no reemplaza el consentimiento de tratamiento.
4. Conservar contexto al corregir un error o volver del detalle. Una confirmación explica la consecuencia y permite cancelar sin aplicar cambios.
5. Priorizar información sobre hábitos, periodos y evidencia. Las recomendaciones presentan sus límites y no expresan diagnósticos.

## Base visual

La [galería visual](../GUI/index.html) y su [índice GUI](../GUI/README.md) dan acceso a los cuatro lienzos de [identidad](../GUI/identidad/README.md) y a las [pantallas móviles](../GUI/prototipos/movil/README.md). Por solicitud del proyecto, **Inter** queda definida para toda la interfaz de esta entrega; el archivo WOFF2 se sirve localmente. Los [tokens](../../packages/design-tokens/preview.json) registran la familia y los roles; todavía no constituyen una biblioteca de componentes React/Flutter.

Consultar los [tokens](../../packages/design-tokens/README.md) antes de elegir un color. Usar nombres por propósito (`color.action.primary`, `color.text.primary`) y no copiar HEX en cada componente. Una variante de tema necesita contrastes comprobados para texto, iconos, bordes interactivos, foco y estados.

Propuesta para validar con pantallas reales, **pendiente de aprobación**:

| Aspecto | Propuesta inicial | Criterio de cierre |
|---|---|---|
| Tipografía | Inter Variable local; familia definida para la entrega GUI | Aplicar el mismo archivo a todos los textos; conservar escalado accesible al implementar clientes |
| Espaciado | Escala base de 4 unidades con pasos 4, 8, 12, 16, 24, 32 y 48 | Formularios y listas a tamaños compactos y amplios |
| Tamaño de texto | Texto base equivalente a 16 CSS px en web, respetando escalado nativo móvil | Zoom, texto grande y densidad sin recortes |
| Radios | Pocos niveles semánticos para controles, tarjetas y diálogos | Revisión visual; no inferirlos de la demo |
| Iconos | Una familia con licencia y semántica verificadas | Compatibilidad web/Flutter y etiquetas accesibles |
| Distribución | Una columna en espacio compacto; paneles adicionales si el contenido cabe | Breakpoints derivados de contenido, no de marcas de dispositivo |
| Movimiento | Transiciones breves y opcionales, sin comunicar información solo por animación | Preferencia de movimiento reducido y pruebas de interacción |

Las propuestas no autorizan librerías, fuentes ni dependencias externas. La selección final se registra junto con su versión y forma de distribución.

## Fundamentos móviles

Fase 1 de la optimización móvil de la PWA (rama `feature/pwa-movil-compartir-logros`). Los valores viven en [`packages/design-tokens/mobile.css`](../../packages/design-tokens/mobile.css); no redefinen la paleta.

| Token | Valor | Regla de uso |
|---|---|---|
| `--qc-touch-target` | 44 px | Alto/ancho mínimo de controles que se pulsan en punteros gruesos (`pointer: coarse`). Un control denso conserva su tamaño visual y amplía la zona táctil con `::before` (interruptores). |
| `--qc-space-1…8` | 4–32 px | Rejilla de 4 px para márgenes y separaciones nuevos. |
| `--qc-text-caption` | 12 px | Mínimo para texto de apoyo (etiquetas, insignias, notas). No se usan tamaños menores en la app autenticada. |
| `--qc-text-control` | 16 px | Tamaño de `input`, `select` y `textarea` en móvil/táctil: con menos, iOS amplía la página al enfocar. |
| `--qc-safe-*` | `env(safe-area-inset-*)` | Áreas seguras del dispositivo; usar estos nombres en lugar de repetir `env()`. |
| `--qc-shell-gutter`, `--qc-header-height` | 16 px, 56 px | Margen lateral y cabecera compacta de la app en ≤ 800 px. |
| `--qc-sheet-*` | radio 28 px, 280 ms | Hoja inferior ([`BottomSheet`](../../apps/web/src/shared/ui/BottomSheet.tsx)). |

**Cabecera compacta (≤ 800 px).** Muestra marca, nombre corto de la sección, avisos y menú. El `h1` largo sigue en el DOM, oculto visualmente, como nombre de la vista y destino del foco. El banner de demostración es una franja de una o dos líneas. Tema y apariencia pasan al menú.

**Barra inferior móvil.** Hoy · Progreso · ＋ · Social · Perfil, en la isla flotante. El ＋ abre una hoja de acciones rápidas (registrar avance, nuevo hábito, asistente IA). Social conserva la ruta `/amigos` y la insignia de pendientes; IA hábitos queda en el ＋ y en el menú. Las rutas anidadas marcan su destino (p. ej. Logros → Progreso).

**Pantalla Hoy (móvil).** Resumen del día con anillo y "X de Y hábitos" calculados con los hábitos mostrados, KPIs en rejilla 2×2 y tarjetas con estado (`data-status` pendiente / parcial / cumplido) que se leen también por texto, no solo por color. Cada tarjeta ofrece +paso y "Completar hoy" (48 px) y, en segunda fila, Evidencia y Gráficas. Al registrar: pulso en la tarjeta (solo con movimiento permitido), vibración y aviso `role="status"` oculto visualmente. Acceso al asistente IA bajo la lista; estados de carga (esqueletos), error y vacío con acciones. El aviso PWA informativo se cierra al desplazarse. Estilos en `features/dashboard/ui/today.css`, solo bajo 800 px.

**Hábitos y formulario (móvil).** Cantidades con `formatQuantity` (`features/habits/data/units.ts`: "+1 vaso", "+5 min"). El formulario mantiene su pie (Cancelar / Previsualizar) fijo sobre la barra inferior, que se oculta mientras un campo tiene el foco; campos a 44 px+, `inputmode="decimal"` en la meta. La previsualización y la confirmación "¿Descartar los cambios?" usan `BottomSheet`; Cancelar sin cambios es un enlace, con cambios abre la confirmación, y `beforeunload` avisa al cerrar la pestaña. El borrador por sesión ya existente se conserva. Estilos en `features/habits/ui/habits-mobile.css`, solo bajo 800 px.

**Perfil y gráficas (móvil).** Pestañas de ajustes en rejilla 2×2, selector de archivo apilado y etiquetas sin salto de línea (`profile-mobile.css`, `foundations.css`). Los `select` del editor usan apariencia propia con chevron para respetar los 44 px en WebKit. Validaciones pendientes y checklist de iPhone: [pwa-movil-validacion.md](pwa-movil-validacion.md).

**Progreso (móvil).** La gráfica (`Chart`) se recorre con toque, arrastre horizontal o flechas/Inicio/Fin; el día elegido (por omisión hoy) se muestra en una línea `role="status"` bajo la gráfica, y el `title` del hover solo queda en escritorio. El mapa de calor usa botones con `aria-pressed` y muestra fecha y porcentaje al tocar. Periodo y hábito a ancho completo; el cumplimiento ocupa una fila y las otras métricas van a la par. Solo se usan los cálculos existentes. Estilos en `features/analytics/ui/analytics-mobile.css`.

**Historial y rachas (móvil).** El historial agrupa por día (encabezado solo en móvil), muestra un resumen "N registros · M metas cumplidas" derivado de los registros filtrados y filtros a ancho completo; incluye esqueleto de carga. La racha actual y la mejor tienen tarjeta propia en Progreso (solo móvil). Las celdas del mapa de calor miden ~36 px con zona táctil ampliada a ~43 px mediante `::after`: 44 px reales no caben en 7 columnas; cumple WCAG 2.2 AA (24 px) y no el objetivo de 44 px. Estilos en `features/history/ui/history-mobile.css`.

**Logros (móvil).** Colección en rejilla de 3 columnas: medalla en color y borde de nivel si está desbloqueada, apagada si está bloqueada. Tocar una medalla abre un `BottomSheet` con descripción, progreso y regla (botón `.qc-achievement-open`, solo móvil). "Próximos logros" lista los 3 bloqueados con más progreso real. `AchievementMedal` (medalla + insignia de nivel/XP) es presentacional y está pensado para reutilizarse en tarjetas compartibles; todavía no se comparte nada. Estilos en `features/achievements/ui/achievements-mobile.css`.

**PWA instalada.** El `theme-color` sigue el tema (claro `#275BC0`, oscuro `#0B0F17`, los mismos del manifest y los tokens). En modo standalone una banda de la altura de la zona segura superior, del color del tema, mantiene legible la barra de estado translúcida de iOS; además se desactiva el rebote de desplazamiento. El aviso PWA informativo en móvil no intercepta toques (solo su botón), dura 5 s y se cierra al desplazar. Manifest, iconos y Service Worker no cambian. Modo standalone real, notch y Dynamic Island solo se verifican en dispositivo: ver [pwa-movil-validacion.md](pwa-movil-validacion.md).

**Conectividad (4B).** `ConnectionStatus` (`app/pwa/`) sustituye al aviso fijo: sin red indica cuántos avances esperan sincronizar y, al volver, muestra "Conexión restablecida" (con el número que se está sincronizando) 4 s. La cola, el Service Worker y la sincronización no cambian; `tests/checkin-retry.test.ts` verifica que los reintentos usan la misma clave idempotente, que reencolar no duplica y que dos vaciados simultáneos envían una sola vez.

**BottomSheet.** `<dialog>` modal controlado (`open`/`onClose`): Escape, botón, pulsación fuera y arrastre de la cabecera cierran; el foco entra al título y vuelve al disparador (quien abre debe enfocarlo al pulsar, porque Safari no enfoca botones); el contenido se desplaza dentro de la hoja; respeta áreas seguras, teclado virtual (`visualViewport`) y movimiento reducido (la duración sale del CSS). No debe mostrar acciones que aún no funcionen.

**Pruebas.** Emulación (Chromium y WebKit de Playwright) y unitarias; no sustituyen a Safari de iOS ni a Chrome de Android en dispositivo físico. Informe de la fase: `apps/web/qa/fase-1-movil/`.

## Catálogo de componentes

### Revisión documental de islas · 16/11/2026

Por solicitud del proyecto, sketches y wireframes presentan bloques separados, cabecera como isla y navegación móvil flotante en píldora. La [especificación de revisión](../GUI/ISLAS.md) reúne cotas y fuentes: viewport móvil 390 × 844 px, margen de 24 px, separación de 12 px y píldora 342 × 72 px con radio de 36 px. Su fuente compartida es `packages/design-tokens/preview.json.prototypeIslands`, con estado documental. La implementación deberá sumar el área segura inferior y reservar espacio de contenido para impedir que la navegación tape acciones, además de comprobar teclado y texto ampliado. La PWA de 1280 × 900 px incorpora las referencias de video revisadas: rail expandido de 208 px o compacto de 72 px, cuatro indicadores, panel principal y contexto lateral. Las vistas de código agrupan entrada y feedback en una tarjeta. Estos valores son geometría de prototipo en revisión; los adaptadores y tokens de producto siguen pendientes.

| Componente | Contrato visual y de interacción | Estados necesarios |
|---|---|---|
| Navegación de aplicación | Sección actual, enlaces con nombre, retorno coherente, acceso a sesión | Activo, foco, acceso restringido, espacio compacto |
| Botón de acción | Verbo concreto; una acción principal por bloque; icono acompañado de nombre | Normal, hover en web, foco, presionado, ocupado, deshabilitado con motivo |
| Campo de formulario | Etiqueta persistente, ayuda, unidad, requerido y error asociado | Vacío, editado, válido, inválido, solo lectura, deshabilitado |
| Selector de días y meta | Selección legible por texto/estado; unidad visible y ayuda sobre programación | Sin selección, seleccionado, inválido, bloqueado |
| Tarjeta de hábito | Nombre, avance/meta, unidad, programación y estado del día | Programado, parcial, completo, pausado, archivado, pendiente de sincronizar |
| Control de check-in | Expresa valor acumulado del día y confirma resultado del servidor | Editando, enviando, confirmado, pendiente, conflicto, rechazado |
| Tarjeta de métrica | Valor, unidad, periodo y fecha de actualización | Carga, disponible, sin registros, dato insuficiente, desactualizado |
| Gráfica / calendario | Título, ejes/leyenda, periodo y resumen o tabla equivalente | Sin datos, parcial, selección, carga, error |
| Recomendación | Propuesta, fundamento, fuentes/ventana cuando existan, límites y decisión | No elegible, carga, disponible, sin resultados, personalizando, pendiente, resuelta |
| Aviso y banner | Mensaje breve, consecuencia y acción útil; prioridad explícita | Informativo, confirmación, advertencia, error, offline |
| Diálogo de confirmación | Acción y entidad nombradas; efecto explicado y cancelación visible | Abierto, validación, enviando, error; foco al abrir y restauración al cerrar |
| Centro de avisos | Origen, fecha, lectura y destino; no prometer entrega externa | Vacío, no leído, leído, destino ya no disponible |
| Control de consentimiento | Finalidad, datos, opción voluntaria y forma de retirar | Activo, desactivado, pendiente de guardar, error, permiso SO denegado |
| Estado de dispositivo | Compatibilidad, vínculo, permisos y última sincronización | No vinculado, vinculando, sin permiso, offline, sincronizado, revocado |
| Tabla administrativa | Filtros y paginación por contrato; datos operativos permitidos | Carga, vacío, error, cambio pendiente, permiso insuficiente |
| Evento de auditoría | Fecha, actor permitido, acción, entidad, motivo y correlación | Consulta/filtrado; sin edición o borrado de eventos desde UI |

Los nombres son contratos de experiencia, no nombres obligatorios de clases. Extraer un componente compartido cuando represente el mismo comportamiento; evitar copias de formularios con validaciones divergentes.

## Estados y redacción

```mermaid
flowchart TD
  OPEN[Abrir vista] --> LOAD[Cargando]
  LOAD --> DATA[Datos disponibles]
  LOAD --> EMPTY[Sin resultados]
  LOAD --> ERROR[Error con acción de recuperación]
  DATA --> EDIT[Editar borrador]
  EDIT --> SEND[Enviando]
  EDIT --> PENDING[Pendiente sin conexión]
  SEND --> DONE[Confirmado por servidor]
  SEND --> CONFLICT[Conflicto: revisar versión]
  SEND --> ERROR
  PENDING --> SEND
```

| Situación | Mensaje orientativo | Acción |
|---|---|---|
| Sin hábitos | “Todavía no tienes hábitos.” | Crear hábito |
| Sin registros en periodo | “No hay registros para este periodo.” | Elegir periodo; no dibujar una tendencia ficticia |
| Check-in sin conexión | “Avance pendiente de sincronizar.” | Ver pendientes o reintentar |
| Respuesta perdida | “Aún no pudimos confirmar el guardado.” | Reintentar la misma operación idempotente |
| Conflicto | “Este hábito cambió en otro dispositivo.” | Revisar información actual antes de guardar de nuevo |
| Datos insuficientes para IA | “Aún no hay información suficiente para una recomendación.” | Explicar requisito vigente sin inventar evidencia |
| Consentimiento desactivado | “Activa el análisis si quieres recibir recomendaciones.” | Revisar finalidad y elegir voluntariamente |
| Sesión vencida | “Tu sesión terminó. Inicia sesión para continuar.” | Acceso; no revelar datos privados tras cerrar sesión |
| Permiso denegado | “Tu cuenta no tiene acceso a esta acción.” | Volver a una sección permitida |

Los mensajes son ejemplos de tono; deben corresponder al código de error contractual y a la acción real. No mostrar detalles internos, tokens, SQL ni excepciones de infraestructura.

## Accesibilidad

Objetivo de producto: **WCAG 2.2 nivel AA** en web y criterios equivalentes comprobables en móvil. La conformidad debe probarse; esta guía no la declara conseguida. Como base, validar texto normal con contraste de al menos 4.5:1 y texto grande de 3:1; componentes y estados visuales relevantes requieren su evaluación específica. [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

- Dar nombre, función y estado accesible a cada control. Preferir HTML semántico en web y semántica nativa de Flutter.
- Permitir completar recorridos con teclado, mantener orden lógico y foco visible; no ocultarlo bajo barras fijas ni atraparlo fuera de diálogos modales.
- Los diálogos reciben foco, admiten cancelación apropiada y devuelven foco al control que los abrió. Un modal abierto no permite interactuar con el contenido de fondo.
- Identificar errores junto al campo y en un resumen cuando el formulario lo necesite; conservar el dato corregible. No depender de un mensaje temporal para errores que requieren acción.
- Comunicar carga y confirmaciones a lectores de pantalla sin anunciar cada cambio de progreso repetidamente.
- Reflujo y texto grande deben conservar contenido y acciones. Probar zoom al 200 % y reflujo a 320 CSS px en web; para tablas o gráficas que requieran dos dimensiones, ofrecer controles y alternativa legible.
- WCAG 2.2 AA establece un mínimo de 24 × 24 CSS px para objetivos de puntero, con excepciones específicas. Como objetivo de comodidad del proyecto se propone 44 × 44 CSS px en web táctil y 48 unidades lógicas en móvil, por validar en diseño. [Criterio de tamaño mínimo](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html).
- Respetar movimiento reducido; no usar parpadeos, sonido o háptica como única señal. Distinguir estados también mediante palabras, iconos o patrones.
- Cada gráfica ofrece resumen de tendencia y valores consultables. Anunciar unidad, periodo y ausencia de datos; no depender de hover ni color.

En Flutter, probar TalkBack/VoiceOver, escalado de texto, etiquetas y API de pruebas de accesibilidad en dispositivos representativos. [Pruebas de accesibilidad Flutter](https://docs.flutter.dev/ui/accessibility/accessibility-testing).

## Entrega y evolución

### Material y movimiento del prototipo Flutter V2

El [prototipo móvil V2](../../apps/mobile/docs/prototipo-v2-2026-11-20.md) conserva los colores y geometría de `preview.json`. En la entrega inicial del 20/11, [mobile-effects.json](../../packages/design-tokens/mobile-effects.json), versión 1 y alcance `flutter-visual-prototype`, definía radio de superficie 28, sigma de desenfoque 6–14 e intensidad inicial 0.6; navegación 340 ms, entrada de página 360 ms y respuesta 220 ms. La revisión vigente del 23/11 se describe al inicio de esta guía y en el README móvil. Son valores de demostración, pendientes de aprobación para producto.

Liquid Glass es opcional: luz, bordes y transparencia, con desenfoque limitado a cabecera y navegación flotantes. El modo de efectos ligeros elimina el desenfoque; alto contraste utiliza material sólido. Movimiento reducido del sistema o manual elimina las transiciones propias. Las preferencias son locales a esta sesión, y no sustituyen pruebas de contraste, accesibilidad ni rendimiento en dispositivos. La generación y sus comprobaciones están documentadas en el [README móvil](../../apps/mobile/README.md).

Un componente se incorpora con descripción, variantes, estados, permisos, ejemplos de contenido y evidencia de accesibilidad. Un cambio compartido actualiza tokens, consumidores y referencias del mismo concepto. Versionar las capturas indicando si son sketch o producto, rol, pantalla, ambiente y commit.

Pendientes: biblioteca de componentes, tipografía, radios, escalas finales, iconografía, temas aprobados, breakpoints y proceso de revisión visual. Registrar la decisión y la evidencia en [arquitectura](../arquitectura/decisiones-pendientes.md).

[Índice de diseño](README.md) · [Recorridos](recorridos.md) · [Recursos gráficos](../../assets/images/README.md)

### Tarjetas para compartir (Fase 5 y 6)

Quantify genera imágenes PNG de logros y estadísticas directamente en el dispositivo, con Canvas 2D, sin dependencias nuevas y sin enviar datos a ningún servicio externo.

**Arquitectura** (`apps/web/src/features/share/`):

- `cardModel.ts`: tipos de tarjeta (medalla, racha, semana, mes, constancia, récords), formatos (1080×1920, 1080×1080, 1080×1350), texto anónimo para compartir y nombre de archivo.
- `renderCard.ts`: dibujo puro sobre un canvas, con paletas clara y oscura y ajuste de textos largos (`fitLines`) para evitar recortes.
- `shareFile.ts`: Web Share API con archivos (verifica `navigator.canShare`), descarga como alternativa y manejo de cancelación.
- `ShareSheet.tsx`: hoja inferior con vista previa, selector de formato y estilo, y botones Compartir, Descargar imagen y Copiar texto, con estados de generación, éxito y error y bloqueo de pulsaciones dobles.

**Puntos de entrada**: detalle de un logro desbloqueado (Logros), sección «Compartir» en Progreso y la acción «Compartir tarjeta» del botón ＋.

**Privacidad**: la tarjeta es anónima por omisión. No incluye correo, nombre, identificadores internos ni datos sociales. Las tarjetas de semana y mes tienen la opción «Mostrar solo porcentajes». Nada se publica automáticamente; la persona decide si comparte o descarga.

**Limitaciones**: compartir archivos requiere HTTPS y un navegador compatible; si no, se descarga la imagen. No hay integración directa con Instagram ni WhatsApp: se usa el menú nativo del sistema. No se implementó la tarjeta de «desafíos completados» porque no hay datos reales de desafíos terminados disponibles en el cliente. Los ejemplos exportados se guardan localmente en `apps/web/qa/fase-5-tarjetas/` (sin versionar).

**Verificación en dispositivo (pendiente)**: en iPhone y Android, abrir una tarjeta, pulsar Compartir y confirmar que aparece el menú nativo con la imagen; cancelar el menú sin error; descargar y revisar la imagen en la galería.
