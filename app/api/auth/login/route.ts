import { NextRequest, NextResponse } from 'next/server';
import {
  buildSessionCookieConfig,
  createServerSession,
  findAuthorizedAccountByEmail,
  getOfficialProfileForSession,
  getStoredPasswordHash,
  isSessionSecretConfigured,
  runDummyPasswordCheck,
  verifyPassword,
} from '@/lib/auth';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

export async function POST(request: NextRequest) {
  if (!isSessionSecretConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        code: 'AUTH_NOT_CONFIGURED',
        error: 'Falta configurar SOULMAR_SESSION_SECRET en el entorno del servidor.',
      },
      { status: 503, headers: { 'Cache-Control': 'no-store, private' } }
    );
  }

  try {
    const body = await request.json();
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!email || !password) {
      return NextResponse.json(
        { ok: false, error: 'Ingresa tu correo y contraseña.' },
        { status: 400, headers: { 'Cache-Control': 'no-store, private' } }
      );
    }

    // Rate limit estricto contra fuerza bruta: máx. 5 intentos por 15 minutos por IP + correo
    const ip = getClientIp(request);
    const rate = await checkRateLimit({
      bucketKey: `auth-login:${ip}:${email}`,
      limit: 5,
      windowSeconds: 15 * 60,
    });

    if (!rate.allowed) {
      return NextResponse.json(
        {
          ok: false,
          code: 'RATE_LIMITED',
          error: `Demasiados intentos fallidos. Espera ${Math.ceil(rate.retryAfterSeconds / 60)} minuto(s) e inténtalo de nuevo.`,
        },
        {
          status: 429,
          headers: {
            'Cache-Control': 'no-store, private',
            'Retry-After': String(rate.retryAfterSeconds),
          },
        }
      );
    }

    const account = findAuthorizedAccountByEmail(email);
    if (!account) {
      // Ejecutar scrypt dummy para prevenir ataques de temporización / enumeración de correos
      await runDummyPasswordCheck(password);
      return NextResponse.json(
        { ok: false, error: 'Credenciales inválidas.' },
        { status: 401, headers: { 'Cache-Control': 'no-store, private' } }
      );
    }

    const storedHash = await getStoredPasswordHash(account);
    if (!storedHash) {
      return NextResponse.json(
        {
          ok: false,
          code: 'ACCOUNT_PASSWORD_NOT_CONFIGURED',
          error: `La cuenta aún no tiene hash configurado (${account.envHashKey}). Ejecuta "node scripts/hash-password.mjs" y configúralo en las variables de entorno.`,
        },
        { status: 503, headers: { 'Cache-Control': 'no-store, private' } }
      );
    }

    const valid = await verifyPassword(password, storedHash);
    if (!valid) {
      return NextResponse.json(
        { ok: false, error: 'Credenciales inválidas.' },
        { status: 401, headers: { 'Cache-Control': 'no-store, private' } }
      );
    }

    const created = await createServerSession(account);
    if (!created) {
      return NextResponse.json(
        { ok: false, error: 'No fue posible crear la sesión segura.' },
        { status: 500, headers: { 'Cache-Control': 'no-store, private' } }
      );
    }

    const profile = getOfficialProfileForSession(created.session);
    const response = NextResponse.json(
      {
        ok: true,
        authenticated: true,
        user: {
          id: profile.id,
          name: profile.name,
          email: profile.email,
          roleTitle: profile.roleTitle,
          systemRole: created.session.role,
          avatarUrl: profile.avatarUrl,
        },
      },
      { status: 200, headers: { 'Cache-Control': 'no-store, private' } }
    );

    response.cookies.set(buildSessionCookieConfig(created.token));
    return response;
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Solicitud de inicio de sesión inválida.' },
      { status: 400, headers: { 'Cache-Control': 'no-store, private' } }
    );
  }
}
