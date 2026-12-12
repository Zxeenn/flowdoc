import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const hits = new Map<string, number[]>();

export function localRateLimit(key: string, limit: number, windowMs: number, now = Date.now()) {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return { ok: false as const, retryAfter: Math.max(1, Math.ceil((windowMs - (now - recent[0])) / 1000)) };
  }
  recent.push(now);
  hits.set(key, recent);
  return { ok: true as const, retryAfter: 0 };
}

let redisLimiters = new Map<number, Ratelimit>();

function getRedisLimiter(limit: number, windowMs: number): Ratelimit | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;

  const windowSeconds = Math.max(1, Math.ceil(windowMs / 1000));
  const cacheKey = limit * 1_000_000 + windowSeconds;
  let limiter = redisLimiters.get(cacheKey);
  if (!limiter) {
    limiter = new Ratelimit({
      redis: new Redis({ url, token }),
      limiter: Ratelimit.slidingWindow(limit, `${windowSeconds} s`),
      analytics: true,
      prefix: "flowdoc",
    });
    redisLimiters.set(cacheKey, limiter);
  }
  return limiter;
}

export async function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()) {
  const limiter = getRedisLimiter(limit, windowMs);
  if (!limiter) return localRateLimit(key, limit, windowMs, now);

  try {
    const result = await limiter.limit(key);
    if (!result.success) {
      const retryAfter = Math.max(1, Math.ceil((result.reset - Date.now()) / 1000));
      return { ok: false as const, retryAfter };
    }
    return { ok: true as const, retryAfter: 0 };
  } catch (error) {
    console.error("Redis rate limiter failed; using local fallback", error instanceof Error ? error.message : error);
    return localRateLimit(key, limit, windowMs, now);
  }
}
