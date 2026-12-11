# Continuidad de la PWA · 11/12/2026

Trabajo posterior al merge del PR #31, sobre `feature/pwa-pendientes-rubrica`. Alcance autorizado: integrar los entregables locales, resolver pendientes del prototipo y preparar/publicar la web en Vercel cuando esté disponible la conexión del proyecto.

## Cambios

- Entregables Padlet integrados con corte histórico del 07/12: seis PDF, HTML, ZIP y herramientas de regeneración. Se verificaron SHA-256 y las 16 páginas renderizadas. Los intermedios `tmp/` se conservan locales e ignorados.
- `/demo` habilita expresamente la navegación de ejemplos por pestaña, sin cuenta ni token ficticio. Entrar con Keycloak desactiva la demo. Los accesos personales sin sesión ni entrada explícita siguen protegidos. La interfaz rotula los datos de ejemplo y no anuncia persistencia en servidor.
- Apariencia disponible también desde portada; cabeceras adaptadas a 320/390 px y controles de días con área de clic sobre toda la celda. Pruebas históricas adaptadas al acceso OIDC y a los controles vigentes, con evidencia nueva en `test-results`.
- Cola optativa de avances mediante IndexedDB y cliente canónico. Conserva comando/instante/revisión/clave exactos, sin cabeceras ni tokens; no incluye evidencia. Se reenvía en ventana autenticada, no desde SW con credenciales guardadas. Conflictos y rechazos permanecen visibles. [Política de prueba y límites](../../../docs/arquitectura/adr/0011-cola-checkins-pwa-prototipo.md).
- API/identidad HTTPS admitidas fuera del loopback; sin credenciales en URLs, query ni fragmentos. `vercel.json` incluye instalación reproducible y cabecera del callback. [Guía de Vercel](../../../docs/despliegue/vercel-pwa.md).
- Inicialización AJV diferida hasta validar una respuesta, para evitar compilar esquemas al abrir la portada sin API.

## Evidencia y límites

| Comprobación nueva | Resultado |
|---|---|
| Contratos, TypeScript y build | Aprobados; incluye el validador en un chunk diferido |
| ESLint | Sin errores ni advertencias |
| Vitest | 113 pruebas, 13 archivos aprobados |
| Chrome general | 11 aprobadas en la última ejecución general y la restante aprobada al repetir el recorrido de rutas después de corregir su espera de navegación/fuentes; se verificaron las 12, sin declarar una ejecución general verde inexistente |
| Chrome OIDC/almacenamiento | 4 aprobadas, incluida IndexedDB real entre recargas |
| Chrome recuperación de desarrollo | 2 aprobadas en esta actividad |
| Chrome contra Vercel | 2 aprobadas: shell offline/exclusiones y primera visita sin red, sobre la URL pública |
| Documentación | Comprobador de enlaces, contratos y bloques aprobado; `git diff --check` sin errores |
| PDF existentes | 6 SHA-256 coincidentes y 16 páginas revisadas |

Lighthouse 13.8.0, Chrome de laboratorio, simulación móvil. Los informes HTML/JSON se conservan en `../qa/`; no se selecciona solo la mejor ejecución ni se infiere una calificación de la rúbrica:

| Informe | Destino | Rendimiento | Accesibilidad | Buenas prácticas | SEO |
|---|---|---|---|---|---|
| `lighthouse-local-2026-12-11` | loopback, base inicial | 55 | 100 | 100 | 100 |
| `lighthouse-local-optimized-2026-12-11` | loopback, inicialización AJV diferida | 79 | 100 | 100 | 100 |
| `lighthouse-local-final-2026-12-11` | loopback, chunk de validación diferido | 66 | 100 | 100 | 100 |
| `lighthouse-vercel-2026-12-11` | URL pública HTTPS | 60 | 100 | 100 | 100 |

La variación no permite atribuir toda la mejora a un único cambio. En Vercel se midieron LCP 3.9 s y bloqueo total 1720 ms; el rendimiento sigue pendiente de optimización y nuevas mediciones controladas. Las tres categorías de 100 no certifican conformidad completa ni validación de todos los dispositivos.

## Publicación realizada

Frontend estático publicado mediante la sesión Vercel existente del responsable: [quantify-core-pwa.vercel.app](https://quantify-core-pwa.vercel.app/). Vercel mostró `Deployed to Production`; se abrió y verificó la portada real. Se cargaron únicamente los 51 archivos del build público y su configuración estática, no fuentes ni `.env`. Fuente funcional: `cd0dd7cd2b157d51052942cdc27b74d6b9dfff35`. Los ajustes posteriores de documentación/tests no cambian el bundle.

[Verificación HTTP](../qa/vercel-http-2026-12-11.json): portada, `/instalar`, `/demo`, `/auth/callback`, manifest y SW responden 200 con tipos correctos; callback `no-store`, SW sin caché HTTP y `/api/v1/me` devuelve 404 en el host estático. Se preparó `npm.cmd run test:e2e:deployed` para comprobar shell offline/exclusiones y primera visita sin red en la URL pública.

El build publicado no contiene variables API/OIDC: permite portada, instalación y demostración. Las URLs Railway documentadas en la rama móvil respondieron 200 para salud de API y metadata OIDC al comprobarlas sin credenciales. Conectar cuentas desde Vercel requiere revisar compatibilidad del backend desplegado, registrar el callback exacto y autorizar el origen en CORS; esa configuración no se cambió. No se migraron datos ni se configuraron administradores remotos.

Pendientes: acceso de cuenta contra Railway desde el nuevo dominio; contrato y envío Push de servidor/VAPID; instalación manual en dispositivos; sincronización con la ventana cerrada; rendimiento Lighthouse. El proyecto Vercel se creó por carga estática y todavía no está enlazado a Git para despliegues automáticos.
