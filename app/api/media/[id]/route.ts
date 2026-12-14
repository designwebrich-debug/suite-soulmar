import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from '@/lib/auth';
import { isCloudDbConfigured } from '@/lib/cloud-db';
import { detectSafeImageMimeFromBytes } from '@/lib/magic-bytes';
import { readStoredMediaAsset } from '@/lib/media-store';
import { logError } from '@/lib/logger';
import { checkRateLimit } from '@/lib/rate-limit';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(request);
  if (!session) {
    return new NextResponse('Unauthorized', {
      status: 401,
      headers: { 'Cache-Control': 'no-store, private' },
    });
  }

  const rate = await checkRateLimit({
    bucketKey: `media-read:${session.uid}`,
    limit: 180,
    windowSeconds: 60,
  });
  if (!rate.allowed) {
    return new NextResponse('Too Many Requests', {
      status: 429,
      headers: {
        'Cache-Control': 'no-store, private',
        'Retry-After': String(rate.retryAfterSeconds),
      },
    });
  }

  if (!isCloudDbConfigured()) {
    return new NextResponse('Cloud storage not configured', { status: 503 });
  }

  try {
    const { id } = await context.params;
    if (!id || !/^[a-zA-Z0-9_-]{4,64}$/.test(id)) {
      return new NextResponse('Invalid media id', { status: 400 });
    }

    const stored = await readStoredMediaAsset(id);
    if (!stored) {
      return new NextResponse('Not found', { status: 404 });
    }

    const buffer = stored.buffer;
    const safeMime = detectSafeImageMimeFromBytes(buffer);
    if (!safeMime) {
      return new NextResponse('Unsupported media content', { status: 415 });
    }

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': safeMime,
        'Content-Length': String(buffer.byteLength),
        'Cache-Control': 'private, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
      },
    });
  } catch (err) {
    logError('api/media/[id]', 'Failed to fetch media asset', err);
    return new NextResponse('Failed to fetch media asset', { status: 500 });
  }
}
