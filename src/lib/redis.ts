import Redis from "ioredis";

const globalForRedis = globalThis as unknown as {
  redis: Redis | undefined;
};

export function createRedisClient(url?: string): Redis {
  const connectionUrl = url ?? process.env.REDIS_URL ?? "redis://localhost:6379";
  return new Redis(connectionUrl, {
    maxRetriesPerRequest: null, // Required for BullMQ compatibility
    enableReadyCheck: false,
    lazyConnect: true,
  });
}

export const redis = globalForRedis.redis ?? createRedisClient();

if (process.env.NODE_ENV !== "production") {
  globalForRedis.redis = redis;
}
