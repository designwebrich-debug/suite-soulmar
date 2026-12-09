import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { ensureCloudSchema, getSql, isCloudDbConfigured } from '@/lib/cloud-db';

export const dynamic = 'force-dynamic';

const MAX_MEDIA_BYTES = 4 * 1024 * 1024; // 4 MB decoded safety cap

export async function POST(request: NextRequest) {
  if (!isCloudDbConfigured()) {
    return NextResponse.json(
      { error: 'Cloud media storage not configured' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  try {
    const body = await request.json();
    const dataUrl = typeof body?.dataUrl === 'string' ? body.dataUrl.trim() : '';

    const match = /^data:([a-zA-Z0-9.+/-]+);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      return NextResponse.json(
        { error: 'Invalid base64 data URL' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const mimeType = match[1].toLowerCase();
    const base64Data = match[2];

    if (!mimeType.startsWith('image/')) {
      return NextResponse.json(
        { error: 'Only image uploads are supported' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const byteSize = Math.floor((base64Data.length * 3) / 4);
    if (byteSize > MAX_MEDIA_BYTES) {
      return NextResponse.json(
        { error: 'Image exceeds 4MB limit' },
        { status: 413, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    await ensureCloudSchema();
    const sql = getSql();

    // Deterministic content-addressed ID prevents duplicate storage across fichas/assets
    const hash = crypto.createHash('sha256').update(base64Data).digest('hex').slice(0, 24);
    const id = `img_${hash}`;

    await sql`
      INSERT INTO soulmar_media (id, mime_type, data_base64, byte_size)
      VALUES (${id}, ${mimeType}, ${base64Data}, ${byteSize})
      ON CONFLICT (id) DO NOTHING
    `;

    return NextResponse.json(
      { id, url: `/api/media/${id}`, mimeType, byteSize },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('[API /api/media POST] Error:', err);
    return NextResponse.json(
      { error: 'Failed to store media asset' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
