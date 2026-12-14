import crypto from 'crypto';
import { ensureCloudSchema, getSql, isCloudDbConfigured } from '@/lib/cloud-db';

export type MediaStorageProvider = 'vercel-blob' | 'r2-s3' | 'neon-db';

export interface StoredMediaResult {
  id: string;
  url: string;
  mimeType: string;
  byteSize: number;
  provider: MediaStorageProvider;
}

function sha256Hex(data: string | Buffer): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest();
}

function getR2Config() {
  const bucket = process.env.SOULMAR_R2_BUCKET?.trim() || process.env.R2_BUCKET?.trim() || '';
  const endpoint =
    process.env.SOULMAR_R2_ENDPOINT?.trim() || process.env.AWS_ENDPOINT_URL_S3?.trim() || '';
  const accessKeyId =
    process.env.SOULMAR_R2_ACCESS_KEY_ID?.trim() || process.env.AWS_ACCESS_KEY_ID?.trim() || '';
  const secretAccessKey =
    process.env.SOULMAR_R2_SECRET_ACCESS_KEY?.trim() ||
    process.env.AWS_SECRET_ACCESS_KEY?.trim() ||
    '';
  const region = process.env.SOULMAR_R2_REGION?.trim() || process.env.AWS_REGION?.trim() || 'auto';

  if (!bucket || !endpoint || !accessKeyId || !secretAccessKey) {
    return null;
  }
  return { bucket, endpoint: endpoint.replace(/\/+$/, ''), accessKeyId, secretAccessKey, region };
}

