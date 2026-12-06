# Acceso federado en la PWA (RF-01)

El botón **Continuar con Facebook** usa el proveedor nativo de Keycloak, con
Authorization Code + PKCE S256. La web no carga el SDK de Meta ni recibe su
secreto. Keycloak devuelve a la PWA por `/auth/callback`; la API sigue aceptando
solo el token de Quantify, no el de Facebook. El acceso por correo y Google funciona de manera independiente de Facebook.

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


## Google

Configura el proveedor nativo `google` de Keycloak y registra en Google Cloud
el retorno exacto del broker. En la Victus es
`http://localhost:8180/realms/quantify/broker/google/endpoint`. Mantén **first
broker login** con confirmación y verificación de la cuenta existente. En
Docker o Vite activa `VITE_GOOGLE_IDP_ENABLED=1` cuando el proveedor esté listo.
El App Secret de Google permanece en el servidor. El botón inicia el mismo
flujo S256 de Facebook. Se retiró el puente previo de Google de la web y la API.

En ambos proveedores, si el correo coincide con una cuenta existente, termina
la confirmación y verifica la cuenta de Quantify para conservar el mismo
perfil. Si usas otro correo o un alias privado y quieres conservar tu perfil,
inicia primero con tu cuenta existente y vincula el proveedor desde la consola
de cuenta de Keycloak, cuando el proveedor esté habilitado. El sistema no puede
inferir que dos correos distintos pertenecen a la misma persona.

## Apple ID

La UI conserva Apple oculto. Keycloak 26.8.1 no trae un proveedor nativo de
Apple. Su broker OIDC genérico hereda un callback GET. Apple exige
`response_mode=form_post` para solicitar correo o nombre y entrega la respuesta
al callback del servidor. Se necesita un adaptador de broker revisado y
compatible con esa versión antes de habilitar el botón.

Registra un Services ID asociado a un App ID primario con Sign in with Apple.
Proporciona el dominio HTTPS y registra el retorno exacto del adaptador,
por ejemplo `https://<host-keycloak>/realms/quantify/broker/apple/endpoint`.
Apple no admite localhost o IP como retorno. El servidor necesita Team ID,
Key ID y la clave privada de Apple para firmar y renovar el JWT de cliente
ES256 que usará como `client_secret`. El adaptador debe validar estado,
firma, emisor, audiencia y nonce de Apple antes de entregar la identidad a
Keycloak. La PWA seguiría recibiendo exclusivamente el código de Keycloak
en `/auth/callback` mediante PKCE.

Referencias de Apple sobre [Services ID y dominio](https://developer.apple.com/help/account/capabilities/configure-sign-in-with-apple-for-the-web),
[autorización y form_post](https://developer.apple.com/documentation/signinwithapplerestapi/request-an-authorization-to-the-sign-in-with-apple-server.)
y [canje y secreto de cliente](https://developer.apple.com/documentation/signinwithapplerestapi/generate-and-validate-tokens).
Consultar el [callback del broker de Keycloak 26.8.1](https://github.com/keycloak/keycloak/blob/26.8.1/services/src/main/java/org/keycloak/broker/oidc/AbstractOAuth2IdentityProvider.java).

## Resultado en la Victus

El 06/12/2026 la PWA y la API se reconstruyeron sobre el entorno local, con
Keycloak 26.8.1. Desde `http://localhost:5173/login` se observó el formulario de
correo y el acceso a la pantalla oficial de Google, con el retorno del broker
correcto. El acceso con una cuenta Google y el regreso a Hoy quedan por probar
con la persona titular. Facebook está oculto hasta registrar la app de Meta y
configurar su proveedor. Apple está oculto por las dependencias indicadas arriba.

Pasaron 92 pruebas web, 38 de API y 12 de navegador con Keycloak y API
interceptados. Estas últimas cubren perfil nuevo, perfil existente, suspensión,
cancelación, nonce inválido y cierre de sesión. El build y lint de web y el
comprobador de enlaces también pasaron.
