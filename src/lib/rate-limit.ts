import { getRedis } from "@/lib/redis";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAfterSeconds: number;
}

const memoryFallback = new Map<string, { count: number; resetAt: number }>();

/**
 * Sliding/fixed-window rate limiter using Redis INCR + EXPIRE.
 * Falls back gracefully to an in-memory map if Redis is unreachable so webhooks don't crash.
 */
export async function checkRateLimit(
  key: string,
  limit: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  const namespaced = `rl:${key}`;
  try {
    const redis = getRedis();
    if (redis.status === "wait") {
      await redis.connect();
    }
    const count = await redis.incr(namespaced);
    if (count === 1) {
      await redis.expire(namespaced, windowSeconds);
    }
    const ttl = await redis.ttl(namespaced);
    return {
      allowed: count <= limit,
      remaining: Math.max(0, limit - count),
      resetAfterSeconds: ttl > 0 ? ttl : windowSeconds,
    };
  } catch {
    const now = Date.now();
    const existing = memoryFallback.get(namespaced);
    if (!existing || existing.resetAt <= now) {
      memoryFallback.set(namespaced, { count: 1, resetAt: now + windowSeconds * 1000 });
      return { allowed: true, remaining: limit - 1, resetAfterSeconds: windowSeconds };
    }
    existing.count += 1;
    return {
      allowed: existing.count <= limit,
      remaining: Math.max(0, limit - existing.count),
      resetAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }
}
