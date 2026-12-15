import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashPassword,
  verifyPassword,
  createSignedSessionToken,
  verifySessionCookieToken,
} from '@/lib/auth';
import { detectSafeImageMimeFromBytes } from '@/lib/magic-bytes';
import { enforceServerWorkspacePermissions } from '@/lib/server-permissions';
import { OFFICIAL_PROFILES } from '@/lib/constants';
import type { EditorialFicha, WeeklyTask, FichaComment } from '@/types/soulmar';

process.env.SOULMAR_SESSION_SECRET = 'test-secret-key-with-more-than-thirty-two-bytes-123456';

test('scrypt password hashing verifies valid passwords and rejects wrong or malformed hashes', async () => {
  const hash = await hashPassword('SoulmarClinica#2026');
  assert.ok(hash.startsWith('scrypt:16384:8:1:'));

  assert.equal(await verifyPassword('SoulmarClinica#2026', hash), true);
  assert.equal(await verifyPassword('WrongPassword#2026', hash), false);
  assert.equal(await verifyPassword('SoulmarClinica#2026', 'invalid-hash'), false);
  assert.equal(await verifyPassword('SoulmarClinica#2026', 'scrypt:100:8:1:abc:def'), false);
});

test('HMAC-SHA256 session tokens validate, detect tampering, and reject expiry', () => {
  const nowSec = Math.floor(Date.now() / 1000);
  const token = createSignedSessionToken({
    sid: 'sid-test-1',
    uid: 'mariana-caicedo',
    email: 'soulmar.org@gmail.com',
    role: 'doctor',
    iat: nowSec,
    exp: nowSec + 3600,
  });
  assert.ok(token);

  const verified = verifySessionCookieToken(token);
  assert.ok(verified);
  assert.equal(verified.uid, 'mariana-caicedo');
  assert.equal(verified.role, 'doctor');

  // Tamper signature
  const [payloadB64, sigB64] = token.split('.');
  const tamperedSig = `${payloadB64}.${sigB64.slice(0, -2)}AA`;
  assert.equal(verifySessionCookieToken(tamperedSig), null);

  // Tamper payload (role escalation attempt)
  const forgedPayload = Buffer.from(
    JSON.stringify({
      sid: 'sid-test-1',
      uid: 'mariana-caicedo',
      role: 'admin',
      iat: nowSec,
      exp: nowSec + 3600,
    })
  ).toString('base64url');
  assert.equal(verifySessionCookieToken(`${forgedPayload}.${sigB64}`), null);

  // Expired token
  const expiredToken = createSignedSessionToken({
    sid: 'sid-expired',
    uid: 'rich-moshe',
    email: 'designwebrich@gmail.com',
    role: 'admin',
    iat: nowSec - 7200,
    exp: nowSec - 10,
  });
  assert.equal(verifySessionCookieToken(expiredToken ?? undefined), null);
});

test('magic-bytes image validation accepts PNG/JPEG/GIF/WebP/AVIF and rejects SVG/HTML/JS', () => {
  // PNG
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  assert.equal(detectSafeImageMimeFromBytes(png), 'image/png');

  // JPEG
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0, 0, 0, 0]);
  assert.equal(detectSafeImageMimeFromBytes(jpeg), 'image/jpeg');

  // GIF89a
  const gif = Buffer.from('GIF89a00000000', 'ascii');
  assert.equal(detectSafeImageMimeFromBytes(gif), 'image/gif');

  // WebP
  const webp = Buffer.from('RIFF1234WEBPVP8 ', 'ascii');
  assert.equal(detectSafeImageMimeFromBytes(webp), 'image/webp');

  // AVIF
  const avif = Buffer.from([
    0x00, 0x00, 0x00, 0x1c, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66,
  ]);
  assert.equal(detectSafeImageMimeFromBytes(avif), 'image/avif');

  // Reject SVG XSS payload
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
  assert.equal(detectSafeImageMimeFromBytes(svg), null);

  // Reject HTML / plain text
  const html = Buffer.from('<!DOCTYPE html><script>alert(1)</script>');
  assert.equal(detectSafeImageMimeFromBytes(html), null);
});

