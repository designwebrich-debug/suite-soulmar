import { NextRequest, NextResponse } from 'next/server';
import { createHash, timingSafeEqual } from 'crypto';
import { ensureCloudSchema, getSql, isCloudDbConfigured } from '@/lib/cloud-db';
import { logError } from '@/lib/logger';

const ANALYTICS_CACHE_ID = 'soulmar_web_primary';
const MIN_SECRET_LENGTH = 32;

function safeEqual(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a).digest();
  const hb = createHash('sha256').update(b).digest();
  return timingSafeEqual(ha, hb);
}

/**
 * POST /api/analytics/webhook
 * Recibe actualizaciones push instantáneas desde https://www.soulmar.org
 * cada vez que se crea, confirma, cancela, reprograma o elimina una cita.
 * Protegido por token criptográfico de 256 bits (timingSafeEqual, fail-closed).
 */
export async function POST(request: NextRequest) {
  const secret = process.env.SOULMAR_SUITE_ANALYTICS_SECRET?.trim();
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    return NextResponse.json(
      { ok: false, error: 'Webhook secret not configured.' },
      { status: 503, headers: { 'Cache-Control': 'no-store, private' } }
    );
  }

  const authHeader = request.headers.get('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const providedToken = match?.[1]?.trim() || '';

  if (!providedToken || !safeEqual(providedToken, secret)) {
    return NextResponse.json(
      { ok: false, error: 'Unauthorized' },
      { status: 401, headers: { 'Cache-Control': 'no-store, private' } }
    );
  }

  if (!isCloudDbConfigured()) {
    return NextResponse.json(
      { ok: false, error: 'Cloud DB not configured' },
      { status: 503, headers: { 'Cache-Control': 'no-store, private' } }
    );
  }

  try {
    const payload = await request.json();
    if (!payload || typeof payload !== 'object' || payload.ok !== true || !payload.kpis) {
      return NextResponse.json(
        { ok: false, error: 'Invalid analytics payload' },
        { status: 400, headers: { 'Cache-Control': 'no-store, private' } }
      );
    }

    await ensureCloudSchema();
    const sql = getSql();
    const serialized = JSON.stringify(payload);

    const rows = await sql`
      INSERT INTO soulmar_analytics_cache (id, revision, payload, updated_at)
      VALUES (${ANALYTICS_CACHE_ID}, 1, ${serialized}::jsonb, NOW())
      ON CONFLICT (id) DO UPDATE SET
        revision = soulmar_analytics_cache.revision + 1,
        payload = EXCLUDED.payload,
        updated_at = NOW()
      RETURNING revision, updated_at
    `;

    const saved = rows[0] as { revision: string | number; updated_at: string };

    return NextResponse.json(
      {
        ok: true,
        revision: Number(saved.revision) || 1,
        updatedAt: saved.updated_at,
      },
      { status: 200, headers: { 'Cache-Control': 'no-store, private' } }
    );
  } catch (err) {
    logError('api/analytics/webhook', 'Webhook error', err);
    return NextResponse.json(
      { ok: false, error: 'Failed to store analytics update' },
      { status: 500, headers: { 'Cache-Control': 'no-store, private' } }
    );
  }
}
