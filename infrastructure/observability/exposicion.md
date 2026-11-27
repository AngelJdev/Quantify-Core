# Pulso en vivo de Quantify Core

Dashboard local para exposición, actualizado cada 5 segundos, con período inicial de 15 minutos. Su fuente es la API NestJS instrumentada y Prometheus; Loki conserva los eventos técnicos minimizados. No carga usuarios, tráfico ni resultados ficticios.

## Abrir y presentar

Desde la raíz, Docker Desktop iniciado y configuración local existente:

```powershell
node scripts/dev-base.mjs docker-up
node scripts/observability.mjs up
node scripts/observability.mjs status
```

Web: http://localhost:5173/. Grafana: http://localhost:3300/d/core-local. Para proyectar sin navegación lateral, usar http://localhost:3300/d/core-local?kiosk. El usuario es `quantify-operator`; la clave permanece en `infrastructure/observability/.env.local`, sin copiarla a diapositivas ni capturas. La configuración del dashboard se provisiona desde `grafana/dashboards/core.json` y es la página inicial de Grafana.

1. Mostrar **API + base de datos** y explicar el intervalo de actualización.
2. Abrir Quantify en otra ventana e iniciar sesión mediante Keycloak con una cuenta de prueba existente. Consultar hábitos o el perfil conectado. Navegar por fixtures de demostración no cuenta como actividad autenticada.
3. Volver al panel: observar usuarios activos, peticiones/minuto y rutas utilizadas. Puede tardar un scrape (5 s); las tasas requieren al menos dos muestras y usan una ventana de 1 minuto.
4. Mostrar el tiempo p95: aproximadamente el 95% de las respuestas tarda menos que ese valor. No es tiempo de renderizado del navegador.
5. Explicar 4xx (acceso/solicitud) y 5xx (servidor). No generar fallos ni carga artificial para aparentar usuarios reales.

## Definiciones y límites

| Indicador | Qué representa |
|---|---|
| Usuarios activos, 5 min | Perfiles distintos establecidos por el guard después de verificar JWT y estado activo, con al menos una respuesta 2xx de aplicación en los últimos 300 s. No son sesiones abiertas, visitantes anónimos ni cuentas registradas. |
| Peticiones/minuto | Promedio de 1 minuto de respuestas completadas, multiplicado por 60; excluye `/api/v1/health/*` y OPTIONS. Incluye rutas desconocidas y denegaciones. |
| Peticiones del período | `increase` extrapolado sobre el período elegido: aproximación, redondeada para presentación. |
| Respuestas exitosas | Porcentaje 2xx/3xx sobre el tráfico de aplicación; sin tráfico no hay porcentaje calculable. |
| Mediana / p95 | Cuantiles estimados del histograma de duración en ventana de 2 minutos, mostrados en ms. |
| Peticiones en curso | Solicitudes de aplicación aún abiertas al instante del scrape; libera también conexiones abortadas. Puede ser cero aunque haya tráfico breve entre muestras. |
| API + base de datos | Scrape de API disponible y último sondeo SQL exitoso. No verifica la sesión Keycloak ni todos los componentes. |
| Rutas más usadas | Top 6 por incremento estimado del período, con rutas normalizadas sin IDs. |

**Privacidad y retención de actividad:** el proceso conserva solo HMACs de IDs de perfil y tiempos monotónicos, con clave aleatoria por arranque. Caducan al cumplir 5 minutos, se depuran en cada scrape y no se exportan ni se registran en logs. El almacenamiento está limitado a 10000 entradas; al saturarse se omiten perfiles nuevos hasta liberar espacio. `quantify_active_users_overflow_total` hace visible esa pérdida: si crece, el total es un límite inferior. La actividad se reinicia al reiniciar la API. No sumar este gauge entre réplicas para calcular personas únicas; esta definición está limitada al laboratorio de una instancia.

Se exportan `quantify_active_users_5m`, `quantify_active_users_overflow_total` y `quantify_http_in_flight`, sin etiquetas personales, además de los contadores/histogramas técnicos existentes. No cambian contratos REST, autorización ni datos de negocio. No se consulta contenido de hábitos ni biometría para el dashboard.

Cero significa ausencia observada de actividad; **Sin datos** indica falta de señal y **Sin tráfico** indica que no se puede calcular el porcentaje/percentil. La tarjeta de disponibilidad ayuda a distinguir una API caída. Una tasa requiere historia suficiente; abrir el panel inmediatamente después del primer arranque puede mostrar vacíos.

## Validación reproducible

```powershell
npm.cmd run build --prefix services/api
node --test services/api/tests/observability.test.cjs
git diff --check
```

La suite comprueba deduplicación, expiración a 300 s, límite de memoria, exclusión de solicitudes sin perfil/errores/sondeos, liberación de conexiones abortadas y ausencia de identificadores/tokens en métricas. Para comprobar el sistema desplegado, consultar `/api/v1/health/ready`, verificar el target `core-api` en Prometheus y abrir el dashboard autenticado. No atribuir actividad de personas a una prueba sintética.

Validación local del 26/11/2026: build y suite completa de API, 40 pruebas correctas; comprobador documental correcto; dashboard provisionado accesible por API autenticada y revisado en Chrome a 1600 × 1050, con estado «Operativa» y manejo de ausencia de tráfico. Las consultas PromQL del dashboard se ejecutaron contra Prometheus sin errores. Una consulta de comprobación a `/api/v1/me` sin sesión produjo 401 y actividad autenticada cero. No se ha validado todavía el recorrido con una cuenta de la exposición ni una instalación con múltiples instancias.

Referencias: [modelo JSON de Grafana](https://grafana.com/docs/grafana/latest/visualizations/dashboards/build-dashboards/view-dashboard-json-model/) y [funciones de Prometheus](https://prometheus.io/docs/prometheus/latest/querying/functions/). Las tasas usan `rate` antes de agregar, para respetar reinicios de contadores.