test('server-side permissions block foreign task/ficha edits, role escalation, and comment spoofing', () => {
  const doctorSession = {
    sid: 's-doc',
    uid: 'mariana-caicedo' as const,
    email: 'soulmar.org@gmail.com',
    role: 'doctor' as const,
    iat: 1000,
    exp: 9999999999,
  };

  const richTask: WeeklyTask = {
    id: 'task-rich-1',
    title: 'Editar reel',
    assigneeId: 'rich-moshe',
    dueDate: '2026-12-14',
    status: 'pendiente',
    createdAt: '2026-12-14T10:00:00.000Z',
  };

  const richFicha: EditorialFicha = {
    id: 'ficha-rich-1',
    title: 'Ansiedad funcional',
    topic: 'Ansiedad',
    originalIdea: 'Idea',
    hook: 'Hook',
    subtitle: '',
    description: 'Copy',
    hashtags: [],
    format: 'Reel',
    assigneeId: 'rich-moshe',
    reviewerId: 'mariana-caicedo',
    collaboratorIds: [],
    variantAssetIds: [],
    attachedAssetIds: [],
    stage: 'produccion',
    channels: {},
    version: 1,
    createdAt: '2026-12-14T10:00:00.000Z',
    updatedAt: '2026-12-14T10:00:00.000Z',
  };

  const existing = {
    tasks: [richTask],
    fichas: [richFicha],
    comments: [] as FichaComment[],
    profiles: OFFICIAL_PROFILES,
  };

  // 1. Doctora intentando completar tarea de Rich Moshé -> BLOQUEADO
  const foreignTaskAttempt = enforceServerWorkspacePermissions(doctorSession, existing, {
    ...existing,
    tasks: [{ ...richTask, status: 'completada' }],
  });
  assert.equal(foreignTaskAttempt.allowed, false);

  // 2. Doctora intentando editar ficha de Rich Moshé -> BLOQUEADO
  const foreignFichaAttempt = enforceServerWorkspacePermissions(doctorSession, existing, {
    ...existing,
    fichas: [{ ...richFicha, stage: 'publicada' }],
  });
  assert.equal(foreignFichaAttempt.allowed, false);

  // 3. Doctora intentando escalar su rol a admin y suplantar autoría en comentario -> SANITIZADO
  const spoofComment: FichaComment = {
    id: 'c-1',
    fichaId: richFicha.id,
    authorId: 'rich-moshe', // intento de suplantación
    authorName: 'Rich Moshé',
    text: 'Excelente enfoque clínico',
    type: 'comentario',
    createdAt: '2026-12-14T11:00:00.000Z',
  };
  const escalationAttempt = enforceServerWorkspacePermissions(doctorSession, existing, {
    ...existing,
    profiles: OFFICIAL_PROFILES.map((p) =>
      p.id === 'mariana-caicedo' ? { ...p, systemRole: 'admin' } : p
    ),
    comments: [spoofComment],
  });
  assert.equal(escalationAttempt.allowed, true);
  const marianaAfter = escalationAttempt.sanitizedPayload?.profiles?.find(
    (p) => p.id === 'mariana-caicedo'
  );
  assert.equal(marianaAfter?.systemRole, 'doctor');
  assert.equal(escalationAttempt.sanitizedPayload?.comments?.[0]?.authorId, 'mariana-caicedo');

  // 4. Crear nueva tarea para el otro perfil ya completada -> BLOQUEADO
  const forgedCompletedTask = enforceServerWorkspacePermissions(doctorSession, existing, {
    ...existing,
    tasks: [
      richTask,
      {
        id: 'task-new-forged',
        title: 'Tarea falsificada',
        assigneeId: 'rich-moshe',
        dueDate: '2026-12-14',
        status: 'completada',
        createdAt: '2026-12-14T11:00:00.000Z',
      },
    ],
  });
  assert.equal(forgedCompletedTask.allowed, false);
});
