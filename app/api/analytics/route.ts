import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from '@/lib/auth';
import { ensureCloudSchema, getSql, isCloudDbConfigured } from '@/lib/cloud-db';
import { checkRateLimit } from '@/lib/rate-limit';

const DEFAULT_SOULMAR_WEB_URL = 'https://www.soulmar.org';
const ANALYTICS_CACHE_ID = 'soulmar_web_primary';

/**
 * GET /api/analytics
 * Consulta segura servidor-a-servidor hacia https://www.soulmar.org/api/suite-analytics
 * y sincroniza el snapshot en Neon para el canal SSE en tiempo real.
 * Requiere sesión autenticada + rate limit por usuario.
 */
export async function GET(request: NextRequest) {
  const session = await getServerSession(request);
  if (!session) {
    return NextResponse.json(
      { ok: false, code: 'UNAUTHORIZED', error: 'Sesión requerida.' },
      { status: 401, headers: { 'Cache-Control': 'no-store, private' } }
    );
  }

  const rate = await checkRateLimit({
    bucketKey: `analytics-get:${session.uid}`,
    limit: 30,
    windowSeconds: 60,
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { ok: false, code: 'RATE_LIMITED', error: 'Demasiadas consultas de Analytics. Espera un momento.' },
      {
        status: 429,
        headers: {
          'Cache-Control': 'no-store, private',
          'Retry-After': String(rate.retryAfterSeconds),
        },
      }
    );
  }

  const secret = process.env.SOULMAR_SUITE_ANALYTICS_SECRET?.trim();
  const baseUrl = (process.env.SOULMAR_WEB_URL?.trim() || DEFAULT_SOULMAR_WEB_URL).replace(/\/+$/, '');

  if (!secret || secret.length < 32) {
    return NextResponse.json(
      {
        ok: false,
        code: 'NOT_CONFIGURED',
        error: 'Falta configurar SOULMAR_SUITE_ANALYTICS_SECRET en el entorno del servidor.',
      },
      { status: 503, headers: { 'Cache-Control': 'no-store, private' } }
    );
  }

  try {
    const response = await fetch(`${baseUrl}/api/suite-analytics`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${secret}`,
        Accept: 'application/json',
        'User-Agent': 'Suite-Soulmar-Server/1.0',
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(12000),
    });

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const data = isJson ? await response.json() : null;

    if (!response.ok) {
      const message =
        data?.error ||
        (response.status === 401
          ? 'Token de sincronización rechazado por soulmar.org.'
          : response.status === 404
          ? 'El endpoint seguro de Analytics aún no está publicado en soulmar.org.'
          : `Error al conectar con soulmar.org (HTTP ${response.status}).`);

      return NextResponse.json(
        {
          ok: false,
          code: data?.code || `UPSTREAM_${response.status}`,
          error: message,
        },
        {
          status: response.status === 401 || response.status === 503 ? response.status : 502,
          headers: { 'Cache-Control': 'no-store, private' },
        }
      );
    }

    let revision = 0;

    if (isCloudDbConfigured() && data && data.ok === true) {
      try {
        await ensureCloudSchema();
        const sql = getSql();
        const serialized = JSON.stringify(data);
        const rows = await sql`
          INSERT INTO soulmar_analytics_cache (id, revision, payload, updated_at)
          VALUES (${ANALYTICS_CACHE_ID}, 1, ${serialized}::jsonb, NOW())
          ON CONFLICT (id) DO UPDATE SET
            payload = EXCLUDED.payload,
            updated_at = NOW()
          RETURNING revision
        `;
        revision = Number((rows[0] as { revision: string | number })?.revision) || 1;
      } catch (cacheErr) {
        console.warn('[API /api/analytics GET] Cache sync warning:', cacheErr);
      }
    }

    return NextResponse.json(
      { ...data, revision },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store, private' },
      }
    );
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'TimeoutError';
    console.error('[API /api/analytics GET] Bridge error:', err instanceof Error ? err.message : err);
    return NextResponse.json(
      {
        ok: false,
        code: isTimeout ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_UNREACHABLE',
        error: isTimeout
          ? 'Tiempo de espera agotado al conectar con www.soulmar.org.'
          : 'No fue posible establecer conexión segura con www.soulmar.org.',
      },
      { status: 502, headers: { 'Cache-Control': 'no-store, private' } }
    );
  }
}
