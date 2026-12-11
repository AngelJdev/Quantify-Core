// Network First applies only to public health probes. A copy replayed from Cache Storage proves
// nothing about the backend, so it is tagged and consumers must not read it as "available".
export const HEALTH_CACHE_HEADER = "x-quantify-cache";
const HEALTH_PATH = /^\/api\/v1\/health\/(ready|live)$/;

export function isPublicHealthRequest(
  request: { method: string; headers: { has(name: string): boolean } },
  url: URL,
  allowedOrigins: readonly string[],
): boolean {
  return request.method === "GET" && !request.headers.has("authorization") &&
    allowedOrigins.includes(url.origin) && HEALTH_PATH.test(url.pathname);
}

export function tagCachedHealth(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set(HEALTH_CACHE_HEADER, "hit");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
