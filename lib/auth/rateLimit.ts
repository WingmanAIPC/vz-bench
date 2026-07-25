const WINDOW_MS = 60_000;
const MAX_ATTEMPTS = 5;

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

/**
 * Five attempts per minute per IP. A 4-digit PIN is 10,000 combinations, which
 * is seconds of work unthrottled.
 *
 * This counter lives in module memory, so it resets on cold start and is not
 * shared across serverless instances. That makes it a speed bump rather than a
 * guarantee — an attacker who can spread requests across instances gets more
 * than five tries per minute. It is still worth having, and the real defence is
 * Vercel Deployment Protection gating the app at the edge (see README).
 */
export function checkRateLimit(ip: string): RateLimitResult {
  const now = Date.now();
  const bucket = buckets.get(ip);

  if (!bucket || now > bucket.resetAt) {
    buckets.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  bucket.count += 1;
  if (bucket.count > MAX_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((bucket.resetAt - now) / 1000),
    };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function clearRateLimit(ip: string): void {
  buckets.delete(ip);
}
