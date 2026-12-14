import { captureException } from '@/lib/sentry';

export async function register() {
  // Next.js 16 instrumentation bootstrap hook
}

export function onRequestError(
  err: unknown,
  request: { path: string; method: string },
  context: { routerKind: string; routePath: string; routeType: string }
) {
  captureException(err, {
    scope: 'next-server-request',
    extra: {
      path: request.path,
      method: request.method,
      routerKind: context.routerKind,
      routePath: context.routePath,
      routeType: context.routeType,
    },
  });
}
