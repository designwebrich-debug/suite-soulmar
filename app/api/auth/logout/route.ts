import { NextRequest, NextResponse } from 'next/server';
import {
  buildClearSessionCookieConfig,
  revokeServerSession,
  SESSION_COOKIE_NAME,
  verifySessionCookieToken,
} from '@/lib/auth';

export async function POST(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const parsed = verifySessionCookieToken(token);
  if (parsed?.sid) {
    await revokeServerSession(parsed.sid);
  }

  const response = NextResponse.json(
    { ok: true, authenticated: false },
    { status: 200, headers: { 'Cache-Control': 'no-store, private' } }
  );
  response.cookies.set(buildClearSessionCookieConfig());
  return response;
}
