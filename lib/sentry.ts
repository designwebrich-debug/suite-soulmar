// ==============================================================================
// SUITE SOULMAR · SENTRY OBSERVABILITY CLIENT (PRIVACY-SAFE · LEY 1581)
// Envía errores no controlados a Sentry vía Envelope API cuando `SENTRY_DSN` o
// `NEXT_PUBLIC_SENTRY_DSN` está configurado, sanitizando cualquier dato sensible.
// ==============================================================================

interface ParsedDsn {
  endpoint: string;
  publicKey: string;
}

function parseSentryDsn(dsn: string): ParsedDsn | null {
  try {
    const url = new URL(dsn.trim());
    const publicKey = url.username;
    const projectId = url.pathname.replace(/^\/+/, '');
    if (!publicKey || !projectId) return null;
    return {
      endpoint: `${url.protocol}//${url.host}/api/${projectId}/envelope/`,
      publicKey,
    };
  } catch {
    return null;
  }
}

function redactSensitiveText(input: string): string {
  return input
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted-email]')
    .replace(/Bearer\s+\S+/gi, 'Bearer [redacted]')
    .replace(/scrypt[:$]\S+/gi, '[redacted-hash]');
}

function getActiveDsn(): string {
  if (typeof window === 'undefined') {
    return process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN || '';
  }
  return process.env.NEXT_PUBLIC_SENTRY_DSN || '';
}

export function captureException(
  error: unknown,
  context?: { scope?: string; extra?: Record<string, string | number | boolean> }
): void {
  const dsn = getActiveDsn();
  if (!dsn) return;

  const parsed = parseSentryDsn(dsn);
  if (!parsed) return;

  const errObj = error instanceof Error ? error : new Error(String(error));
  const eventId =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now().toString(16)}${Math.random().toString(16).slice(2, 18)}`;

  const envelopeHeader = JSON.stringify({
    event_id: eventId,
    sent_at: new Date().toISOString(),
    dsn,
  });

  const itemHeader = JSON.stringify({ type: 'event' });
  const eventPayload = JSON.stringify({
    event_id: eventId,
    level: 'error',
    platform: 'javascript',
    environment: process.env.NODE_ENV || 'development',
    tags: {
      app: 'suite-soulmar',
      scope: context?.scope || 'runtime',
    },
    extra: context?.extra,
    exception: {
      values: [
        {
          type: errObj.name || 'Error',
          value: redactSensitiveText(errObj.message || 'Unknown error'),
        },
      ],
    },
  });

  const body = `${envelopeHeader}\n${itemHeader}\n${eventPayload}`;

  void fetch(parsed.endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-sentry-envelope',
      'X-Sentry-Auth': `Sentry sentry_version=7, sentry_key=${parsed.publicKey}, sentry_client=soulmar-web/1.0`,
    },
    body,
    keepalive: true,
  }).catch(() => {
    // Nunca fallar por telemetría
  });
}
