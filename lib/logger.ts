import { captureException } from '@/lib/sentry';

/**
 * Logger estructurado centralizado (reemplaza todos los `console.*` dispersos).
 * - En producción: silencia warnings de navegador y reporta errores reales a Sentry.
 * - En servidor/desarrollo: escribe líneas estructuradas sin exponer datos de pacientes.
 */
export function logWarn(scope: string, message: string, detail?: unknown): void {
  if (typeof window === 'undefined' && process.env.NODE_ENV === 'development') {
    const line = JSON.stringify({
      level: 'warn',
      scope,
      message,
      detail: detail instanceof Error ? detail.message : undefined,
      ts: new Date().toISOString(),
    });
    process.stderr.write(`${line}\n`);
  }
}

export function logError(scope: string, message: string, error?: unknown): void {
  captureException(error instanceof Error ? error : new Error(`${scope}: ${message}`), {
    scope,
  });
  if (typeof window === 'undefined' && process.env.NODE_ENV === 'development') {
    const line = JSON.stringify({
      level: 'error',
      scope,
      message,
      detail: error instanceof Error ? error.message : String(error ?? ''),
      ts: new Date().toISOString(),
    });
    process.stderr.write(`${line}\n`);
  }
}
