# Acceso con Facebook en la PWA (RF-01)

El botón **Continuar con Facebook** usa el proveedor nativo de Keycloak, con
Authorization Code + PKCE S256. La web no carga el SDK de Meta ni recibe su
secreto. Keycloak devuelve a la PWA por `/auth/callback`; la API sigue aceptando
solo el token de Quantify, no el de Facebook. El acceso por correo y Google no
requiere configurar Facebook.

## Habilitar en un entorno existente

1. En [Keycloak, guía de administración](https://www.keycloak.org/docs/26.8.0/server_admin/#facebook),
   abre el realm `quantify` y añade **Identity providers → Facebook**, alias
   `facebook`. Mantén **First Login Flow = first broker login**, **Trust Email**
   apagado y **Store Tokens** apagado. Conserva la verificación de la cuenta
   existente antes de vincular; no vincules cuentas solo por coincidencia de correo.
2. En la aplicación de [Meta for Developers](https://developers.facebook.com/docs/facebook-login/),
   habilita Facebook Login y registra en **Valid OAuth Redirect URIs** el **Redirect
   URI exacto mostrado por Keycloak**. Su forma habitual es
   `https://<host-keycloak>/realms/quantify/broker/facebook/endpoint`.
   Usa HTTPS en el entorno compartido. Esta URI no es el callback de React.
   Para la prueba usa una cuenta autorizada en la app de Meta. Habilitar el
   acceso al público depende de las opciones y requisitos de esa app.
3. En Keycloak introduce **App ID** y **App Secret** como Client ID y Client
   Secret. El secreto se mantiene en Keycloak; nunca en variables `VITE_*`,
   Git, archivos públicos ni capturas. Usa el cliente `quantify-web` existente,
   con la URL exacta `https://<host-pwa>/auth/callback` autorizada (o la local ya
   registrada) y el origen de la PWA permitido en Keycloak y la API.
4. Solo después, define **`VITE_FACEBOOK_IDP_ENABLED=1`**: en
   `apps/web/.env.local` para Vite local, como variable pública de compilación
   en el proveedor de hosting, o en `infrastructure/docker/.env.local` para
   Compose. Reinicia Vite o vuelve a compilar la imagen/sitio. Por defecto
   el botón no aparece. Para quitarlo, vuelve a compilar con `0`; para
   deshabilitar la federación en el realm, desactiva también el proveedor allí.

El primer acceso consulta `GET /me`. Si la API no encuentra un perfil activo,
`POST /me` usa el subject autenticado y configura la zona horaria del navegador.
El endpoint requiere escrituras habilitadas en el entorno de prueba y nunca
reactiva un perfil suspendido. No se escriben hábitos de ejemplo al entrar;
la demo conserva sus propios datos. La sesión web usa tokens en memoria y
al recargar la página se solicita acceso de nuevo, sin simular una sesión
activa con información antigua. No almacenes tokens en el service worker.

## Verificar

- Automático: `npm test` y `npm run test:e2e:connected` desde `apps/web`.
  Las pruebas de navegador interceptan Keycloak y la API y no prueban Meta real.
- Integrado: probar con una cuenta autorizada de Meta y una cuenta Quantify
  existente. Confirmar acceso a Hoy, retorno de una cuenta conocida sin crear
  un perfil duplicado, cancelación sin conceder sesión y cierre. Probar
  también el formulario de correo como control. No usar cuentas reales en
  fixtures ni publicar secretos como evidencia.
