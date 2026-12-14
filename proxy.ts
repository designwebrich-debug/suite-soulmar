import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { SESSION_COOKIE_NAME, verifySessionCookieToken } from '@/lib/auth';

const PUBLIC_API_PATHS = new Set([
  '/api/auth/login',
  '/api/auth/logout',
  '/api/auth/session',
]);

const WEBHOOK_API_PATH = '/api/analytics/webhook';

const SCRIPT_SRC =
  process.env.NODE_ENV === 'production'
    ? "script-src 'self' 'unsafe-inline'"
    : "script-src 'self' 'unsafe-inline' 'unsafe-eval'";

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",
  SCRIPT_SRC,
  "connect-src 'self'",
  ...(process.env.NODE_ENV === 'production' ? ['upgrade-insecure-requests'] : []),
].join('; ');

function applySecurityHeaders(response: NextResponse): NextResponse {
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()'
  );
  response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet');
  response.headers.set('Content-Security-Policy', CONTENT_SECURITY_POLICY);

  if (process.env.NODE_ENV === 'production') {
    response.headers.set(
      'Strict-Transport-Security',
      'max-age=63072000; includeSubDomains; preload'
    );
  }

  return response;
}

/**
 * Next.js 16 Proxy (`proxy.ts`, reemplaza al antiguo `middleware.ts`).
 * - Exige cookie de sesión firmada y vigente en todo `/api/*` excepto login/logout/session
 *   y el webhook `/api/analytics/webhook` (autenticado con Bearer 256-bit + timingSafeEqual).
 * - Limpia cabeceras internas potencialmente falsificadas por el cliente.
 * - Aplica cabeceras de seguridad, CSP y `X-Robots-Tag: noindex, nofollow`.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith('/api/')) {
    // 1. Endpoints públicos de autenticación
    if (PUBLIC_API_PATHS.has(pathname)) {
      const response = NextResponse.next();
      response.headers.set('Cache-Control', 'no-store, private');
      return applySecurityHeaders(response);
    }

    // 2. Webhook servidor-a-servidor de soulmar.org (solo POST con Bearer; timingSafeEqual en route handler)
    if (pathname === WEBHOOK_API_PATH) {
      if (request.method !== 'POST') {
        return applySecurityHeaders(
          NextResponse.json(
            { ok: false, error: 'Method Not Allowed' },
            { status: 405, headers: { 'Cache-Control': 'no-store, private' } }
          )
        );
      }
      const authHeader = request.headers.get('authorization') || '';
      if (!/^Bearer\s+\S+$/i.test(authHeader)) {
        return applySecurityHeaders(
          NextResponse.json(
            { ok: false, error: 'Unauthorized' },
            { status: 401, headers: { 'Cache-Control': 'no-store, private' } }
          )
        );
      }
      const response = NextResponse.next();
      response.headers.set('Cache-Control', 'no-store, private');
      return applySecurityHeaders(response);
    }

    // 3. Todo el resto de `/api/*` requiere sesión criptográficamente válida
    const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const session = verifySessionCookieToken(token);

    if (!session) {
      return applySecurityHeaders(
        NextResponse.json(
          { ok: false, code: 'UNAUTHORIZED', error: 'Sesión requerida.' },
          { status: 401, headers: { 'Cache-Control': 'no-store, private' } }
        )
      );
    }

    // Sanitizar cabeceras para que ningún cliente pueda inyectar identidad falsa
    const requestHeaders = new Headers(request.headers);
    requestHeaders.delete('x-soulmar-user-id');
    requestHeaders.delete('x-soulmar-role');
    requestHeaders.set('x-soulmar-user-id', session.uid);
    requestHeaders.set('x-soulmar-role', session.role);

    const response = NextResponse.next({
      request: { headers: requestHeaders },
    });
    return applySecurityHeaders(response);
  }

  // Rutas de páginas: aplicar cabeceras de seguridad, CSP y noindex
  const response = NextResponse.next();
  return applySecurityHeaders(response);
}

export const config = {
  matcher: [
    // Cubre todo /api/* y todas las páginas, excluyendo estáticos compilados e iconos
    '/api/:path*',
    '/((?!_next/static|_next/image|favicon\\.ico|favicon\\.png|favicon-16x16\\.png|favicon-32x32\\.png|apple-touch-icon\\.png|assets/|fonts/).*)',
  ],
};
