import { NextRequest, NextResponse } from 'next/server';
import { ensureCloudSchema, getSql, isCloudDbConfigured } from '@/lib/cloud-db';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isCloudDbConfigured()) {
    return new NextResponse('Cloud storage not configured', { status: 503 });
  }

  try {
    const { id } = await context.params;
    if (!id || !/^[a-zA-Z0-9_-]{4,64}$/.test(id)) {
      return new NextResponse('Invalid media id', { status: 400 });
    }

    await ensureCloudSchema();
    const sql = getSql();
    const rows = await sql`
      SELECT mime_type, data_base64
      FROM soulmar_media
      WHERE id = ${id}
      LIMIT 1
    `;

    if (!rows || rows.length === 0) {
      return new NextResponse('Not found', { status: 404 });
    }

    const row = rows[0] as { mime_type: string; data_base64: string };
    const buffer = Buffer.from(row.data_base64, 'base64');

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': row.mime_type || 'image/jpeg',
        'Content-Length': String(buffer.byteLength),
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch (err) {
    console.error('[API /api/media/[id] GET] Error:', err);
    return new NextResponse('Failed to fetch media asset', { status: 500 });
  }
}
