import type { NextRequest } from 'next/server';
import { ensureCloudSchema, getSql, isCloudDbConfigured } from '@/lib/cloud-db';

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}

interface MemoryBucket {
  count: number;
  resetAtMs: number;
}

const memoryBuckets = new Map<string, MemoryBucket>();

export function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'unknown';
}

function checkRateLimitMemory(
  bucketKey: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  const current = memoryBuckets.get(bucketKey);

  if (!current || current.resetAtMs <= now) {
    memoryBuckets.set(bucketKey, { count: 1, resetAtMs: now + windowMs });
    return {
      allowed: true,
      limit,
      remaining: Math.max(0, limit - 1),
      retryAfterSeconds: Math.ceil(windowMs / 1000),
    };
  }

  current.count += 1;
  const allowed = current.count <= limit;
  const retryAfterSeconds = Math.max(1, Math.ceil((current.resetAtMs - now) / 1000));

  return {
    allowed,
    limit,
    remaining: Math.max(0, limit - current.count),
    retryAfterSeconds,
  };
}

/**
 * Rate limiter con respaldo en Neon PostgreSQL (para consistencia entre instancias serverless)
 * y fallback automático en memoria si no hay base de datos configurada.
 */
export async function checkRateLimit(params: {
  bucketKey: string;
  limit: number;
  windowSeconds: number;
}): Promise<RateLimitResult> {
  const { bucketKey, limit, windowSeconds } = params;
  const windowMs = windowSeconds * 1000;

  if (!isCloudDbConfigured()) {
    return checkRateLimitMemory(bucketKey, limit, windowMs);
  }

  try {
    await ensureCloudSchema();
    const sql = getSql();
    const resetAtIso = new Date(Date.now() + windowMs).toISOString();

    const rows = await sql`
      INSERT INTO soulmar_rate_limits (bucket_key, count, window_reset_at)
      VALUES (${bucketKey}, 1, ${resetAtIso}::timestamptz)
      ON CONFLICT (bucket_key) DO UPDATE SET
        count = CASE
          WHEN soulmar_rate_limits.window_reset_at <= NOW() THEN 1
          ELSE soulmar_rate_limits.count + 1
        END,
        window_reset_at = CASE
          WHEN soulmar_rate_limits.window_reset_at <= NOW() THEN EXCLUDED.window_reset_at
          ELSE soulmar_rate_limits.window_reset_at
        END
      RETURNING count, window_reset_at
    `;

    const row = rows[0] as { count: number; window_reset_at: string };
    const count = Number(row?.count) || 1;
    const resetMs = new Date(row.window_reset_at).getTime();
    const retryAfterSeconds = Math.max(1, Math.ceil((resetMs - Date.now()) / 1000));

    return {
      allowed: count <= limit,
      limit,
      remaining: Math.max(0, limit - count),
      retryAfterSeconds,
    };
  } catch {
    return checkRateLimitMemory(bucketKey, limit, windowMs);
  }
}
