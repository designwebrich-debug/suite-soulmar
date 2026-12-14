import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from '@/lib/auth';
import { ensureCloudSchema, getSql, isCloudDbConfigured } from '@/lib/cloud-db';
import { logWarn } from '@/lib/logger';
import { checkRateLimit } from '@/lib/rate-limit';

const ANALYTICS_CACHE_ID = 'soulmar_web_primary';
const STREAM_DURATION_MS = 24_000;
const POLL_INTERVAL_MS = 350;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * GET /api/analytics/stream?since=<revision>
 * Canal Server-Sent Events (SSE) en tiempo real.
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
    bucketKey: `analytics-stream:${session.uid}`,
    limit: 20,
    windowSeconds: 60,
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { ok: false, code: 'RATE_LIMITED', error: 'Demasiadas reconexiones SSE. Espera un momento.' },
      {
        status: 429,
        headers: {
          'Cache-Control': 'no-store, private',
          'Retry-After': String(rate.retryAfterSeconds),
        },
      }
    );
  }

  const encoder = new TextEncoder();
  const sinceParam = request.nextUrl.searchParams.get('since');
  const lastEventIdHeader = request.headers.get('last-event-id');
  let lastSentRevision = Number(sinceParam ?? lastEventIdHeader ?? 0);
  if (!Number.isFinite(lastSentRevision)) lastSentRevision = 0;

  if (!isCloudDbConfigured()) {
    return new Response('event: disabled\ndata: {"reason":"db_not_configured"}\n\n', {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-store, private, no-transform',
        Connection: 'keep-alive',
      },
    });
  }

  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;
      const safeEnqueue = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          closed = true;
        }
      };

      const onAbort = () => {
        closed = true;
      };
      request.signal.addEventListener('abort', onAbort);

      try {
        await ensureCloudSchema();
        const sql = getSql();
        const startedAt = Date.now();
        let tick = 0;

        safeEnqueue('retry: 300\n\n');

        while (!closed && Date.now() - startedAt < STREAM_DURATION_MS) {
          try {
            const rows = await sql`
              SELECT revision, payload
              FROM soulmar_analytics_cache
              WHERE id = ${ANALYTICS_CACHE_ID}
              LIMIT 1
            `;

            if (rows && rows.length > 0) {
              const row = rows[0] as {
                revision: string | number;
                payload: Record<string, unknown>;
              };
              const rev = Number(row.revision) || 0;

              if (rev > lastSentRevision && row.payload && row.payload.ok === true) {
                lastSentRevision = rev;
                const eventPayload = JSON.stringify({ ...row.payload, revision: rev });
                safeEnqueue(`id: ${rev}\nevent: analytics\ndata: ${eventPayload}\n\n`);
              }
            }
          } catch (queryErr) {
            logWarn('api/analytics/stream', 'Poll warning', queryErr);
          }

          tick++;
          if (tick % 20 === 0) {
            safeEnqueue(': keepalive\n\n');
          }

          if (!closed) {
            await sleep(POLL_INTERVAL_MS);
          }
        }
      } finally {
        request.signal.removeEventListener('abort', onAbort);
        if (!closed) {
          closed = true;
          try {
            controller.close();
          } catch {
            // Stream already closed
          }
        }
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-store, private, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
