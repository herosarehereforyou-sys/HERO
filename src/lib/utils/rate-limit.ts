/**
 * Lightweight sliding-window in-memory rate limiter for server route handlers.
 * Paired with database-level contact_access_logs limits for sensitive operations.
 */
const rateMap = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const windowStart = now - windowMs;
  const timestamps = (rateMap.get(key) ?? []).filter((t) => t > windowStart);

  if (timestamps.length >= limit) {
    rateMap.set(key, timestamps);
    return { allowed: false, remaining: 0 };
  }

  timestamps.push(now);
  rateMap.set(key, timestamps);
  return { allowed: true, remaining: limit - timestamps.length };
}
