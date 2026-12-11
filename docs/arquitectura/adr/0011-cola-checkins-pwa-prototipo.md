# ADR-0011 · Avances pendientes en la PWA

Estado: propuesto; implementación optativa del prototipo académico, revisión del equipo pendiente. Fecha: 11/12/2026. Requisitos: RF-04, RN-P11/14/15/16. Amplía la prueba técnica de D-05/D-10, sin cerrar las políticas de producto D-03/D-04/D-09.

La cola HTTP recibida guardaba cabeceras de autorización y descartaba operaciones rechazadas. Se sustituye para avances por comandos de dominio en IndexedDB, sin URL, contraseña, cabeceras ni tokens. La persona debe marcar explícitamente la opción del formulario antes de conservar un avance cuando falle la red; por defecto, el fallo conserva el borrador y no encola.

El comando conserva valor absoluto, fecha de negocio, zona, instante ocurrido, revisión esperada y la misma clave idempotente. Un fallo ambiguo puede haber llegado al servidor: el reenvío utiliza exactamente el mismo comando. No se mezclan incrementos ni se actualiza el reloj al reconectar. No se muestran métricas confirmadas a partir de pendientes.

La prueba técnica admite hasta 50 registros por cuenta y reenvío automático durante 24 horas. Son límites de este prototipo, sujetos a revisión; no se trasladan al móvil ni a la política de producto. Caducar el reenvío deja el comando visible como `failed`, sin borrarlo. Los 401 y fallos transitorios preservan `pending`; 409 queda `conflict` y no se resuelve por último reloj; los demás rechazos no transitorios quedan `failed`. `synced` significa respuesta aceptada y validada por el cliente canónico.

Se reintenta al recuperar red, entrar con la misma identidad, pulsar el botón de sincronización o recibir la señal `sync` del SW. El envío ocurre en la ventana con sesión OIDC activa, nunca desde el SW sin credenciales. Web Locks serializa la lectura/reproducción y las inserciones entre ventanas compatibles; idempotencia y revisión de API siguen siendo la garantía frente a concurrencia. Cambiar o cancelar la sesión detiene la confirmación tardía local. Cerrar sesión elimina los registros de esa cuenta; si falla el almacenamiento, la UI informa y permite reintentar el cierre. La eliminación manual de todos los registros requiere confirmación visible.

La evidencia (nota, imagen, ánimo, energía) permanece en el borrador por pestaña. La cola de esta fase solo confirma el avance. Después de reenviar se puede revisar el borrador y enviarlo con la clave original; se conserva el comando original del outbox para evitar duplicar una corrección. Crear/editar hábitos, perfil, adjuntos y preferencias siguen necesitando red. El shell y la demo pueden abrir offline; el acceso a la cuenta tras recargar sigue necesitando autenticación y servicios disponibles. No se persiste un perfil como sustituto de sesión.

Validación: pruebas unitarias de reenvío exacto, errores 401/409/422/429/503, caducidad, almacenamiento fallido, ocurrencia ya pendiente y cancelación durante cierre; prueba Chrome de IndexedDB real entre recargas, aislamiento de cuenta, confirmación y borrado. No acredita entrega con la ventana cerrada ni integración contra servicios públicos.

Alternativas: mantener solo borradores; aprobar posteriormente un mecanismo de autorización en segundo plano; adoptar una biblioteca de cola cuando se cierren D-05/D-10. Esta fase reutiliza IndexedDB y el cliente OIDC existente, sin otra autenticación ni broker.
