export const DEFAULT_SHARE_URL = "https://web-production-eb67217f.up.railway.app/";

export type FacebookSharePostInput = {
  title: string;
  body?: string | null;
  habitName?: string | null;
  metricLabel?: string | null;
  kind?: string;
};

/** Builds a privacy-safe summary caption for sharing a social post to Facebook. */
export function formatFacebookPostText(input: FacebookSharePostInput): string {
  const prefix =
    input.kind === "streak"
      ? "🔥 Racha en Quantify"
      : input.kind === "achievement"
        ? "🏆 Logro en Quantify"
        : input.kind === "challenge_won"
          ? "🏆 Reto ganado en Quantify"
          : input.kind === "challenge_created"
            ? "🎯 Nuevo reto en Quantify"
            : input.kind === "challenge_progress"
              ? "📈 Avance de reto en Quantify"
              : "✨ Avance en Quantify";

  const lines = [prefix, input.title.trim()];
  if (input.body?.trim()) {
    lines.push(input.body.trim());
  }
  if (input.habitName?.trim()) {
    lines.push(`Hábito: ${input.habitName.trim()}`);
  }
  if (input.metricLabel?.trim()) {
    lines.push(input.metricLabel.trim());
  }
  lines.push("#QuantifyCore");
  return lines.filter(Boolean).join("\n");
}

function resolveShareBaseUrl(baseUrl?: string): string {
  const candidates = [
    baseUrl,
    typeof window !== "undefined" ? window.location.origin : undefined,
    DEFAULT_SHARE_URL,
  ];
  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === "https:" && parsed.host) {
        return parsed.toString();
      }
    } catch {
      // ignore invalid URLs
    }
  }
  return DEFAULT_SHARE_URL;
}

/** Builds the official Facebook Share Dialog URL with a safe HTTPS target and quote. */
export function buildFacebookShareUrl(
  input: FacebookSharePostInput,
  baseUrl?: string,
): string {
  const shareTarget = resolveShareBaseUrl(baseUrl);
  const quote = formatFacebookPostText(input);
  const params = new URLSearchParams({
    u: shareTarget,
    quote,
  });
  return `https://www.facebook.com/sharer/sharer.php?${params.toString()}`;
}

/** Copies the post caption to the clipboard (best effort) and opens Facebook Share Dialog. */
export async function sharePostToFacebook(
  input: FacebookSharePostInput,
  baseUrl?: string,
): Promise<{ url: string; opened: boolean }> {
  const url = buildFacebookShareUrl(input, baseUrl);
  const text = formatFacebookPostText(input);
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    }
  } catch {
    // Clipboard access may be denied in restricted contexts.
  }
  const win =
    typeof window !== "undefined"
      ? window.open(url, "_blank", "noopener,noreferrer")
      : null;
  return { url, opened: Boolean(win) };
}
