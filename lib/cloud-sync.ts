import {
  ActivityEvent,
  Asset,
  CommentSeenMap,
  CompanyIntervention,
  EditorialFicha,
  FichaComment,
  FinanceExpense,
  FinanceTitheStatusMap,
  FinanceVasija,
  UserProfile,
  WeeklyTask,
} from '@/types/soulmar';
import { logWarn } from '@/lib/logger';

export interface CloudWorkspacePayload {
  fichas: EditorialFicha[];
  assets: Asset[];
  tasks: WeeklyTask[];
  interventions: CompanyIntervention[];
  history: ActivityEvent[];
  comments: FichaComment[];
  commentSeenMap: CommentSeenMap;
  profiles: UserProfile[];
  financeVasijas?: FinanceVasija[];
  financeExpenses?: FinanceExpense[];
  financeTitheStatus?: FinanceTitheStatusMap;
}

export interface CloudSyncFetchResponse {
  configured: boolean;
  revision: number;
  empty?: boolean;
  changed?: boolean;
  payload?: Partial<CloudWorkspacePayload> | null;
  updatedAt?: string;
  unauthorized?: boolean;
}

export interface CloudSyncPushResponse {
  configured: boolean;
  revision: number;
  skipped?: boolean;
  updatedAt?: string;
}

export interface CloudSyncPushResult {
  result: CloudSyncPushResponse | null;
  externalizedPayload: CloudWorkspacePayload;
  replacedCount: number;
  unauthorized?: boolean;
  forbidden?: boolean;
  conflict?: boolean;
  serverRevision?: number;
  serverPayload?: Partial<CloudWorkspacePayload> | null;
  serverUpdatedAt?: string;
  error?: string;
}

// In-memory cache so identical data:image/... strings are uploaded to /api/media only once per session
const uploadedMediaCache = new Map<string, string>();

async function uploadDataUrlToMedia(dataUrl: string): Promise<string> {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) {
    return dataUrl;
  }
  const cached = uploadedMediaCache.get(dataUrl);
  if (cached) return cached;

  try {
    const res = await fetch('/api/media', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl }),
    });
    if (!res.ok) return dataUrl;
    const json = (await res.json()) as { url?: string };
    if (json?.url) {
      uploadedMediaCache.set(dataUrl, json.url);
      return json.url;
    }
    return dataUrl;
  } catch {
    return dataUrl;
  }
}

/**
 * Replaces embedded `data:image/...` strings with permanent `/api/media/img_...` URLs
 * so workspace sync JSON payloads stay tiny (< 50KB) and covers load fast across all browsers.
 */
export async function externalizeMediaInWorkspace(
  payload: CloudWorkspacePayload
): Promise<{ payload: CloudWorkspacePayload; replacedCount: number }> {
  let replacedCount = 0;

  const swapUrl = async (url?: string): Promise<string | undefined> => {
    if (!url || !url.startsWith('data:image/')) return url;
    const nextUrl = await uploadDataUrlToMedia(url);
    if (nextUrl !== url) replacedCount++;
    return nextUrl;
  };

  const assets: Asset[] = await Promise.all(
    (payload.assets || []).map(async (asset) => {
      const nextUrl = await swapUrl(asset.url);
      const nextThumb = await swapUrl(asset.thumbnailUrl);
      if (
        (nextUrl && nextUrl !== asset.url) ||
        (nextThumb && nextThumb !== asset.thumbnailUrl)
      ) {
        return {
          ...asset,
          url: nextUrl || asset.url,
          thumbnailUrl: nextThumb ?? asset.thumbnailUrl,
        };
      }
      return asset;
    })
  );

  const fichas: EditorialFicha[] = await Promise.all(
    (payload.fichas || []).map(async (ficha) => {
      const nextMainCover = await swapUrl(ficha.mainCoverUrl);
      let channelsChanged = false;
      const nextChannels = { ...(ficha.channels || {}) };

      for (const chKey of Object.keys(nextChannels)) {
        const ch = nextChannels[chKey];
        if (ch?.customCoverUrl && ch.customCoverUrl.startsWith('data:image/')) {
          const nextCustomCover = await swapUrl(ch.customCoverUrl);
          if (nextCustomCover && nextCustomCover !== ch.customCoverUrl) {
            nextChannels[chKey] = { ...ch, customCoverUrl: nextCustomCover };
            channelsChanged = true;
          }
        }
      }

      if (nextMainCover !== ficha.mainCoverUrl || channelsChanged) {
        return {
          ...ficha,
          mainCoverUrl: nextMainCover,
          channels: nextChannels,
        };
      }
      return ficha;
    })
  );

  const profiles: UserProfile[] = await Promise.all(
    (payload.profiles || []).map(async (profile) => {
      const nextAvatar = await swapUrl(profile.avatarUrl);
      return nextAvatar && nextAvatar !== profile.avatarUrl
        ? { ...profile, avatarUrl: nextAvatar }
        : profile;
    })
  );

  return {
    payload: {
      ...payload,
      fichas,
      assets,
      profiles,
    },
    replacedCount,
  };
}

export async function fetchCloudWorkspace(
  sinceRevision?: number
): Promise<CloudSyncFetchResponse | null> {
  try {
    const query =
      typeof sinceRevision === 'number' ? `?since=${encodeURIComponent(String(sinceRevision))}` : '';
    const res = await fetch(`/api/sync${query}`, {
      method: 'GET',
      cache: 'no-store',
      credentials: 'same-origin',
    });
    if (res.status === 401) {
      return { configured: false, revision: 0, unauthorized: true };
    }
    if (!res.ok) return null;
    return (await res.json()) as CloudSyncFetchResponse;
  } catch (err) {
    logWarn('cloud-sync', 'Fetch failed', err);
    return null;
  }
}

