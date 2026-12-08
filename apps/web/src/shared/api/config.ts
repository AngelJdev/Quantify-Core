// Public build-time configuration supporting local ADR-0007 loopback and HTTPS cloud deployments.
function isSafeHttpsUrl(value: string, expectedPathCheck: (pathname: string) => boolean): boolean {
  try {
    const parsed = new URL(value);
    return (
      parsed.protocol === "https:" &&
      parsed.host.length > 0 &&
      !parsed.username &&
      !parsed.password &&
      !parsed.search &&
      !parsed.hash &&
      expectedPathCheck(parsed.pathname)
    );
  } catch {
    return false;
  }
}

export function connectionConfig() {
  const base = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, "");
  const issuer = import.meta.env.VITE_OIDC_ISSUER?.trim().replace(/\/+$/, "");
  const clientId = import.meta.env.VITE_OIDC_CLIENT_ID?.trim();
  if (!base || !issuer || !clientId) return null;

  const isLocal =
    location.origin === "http://localhost:5173" &&
    base === "http://localhost:3000/api/v1" &&
    issuer === "http://localhost:8180/realms/quantify" &&
    clientId === "quantify-web";

  const isCloudHttps =
    location.protocol === "https:" &&
    clientId === "quantify-web" &&
    isSafeHttpsUrl(base, (pathname) => pathname.endsWith("/api/v1")) &&
    isSafeHttpsUrl(issuer, (pathname) => pathname.startsWith("/realms/"));

  if (!isLocal && !isCloudHttps) {
    throw new Error("Unsupported topology");
  }
  return {
    base,
    issuer,
    clientId,
    callback: `${location.origin}/auth/callback`,
  };
}
