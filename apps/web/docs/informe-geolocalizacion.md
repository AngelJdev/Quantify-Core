# Informe de geolocalización en el registro de avances

Criterio 2.3 de la rúbrica: acceso funcional a las APIs del dispositivo. Este informe describe el flujo real de la aplicación y qué se comprobó, con qué tipo de prueba y qué queda sin verificar. No contiene coordenadas reales.

## Cómo funciona

- Pantalla: Check-in de un hábito (`/check-ins/:habitId`), [CheckInPage.tsx](../src/features/checkins/ui/CheckInPage.tsx).
- La ubicación **solo se pide cuando la persona pulsa «Adjuntar GPS»**; nunca al abrir la pantalla ni en segundo plano.
- [captureCurrentLocation()](../src/app/pwa/deviceApis.ts) llama a `navigator.geolocation.getCurrentPosition` con alta precisión (4,5 s). Si falla por algo distinto a un permiso denegado, reintenta con precisión baja (5,5 s). Devuelve latitud y longitud redondeadas a 5 decimales, la precisión en metros, la hora de la lectura y una etiqueta `lat, lon (±N m)`.
- La lectura queda en el borrador de la pestaña (`sessionStorage`), por eso sobrevive a una recarga. «Quitar» la descarta.
- Al guardar, la etiqueta se añade a la nota del avance como `[GPS: lat, lon (±N m)]`. No hay campo ni contrato propio de ubicación: viaja en `note`, como lo definió el equipo. Con sesión, esa nota va por REST al backend; sin conexión y con la casilla de pendientes marcada, el comando (con la nota) queda en la cola de IndexedDB y se reenvía desde una ventana autenticada.
- No hay seguimiento continuo, mapas ni geocercas. La ubicación no valida nada: es evidencia adjunta.

## Escenarios y resultados

| Escenario | Tipo de prueba | Resultado |
|---|---|---|
| Permiso concedido: lectura, redondeo a 5 decimales, precisión | Playwright con coordenadas simuladas (`geolocation.spec.ts`); Vitest (`geolocation.test.ts`) | Correcto |
| Persistencia tras recargar la página | Playwright, coordenadas simuladas | Correcto |
| Guardar sin conexión (modo demostración) y ver `[GPS: …]` en el historial | Playwright, coordenadas simuladas | Correcto |
| «Quitar» evita que se guarde la ubicación | Playwright | Correcto |
| Permiso denegado, ubicación no disponible, tiempo agotado, navegador sin soporte | Playwright (errores simulados) y Vitest | Mensaje claro, sin coordenadas, el botón sigue activo y se puede guardar sin GPS |
| Permiso no concedido en Chrome real | Playwright con la API real de Chrome, sin permiso | La solicitud se rechaza sin bloquear la pantalla |
| Lectura con la API real de Chrome en macOS (Location Services) | Prueba manual guiada con Playwright, Chrome con ventana, sin simulación | Coordenadas finitas y precisión de decenas de metros; los valores no se registran |
| Reintento con precisión baja; sin reintento si el permiso se deniega | Vitest | Correcto |

## Correcciones hechas

1. `capturedAt` usaba la hora actual aunque el navegador respondiera con una posición en caché (hasta 5 minutos con `maximumAge`). Ahora usa `position.timestamp`, la hora de la lectura.
2. El mensaje de «ubicación no disponible» decía que Windows la había reportado, aunque se usara macOS, Android o iOS. Ahora es neutro.

El resto de la implementación no se modificó.

## Texto de ayuda sobre decimales

La frase «Precisión soportada hasta tres decimales» de la pantalla de check-in se refería al **valor acumulado** del hábito, no a la ubicación, y no había un límite real (el campo acepta decimales y el contrato dice «precisión por definir»). Ahora dice «Puedes escribir decimales en el valor». Junto a la ubicación adjunta se aclara que los decimales de las coordenadas son solo formato y que la precisión real es la de ± metros que informa el dispositivo.

## Sin verificar o fuera de alcance

- Ubicación física real en un teléfono (Android, iPhone, PWA instalada): se prueba con [validacion-manual.md](validacion-manual.md).
- Envío REST de la nota con la ubicación y reenvío tras reconectar con **backend y sesión reales**: no se ejecutó (la API pública aún no admite el origen de Vercel). La cola y su reenvío están cubiertos por `checkin-outbox.test.ts` y `offline-queue.test.ts`; la nota viaja dentro del comando.
- Una posición en caché de hasta 5 minutos puede entregarse si la lectura fresca falla; se informa su hora real, pero no se descarta.
- La nota con GPS comparte el límite de tamaño de `note`; no se añadió validación nueva.
