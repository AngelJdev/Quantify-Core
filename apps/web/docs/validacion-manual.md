# Validación manual: Push real y geolocalización

Procedimientos para comprobar en persona lo que las pruebas automatizadas no ven. Los comandos parten de la raíz del repositorio. No guardes capturas con coordenadas personales en el repositorio: recorta o difumina la etiqueta de ubicación, o usa un lugar neutro.

## 1. Push real desde Chrome en macOS

Antes: Node 24 y Google Chrome. Si ya tienes `tools/push-demo/.local/vapid.json`, **no regeneres** las claves (invalidaría las suscripciones).

1. Instala el emisor y obtén la clave pública (no imprime la privada):

   ```bash
   cd tools/push-demo && npm ci
   [ -f .local/vapid.json ] || npm run keys
   node -p "JSON.parse(require('fs').readFileSync('.local/vapid.json','utf8')).publicKey"
   ```

2. Compila y sirve la PWA con esa clave (sustituye `<CLAVE>`):

   ```bash
   cd ../../apps/web && npm ci
   VITE_VAPID_PUBLIC_KEY="<CLAVE>" npm run build
   npm run preview -- --host 127.0.0.1 --port 4173
   ```

3. En Chrome abre `http://127.0.0.1:4173/demo` y luego **Ajustes → Dispositivos**. Pulsa **Activar Push** y elige **Permitir** en el aviso de Chrome. Debe decir «Estado del permiso: Concedido». (Si no aparece «Copiar suscripción», pulsa Activar Push otra vez: a veces el primer registro con FCM falla.)
4. Abre la sección plegable **Herramientas para demostración** y pulsa **Copiar suscripción**; también ahí está **Probar alerta**. Guarda la suscripción y guárdala sin pegarla en chats ni en Git:

   ```bash
   cd tools/push-demo && mkdir -p .local && pbpaste > .local/subscription.json && chmod 600 .local/subscription.json
   ```

5. Envío remoto: `npm run send -- --title "Prueba Quantify" --body "Push remoto" --url /hoy`. Debe imprimir `HTTP 201`.
6. **Notificación del sistema:** aparece en el Centro de notificaciones de macOS. Si no, revisa Ajustes del Sistema → Notificaciones → Google Chrome y que no esté activo «No molestar».
7. **Clic:** al pulsarla, Chrome enfoca la PWA o abre `/hoy`.
8. **Segundo plano:** minimiza la ventana o cambia de pestaña y repite el paso 5.
9. **Sin ventanas de la PWA:** cierra todas las pestañas/ventanas de la PWA pero **deja Chrome en ejecución** (macOS: Chrome sigue vivo en el Dock con un punto debajo; no uses Cmd+Q). Repite el paso 5. Esperado: la notificación llega, porque el Service Worker la recibe.
10. **Con Chrome cerrado del todo (Cmd+Q):** Chrome no recibe Push; el servicio push guarda el mensaje unos minutos y lo entrega al abrir Chrome. Es una limitación del navegador, no de la PWA. Si en la configuración de Chrome está activo «Seguir ejecutando aplicaciones en segundo plano», puede llegar igualmente.
11. **Cancelar:** en Ajustes → Dispositivos pulsa **Cancelar suscripción**; un nuevo envío debe responder `HTTP 410` o `404`.
12. **Permiso denegado:** en Chrome, candado de la barra → Configuración del sitio → Notificaciones → Bloquear; pulsa Activar Push: debe mostrar «Permiso de notificaciones denegado o bloqueado» y no suscribir.

Evidencia: grabación de pantalla con pasos 3–7, 9 y 11 (y la salida `HTTP 201` del emisor); no muestres el contenido de `subscription.json`.

## 2. Geolocalización en producción

Requisito común: la PWA debe servirse por **HTTPS** (Vercel lo hace) y la Permissions Policy no la bloquea: ni `vercel.json` ni `index.html` definen `Permissions-Policy`, por lo que la geolocalización está permitida en el propio sitio. Sin backend conectado basta el modo demostración para esta prueba: abre `/demo`.

Pasos comunes: abre **Check-in** de un hábito → **📍 Adjuntar GPS** → acepta el permiso → debe aparecer «Ubicación adjunta: lat, lon (±N m)» → **Guardar avance y evidencia** → en **Historial** la nota termina en `[GPS: …]`. Recarga antes de guardar: la ubicación debe conservarse. Prueba también denegar el permiso: debe verse un mensaje y poder guardar sin GPS.

- **Chrome en macOS:** Ajustes del Sistema → Privacidad y seguridad → Servicios de localización → activar y permitir Google Chrome. Después, el aviso de Chrome → Permitir. Para revocar: candado → Configuración del sitio → Ubicación.
- **Safari en iPhone:** Ajustes → Privacidad y seguridad → Localización → activar; Safari → «Al usar la app». Al pulsar Adjuntar GPS elige «Permitir». Para repetir: aA en la barra → Ajustes del sitio web → Localización.
- **PWA instalada en iPhone:** Compartir → «Añadir a pantalla de inicio»; ábrela desde el icono. Ajustes → Privacidad → Localización → Sitios web de Safari / la PWA instalada → «Al usar la app». Repite los pasos comunes dentro de la PWA. Anota si iOS vuelve a preguntar el permiso: es su comportamiento habitual.
- **Chrome en Android:** Ajustes → Ubicación activada; Chrome → Permisos de ubicación. Instala la PWA desde «Instalar app» y repite los pasos comunes desde el icono.

Evidencias para el profesor: captura de «Ubicación adjunta» y del Historial con la etiqueta recortada; grabación breve del permiso, la recarga y el guardado; captura del mensaje con el permiso denegado. Guarda las imágenes fuera del repositorio.

## 3. iPhone: zonas seguras y modo standalone

La emulación no reproduce la muesca, el indicador de inicio ni el teclado. En un iPhone con la PWA instalada comprueba: la barra superior no queda bajo la hora ni la isla dinámica; la navegación inferior flotante no se pega al indicador de inicio; en horizontal el contenido respeta los bordes; al enfocar un campo de texto, el teclado no tapa el botón de guardar (desplázate si hace falta); el aviso «Listo: la parte pública de la app ya funciona sin conexión» no tapa botones y desaparece solo. Anota cualquier solape con una captura sin datos personales.
