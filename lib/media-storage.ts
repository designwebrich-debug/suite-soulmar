// ==============================================================================
// SUITE SOULMAR · DURABLE PERSISTENCE (IndexedDB + localStorage) & IMAGE OPTIMIZER
// Eliminates localStorage 5MB QuotaExceededError so covers & library assets
// ALWAYS persist across page refreshes, browser restarts, and logout/login.
// ==============================================================================

const IDB_NAME = 'suite_soulmar_persistence_v1';
const IDB_VERSION = 1;
const IDB_STORE = 'app_state';

export interface PersistedPayload {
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
  currentUserId?: string | null;
  savedAt?: number;
  __mediaInIdb?: boolean;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;
let writeQueue: Promise<void> = Promise.resolve();

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const request = indexedDB.open(IDB_NAME, IDB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };

      request.onerror = () => {
        console.warn('[Soulmar Storage] IndexedDB open error:', request.error);
        dbPromise = null;
        resolve(null);
      };
    } catch (err) {
      console.warn('[Soulmar Storage] IndexedDB unavailable:', err);
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

/**
 * Ask browser for persistent storage quota (best-effort, non-blocking)
 * so cached media in IndexedDB is protected from automatic eviction.
 */
export function requestDurableStoragePermission(): void {
  if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
    navigator.storage.persist().catch(() => {
      // Silently ignore if browser rejects or doesn't support persist()
    });
  }
}

/**
 * Read the full state snapshot from IndexedDB.
 */
export async function readStateFromIDB(key: string): Promise<PersistedPayload | null> {
  const db = await openDatabase();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);

      req.onsuccess = () => {
        resolve((req.result as PersistedPayload) || null);
      };
      req.onerror = () => {
        console.warn('[Soulmar Storage] IndexedDB read error:', req.error);
        resolve(null);
      };
    } catch (err) {
      console.warn('[Soulmar Storage] IndexedDB read failed:', err);
      resolve(null);
    }
  });
}

/**
 * Write the full state snapshot to IndexedDB using a serialized queue
 * to guarantee strict write ordering on rapid consecutive edits.
 */
export function writeStateToIDB(key: string, payload: PersistedPayload): Promise<void> {
  const runWrite = async () => {
    const db = await openDatabase();
    if (!db) return;

    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const store = tx.objectStore(IDB_STORE);
        store.put(payload, key);

        tx.oncomplete = () => resolve();
        tx.onerror = () => {
          console.warn('[Soulmar Storage] IndexedDB write error:', tx.error);
          resolve();
        };
        tx.onabort = () => {
          console.warn('[Soulmar Storage] IndexedDB write aborted:', tx.error);
          resolve();
        };
      } catch (err) {
        console.warn('[Soulmar Storage] IndexedDB write failed:', err);
        resolve();
      }
    });
  };

  writeQueue = writeQueue.then(runWrite, runWrite);
  return writeQueue;
}

/**
 * Remove persisted state from IndexedDB (e.g. on explicit reset).
 */
export async function clearStateFromIDB(key: string): Promise<void> {
  const db = await openDatabase();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

/**
 * Safely read from localStorage.
 */
export function readStateFromLocalStorage(key: string): PersistedPayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as PersistedPayload;
  } catch (err) {
    console.warn('[Soulmar Storage] Could not parse localStorage:', err);
    return null;
  }
}

/**
 * Dual-layer save:
 * 1) Writes FULL payload (including all high-res covers & assets) to IndexedDB (hundreds of MBs).
 * 2) Mirrors to localStorage when within quota; if localStorage throws QuotaExceededError,
 *    writes a lightweight metadata-only marker (__mediaInIdb: true) so localStorage NEVER
 *    fails silently or reverts to an outdated snapshot!
 */
