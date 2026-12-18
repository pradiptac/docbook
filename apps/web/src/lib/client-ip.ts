/**
 * Prefer X-Real-IP (set by our nginx to $remote_addr). When only
 * X-Forwarded-For is present, use the rightmost hop (closest to us) so
 * client-spoofed left-hand values cannot bypass rate limits.
 * Edge-safe (no Node APIs) — shared by middleware and API route helpers.
 */
export function clientIpFromHeaders(
  headerGet: (name: string) => string | null,
): string {
  const realIp = headerGet("x-real-ip")?.trim();
  if (realIp) return realIp;

  const forwarded = headerGet("x-forwarded-for");
  if (forwarded) {
    const hops = forwarded
      .split(",")
      .map((h) => h.trim())
      .filter(Boolean);
    if (hops.length > 0) return hops[hops.length - 1]!;
  }

  return "local";
}
