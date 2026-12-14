import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { getServerSession } from '@/lib/auth';
import { ensureCloudSchema, getSql, isCloudDbConfigured } from '@/lib/cloud-db';
import { detectSafeImageMimeFromBytes } from '@/lib/magic-bytes';
import { checkRateLimit } from '@/lib/rate-limit';

const MAX_MEDIA_BYTES = 4 * 1024 * 1024; // 4 MB decoded safety cap

export async function POST(request: NextRequest) {
  const session = await getServerSession(request);
  if (!session) {
    return NextResponse.json(
      { error: 'Sesión requerida.' },
      { status: 401, headers: { 'Cache-Control': 'no-store, private' } }
    );
  }

  const rate = await checkRateLimit({
    bucketKey: `media-upload:${session.uid}`,
    limit: 30,
    windowSeconds: 10 * 60,
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Demasiadas subidas de archivos. Espera unos minutos e inténtalo de nuevo.' },
      {
        status: 429,
        headers: {
          'Cache-Control': 'no-store, private',
          'Retry-After': String(rate.retryAfterSeconds),
        },
      }
    );
  }

  if (!isCloudDbConfigured()) {
    return NextResponse.json(
      { error: 'Cloud media storage not configured' },
      { status: 503, headers: { 'Cache-Control': 'no-store, private' } }
    );
  }

  try {
    const body = await request.json();
    const dataUrl = typeof body?.dataUrl === 'string' ? body.dataUrl.trim() : '';

    const match = /^data:([a-zA-Z0-9.+/-]+);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      return NextResponse.json(
        { error: 'Invalid base64 data URL' },
        { status: 400, headers: { 'Cache-Control': 'no-store, private' } }
      );
    }

    const base64Data = match[2];
    const buffer = Buffer.from(base64Data, 'base64');

    if (buffer.byteLength === 0 || buffer.byteLength > MAX_MEDIA_BYTES) {
      return NextResponse.json(
        { error: 'La imagen debe pesar entre 1 byte y 4 MB.' },
        { status: 413, headers: { 'Cache-Control': 'no-store, private' } }
      );
    }

    // Validación estricta del tipo MIME real mediante magic bytes (bloquea SVG/HTML/JS/archivos falsificados)
    const detectedMime = detectSafeImageMimeFromBytes(buffer);
    if (!detectedMime) {
      return NextResponse.json(
        { error: 'Formato de archivo no permitido. Solo se aceptan imágenes PNG, JPEG, WebP, GIF o AVIF válidas.' },
        { status: 415, headers: { 'Cache-Control': 'no-store, private' } }
      );
    }

    await ensureCloudSchema();
    const sql = getSql();

    // Deterministic content-addressed ID sobre bytes reales (previene duplicados)
    const hash = crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 24);
    const id = `img_${hash}`;
    const canonicalBase64 = buffer.toString('base64');

    await sql`
      INSERT INTO soulmar_media (id, mime_type, data_base64, byte_size)
      VALUES (${id}, ${detectedMime}, ${canonicalBase64}, ${buffer.byteLength})
      ON CONFLICT (id) DO NOTHING
    `;

    return NextResponse.json(
      { id, url: `/api/media/${id}`, mimeType: detectedMime, byteSize: buffer.byteLength },
      { status: 200, headers: { 'Cache-Control': 'no-store, private' } }
    );
  } catch (err) {
    console.error('[API /api/media POST] Error:', err);
    return NextResponse.json(
      { error: 'Failed to store media asset' },
      { status: 500, headers: { 'Cache-Control': 'no-store, private' } }
    );
  }
}