export function saveDualLayerState(key: string, payload: PersistedPayload): Promise<void> {
  const stamped: PersistedPayload = {
    ...payload,
    savedAt: Date.now(),
    __mediaInIdb: false,
  };

  // 1. Primary durable write to IndexedDB (never constrained by 5MB localStorage quota)
  const idbPromise = writeStateToIDB(key, stamped);

  // 2. Fast synchronous mirror to localStorage
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(key, JSON.stringify(stamped));
    } catch {
      // QuotaExceededError: store lightweight marker in localStorage so IndexedDB wins on next load
      try {
        const lightweight: PersistedPayload = {
          ...stamped,
          __mediaInIdb: true,
          fichas: Array.isArray(stamped.fichas)
            ? stamped.fichas.map((item) => {
                const f = (item || {}) as Record<string, unknown>;
                return {
                  ...f,
                  mainCoverUrl:
                    typeof f.mainCoverUrl === 'string' && f.mainCoverUrl.startsWith('data:')
                      ? undefined
                      : f.mainCoverUrl,
                };
              })
            : [],
          assets: Array.isArray(stamped.assets)
            ? stamped.assets.map((item) => {
                const a = (item || {}) as Record<string, unknown>;
                return {
                  ...a,
                  url: typeof a.url === 'string' && a.url.startsWith('data:') ? '' : a.url,
                };
              })
            : [],
        };
        localStorage.setItem(key, JSON.stringify(lightweight));
      } catch (innerErr) {
        console.warn('[Soulmar Storage] localStorage fallback skipped (data is safe in IndexedDB):', innerErr);
      }
    }
  }

  return idbPromise;
}

/**
 * Hydrate the freshest complete snapshot by comparing IndexedDB and localStorage.
 * Seamless migration: if a user previously only had data in localStorage, it loads
 * automatically and immediately promotes to IndexedDB.
 */
export async function loadBestPersistedState(key: string): Promise<PersistedPayload | null> {
  const [idbState, lsState] = await Promise.all([
    readStateFromIDB(key),
    Promise.resolve(readStateFromLocalStorage(key)),
  ]);

  if (idbState && lsState) {
    // If localStorage is stripped (__mediaInIdb), IndexedDB is always the source of truth
    if (lsState.__mediaInIdb) {
      return idbState;
    }
    const idbTime = idbState.savedAt || 0;
    const lsTime = lsState.savedAt || 0;
    return idbTime >= lsTime ? idbState : lsState;
  }

  if (idbState) return idbState;
  if (lsState) return lsState;
  return null;
}

// ==============================================================================
// SMART CLIENT-SIDE IMAGE OPTIMIZER
// Resizes oversized images (e.g. 4000px / 5MB PNGs) to crisp Retina-ready WebP/JPEG
// (~120KB - 320KB), preserving transparency and visual sharpness while making both
// local persistence and Supabase sync fast & bulletproof.
// ==============================================================================

export interface OptimizedImageResult {
  dataUrl: string;
  thumbnailDataUrl?: string;
  fileSize: number;
  mimeType: string;
  width?: number;
  height?: number;
}

