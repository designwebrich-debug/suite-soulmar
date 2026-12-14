import type {
  ActivityEvent,
  Asset,
  CommentSeenMap,
  CompanyIntervention,
  EditorialFicha,
  FichaComment,
  FinanceExpense,
  FinanceVasija,
  UserProfile,
  WeeklyTask,
} from '@/types/soulmar';
import type { CloudWorkspacePayload } from '@/lib/cloud-sync';

type RevisionListener = (revision: number) => void;

const listeners = new Set<RevisionListener>();

export function subscribeWorkspaceRevision(listener: RevisionListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifyWorkspaceRevision(revision: number): void {
  for (const listener of listeners) {
    try {
      listener(revision);
    } catch {
      // Ignore individual listener errors
    }
  }
}

function mergeVersionedItems<T extends { id: string; updatedAt?: string; version?: number }>(
  serverItems: T[],
  localItems: T[]
): T[] {
  const byId = new Map<string, T>();
  for (const item of serverItems) {
    if (item?.id) byId.set(item.id, item);
  }
  for (const item of localItems) {
    if (!item?.id) continue;
    const existing = byId.get(item.id);
    if (!existing) {
      byId.set(item.id, item);
      continue;
    }
    const localVer = typeof item.version === 'number' ? item.version : 0;
    const serverVer = typeof existing.version === 'number' ? existing.version : 0;
    const localTime = item.updatedAt ? Date.parse(item.updatedAt) : 0;
    const serverTime = existing.updatedAt ? Date.parse(existing.updatedAt) : 0;
    if (localVer > serverVer || (localVer === serverVer && localTime > serverTime)) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values());
}

function mergeByIdPreferServer<T extends { id: string }>(serverItems: T[], localItems: T[]): T[] {
  const seen = new Set<string>();
  const result: T[] = [];
  for (const item of serverItems) {
    if (item?.id && !seen.has(item.id)) {
      seen.add(item.id);
      result.push(item);
    }
  }
  for (const item of localItems) {
    if (item?.id && !seen.has(item.id)) {
      seen.add(item.id);
      result.push(item);
    }
  }
  return result;
}

/**
 * Combinación inteligente ante conflicto HTTP 409:
 * - Fichas: conserva la versión más reciente por `version` / `updatedAt` y añade nuevas de ambos lados.
 * - Tareas, comentarios, activos, intervenciones, historial, gastos y vasijas: unión sin duplicados.
 * - Perfiles: prioriza los del servidor (roles protegidos).
 */
export function mergeConflictWorkspacePayloads(
  server: Partial<CloudWorkspacePayload>,
  local: Partial<CloudWorkspacePayload>
): CloudWorkspacePayload {
  const mergedSeen: CommentSeenMap = {};
  for (const src of [server.commentSeenMap || {}, local.commentSeenMap || {}]) {
    for (const [uid, fichaMap] of Object.entries(src)) {
      if (!fichaMap || typeof fichaMap !== 'object') continue;
      if (!mergedSeen[uid]) mergedSeen[uid] = {};
      for (const [fichaId, ids] of Object.entries(fichaMap)) {
        if (!Array.isArray(ids)) continue;
        mergedSeen[uid][fichaId] = Array.from(
          new Set([...(mergedSeen[uid][fichaId] || []), ...ids])
        );
      }
    }
  }

  return {
    fichas: mergeVersionedItems<EditorialFicha>(server.fichas || [], local.fichas || []),
    assets: mergeByIdPreferServer<Asset>(server.assets || [], local.assets || []),
    tasks: mergeByIdPreferServer<WeeklyTask>(server.tasks || [], local.tasks || []),
    interventions: mergeByIdPreferServer<CompanyIntervention>(
      server.interventions || [],
      local.interventions || []
    ),
    history: mergeByIdPreferServer<ActivityEvent>(server.history || [], local.history || []).slice(
      0,
      300
    ),
    comments: mergeByIdPreferServer<FichaComment>(server.comments || [], local.comments || []),
    commentSeenMap: mergedSeen,
    profiles:
      Array.isArray(server.profiles) && server.profiles.length > 0
        ? (server.profiles as UserProfile[])
        : ((local.profiles || []) as UserProfile[]),
    financeVasijas: mergeVersionedItems<FinanceVasija>(
      server.financeVasijas || [],
      local.financeVasijas || []
    ),
    financeExpenses: mergeByIdPreferServer<FinanceExpense>(
      server.financeExpenses || [],
      local.financeExpenses || []
    ),
    financeTitheStatus: {
      ...(local.financeTitheStatus || {}),
      ...(server.financeTitheStatus || {}),
    },
  };
}
