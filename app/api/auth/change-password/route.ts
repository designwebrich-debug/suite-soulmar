import { NextRequest, NextResponse } from 'next/server';
import {
  buildSessionCookieConfig,
  createServerSession,
  findAuthorizedAccountById,
  getServerSession,
  getStoredPasswordHash,
  hashPassword,
  revokeAllUserSessionsExcept,
  saveUserPasswordHash,
  verifyPassword,
} from '@/lib/auth';
import { isCloudDbConfigured } from '@/lib/cloud-db';
import { checkRateLimit } from '@/lib/rate-limit';

export async function POST(request: NextRequest) {
  const session = await getServerSession(request);
  if (!session) {
    return NextResponse.json(
      { ok: false, error: 'Sesión no autorizada.' },
      { status: 401, headers: { 'Cache-Control': 'no-store, private' } }
    );
  }

  if (!isCloudDbConfigured()) {
    return NextResponse.json(
      { ok: false, error: 'La base de datos en la nube es necesaria para cambiar contraseñas.' },
      { status: 503, headers: { 'Cache-Control': 'no-store, private' } }
    );
  }

  const rate = await checkRateLimit({
    bucketKey: `auth-change-pwd:${session.uid}`,
    limit: 5,
    windowSeconds: 15 * 60,
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { ok: false, error: 'Demasiados intentos. Intenta más tarde.' },
      {
        status: 429,
        headers: {
          'Cache-Control': 'no-store, private',
          'Retry-After': String(rate.retryAfterSeconds),
        },
      }
    );
  }

  try {
    const body = await request.json();
    const currentPassword = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';

    if (newPassword.length < 12) {
      return NextResponse.json(
        { ok: false, error: 'La nueva contraseña debe tener al menos 12 caracteres.' },
        { status: 400, headers: { 'Cache-Control': 'no-store, private' } }
      );
    }

    const account = findAuthorizedAccountById(session.uid);
    if (!account) {
      return NextResponse.json(
        { ok: false, error: 'Cuenta no encontrada.' },
        { status: 404, headers: { 'Cache-Control': 'no-store, private' } }
      );
    }

    const storedHash = await getStoredPasswordHash(account);
    if (!storedHash || !(await verifyPassword(currentPassword, storedHash))) {
      return NextResponse.json(
        { ok: false, error: 'La contraseña actual es incorrecta.' },
        { status: 401, headers: { 'Cache-Control': 'no-store, private' } }
      );
    }

    const nextHash = await hashPassword(newPassword);
    await saveUserPasswordHash(account, nextHash);

    // Rotar sesión actual y revocar sesiones en otros dispositivos
    const rotated = await createServerSession(account);
    if (!rotated) {
      return NextResponse.json(
        { ok: false, error: 'Contraseña actualizada, pero falló la rotación de sesión.' },
        { status: 500, headers: { 'Cache-Control': 'no-store, private' } }
      );
    }
    await revokeAllUserSessionsExcept(account.id, rotated.session.sid);

    const response = NextResponse.json(
      { ok: true, message: 'Contraseña actualizada y sesiones anteriores cerradas.' },
      { status: 200, headers: { 'Cache-Control': 'no-store, private' } }
    );
    response.cookies.set(buildSessionCookieConfig(rotated.token));
    return response;
  } catch {
    return NextResponse.json(
      { ok: false, error: 'No fue posible procesar el cambio de contraseña.' },
      { status: 400, headers: { 'Cache-Control': 'no-store, private' } }
    );
  }
}
