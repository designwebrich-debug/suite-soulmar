import type { Asset, CommentSeenMap, EditorialFicha } from '@/types/soulmar';
import type { CloudWorkspacePayload } from '@/lib/cloud-sync';

export const STORAGE_KEY = 'suite_soulmar_v6_clean';
export const COMMENT_SEEN_LS_KEY = 'suite_soulmar_comment_seen_v1';
export const CLOUD_MIGRATED_LS_KEY = 'suite_soulmar_cloud_migrated_v1';

export function computeWorkspaceFingerprint(payload: CloudWorkspacePayload): string {
  try {
    return JSON.stringify({
      fichas: payload.fichas,
      assets: payload.assets,
      tasks: payload.tasks,
      interventions: payload.interventions,
      history: payload.history,
      comments: payload.comments,
      commentSeenMap: payload.commentSeenMap,
      profiles: payload.profiles,
      financeVasijas: payload.financeVasijas || [],
      financeExpenses: payload.financeExpenses || [],
      financeTitheStatus: payload.financeTitheStatus || {},
    });
  } catch {
    return String(Date.now());
  }
}

export function readSeenMapFromLS(): CommentSeenMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(COMMENT_SEEN_LS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as CommentSeenMap) : {};
  } catch {
    return {};
  }
}

export function writeSeenMapToLS(map: CommentSeenMap): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(COMMENT_SEEN_LS_KEY, JSON.stringify(map));
  } catch {
    // Non-fatal; primary copy persists in IndexedDB
  }
}

export function mergeCommentSeenMaps(a?: CommentSeenMap, b?: CommentSeenMap): CommentSeenMap {
  const result: CommentSeenMap = {};
  for (const source of [a, b]) {
    if (!source || typeof source !== 'object') continue;
    for (const [userId, fichaMap] of Object.entries(source)) {
      if (!fichaMap || typeof fichaMap !== 'object') continue;
      if (!result[userId]) result[userId] = {};
      for (const [fichaId, ids] of Object.entries(fichaMap)) {
        if (!Array.isArray(ids)) continue;
        const existing = result[userId][fichaId] || [];
        result[userId][fichaId] = Array.from(new Set([...existing, ...ids]));
      }
    }
  }
  return result;
}

export function reconcileFichasAndAssets(
  rawFichas: EditorialFicha[],
  rawAssets: Asset[]
): { fichas: EditorialFicha[]; assets: Asset[] } {
  const validFichaIds = new Set(rawFichas.map((f) => f.id));
  const assetsList: Asset[] = rawAssets.map((a) => ({
    ...a,
    referencedFichaIds: Array.from(
      new Set((a.referencedFichaIds || []).filter((fid) => validFichaIds.has(fid)))
    ),
  }));

  const assetById = new Map<string, Asset>();
  const assetByUrl = new Map<string, Asset>();
  assetsList.forEach((a) => {
    assetById.set(a.id, a);
    if (a.url) assetByUrl.set(a.url, a);
  });

  const syncedFichas: EditorialFicha[] = rawFichas.map((f) => {
    let coverUrl = f.mainCoverUrl;
    let coverAssetId = f.mainCoverAssetId;

    if (!coverUrl && coverAssetId && assetById.has(coverAssetId)) {
      coverUrl = assetById.get(coverAssetId)!.url;
    }

    if (coverUrl) {
      let matchedAsset =
        (coverAssetId ? assetById.get(coverAssetId) : undefined) ||
        assetByUrl.get(coverUrl);

      if (!matchedAsset) {
        matchedAsset = {
          id: `asset-cover-${f.id}`,
          name: `Portada · ${f.title}`,
          url: coverUrl,
          type: 'portada_principal',
          createdAt: f.updatedAt || f.createdAt || new Date().toISOString(),
          referencedFichaIds: [f.id],
        };
        assetsList.unshift(matchedAsset);
        assetById.set(matchedAsset.id, matchedAsset);
        assetByUrl.set(matchedAsset.url, matchedAsset);
      } else if (!matchedAsset.referencedFichaIds.includes(f.id)) {
        matchedAsset.referencedFichaIds = [...matchedAsset.referencedFichaIds, f.id];
      }

      coverAssetId = matchedAsset.id;
    }

    const extraIds = [...(f.variantAssetIds || []), ...(f.attachedAssetIds || [])];
    extraIds.forEach((aid) => {
      const matched = assetById.get(aid);
      if (matched && !matched.referencedFichaIds.includes(f.id)) {
        matched.referencedFichaIds = [...matched.referencedFichaIds, f.id];
      }
    });

    return {
      ...f,
      mainCoverUrl: coverUrl,
      mainCoverAssetId: coverAssetId,
    };
  });

  return { fichas: syncedFichas, assets: assetsList };
}
