import crypto from 'crypto';
import type { NextRequest } from 'next/server';
import type { SystemRole } from '@/types/soulmar';
import { OFFICIAL_PROFILES } from '@/lib/constants';
import { ensureCloudSchema, getSql, isCloudDbConfigured } from '@/lib/cloud-db';

export const SESSION_COOKIE_NAME = 'soulmar_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 días

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;

// Dummy hash constante para mantener tiempo de respuesta uniforme cuando el correo no existe
const DUMMY_PASSWORD_HASH =
  'scrypt:16384:8:1:00112233445566778899aabbccddeeff:' + '00'.repeat(SCRYPT_KEYLEN);

function isSupportedScryptHash(value: string | undefined | null): value is string {
  if (!value) return false;
  return value.startsWith('scrypt:') || value.startsWith('scrypt$');
}

export interface AuthorizedAccountConfig {
  id: 'rich-moshe' | 'mariana-caicedo';
  email: string;
  systemRole: SystemRole;
  envHashKey: 'SOULMAR_AUTH_HASH_RICH' | 'SOULMAR_AUTH_HASH_MARIANA';
}

export const AUTHORIZED_ACCOUNTS: readonly AuthorizedAccountConfig[] = [
  {
    id: 'rich-moshe',
    email: 'designwebrich@gmail.com',
    systemRole: 'admin',
    envHashKey: 'SOULMAR_AUTH_HASH_RICH',
  },
  {
    id: 'mariana-caicedo',
    email: 'soulmar.org@gmail.com',
    systemRole: 'doctor',
    envHashKey: 'SOULMAR_AUTH_HASH_MARIANA',
  },
] as const;

export interface SessionPayload {
  sid: string;
  uid: 'rich-moshe' | 'mariana-caicedo';
  email: string;
  role: SystemRole;
  iat: number;
  exp: number;
}

export function findAuthorizedAccountByEmail(email: string): AuthorizedAccountConfig | null {
  const normalized = email.trim().toLowerCase();
  return AUTHORIZED_ACCOUNTS.find((a) => a.email === normalized) || null;
}

export function findAuthorizedAccountById(id: string): AuthorizedAccountConfig | null {
  return AUTHORIZED_ACCOUNTS.find((a) => a.id === id) || null;
}

function getSessionSecret(): string | null {
  const secret = process.env.SOULMAR_SESSION_SECRET?.trim() || '';
  if (secret.length >= 32) return secret;

  // Fail-closed en producción: jamás operar sin secreto criptográfico fuerte
  if (process.env.NODE_ENV === 'production') {
    return null;
  }

  // Solo en desarrollo local: derivar secreto estable a partir de DATABASE_URL o fallback dev
  const devSeed = process.env.DATABASE_URL || 'soulmar-local-dev-only-secret-do-not-use-in-prod';
  return crypto.createHash('sha256').update(`dev-session:${devSeed}`).digest('hex');
}

export function isSessionSecretConfigured(): boolean {
  return getSessionSecret() !== null;
}

/**
 * Deriva un hash memory-hard con Node crypto.scrypt (estándar OWASP/NIST).
 * Usa separador `:` para evitar expansión de `$` en archivos `.env` / shells.
 */
export function hashPassword(password: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16);
    crypto.scrypt(
      password,
      salt,
      SCRYPT_KEYLEN,
      { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P },
      (err, derivedKey) => {
        if (err) return reject(err);
        resolve(
          `scrypt:${SCRYPT_N}:${SCRYPT_R}:${SCRYPT_P}:${salt.toString('hex')}:${derivedKey.toString('hex')}`
        );
      }
    );
  });
}

/**
 * Verifica una contraseña contra un hash scrypt en tiempo constante (timingSafeEqual).
 * Acepta formato `scrypt:N:r:p:salt:key` y retrocompatibilidad `scrypt$N$r$p$salt$key`.
 */
export function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  return new Promise((resolve) => {
    const trimmed = storedHash.trim();
    const sep = trimmed.startsWith('scrypt:') ? ':' : '$';
    const parts = trimmed.split(sep);
    if (parts.length !== 6 || parts[0] !== 'scrypt') {
      resolve(false);
      return;
    }

    const N = Number(parts[1]);
    const r = Number(parts[2]);
    const p = Number(parts[3]);
    const saltHex = parts[4];
    const keyHex = parts[5];

    if (!Number.isFinite(N) || !Number.isFinite(r) || !Number.isFinite(p) || !saltHex || !keyHex) {
      resolve(false);
      return;
    }

    const salt = Buffer.from(saltHex, 'hex');
    const expected = Buffer.from(keyHex, 'hex');
    if (salt.length < 8 || expected.length < 32) {
      resolve(false);
      return;
    }

    crypto.scrypt(password, salt, expected.length, { N, r, p }, (err, derived) => {
      if (err || derived.length !== expected.length) {
        resolve(false);
        return;
      }
      resolve(crypto.timingSafeEqual(derived, expected));
    });
  });
}

export async function runDummyPasswordCheck(password: string): Promise<void> {
  await verifyPassword(password, DUMMY_PASSWORD_HASH);
}

/**
 * Obtiene el hash almacenado para una cuenta autorizada:
 * 1) Neon PostgreSQL (`soulmar_users`) si el usuario actualizó contraseña en vivo.
 * 2) Variable de entorno (`SOULMAR_AUTH_HASH_RICH` / `SOULMAR_AUTH_HASH_MARIANA`).
 */
