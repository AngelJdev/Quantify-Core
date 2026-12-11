// Public build-time configuration. Production endpoints require HTTPS;
// the original loopback topology remains the sole HTTP exception.
export function resolveConnectionConfig(
  values: { base?: string; issuer?: string; clientId?: string },
  origin: string,
) {
  const base = values.base?.trim().replace(/\/+$/, "");
  const issuer = values.issuer?.trim().replace(/\/+$/, "");
  const clientId = values.clientId?.trim();
  if (!base || !issuer || !clientId) return null;
  const local = origin === "http://localhost:5173" && base === "http://localhost:3000/api/v1" &&
    issuer === "http://localhost:8180/realms/quantify" && clientId === "quantify-web";
  const safeUrl = (value: string) => {
    try {
      const url = new URL(value);
      return url.protocol === "https:" && !url.username && !url.password && !url.search && !url.hash;
    } catch { return false; }
  };
  if (!local && (!safeUrl(origin) || !safeUrl(base) || !safeUrl(issuer) ||
      !base.endsWith("/api/v1") || !/^[A-Za-z0-9._:-]{1,128}$/.test(clientId))) {
    throw new Error("La conexión requiere API e identidad HTTPS y una configuración OIDC válida.");
  }
  return { base, issuer, clientId, callback: `${origin}/auth/callback` };
}
export function connectionConfig() {
  return resolveConnectionConfig({
    base: import.meta.env.VITE_API_BASE_URL,
    issuer: import.meta.env.VITE_OIDC_ISSUER,
    clientId: import.meta.env.VITE_OIDC_CLIENT_ID,
  }, location.origin);
}
