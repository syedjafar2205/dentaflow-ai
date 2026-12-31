import Redis from "ioredis";

const globalForRedis = globalThis as unknown as {
  redis: Redis | undefined;
};

let cachedRedis: Redis | undefined;

/**
 * Normalizes REDIS_URL so accidental surrounding quotes or Upstash's full
 * `redis-cli --tls -u redis://...` snippet still resolves cleanly to a TLS URL.
 */
export function normalizeRedisUrl(raw?: string): string {
  const trimmed = (raw ?? "").trim().replace(/^['"]|['"]$/g, "");
  if (!trimmed) return "redis://localhost:6379";

  if (/^redis-cli\b/i.test(trimmed)) {
    const hasTls = /\s--tls\b/i.test(trimmed);
    const match = trimmed.match(/-u\s+(['"]?)(\S+?)\1(?:\s|$)/i);
    if (match?.[2]) {
      const extracted = match[2];
      return hasTls ? extracted.replace(/^redis:\/\//i, "rediss://") : extracted;
    }
  }

  return trimmed;
}

export function createRedisClient(url?: string): Redis {
  const connectionUrl = normalizeRedisUrl(url ?? process.env.REDIS_URL);
  return new Redis(connectionUrl, {
    maxRetriesPerRequest: null, // Required for BullMQ compatibility
    enableReadyCheck: false,
    lazyConnect: true,
  });
}

/**
 * Lazy singleton Redis client so importing `@/lib/redis` during `next build`
 * never constructs a client or throws on build-time environment quirks.
 */
export function getRedis(): Redis {
  if (process.env.NODE_ENV !== "production") {
    if (!globalForRedis.redis) {
      globalForRedis.redis = createRedisClient();
    }
    return globalForRedis.redis;
  }

  if (!cachedRedis) {
    cachedRedis = createRedisClient();
  }
  return cachedRedis;
}
