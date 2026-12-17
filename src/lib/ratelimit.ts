import "server-only";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { env } from "@/env";

type Window = `${number} ${"s" | "m" | "h"}`;
type Result = { success: boolean; reset: number; remaining: number };

const limiters = new Map<string, Ratelimit>();
const memory = new Map<string, { count: number; reset: number }>();

function toMs(window: Window): number {
  const [n, unit] = window.split(" ") as [string, "s" | "m" | "h"];
  return Number(n) * { s: 1000, m: 60_000, h: 3_600_000 }[unit];
}

/**
 * Sliding-window rate limit. Uses Upstash Redis when configured (required in
 * production: serverless instances don't share memory), otherwise an
 * in-memory fallback suitable for local development.
 */
export async function rateLimit(bucket: string, id: string, limit: number, window: Window): Promise<Result> {
  const e = env();
  if (e.UPSTASH_REDIS_REST_URL && e.UPSTASH_REDIS_REST_TOKEN) {
    const name = `${bucket}:${limit}:${window}`;
    let rl = limiters.get(name);
    if (!rl) {
      rl = new Ratelimit({
        redis: new Redis({ url: e.UPSTASH_REDIS_REST_URL, token: e.UPSTASH_REDIS_REST_TOKEN }),
        limiter: Ratelimit.slidingWindow(limit, window),
        prefix: `rl:${bucket}`,
      });
      limiters.set(name, rl);
    }
    const r = await rl.limit(id);
    return { success: r.success, reset: r.reset, remaining: r.remaining };
  }
  const key = `${bucket}:${id}`;
  const now = Date.now();
  const entry = memory.get(key);
  if (!entry || entry.reset < now) {
    memory.set(key, { count: 1, reset: now + toMs(window) });
    return { success: true, reset: now + toMs(window), remaining: limit - 1 };
  }
  entry.count += 1;
  return { success: entry.count <= limit, reset: entry.reset, remaining: Math.max(0, limit - entry.count) };
}

export class RateLimitError extends Error {
  constructor(message = "Too many requests. Please wait a moment and try again.") {
    super(message);
    this.name = "RateLimitError";
  }
}

export async function enforceRateLimit(bucket: string, id: string, limit: number, window: Window) {
  const r = await rateLimit(bucket, id, limit, window);
  if (!r.success) throw new RateLimitError();
}
