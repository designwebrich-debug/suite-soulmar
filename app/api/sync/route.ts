import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from '@/lib/auth';
import { ensureCloudSchema, getSql, isCloudDbConfigured } from '@/lib/cloud-db';
import {
  enforceServerWorkspacePermissions,
  type WorkspaceSyncPayload,
} from '@/lib/server-permissions';
import { notifyWorkspaceRevision } from '@/lib/sync-events';
import { logError } from '@/lib/logger';

const WORKSPACE_ID = 'primary';

function hasAnyWorkspaceItems(payload: WorkspaceSyncPayload | null | undefined): boolean {
  if (!payload || typeof payload !== 'object') return false;
  return Boolean(
    (Array.isArray(payload.fichas) && payload.fichas.length > 0) ||
      (Array.isArray(payload.assets) && payload.assets.length > 0) ||
      (Array.isArray(payload.tasks) && payload.tasks.length > 0) ||
      (Array.isArray(payload.interventions) && payload.interventions.length > 0) ||
      (Array.isArray(payload.comments) && payload.comments.length > 0) ||
      (Array.isArray(payload.history) && payload.history.length > 0) ||
      (Array.isArray(payload.financeVasijas) && payload.financeVasijas.length > 0) ||
      (Array.isArray(payload.financeExpenses) && payload.financeExpenses.length > 0)
  );
}

export async function GET(request: NextRequest) {
  const session = await getServerSession(request);
  if (!session) {
    return NextResponse.json(
      { configured: false, error: 'Sesión requerida.' },
      { status: 401, headers: { 'Cache-Control': 'no-store, private' } }
    );
  }

  if (!isCloudDbConfigured()) {
    return NextResponse.json(
      { configured: false, revision: 0, empty: true, changed: false, payload: null },
      { status: 200, headers: { 'Cache-Control': 'no-store, private' } }
    );
  }

  try {
    await ensureCloudSchema();
    const sql = getSql();
    const sinceParam = request.nextUrl.searchParams.get('since');
    const sinceRevision = sinceParam !== null ? Number(sinceParam) : null;

    // Consulta ligera de metadatos primero si el cliente envía ?since=<rev>
    if (sinceRevision !== null && !Number.isNaN(sinceRevision)) {
      const metaRows = await sql`
        SELECT revision, updated_at
        FROM soulmar_workspace
        WHERE id = ${WORKSPACE_ID}
        LIMIT 1
      `;

      if (!metaRows || metaRows.length === 0) {
        return NextResponse.json(
          { configured: true, revision: 0, empty: true, changed: false, payload: null },
          { status: 200, headers: { 'Cache-Control': 'no-store, private' } }
        );
      }

      const meta = metaRows[0] as { revision: string | number; updated_at: string };
      const currentRev = Number(meta.revision) || 0;
      if (sinceRevision === currentRev) {
        return NextResponse.json(
          {
            configured: true,
            revision: currentRev,
            empty: false,
            changed: false,
            updatedAt: meta.updated_at,
          },
          { status: 200, headers: { 'Cache-Control': 'no-store, private' } }
        );
      }
    }

    const rows = await sql`
      SELECT revision, payload, updated_at
      FROM soulmar_workspace
      WHERE id = ${WORKSPACE_ID}
      LIMIT 1
    `;

    if (!rows || rows.length === 0) {
      return NextResponse.json(
        { configured: true, revision: 0, empty: true, changed: false, payload: null },
        { status: 200, headers: { 'Cache-Control': 'no-store, private' } }
      );
    }

    const row = rows[0] as {
      revision: string | number;
      payload: WorkspaceSyncPayload;
      updated_at: string;
    };
    const revision = Number(row.revision) || 0;

    return NextResponse.json(
      {
        configured: true,
        revision,
        empty: false,
        changed: true,
        payload: row.payload,
        updatedAt: row.updated_at,
      },
      { status: 200, headers: { 'Cache-Control': 'no-store, private' } }
    );
  } catch (err) {
    logError('api/sync', 'GET read failed', err);
    return NextResponse.json(
      { configured: false, error: 'Database read failed' },
      { status: 500, headers: { 'Cache-Control': 'no-store, private' } }
    );
  }
}

