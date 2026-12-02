/**
 * Sliding-window limits per client address, kept in this process's memory.
 * Returns a check that records the attempt when it is allowed.
 */
export function createRateLimiter(
  perMinute: number,
  perDay: number,
): (client: string) => boolean {
  const hits = new Map<string, number[]>();
  return (client, now = Date.now()) => {
    const recent = (hits.get(client) ?? []).filter(
      (time) => now - time < 86_400_000,
    );
    const lastMinute = recent.filter((time) => now - time < 60_000).length;
    if (lastMinute >= perMinute || recent.length >= perDay) {
      hits.set(client, recent);
      return false;
    }
    recent.push(now);
    hits.set(client, recent);
    if (hits.size > 5000) hits.clear();
    return true;
  };
}

/** The visitor's address behind the reverse proxy. */
export function clientOf(
  request: Request,
  fallback: string | undefined,
): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    fallback ||
    "unknown"
  );
}