async function signedS3Request(params: {
  method: 'GET' | 'PUT';
  objectKey: string;
  body?: Buffer;
  contentType?: string;
}): Promise<Response | null> {
  const cfg = getR2Config();
  if (!cfg) return null;

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const service = 's3';

  const targetUrl = new URL(`${cfg.endpoint}/${cfg.bucket}/${params.objectKey}`);
  const host = targetUrl.host;
  const payloadHash = sha256Hex(params.body || Buffer.alloc(0));

  const canonicalHeadersList: Array<[string, string]> = [
    ['host', host],
    ['x-amz-content-sha256', payloadHash],
    ['x-amz-date', amzDate],
  ];
  if (params.contentType) {
    canonicalHeadersList.push(['content-type', params.contentType]);
  }
  canonicalHeadersList.sort((a, b) => a[0].localeCompare(b[0]));

  const canonicalHeaders = canonicalHeadersList.map(([k, v]) => `${k}:${v}\n`).join('');
  const signedHeaders = canonicalHeadersList.map(([k]) => k).join(';');

  const canonicalRequest = [
    params.method,
    targetUrl.pathname,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${cfg.region}/${service}/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmacSha256(`AWS4${cfg.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, cfg.region);
  const kService = hmacSha256(kRegion, service);
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign, 'utf8').digest('hex');

  const headers: Record<string, string> = {
    'x-amz-date': amzDate,
    'x-amz-content-sha256': payloadHash,
    Authorization: `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
  if (params.contentType) {
    headers['Content-Type'] = params.contentType;
  }

  return fetch(targetUrl.toString(), {
    method: params.method,
    headers,
    body: params.body ? new Uint8Array(params.body) : undefined,
  });
}

async function uploadToVercelBlob(
  id: string,
  mimeType: string,
  buffer: Buffer
): Promise<string | null> {
  const token = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  if (!token) return null;

  const ext = mimeType.split('/')[1]?.replace(/[^a-z0-9]/gi, '') || 'bin';
  const pathname = `soulmar-media/${id}.${ext}`;
  const res = await fetch(`https://blob.vercel-storage.com/${pathname}`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
      'x-content-type': mimeType,
      'x-add-random-suffix': '0',
    },
    body: new Uint8Array(buffer),
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { url?: string };
  return json.url || null;
}

/**
 * Guarda un activo binario ya validado por magic bytes:
 * 1) Vercel Blob si existe `BLOB_READ_WRITE_TOKEN`.
 * 2) Cloudflare R2 / S3 si existen `SOULMAR_R2_BUCKET` + credenciales S3.
 * 3) Neon PostgreSQL (`soulmar_media`) como respaldo resiliente y deduplicado.
 * Todos los activos se sirven siempre detrás de `/api/media/[id]` con sesión autenticada.
 */
export async function storeVerifiedMediaAsset(params: {
  buffer: Buffer;
  mimeType: string;
}): Promise<StoredMediaResult> {
  const { buffer, mimeType } = params;
  const hash = crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 24);
  const id = `img_${hash}`;

  await ensureCloudSchema();
  const sql = getSql();

  let provider: MediaStorageProvider = 'neon-db';
  let externalRef: string | null = null;

  // 1. Intentar Vercel Blob si está configurado
  if (process.env.BLOB_READ_WRITE_TOKEN?.trim()) {
    try {
      const blobUrl = await uploadToVercelBlob(id, mimeType, buffer);
      if (blobUrl) {
        provider = 'vercel-blob';
        externalRef = blobUrl;
      }
    } catch {
      // Fallback limpio a siguiente proveedor
    }
  }

  // 2. Intentar Cloudflare R2 / S3 si está configurado y aún no se subió a Blob
  if (!externalRef && getR2Config()) {
    try {
      const ext = mimeType.split('/')[1]?.replace(/[^a-z0-9]/gi, '') || 'bin';
      const objectKey = `soulmar-media/${id}.${ext}`;
      const r2Res = await signedS3Request({
        method: 'PUT',
        objectKey,
        body: buffer,
        contentType: mimeType,
      });
      if (r2Res && r2Res.ok) {
        provider = 'r2-s3';
        externalRef = `r2://${objectKey}`;
      }
    } catch {
      // Fallback limpio a Neon DB
    }
  }

  // 3. Registrar índice en Neon (si hay objeto externo, guardar referencia ligera sin inflar DB)
  const storedBase64 = externalRef ? '' : buffer.toString('base64');
  await sql`
    INSERT INTO soulmar_media (id, mime_type, data_base64, byte_size, storage_provider, external_url)
    VALUES (${id}, ${mimeType}, ${storedBase64}, ${buffer.byteLength}, ${provider}, ${externalRef})
    ON CONFLICT (id) DO NOTHING
  `;

  return {
    id,
    url: `/api/media/${id}`,
    mimeType,
    byteSize: buffer.byteLength,
    provider,
  };
}

export async function readStoredMediaAsset(
  id: string
): Promise<{ buffer: Buffer; mimeType: string } | null> {
  if (!isCloudDbConfigured()) return null;
  await ensureCloudSchema();
  const sql = getSql();

  const rows = await sql`
    SELECT mime_type, data_base64, storage_provider, external_url
    FROM soulmar_media
    WHERE id = ${id}
    LIMIT 1
  `;

  if (!rows || rows.length === 0) return null;

  const row = rows[0] as {
    mime_type: string;
    data_base64: string;
    storage_provider?: string | null;
    external_url?: string | null;
  };

  if (row.storage_provider === 'vercel-blob' && row.external_url) {
    const token = process.env.BLOB_READ_WRITE_TOKEN?.trim();
    const res = await fetch(row.external_url, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (res.ok) {
      const arrayBuf = await res.arrayBuffer();
      return { buffer: Buffer.from(arrayBuf), mimeType: row.mime_type };
    }
  }

  if (row.storage_provider === 'r2-s3' && row.external_url?.startsWith('r2://')) {
    const objectKey = row.external_url.slice('r2://'.length);
    const res = await signedS3Request({ method: 'GET', objectKey });
    if (res && res.ok) {
      const arrayBuf = await res.arrayBuffer();
      return { buffer: Buffer.from(arrayBuf), mimeType: row.mime_type };
    }
  }

  if (row.data_base64) {
    return {
      buffer: Buffer.from(row.data_base64, 'base64'),
      mimeType: row.mime_type,
    };
  }

  return null;
}