export async function PUT(request: NextRequest) {
  const session = await getServerSession(request);
  if (!session) {
    return NextResponse.json(
      { configured: false, error: 'Sesión requerida.' },
      { status: 401, headers: { 'Cache-Control': 'no-store, private' } }
    );
  }

  if (!isCloudDbConfigured()) {
    return NextResponse.json(
      { configured: false, error: 'Cloud database not configured' },
      { status: 503, headers: { 'Cache-Control': 'no-store, private' } }
    );
  }

  try {
    const body = await request.json();
    const rawPayload = (body?.payload || {}) as WorkspaceSyncPayload;
    const allowEmpty = Boolean(body?.allowEmpty);
    const forceOverwrite = Boolean(body?.forceOverwrite);
    const hasBaseRevision =
      typeof body?.baseRevision === 'number' && Number.isFinite(body.baseRevision);
    const baseRevision = hasBaseRevision ? Math.trunc(body.baseRevision) : null;

    // Strip any per-browser session fields (active user stays per-device!)
    const candidatePayload: WorkspaceSyncPayload = {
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
    };

    await ensureCloudSchema();
    const sql = getSql();

    const existingRows = await sql`
      SELECT revision, payload, updated_at
      FROM soulmar_workspace
      WHERE id = ${WORKSPACE_ID}
      LIMIT 1
    `;
    const existingRow =
      existingRows.length > 0
        ? (existingRows[0] as {
            revision: string | number;
            payload: WorkspaceSyncPayload;
            updated_at: string;
          })
        : null;
    const currentRevision = existingRow ? Number(existingRow.revision) || 0 : 0;

    // Safety guard: never accidentally wipe an existing non-empty cloud workspace with an empty startup payload
    if (!allowEmpty && !hasAnyWorkspaceItems(candidatePayload)) {
      if (existingRow && hasAnyWorkspaceItems(existingRow.payload)) {
        return NextResponse.json(
          {
            configured: true,
            skipped: true,
            revision: currentRevision,
          },
          { status: 200, headers: { 'Cache-Control': 'no-store, private' } }
        );
      }
    }

    // Control de concurrencia optimista (baseRevision -> 409 Conflict)
    if (existingRow && baseRevision !== null && !forceOverwrite && baseRevision !== currentRevision) {
      return NextResponse.json(
        {
          configured: true,
          conflict: true,
          code: 'SYNC_CONFLICT',
          error: 'Otro dispositivo guardó cambios más recientes en la nube.',
          baseRevision,
          serverRevision: currentRevision,
          serverPayload: existingRow.payload,
          serverUpdatedAt: existingRow.updated_at,
        },
        { status: 409, headers: { 'Cache-Control': 'no-store, private' } }
      );
    }

    // Validación estricta de permisos en servidor según el rol e identidad de la sesión
    const permCheck = enforceServerWorkspacePermissions(
      session,
      existingRow?.payload,
      candidatePayload
    );

    if (!permCheck.allowed || !permCheck.sanitizedPayload) {
      return NextResponse.json(
        {
          configured: true,
          code: 'FORBIDDEN',
          error: permCheck.reason || 'Acción no autorizada para tu rol.',
        },
        { status: 403, headers: { 'Cache-Control': 'no-store, private' } }
      );
    }

    const serialized = JSON.stringify(permCheck.sanitizedPayload);

    let saved: { revision: string | number; updated_at: string } | null = null;

    if (existingRow && baseRevision !== null && !forceOverwrite) {
      // Actualización condicional atómica para evitar condiciones de carrera entre SELECT y UPDATE
      const updatedRows = await sql`
        UPDATE soulmar_workspace
        SET
          revision = soulmar_workspace.revision + 1,
          payload = ${serialized}::jsonb,
          updated_at = NOW()
        WHERE id = ${WORKSPACE_ID} AND revision = ${baseRevision}
        RETURNING revision, updated_at
      `;

      if (!updatedRows || updatedRows.length === 0) {
        // Un segundo cliente escribió justo entre SELECT y UPDATE -> devolver 409 con el estado fresco
        const latestRows = await sql`
          SELECT revision, payload, updated_at
          FROM soulmar_workspace
          WHERE id = ${WORKSPACE_ID}
          LIMIT 1
        `;
        const latest = latestRows[0] as
          | { revision: string | number; payload: WorkspaceSyncPayload; updated_at: string }
          | undefined;
        return NextResponse.json(
          {
            configured: true,
            conflict: true,
            code: 'SYNC_CONFLICT',
            error: 'Se detectó una edición simultánea en otro dispositivo.',
            baseRevision,
            serverRevision: latest ? Number(latest.revision) || 0 : currentRevision,
            serverPayload: latest?.payload ?? existingRow.payload,
            serverUpdatedAt: latest?.updated_at ?? existingRow.updated_at,
          },
          { status: 409, headers: { 'Cache-Control': 'no-store, private' } }
        );
      }

      saved = updatedRows[0] as { revision: string | number; updated_at: string };
    } else {
      const rows = await sql`
        INSERT INTO soulmar_workspace (id, revision, payload, updated_at)
        VALUES (${WORKSPACE_ID}, 1, ${serialized}::jsonb, NOW())
        ON CONFLICT (id) DO UPDATE SET
          revision = soulmar_workspace.revision + 1,
          payload = EXCLUDED.payload,
          updated_at = NOW()
        RETURNING revision, updated_at
      `;
      saved = rows[0] as { revision: string | number; updated_at: string };
    }

    const nextRevision = Number(saved.revision) || 1;
    notifyWorkspaceRevision(nextRevision);

    return NextResponse.json(
      {
        configured: true,
        revision: nextRevision,
        updatedAt: saved.updated_at,
      },
      { status: 200, headers: { 'Cache-Control': 'no-store, private' } }
    );
  } catch (err) {
    logError('api/sync', 'PUT write failed', err);
    return NextResponse.json(
      { configured: false, error: 'Database write failed' },
      { status: 500, headers: { 'Cache-Control': 'no-store, private' } }
    );
  }
}
