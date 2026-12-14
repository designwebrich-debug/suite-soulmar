import { NextRequest, NextResponse } from 'next/server';
import {
  buildClearSessionCookieConfig,
  getOfficialProfileForSession,
  getServerSession,
  SESSION_COOKIE_NAME,
} from '@/lib/auth';

export async function GET(request: NextRequest) {
  const session = await getServerSession(request);

  if (!session) {
    const response = NextResponse.json(
      { ok: true, authenticated: false, user: null },
      { status: 200, headers: { 'Cache-Control': 'no-store, private' } }
    );
    // Si había una cookie expirada o revocada, limpiarla explícitamente
    if (request.cookies.has(SESSION_COOKIE_NAME)) {
      response.cookies.set(buildClearSessionCookieConfig());
    }
    return response;
  }

  const profile = getOfficialProfileForSession(session);
  return NextResponse.json(
    {
      ok: true,
      authenticated: true,
      user: {
        id: profile.id,
        name: profile.name,
        email: profile.email,
        roleTitle: profile.roleTitle,
        systemRole: session.role,
        avatarUrl: profile.avatarUrl,
      },
    },
    { status: 200, headers: { 'Cache-Control': 'no-store, private' } }
  );
}