export async function getStoredPasswordHash(account: AuthorizedAccountConfig): Promise<string | null> {
  if (isCloudDbConfigured()) {
    try {
      await ensureCloudSchema();
      const sql = getSql();
      const rows = await sql`
        SELECT password_hash
        FROM soulmar_users
        WHERE id = ${account.id}
        LIMIT 1
      `;
      if (rows && rows.length > 0) {
        const dbHash = (rows[0] as { password_hash?: string }).password_hash?.trim();
        if (isSupportedScryptHash(dbHash)) {
          return dbHash;
        }
      }
    } catch {
      // Fallback a variable de entorno si la consulta falla transitoriamente
    }
  }

  const envHash = process.env[account.envHashKey]?.trim();
  if (isSupportedScryptHash(envHash)) {
    return envHash;
  }

  return null;
}

export async function saveUserPasswordHash(
  account: AuthorizedAccountConfig,
  newPasswordHash: string
): Promise<void> {
  await ensureCloudSchema();
  const sql = getSql();
  await sql`
    INSERT INTO soulmar_users (id, email, system_role, password_hash, updated_at)
    VALUES (${account.id}, ${account.email}, ${account.systemRole}, ${newPasswordHash}, NOW())
    ON CONFLICT (id) DO UPDATE SET
      password_hash = EXCLUDED.password_hash,
      updated_at = NOW()
  `;
}

function signTokenPayload(payloadB64: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
}

export function createSignedSessionToken(payload: SessionPayload): string | null {
  const secret = getSessionSecret();
  if (!secret) return null;
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = signTokenPayload(payloadB64, secret);
  return `${payloadB64}.${sig}`;
}

/**
 * Verificación criptográfica stateless (usada por proxy.ts y como primer paso en Route Handlers).
 */
export function verifySessionCookieToken(token: string | undefined | null): SessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const secret = getSessionSecret();
  if (!secret) return null;

  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0 || dotIdx === token.length - 1) return null;

  const payloadB64 = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  const expectedSig = signTokenPayload(payloadB64, secret);

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

  try {
    const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as Partial<SessionPayload>;
    if (
      !decoded ||
      typeof decoded.sid !== 'string' ||
      typeof decoded.uid !== 'string' ||
      typeof decoded.email !== 'string' ||
      typeof decoded.role !== 'string' ||
      typeof decoded.exp !== 'number'
    ) {
      return null;
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (decoded.exp <= nowSec) return null;

    // Validar que el usuario y su rol coincidan exactamente con las 2 cuentas oficiales
    const official = findAuthorizedAccountById(decoded.uid);
    if (!official || official.systemRole !== decoded.role || official.email !== decoded.email) {
      return null;
    }

    return decoded as SessionPayload;
  } catch {
    return null;
  }
}

export async function createServerSession(account: AuthorizedAccountConfig): Promise<{
  token: string;
  session: SessionPayload;
} | null> {
  const nowSec = Math.floor(Date.now() / 1000);
  const sid = crypto.randomBytes(24).toString('base64url');
  const session: SessionPayload = {
    sid,
    uid: account.id,
    email: account.email,
    role: account.systemRole,
    iat: nowSec,
    exp: nowSec + SESSION_TTL_SECONDS,
  };

  const token = createSignedSessionToken(session);
  if (!token) return null;

  if (isCloudDbConfigured()) {
    await ensureCloudSchema();
    const sql = getSql();
    const expiresIso = new Date(session.exp * 1000).toISOString();
    await sql`
      INSERT INTO soulmar_sessions (sid, user_id, system_role, expires_at)
      VALUES (${sid}, ${account.id}, ${account.systemRole}, ${expiresIso}::timestamptz)
    `;
    // Limpieza oportunista de sesiones expiradas
    await sql`DELETE FROM soulmar_sessions WHERE expires_at < NOW()`;
  }

  return { token, session };
}

export async function revokeServerSession(sid: string): Promise<void> {
  if (!sid || !isCloudDbConfigured()) return;
  try {
    await ensureCloudSchema();
    const sql = getSql();
    await sql`DELETE FROM soulmar_sessions WHERE sid = ${sid}`;
  } catch {
    // Non-fatal on logout
  }
}

export async function revokeAllUserSessionsExcept(userId: string, keepSid?: string): Promise<void> {
  if (!isCloudDbConfigured()) return;
  await ensureCloudSchema();
  const sql = getSql();
  if (keepSid) {
    await sql`DELETE FROM soulmar_sessions WHERE user_id = ${userId} AND sid <> ${keepSid}`;
  } else {
    await sql`DELETE FROM soulmar_sessions WHERE user_id = ${userId}`;
  }
}

/**
 * Verifica la sesión completa en servidor (firma HMAC + expiración + vigencia en DB si Neon está activo).
 */
export async function getServerSession(request: NextRequest): Promise<SessionPayload | null> {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const parsed = verifySessionCookieToken(token);
  if (!parsed) return null;

  if (isCloudDbConfigured()) {
    try {
      await ensureCloudSchema();
      const sql = getSql();
      const rows = await sql`
        SELECT sid, user_id, system_role
        FROM soulmar_sessions
        WHERE sid = ${parsed.sid}
          AND user_id = ${parsed.uid}
          AND expires_at > NOW()
        LIMIT 1
      `;
      if (!rows || rows.length === 0) {
        return null;
      }
    } catch {
      return null;
    }
  }

  return parsed;
}

export function buildSessionCookieConfig(token: string) {
  return {
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  };
}

export function buildClearSessionCookieConfig() {
  return {
    name: SESSION_COOKIE_NAME,
    value: '',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 0,
  };
}

export function getOfficialProfileForSession(session: SessionPayload) {
  return OFFICIAL_PROFILES.find((p) => p.id === session.uid) || OFFICIAL_PROFILES[0];
}
