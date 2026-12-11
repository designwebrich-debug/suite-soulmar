import { neon } from '@neondatabase/serverless';

const connectionString =
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL ||
  process.env.POSTGRES_PRISMA_URL ||
  '';

export function isCloudDbConfigured(): boolean {
  return Boolean(connectionString && connectionString.startsWith('postgres'));
}

export function getSql() {
  if (!isCloudDbConfigured()) {
    throw new Error('Cloud database is not configured (DATABASE_URL missing)');
  }
  return neon(connectionString);
}

let schemaReadyPromise: Promise<void> | null = null;

/**
 * Idempotently bootstraps the Neon PostgreSQL schema once per server instance.
 */
export function ensureCloudSchema(): Promise<void> {
  if (!isCloudDbConfigured()) {
    return Promise.resolve();
  }
  if (schemaReadyPromise) {
    return schemaReadyPromise;
  }

  schemaReadyPromise = (async () => {
    const sql = getSql();
    await sql`
      CREATE TABLE IF NOT EXISTS soulmar_workspace (
        id TEXT PRIMARY KEY,
        revision BIGINT NOT NULL DEFAULT 0,
        payload JSONB NOT NULL DEFAULT '{}'::jsonb,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS soulmar_media (
        id TEXT PRIMARY KEY,
        mime_type TEXT NOT NULL,
        data_base64 TEXT NOT NULL,
        byte_size INT NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS soulmar_analytics_cache (
        id TEXT PRIMARY KEY,
        revision BIGINT NOT NULL DEFAULT 0,
        payload JSONB NOT NULL DEFAULT '{}'::jsonb,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
  })().catch((err) => {
    schemaReadyPromise = null;
    throw err;
  });

  return schemaReadyPromise;
}