export async function pushCloudWorkspace(
  payload: CloudWorkspacePayload,
  options?: {
    allowEmpty?: boolean;
    keepalive?: boolean;
    baseRevision?: number;
    forceOverwrite?: boolean;
  }
): Promise<CloudSyncPushResult> {
  const { payload: cleanPayload, replacedCount } = await externalizeMediaInWorkspace(payload);

  try {
    const res = await fetch('/api/sync', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      credentials: 'same-origin',
      keepalive: Boolean(options?.keepalive),
      body: JSON.stringify({
        payload: cleanPayload,
        allowEmpty: Boolean(options?.allowEmpty),
        baseRevision:
          typeof options?.baseRevision === 'number' ? options.baseRevision : undefined,
        forceOverwrite: Boolean(options?.forceOverwrite),
      }),
    });

    if (res.status === 401) {
      return {
        result: null,
        externalizedPayload: cleanPayload,
        replacedCount,
        unauthorized: true,
      };
    }

    if (res.status === 409) {
      const conflictJson = (await res.json()) as {
        error?: string;
        serverRevision?: number;
        serverPayload?: Partial<CloudWorkspacePayload> | null;
        serverUpdatedAt?: string;
      };
      return {
        result: null,
        externalizedPayload: cleanPayload,
        replacedCount,
        conflict: true,
        serverRevision:
          typeof conflictJson.serverRevision === 'number' ? conflictJson.serverRevision : 0,
        serverPayload: conflictJson.serverPayload ?? null,
        serverUpdatedAt: conflictJson.serverUpdatedAt,
        error:
          conflictJson.error || 'Se detectó un conflicto de edición con una revisión más reciente.',
      };
    }

    if (res.status === 403) {
      let message = 'Acción bloqueada por las reglas de permisos del servidor.';
      try {
        const errJson = (await res.json()) as { error?: string };
        if (errJson?.error) message = errJson.error;
      } catch {
        // ignore JSON parse errors
      }
      return {
        result: null,
        externalizedPayload: cleanPayload,
        replacedCount,
        forbidden: true,
        error: message,
      };
    }

    if (!res.ok) {
      return { result: null, externalizedPayload: cleanPayload, replacedCount };
    }

    const json = (await res.json()) as CloudSyncPushResponse;
    return { result: json, externalizedPayload: cleanPayload, replacedCount };
  } catch (err) {
    logWarn('cloud-sync', 'Push failed', err);
    return { result: null, externalizedPayload: cleanPayload, replacedCount };
  }
}

export function hasRealWorkspaceContent(payload: Partial<CloudWorkspacePayload> | null | undefined): boolean {
  if (!payload) return false;
  return Boolean(
    (Array.isArray(payload.fichas) && payload.fichas.length > 0) ||
      (Array.isArray(payload.assets) && payload.assets.length > 0) ||
      (Array.isArray(payload.tasks) && payload.tasks.length > 0) ||
      (Array.isArray(payload.interventions) && payload.interventions.length > 0) ||
      (Array.isArray(payload.comments) && payload.comments.length > 0) ||
      (Array.isArray(payload.financeVasijas) && payload.financeVasijas.length > 0) ||
      (Array.isArray(payload.financeExpenses) && payload.financeExpenses.length > 0)
  );
}

function mergeById<T extends { id: string }>(primary: T[], secondary: T[]): T[] {
  const seen = new Set(primary.map((item) => item.id));
  const merged = [...primary];
  for (const item of secondary) {
    if (item?.id && !seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}

/**
 * First-time migration union merge: preserves all cloud data while rescuing any
 * unsynced local items created before cloud sync was enabled on this browser.
 */
export function mergeCloudAndLocalOnFirstMigration(
  cloud: Partial<CloudWorkspacePayload>,
  local: Partial<CloudWorkspacePayload>
): CloudWorkspacePayload {
  const cloudSeen = cloud.commentSeenMap || {};
  const localSeen = local.commentSeenMap || {};
  const mergedSeen: CommentSeenMap = {};

  for (const src of [cloudSeen, localSeen]) {
    for (const [userId, fichaMap] of Object.entries(src)) {
      if (!fichaMap || typeof fichaMap !== 'object') continue;
      if (!mergedSeen[userId]) mergedSeen[userId] = {};
      for (const [fichaId, ids] of Object.entries(fichaMap)) {
        if (!Array.isArray(ids)) continue;
        mergedSeen[userId][fichaId] = Array.from(
          new Set([...(mergedSeen[userId][fichaId] || []), ...ids])
        );
      }
    }
  }

  return {
    fichas: mergeById(cloud.fichas || [], local.fichas || []),
    assets: mergeById(cloud.assets || [], local.assets || []),
    tasks: mergeById(cloud.tasks || [], local.tasks || []),
    interventions: mergeById(cloud.interventions || [], local.interventions || []),
    history: mergeById(cloud.history || [], local.history || []),
    comments: mergeById(cloud.comments || [], local.comments || []),
    commentSeenMap: mergedSeen,
    profiles:
      Array.isArray(cloud.profiles) && cloud.profiles.length > 0
        ? cloud.profiles
        : Array.isArray(local.profiles)
        ? local.profiles
        : [],
    financeVasijas: mergeById(cloud.financeVasijas || [], local.financeVasijas || []),
    financeExpenses: mergeById(cloud.financeExpenses || [], local.financeExpenses || []),
    financeTitheStatus: {
      ...(local.financeTitheStatus || {}),
      ...(cloud.financeTitheStatus || {}),
    },
  };
}
