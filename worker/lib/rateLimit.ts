import type { Env } from '../types';
import { hashClientIp } from './security';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Free-tier-friendly D1 fixed-window rate limiter.
 * Uses 1 atomic UPSERT + 1 selective read/return to minimize D1 operations.
 */
export async function checkRateLimit(
  request: Request,
  env: Env,
  bucket: string,
  maxRequests: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  const nowSec = Math.floor(Date.now() / 1000);
  const windowSlot = Math.floor(nowSec / windowSeconds);
  const resetAt = (windowSlot + 1) * windowSeconds;
  const retryAfterSeconds = Math.max(1, resetAt - nowSec);

  try {
    const ipHash = await hashClientIp(request, env.SESSION_SECRET || '');
    const key = `${bucket}:${ipHash}:${windowSlot}`;

    const row = await env.DB.prepare(
      `INSERT INTO rate_limits (rate_key, count, reset_at)
       VALUES (?1, 1, ?2)
       ON CONFLICT(rate_key) DO UPDATE SET count = count + 1
       RETURNING count`
    )
      .bind(key, resetAt)
      .first<{ count: number }>();

    const currentCount = row?.count ?? 1;

    // Opportunistic lightweight cleanup (~5% of calls) to keep D1 table compact
    if (currentCount === 1 && Math.random() < 0.05) {
      await env.DB.prepare('DELETE FROM rate_limits WHERE reset_at < ?1')
        .bind(nowSec)
        .run()
        .catch(() => {});
    }

    return {
      allowed: currentCount <= maxRequests,
      remaining: Math.max(0, maxRequests - currentCount),
      retryAfterSeconds,
    };
  } catch {
    // Fail-open on transient D1 error so legitimate users are not locked out,
    // while auth routes still enforce password verification.
    return { allowed: true, remaining: 1, retryAfterSeconds };
  }
}