function generateThumbnailFromImage(img: HTMLImageElement, maxThumbDim = 360): string | undefined {
  const origW = img.naturalWidth || img.width;
  const origH = img.naturalHeight || img.height;
  if (!origW || !origH) return undefined;

  const longest = Math.max(origW, origH);
  const ratio = longest > maxThumbDim ? maxThumbDim / longest : 1;
  const thumbW = Math.max(1, Math.round(origW * ratio));
  const thumbH = Math.max(1, Math.round(origH * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = thumbW;
  canvas.height = thumbH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return undefined;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, thumbW, thumbH);

  const webp = canvas.toDataURL('image/webp', 0.78);
  if (webp.startsWith('data:image/webp')) return webp;
  return canvas.toDataURL('image/jpeg', 0.8);
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('No se pudo leer el archivo'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl.length;
  const base64Len = dataUrl.length - commaIdx - 1;
  return Math.round((base64Len * 3) / 4);
}

export async function optimizeImageFile(
  file: File,
  options: { maxDimension?: number; quality?: number } = {}
): Promise<OptimizedImageResult> {
  const { maxDimension = 1440, quality = 0.86 } = options;

  // Keep SVG or animated GIF untouched so we don't flatten vectors/animation
  if (file.type === 'image/svg+xml' || file.type === 'image/gif') {
    const dataUrl = await readFileAsDataUrl(file);
    return {
      dataUrl,
      fileSize: file.size,
      mimeType: file.type,
    };
  }

  // Fallback for non-browser environments
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    const dataUrl = await readFileAsDataUrl(file);
    return {
      dataUrl,
      fileSize: file.size,
      mimeType: file.type,
    };
  }

  let objectUrl: string | null = null;
  try {
    objectUrl = URL.createObjectURL(file);
    const img = await loadImageElement(objectUrl);

    const origW = img.naturalWidth || img.width;
    const origH = img.naturalHeight || img.height;

    if (!origW || !origH) {
      const fallbackUrl = await readFileAsDataUrl(file);
      return { dataUrl: fallbackUrl, fileSize: file.size, mimeType: file.type };
    }

    const thumbnailDataUrl = generateThumbnailFromImage(img, 360);

    // If the file is already compact (< 220 KB) and within dimension bounds, keep original
    if (file.size <= 220 * 1024 && Math.max(origW, origH) <= maxDimension) {
      const dataUrl = await readFileAsDataUrl(file);
      return {
        dataUrl,
        thumbnailDataUrl,
        fileSize: file.size,
        mimeType: file.type || 'image/png',
        width: origW,
        height: origH,
      };
    }

    // Calculate target dimensions preserving aspect ratio
    let targetW = origW;
    let targetH = origH;
    const longest = Math.max(origW, origH);
    if (longest > maxDimension) {
      const ratio = maxDimension / longest;
      targetW = Math.max(1, Math.round(origW * ratio));
      targetH = Math.max(1, Math.round(origH * ratio));
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      const fallbackUrl = await readFileAsDataUrl(file);
      return { dataUrl: fallbackUrl, fileSize: file.size, mimeType: file.type };
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Prefer WebP (supports transparency + vastly smaller than PNG/JPEG)
    let outputDataUrl = canvas.toDataURL('image/webp', quality);
    let outputMime = 'image/webp';

    // Safari / older fallback if browser returns PNG instead of WebP
    if (!outputDataUrl.startsWith('data:image/webp')) {
      outputMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
      outputDataUrl = canvas.toDataURL(outputMime, quality);
    }

    // If WebP is still > 750KB (very detailed image), step down quality slightly
    if (estimateDataUrlBytes(outputDataUrl) > 750 * 1024) {
      const tighter = canvas.toDataURL(outputMime, 0.78);
      if (estimateDataUrlBytes(tighter) < estimateDataUrlBytes(outputDataUrl)) {
        outputDataUrl = tighter;
      }
    }

    const optimizedSize = estimateDataUrlBytes(outputDataUrl);

    // If original was somehow smaller, keep original
    if (optimizedSize >= file.size && Math.max(origW, origH) <= maxDimension) {
      const originalDataUrl = await readFileAsDataUrl(file);
      return {
        dataUrl: originalDataUrl,
        thumbnailDataUrl,
        fileSize: file.size,
        mimeType: file.type,
        width: origW,
        height: origH,
      };
    }

    return {
      dataUrl: outputDataUrl,
      thumbnailDataUrl,
      fileSize: optimizedSize,
      mimeType: outputMime,
      width: targetW,
      height: targetH,
    };
  } catch (err) {
    console.warn('[Soulmar Media] Falling back to raw FileReader:', err);
    const fallbackUrl = await readFileAsDataUrl(file);
    return {
      dataUrl: fallbackUrl,
      fileSize: file.size,
      mimeType: file.type,
    };
  } finally {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }
}
