import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from '@/lib/auth';
import { ensureCloudSchema, getSql, isCloudDbConfigured } from '@/lib/cloud-db';
import { checkRateLimit } from '@/lib/rate-limit';
import { subscribeWorkspaceRevision } from '@/lib/sync-events';

const WORKSPACE_ID = 'primary';
const STREAM_DURATION_MS = 25_000;
const DB_CHECK_INTERVAL_MS = 1_500;

/**
 * GET /api/sync/stream?since=<revision>
 * Stream SSE único para sincronización en tiempo real del espacio de trabajo.
 * Reemplaza el polling constante de 4 s por notificaciones push con consulta ligera de revisión.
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
    bucketKey: `sync-stream:${session.uid}`,
    limit: 30,
    windowSeconds: 60,
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { ok: false, code: 'RATE_LIMITED', error: 'Demasiadas reconexiones de sincronización.' },
      {
        status: 429,
        headers: {
          'Cache-Control': 'no-store, private',
          'Retry-After': String(rate.retryAfterSeconds),
        },
      }
    );
  }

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

  const encoder = new TextEncoder();
  const sinceParam = request.nextUrl.searchParams.get('since');
  const lastEventIdHeader = request.headers.get('last-event-id');
  let lastSentRevision = Number(sinceParam ?? lastEventIdHeader ?? 0);
  if (!Number.isFinite(lastSentRevision)) lastSentRevision = 0;

  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;
      let wakeResolve: (() => void) | null = null;

      const wakeUp = () => {
        if (wakeResolve) {
          const fn = wakeResolve;
          wakeResolve = null;
          fn();
        }
      };

      const safeEnqueue = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          closed = true;
          wakeUp();
        }
      };

      const onAbort = () => {
        closed = true;
        wakeUp();
      };
      request.signal.addEventListener('abort', onAbort);

      const unsubscribe = subscribeWorkspaceRevision((rev) => {
        if (rev > lastSentRevision) {
          wakeUp();
        }
      });

      const waitWithWakeup = (ms: number) =>
        new Promise<void>((resolve) => {
          if (closed) {
            resolve();
            return;
          }
          const timer = setTimeout(() => {
            wakeResolve = null;
            resolve();
          }, ms);
          wakeResolve = () => {
            clearTimeout(timer);
            resolve();
          };
        });

      try {
        await ensureCloudSchema();
        const sql = getSql();
        const startedAt = Date.now();
        let tick = 0;

        safeEnqueue('retry: 1500\n\n');

        while (!closed && Date.now() - startedAt < STREAM_DURATION_MS) {
          try {
            // Consulta ultra ligera solo de revisión; únicamente lee payload si cambió
            const metaRows = await sql`
              SELECT revision, updated_at
              FROM soulmar_workspace
              WHERE id = ${WORKSPACE_ID}
              LIMIT 1
            `;

            if (metaRows && metaRows.length > 0) {
              const meta = metaRows[0] as { revision: string | number; updated_at: string };
              const rev = Number(meta.revision) || 0;

              if (rev > lastSentRevision) {
                const payloadRows = await sql`
                  SELECT revision, payload, updated_at
                  FROM soulmar_workspace
                  WHERE id = ${WORKSPACE_ID}
                  LIMIT 1
                `;
                if (payloadRows && payloadRows.length > 0) {
                  const full = payloadRows[0] as {
                    revision: string | number;
                    payload: Record<string, unknown>;
                    updated_at: string;
                  };
                  const fullRev = Number(full.revision) || rev;
                  lastSentRevision = fullRev;
                  const eventData = JSON.stringify({
                    revision: fullRev,
                    updatedAt: full.updated_at,
                    payload: full.payload,
                  });
                  safeEnqueue(`id: ${fullRev}\nevent: workspace\ndata: ${eventData}\n\n`);
                }
              }
            }
          } catch {
            // Error transitorio de red/DB: reintentar en siguiente ciclo
          }

          tick++;
          if (tick % 8 === 0) {
            safeEnqueue(': keepalive\n\n');
          }

          if (!closed) {
            await waitWithWakeup(DB_CHECK_INTERVAL_MS);
          }
        }
      } finally {
        unsubscribe();
        request.signal.removeEventListener('abort', onAbort);
        if (!closed) {
          closed = true;
          try {
            controller.close();
          } catch {
            // already closed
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
