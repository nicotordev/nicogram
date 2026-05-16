const ALLOWED_HOST_PATTERNS = [
  /^([a-z0-9-]+\.)*cdninstagram\.com$/i,
  /^([a-z0-9-]+\.)*fbcdn\.net$/i,
  /^([a-z0-9-]+\.)*instagram\.com$/i,
];

export function isAllowedInstagramImageUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return false;
    return ALLOWED_HOST_PATTERNS.some((pattern) =>
      pattern.test(parsed.hostname),
    );
  } catch {
    return false;
  }
}

/** Sirve imágenes de Instagram vía mismo origen (evita bloqueo CORP en localhost). */
export function proxiedInstagramImageUrl(
  url: string | null | undefined,
): string | null {
  const trimmed = url?.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/api/instagram-image?")) return trimmed;
  if (!isAllowedInstagramImageUrl(trimmed)) return trimmed;
  return `/api/instagram-image?url=${encodeURIComponent(trimmed)}`;
}
