# PWA móvil: validaciones pendientes y checklist de dispositivo

Cierre de la Fase 2 (rama `feature/pwa-movil-compartir-logros`). Lo automatizado y lo emulado no sustituye a un dispositivo real.

## Estado de la validación

| Área | Resultado |
|---|---|
| tsc, lint, build, Vitest (145) | OK |
| E2E Chromium completo | 72 pasan; `frontend.spec.ts:9` falló una vez por carga y pasó al repetirla sola |
| Auditoría responsive + axe (240 páginas) | 0 desbordes, 0 violaciones |
| WebKit completo vs base `afde537` | Los 10 fallos de la rama también fallan en la base (sin regresiones): `toBeFocused` por Safari (4), `newCDPSession` solo Chromium (2), Service Worker bloqueado en WebKit (4) |

## Pendientes para el cierre final del proyecto

- `frontend.spec.ts:9`: posible fallo intermitente de carga (la ruta lazy quedó en "Cargando…" más de 5 s a 1440 px oscuro). No se considera corregido; vigilar en la próxima suite completa.
- Repetir la suite completa de WebKit tras los últimos cambios del bloque D (foco del editor, selects); la última quedó interrumpida.
- Insignia social: solo verificada con prueba unitaria (`tests/social-badge.test.tsx`). El contador lo alimenta la API conectada, no la demo; falta verla en pantalla con una cuenta conectada.
- Selects en WebKit: ahora miden 45 px con apariencia propia; confirmar en iOS real.
- Teclado virtual: la barra inferior se oculta con un campo enfocado. En Android, si se cierra el teclado con "atrás" el campo conserva el foco y la barra sigue oculta hasta tocar fuera; confirmar en dispositivo.
- Fase 3 (Progreso, Historial): WebKit de `mobile-progress` pasa; `mobile-history` en WebKit sin ejecutar. Gestos reales de dedo (arrastre horizontal con scroll vertical) y la zona táctil de ~43 px del mapa de calor sin probar en dispositivo. Celdas del mapa de calor: 28 paradas de tabulador, sin navegación con flechas. Sin navegación a periodos anteriores (solo Semana/Mes actuales). Capturas claras de Historial y tarjeta de racha sin revisar.
- Fase 3 (Logros): WebKit y Chromium de `mobile-achievements` pasan. Pendiente: captura clara y detalle abierto sin revisar; barra de progreso de medallas bloqueadas solo en detalle y "Próximos logros"; categorías en 4–5 filas de chips; sin estado de carga propio (las 36 definiciones siempre existen); BottomSheet sin probar con gestos reales de dedo.
- iPhone: checklist siguiente. Android: sin dispositivo, pendiente.
- Lighthouse y optimización de rendimiento: reservados para su fase.

## Checklist iPhone (Fase 2)
Safari: abrir la URL de la app → luego Compartir → "Añadir a pantalla de inicio" para el modo PWA.
Marca ✔/✘ y anota modelo de iPhone e iOS.

## Safari y PWA instalada (repetir ambos)
1. Barra inferior: 4 destinos + ＋ centrado; no la tapa la barra de Safari ni el indicador de inicio.
2. ＋ abre la hoja: Registrar avance, Nuevo hábito, Asistente IA. Se cierra con arrastre, tocando fuera y con el botón.
3. Insignia en Social cuando haya solicitudes/retos pendientes (necesita cuenta conectada).
4. Hoy: anillo y "X de Y hábitos" coinciden con las tarjetas; "+paso" y "Completar hoy" cómodos con una mano.
5. Vibración al registrar (Safari iOS no vibra; es esperado).
6. Aviso PWA no tapa botones y se cierra al desplazar.

## Teclado virtual
7. /nuevo: al tocar "Nombre" la barra inferior se oculta y Cancelar/Previsualizar quedan visibles; no hay zoom al enfocar.
8. Meta diaria abre teclado numérico decimal.
9. Selectores (Unidad, Momento, Color): altura cómoda, chevron visible, selector nativo de iOS.
10. Al cerrar el teclado la barra inferior reaparece.

## Áreas seguras y orientación
11. Cabecera no choca con la isla dinámica/notch; el último contenido de cada pantalla es alcanzable sobre la barra.
12. Girar a horizontal: sin desbordes ni controles tapados.

## Pérdida de datos
13. Escribir un nombre y tocar Cancelar → pide confirmar. Sin cambios → sale directo.
14. Con cambios, cambiar de pestaña interna y volver a /nuevo → el borrador sigue.

## Sin conexión
15. Con la app abierta, activar modo avión → Completar un hábito: se refleja al instante.
16. Desactivar modo avión → el avance se sincroniza (sin duplicar).
17. Cerrar la PWA en modo avión y reabrirla: carga el shell.

## Tema
18. Claro y oscuro (ajustes del sistema): contraste legible en Hoy, Hábitos y formulario.

Android: pendiente (sin dispositivo).

### Fase 4A: PWA instalada (puntos adicionales para iPhone)
19. PWA instalada en tema claro: la hora y los iconos de la barra de estado se leen sobre la banda azul; en oscuro, sobre la banda oscura.
20. Notch/Dynamic Island: la cabecera no queda bajo la isla; en horizontal tampoco bajo los laterales.
21. Al abrir la PWA, el aviso "ya funciona sin conexión" dura ~5 s y se puede tocar el contenido que queda bajo él.
22. Al arrastrar hacia abajo en la parte superior no hay rebote que desmonte la cabecera.
23. Color de la barra del sistema (Android/Chrome) cambia al alternar el tema.
