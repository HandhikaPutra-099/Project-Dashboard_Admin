import { createHmac } from "node:crypto";
import { query } from "./db";

function hashKey(key: string): string {
  const secret = process.env.RATE_LIMIT_SECRET;
  if (!secret || Buffer.byteLength(secret, "utf8") < 32) {
    throw new Error("RATE_LIMIT_SECRET must contain at least 32 bytes.");
  }
  return createHmac("sha256", secret).update(key).digest("hex");
}

async function recordRateLimit(key: string, windowSeconds: number) {
  const result = await query<{ hits: number; retry_after: number }>(
    `INSERT INTO rate_limit_buckets (key_hash, window_started, hits, expires_at)
     VALUES ($1, now(), 1, now() + ($2 * interval '1 second'))
     ON CONFLICT (key_hash) DO UPDATE SET
       hits = CASE
         WHEN rate_limit_buckets.window_started + ($2 * interval '1 second') <= now() THEN 1
         ELSE rate_limit_buckets.hits + 1
       END,
       window_started = CASE
         WHEN rate_limit_buckets.window_started + ($2 * interval '1 second') <= now() THEN now()
         ELSE rate_limit_buckets.window_started
       END,
       expires_at = now() + ($2 * interval '1 second')
     RETURNING hits,
       GREATEST(
         0,
         CEIL(EXTRACT(EPOCH FROM (window_started + ($2 * interval '1 second') - now())))
       )::integer AS retry_after`,
    [hashKey(key), windowSeconds],
  );
  return result.rows[0];
}

export async function consumeRateLimit(
  scope: string,
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<boolean> {
  const result = await recordRateLimit(`${scope}:${key}`, windowSeconds);
  return Number(result?.hits ?? limit + 1) <= limit;
}

export const betterAuthRateLimitStorage = {
  async consume(key: string, rule: { window: number; max: number }) {
    const result = await recordRateLimit(`better-auth:${key}`, rule.window);
    if (!result) throw new Error("Better Auth rate-limit storage returned no result.");
    const allowed = Number(result.hits) <= rule.max;
    return {
      allowed,
      retryAfter: allowed ? null : Number(result.retry_after),
    };
  },
};

export async function pruneExpiredRateLimits(): Promise<number> {
  const result = await query("DELETE FROM rate_limit_buckets WHERE expires_at < now()");
  return result.rowCount ?? 0;
}
