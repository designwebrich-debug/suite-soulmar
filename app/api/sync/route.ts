import { NextRequest, NextResponse } from 'next/server';
import { ensureCloudSchema, getSql, isCloudDbConfigured } from '@/lib/cloud-db';

const WORKSPACE_ID = 'primary';

interface SyncPayloadBody {
  fichas?: unknown[];
  assets?: unknown[];
  tasks?: unknown[];
  interventions?: unknown[];
  history?: unknown[];
  comments?: unknown[];
  commentSeenMap?: Record<string, Record<string, string[]>>;
  profiles?: unknown[];
  financeVasijas?: unknown[];
  financeExpenses?: unknown[];
  financeTitheStatus?: Record<string, { paid: boolean; paidAt?: string; paidBy?: string }>;
  financeState?: Record<string, unknown>;
}

function hasAnyWorkspaceItems(payload: SyncPayloadBody | null | undefined): boolean {
  if (!payload || typeof payload !== 'object') return false;
  return Boolean(
    (Array.isArray(payload.fichas) && payload.fichas.length > 0) ||
      (Array.isArray(payload.assets) && payload.assets.length > 0) ||
      (Array.isArray(payload.tasks) && payload.tasks.length > 0) ||
      (Array.isArray(payload.interventions) && payload.interventions.length > 0) ||
      (Array.isArray(payload.comments) && payload.comments.length > 0) ||
      (Array.isArray(payload.history) && payload.history.length > 0) ||
      (Array.isArray(payload.financeVasijas) && payload.financeVasijas.length > 0) ||
      (Array.isArray(payload.financeExpenses) && payload.financeExpenses.length > 0) ||
      Boolean(payload.financeState && typeof payload.financeState === 'object')
  );
}

export async function GET(request: NextRequest) {
  if (!isCloudDbConfigured()) {
    return NextResponse.json(
      { configured: false, revision: 0, empty: true, changed: false, payload: null },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  try {
    await ensureCloudSchema();
    const sql = getSql();
    const sinceParam = request.nextUrl.searchParams.get('since');
    const sinceRevision = sinceParam !== null ? Number(sinceParam) : null;

    const rows = await sql`
      SELECT revision, payload, updated_at
      FROM soulmar_workspace
      WHERE id = ${WORKSPACE_ID}
      LIMIT 1
    `;

    if (!rows || rows.length === 0) {
      return NextResponse.json(
        { configured: true, revision: 0, empty: true, changed: false, payload: null },
        { status: 200, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const row = rows[0] as {
      revision: string | number;
      payload: SyncPayloadBody;
      updated_at: string;
    };
    const revision = Number(row.revision) || 0;

    if (sinceRevision !== null && !Number.isNaN(sinceRevision) && sinceRevision === revision) {
      return NextResponse.json(
        { configured: true, revision, empty: false, changed: false },
        { status: 200, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    return NextResponse.json(
      {
        configured: true,
        revision,
        empty: false,
        changed: true,
        payload: row.payload,
        updatedAt: row.updated_at,
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('[API /api/sync GET] Error:', err);
    return NextResponse.json(
      { configured: false, error: 'Database read failed' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}

export async function PUT(request: NextRequest) {
  if (!isCloudDbConfigured()) {
    return NextResponse.json(
      { configured: false, error: 'Cloud database not configured' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  try {
    const body = await request.json();
    const rawPayload = (body?.payload || {}) as SyncPayloadBody;
    const allowEmpty = Boolean(body?.allowEmpty);

    // Strip any per-browser session fields (active user stays per-device!)
    const sanitizedPayload: SyncPayloadBody = {
      fichas: Array.isArray(rawPayload.fichas) ? rawPayload.fichas : [],
      assets: Array.isArray(rawPayload.assets) ? rawPayload.assets : [],
      tasks: Array.isArray(rawPayload.tasks) ? rawPayload.tasks : [],
      interventions: Array.isArray(rawPayload.interventions) ? rawPayload.interventions : [],
      history: Array.isArray(rawPayload.history) ? rawPayload.history : [],
      comments: Array.isArray(rawPayload.comments) ? rawPayload.comments : [],
      commentSeenMap:
        rawPayload.commentSeenMap && typeof rawPayload.commentSeenMap === 'object'
          ? rawPayload.commentSeenMap
          : {},
      profiles: Array.isArray(rawPayload.profiles) ? rawPayload.profiles : [],
      financeVasijas: Array.isArray(rawPayload.financeVasijas) ? rawPayload.financeVasijas : [],
      financeExpenses: Array.isArray(rawPayload.financeExpenses) ? rawPayload.financeExpenses : [],
      financeTitheStatus:
        rawPayload.financeTitheStatus && typeof rawPayload.financeTitheStatus === 'object'
          ? rawPayload.financeTitheStatus
          : {},
      financeState:
        rawPayload.financeState && typeof rawPayload.financeState === 'object'
          ? rawPayload.financeState
          : undefined,
    };

    await ensureCloudSchema();
    const sql = getSql();

    // Safety guard: never accidentally wipe an existing non-empty cloud workspace with an empty startup payload
    if (!allowEmpty && !hasAnyWorkspaceItems(sanitizedPayload)) {
      const existing = await sql`
        SELECT revision, payload
        FROM soulmar_workspace
        WHERE id = ${WORKSPACE_ID}
        LIMIT 1
      `;
      if (existing.length > 0 && hasAnyWorkspaceItems((existing[0] as { payload: SyncPayloadBody }).payload)) {
        return NextResponse.json(
          {
            configured: true,
            skipped: true,
            revision: Number((existing[0] as { revision: string | number }).revision) || 0,
          },
          { status: 200, headers: { 'Cache-Control': 'no-store' } }
        );
      }
    }

    const serialized = JSON.stringify(sanitizedPayload);

    const rows = await sql`
      INSERT INTO soulmar_workspace (id, revision, payload, updated_at)
      VALUES (${WORKSPACE_ID}, 1, ${serialized}::jsonb, NOW())
      ON CONFLICT (id) DO UPDATE SET
        revision = soulmar_workspace.revision + 1,
        payload = EXCLUDED.payload,
        updated_at = NOW()
      RETURNING revision, updated_at
    `;

    const saved = rows[0] as { revision: string | number; updated_at: string };

    return NextResponse.json(
      {
        configured: true,
        revision: Number(saved.revision) || 1,
        updatedAt: saved.updated_at,
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('[API /api/sync PUT] Error:', err);
    return NextResponse.json(
      { configured: false, error: 'Database write failed' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
