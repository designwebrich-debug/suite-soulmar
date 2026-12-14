'use client';

import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  UserProfile,
  EditorialFicha,
  WeeklyTask,
  CompanyIntervention,
  ActivityEvent,
  Asset,
  FichaComment,
  CommentSeenMap,
  ChannelItem,
  StageId,
  TaskStatus,
  ChannelDistribution,
  FinanceVasija,
  FinanceVasijaDeposit,
  FinanceExpense,
  FinanceTitheStatusMap,
} from '@/types/soulmar';
import { OFFICIAL_PROFILES, INITIAL_CHANNELS, STAGES } from '@/lib/constants';
import {
  SEED_ASSETS,
  SEED_FICHAS,
  SEED_TASKS,
  SEED_INTERVENTIONS,
  SEED_HISTORY,
} from '@/lib/mock-data';
import { getBogotaDateString, getWeekMonday, isDateInWeek } from '@/lib/date-utils';
import {
  loadBestPersistedState,
  saveDualLayerState,
  clearStateFromIDB,
  readStateFromLocalStorage,
  requestDurableStoragePermission,
  PersistedPayload,
} from '@/lib/media-storage';
import {
  CloudWorkspacePayload,
  fetchCloudWorkspace,
  pushCloudWorkspace,
  hasRealWorkspaceContent,
  mergeCloudAndLocalOnFirstMigration,
} from '@/lib/cloud-sync';
import { mergeConflictWorkspacePayloads } from '@/lib/sync-events';

const STORAGE_KEY = 'suite_soulmar_v6_clean';
const COMMENT_SEEN_LS_KEY = 'suite_soulmar_comment_seen_v1';
const CLOUD_MIGRATED_LS_KEY = 'suite_soulmar_cloud_migrated_v1';

function computeWorkspaceFingerprint(payload: CloudWorkspacePayload): string {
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

function readSeenMapFromLS(): CommentSeenMap {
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

function writeSeenMapToLS(map: CommentSeenMap): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(COMMENT_SEEN_LS_KEY, JSON.stringify(map));
  } catch {
    // Non-fatal; primary copy also persists in IndexedDB
  }
}

function mergeCommentSeenMaps(a?: CommentSeenMap, b?: CommentSeenMap): CommentSeenMap {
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

/**
 * Reconciles fichas and biblioteca assets bidirectionally:
 * 1. Recovers ficha.mainCoverUrl from matching asset if missing.
 * 2. Ensures every ficha with a mainCoverUrl has a corresponding linked portada_principal asset in Biblioteca.
 * 3. Cleans orphaned referencedFichaIds pointing to deleted fichas and adds missing links.
 */
function reconcileFichasAndAssets(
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

    // Recover coverUrl from asset if mainCoverAssetId exists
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

    // Ensure variant & attached asset IDs are also reflected in referencedFichaIds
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

export interface SyncConflictState {
  baseRevision: number;
  serverRevision: number;
  serverPayload: Partial<CloudWorkspacePayload> | null;
  serverUpdatedAt?: string;
  localPayload: CloudWorkspacePayload;
}

export interface ConfirmDialogOptions {
  title: string;
  itemName?: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'warning';
  onConfirm: () => void;
}

interface SoulmarContextType {
  // Session & Profiles
  currentUser: UserProfile | null;
  isAuthChecking: boolean;
  profiles: UserProfile[];
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string; code?: string }>;
  logout: () => Promise<void>;
  changePassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<{ ok: boolean; error?: string; message?: string }>;
  updateProfile: (profileId: string, updates: { name?: string; roleTitle?: string; avatarUrl?: string }) => void;

  // Navigation
  activeTab: 'tablero' | 'calendario' | 'fichas' | 'biblioteca' | 'publicaciones' | 'analytics' | 'finanzas';
  setActiveTab: (tab: 'tablero' | 'calendario' | 'fichas' | 'biblioteca' | 'publicaciones' | 'analytics' | 'finanzas') => void;
  selectedFichaId: string | null;
  openFicha: (id: string) => void;
  closeFicha: () => void;
  calendarFocusedDate: string | null;
  setCalendarFocusedDate: (date: string | null) => void;
  openCalendarAtDate: (dateStr: string) => void;

  // Filters
  filterStage: StageId | 'all';
  setFilterStage: (stage: StageId | 'all') => void;
  filterChannel: string | 'all';
  setFilterChannel: (channel: string | 'all') => void;
  filterAssignee: string | 'all';
  setFilterAssignee: (assignee: string | 'all') => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  clearFilters: () => void;

  // Modals
  isCreateEventOpen: boolean;
  setIsCreateEventOpen: (open: boolean) => void;
  createEventDefaultDate?: string;
  openCreateEventModal: (defaultDate?: string) => void;
  closeCreateEventModal: () => void;
  isQuickCaptureOpen: boolean;
  setIsQuickCaptureOpen: (open: boolean) => void;
  isInterventionModalOpen: boolean;
  setIsInterventionModalOpen: (open: boolean) => void;
  isProfileModalOpen: boolean;
  setIsProfileModalOpen: (open: boolean) => void;

  // Data
  fichas: EditorialFicha[];
  assets: Asset[];
  tasks: WeeklyTask[];
  interventions: CompanyIntervention[];
  history: ActivityEvent[];
  comments: FichaComment[];
  channelsCatalog: ChannelItem[];

  // Ficha operations
  createQuickFicha: (data: {
    title?: string;
    subtitle?: string;
    originalIdea?: string;
    format?: string;
    coverAssetUrl?: string;
    coverAssetId?: string;
    channels?: Record<string, ChannelDistribution>;
    assigneeId?: string;
    stage?: StageId;
    autoOpen?: boolean;
    dueDate?: string;
    createLinkedTask?: boolean;
  }) => EditorialFicha;
  updateFicha: (id: string, updates: Partial<EditorialFicha>, expectedVersion?: number) => { success: boolean; conflict?: boolean; changed?: boolean };
  changeFichaStage: (fichaId: string, newStage: StageId, note?: string) => void;
  updateChannelSchedule: (fichaId: string, channelId: string, schedule: { scheduledDate: string; scheduledTime?: string }) => void;
  removeChannelSchedule: (fichaId: string, channelId: string) => void;
  registerChannelPublication: (fichaId: string, channelId: string, data: { publishedDate: string; publishedUrl?: string }) => void;
  cancelChannel: (fichaId: string, channelId: string, reason: string) => void;
  deleteFicha: (fichaId: string) => void;
  isSupabaseConnected: boolean;
  cloudSyncStatus: 'local' | 'syncing' | 'synced';
  syncConflict: SyncConflictState | null;
  resolveSyncConflict: (strategy: 'merge' | 'server' | 'local') => Promise<void>;
  syncWithCloudNow: () => Promise<void>;
  
  // Task operations
  createTask: (data: Omit<WeeklyTask, 'id' | 'createdAt' | 'status'>) => void;
  toggleTaskStatus: (taskId: string) => void;
  cancelTask: (taskId: string, reason: string) => void;
  rolloverTask: (taskId: string) => void;
  deleteTask: (taskId: string) => void;

  // Interventions operations
  createIntervention: (data: Omit<CompanyIntervention, 'id' | 'createdAt'>) => CompanyIntervention;

  // Asset operations
  addAsset: (asset: Omit<Asset, 'id' | 'createdAt' | 'referencedFichaIds'> & { referencedFichaIds?: string[] }) => Asset;
  updateAsset: (assetId: string, updates: { name?: string; type?: Asset['type'] }) => void;
  linkAssetToFicha: (
    assetId: string,
    fichaId: string,
    role?: 'portada_principal' | 'variante' | 'imagen'
  ) => { success: boolean; error?: string };
  unlinkAssetFromFicha: (assetId: string, fichaId: string) => void;
  deleteAsset: (assetId: string, forceUnlink?: boolean) => { success: boolean; error?: string; referencingFichaTitles?: string[] };

  // Comments & Unread Tracking
  commentSeenMap: CommentSeenMap;
  addComment: (
    fichaId: string,
    text: string,
    type: 'comentario' | 'solicitud_cambio' | 'aprobacion',
    options?: { pinnedOnCover?: boolean }
  ) => FichaComment;
  deleteComment: (commentId: string) => void;
  markFichaCommentsAsRead: (fichaId: string) => void;
  getUnreadCommentsCount: (fichaId: string) => number;
  isCommentUnread: (comment: FichaComment) => boolean;

  // Finanzas (Diezmo 10%, Vasijas y Contabilidad de Gastos)
  financeVasijas: FinanceVasija[];
  financeExpenses: FinanceExpense[];
  financeTitheStatus: FinanceTitheStatusMap;
  addFinanceVasija: (
    data: Omit<FinanceVasija, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
  ) => { success: boolean; error?: string; vasija?: FinanceVasija };
  updateFinanceVasija: (
    id: string,
    updates: Partial<Omit<FinanceVasija, 'id' | 'createdBy' | 'createdAt'>>
  ) => { success: boolean; error?: string };
  deleteFinanceVasija: (id: string) => void;
  addVasijaDeposit: (
    vasijaId: string,
    data: { monthKey: string; amount: number; date?: string; note?: string }
  ) => FinanceVasijaDeposit | null;
  deleteVasijaDeposit: (vasijaId: string, depositId: string) => void;
  addFinanceExpense: (
    data: Omit<FinanceExpense, 'id' | 'createdBy' | 'createdAt'>
  ) => FinanceExpense;
  updateFinanceExpense: (
    id: string,
    updates: Partial<Omit<FinanceExpense, 'id' | 'createdBy' | 'createdAt'>>
  ) => void;
  deleteFinanceExpense: (id: string) => void;
  toggleFinanceTithePaid: (monthKey: string) => void;

  // Reset
  resetToSeedData: () => void;

  // Feedback Toast
  toastMessage: string | null;
  showToast: (msg: string) => void;

  // Global Apple Confirmation Dialog
  confirmDialog: ConfirmDialogOptions | null;
  requestConfirm: (options: ConfirmDialogOptions) => void;
  closeConfirmDialog: () => void;

  // Theme (Modo Claro / Modo Oscuro)
  theme: 'light' | 'dark';
  setTheme: (theme: 'light' | 'dark') => void;
  toggleTheme: () => void;
}

const SoulmarContext = createContext<SoulmarContextType | null>(null);

export function SoulmarProvider({ children }: { children: React.ReactNode }) {
  // Profiles & Real Server Auth Session (starts unauthenticated until /api/auth/session responds)
  const [profiles, setProfiles] = useState<UserProfile[]>(OFFICIAL_PROFILES);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [isAuthChecking, setIsAuthChecking] = useState(true);

  // Navigation
  const [activeTab, setActiveTab] = useState<'tablero' | 'calendario' | 'fichas' | 'biblioteca' | 'publicaciones' | 'analytics' | 'finanzas'>('tablero');
  const [selectedFichaId, setSelectedFichaId] = useState<string | null>(null);
  const [calendarFocusedDate, setCalendarFocusedDate] = useState<string | null>(null);

  // Filters
  const [filterStage, setFilterStage] = useState<StageId | 'all'>('all');
  const [filterChannel, setFilterChannel] = useState<string | 'all'>('all');
  const [filterAssignee, setFilterAssignee] = useState<string | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals
  const [isCreateEventOpen, setIsCreateEventOpen] = useState(false);
  const [createEventDefaultDate, setCreateEventDefaultDate] = useState<string | undefined>(undefined);
  const [isInterventionModalOpen, setIsInterventionModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  const openCreateEventModal = useCallback((defaultDate?: string) => {
    setCreateEventDefaultDate(defaultDate);
    setIsCreateEventOpen(true);
  }, []);

  const closeCreateEventModal = useCallback(() => {
    setIsCreateEventOpen(false);
    setCreateEventDefaultDate(undefined);
  }, []);

  const setIsQuickCaptureOpen = useCallback((open: boolean) => {
    if (!open) {
      setCreateEventDefaultDate(undefined);
    }
    setIsCreateEventOpen(open);
  }, []);

  // Data Collections
  const [fichas, setFichas] = useState<EditorialFicha[]>(SEED_FICHAS);
  const [assets, setAssets] = useState<Asset[]>(SEED_ASSETS);
  const [tasks, setTasks] = useState<WeeklyTask[]>(SEED_TASKS);
  const [interventions, setInterventions] = useState<CompanyIntervention[]>(SEED_INTERVENTIONS);
  const [history, setHistory] = useState<ActivityEvent[]>(SEED_HISTORY);
  const [comments, setComments] = useState<FichaComment[]>([]);
  const [commentSeenMap, setCommentSeenMap] = useState<CommentSeenMap>({});
  const [channelsCatalog] = useState<ChannelItem[]>(INITIAL_CHANNELS);
  const [financeVasijas, setFinanceVasijas] = useState<FinanceVasija[]>([]);
  const [financeExpenses, setFinanceExpenses] = useState<FinanceExpense[]>([]);
  const [financeTitheStatus, setFinanceTitheStatus] = useState<FinanceTitheStatusMap>({});

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  // Global Apple Confirmation Dialog
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogOptions | null>(null);

  const requestConfirm = useCallback((options: ConfirmDialogOptions) => {
    setConfirmDialog(options);
  }, []);

  const closeConfirmDialog = useCallback(() => {
    setConfirmDialog(null);
  }, []);

  // Theme (Modo Claro / Modo Oscuro)
  const [theme, setThemeState] = useState<'light' | 'dark'>(() => {
    if (typeof window === 'undefined') return 'light';
    try {
      return localStorage.getItem('suite_soulmar_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const applyThemeDom = useCallback((newTheme: 'light' | 'dark', disableTransitions: boolean) => {
    if (typeof document === 'undefined') return;
    let css: HTMLStyleElement | null = null;
    if (disableTransitions) {
      css = document.createElement('style');
      css.appendChild(
        document.createTextNode(
          `*, *::before, *::after {
            -webkit-transition: none !important;
            -moz-transition: none !important;
            -o-transition: none !important;
            -ms-transition: none !important;
            transition: none !important;
          }`
        )
      );
      document.head.appendChild(css);
    }

    if (newTheme === 'dark') {
      document.documentElement.classList.add('dark');
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.setAttribute('data-theme', 'light');
    }

    if (css) {
      void window.getComputedStyle(css).opacity;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (css && css.parentNode) {
            css.parentNode.removeChild(css);
          }
        });
      });
    }
  }, []);

  const setTheme = useCallback(
    (newTheme: 'light' | 'dark') => {
      setThemeState(newTheme);
      try {
        localStorage.setItem('suite_soulmar_theme', newTheme);
        applyThemeDom(newTheme, true);
      } catch (e) {
        console.warn('Theme storage failed:', e);
      }
    },
    [applyThemeDom]
  );

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'light' ? 'dark' : 'light');
  }, [theme, setTheme]);

  // Sync DOM class on mount without triggering redundant setState inside effect
  useEffect(() => {
    applyThemeDom(theme, false);
  }, [applyThemeDom, theme]);

  // Check active server-verified httpOnly session cookie on startup
  useEffect(() => {
    let cancelled = false;
    const verifySession = async () => {
      try {
        const res = await fetch('/api/auth/session', {
          method: 'GET',
          cache: 'no-store',
          credentials: 'same-origin',
        });
        if (!cancelled && res.ok) {
          const data = (await res.json()) as {
            authenticated?: boolean;
            user?: UserProfile | null;
          };
          if (data.authenticated && data.user) {
            setCurrentUser(data.user);
          } else {
            setCurrentUser(null);
          }
        } else if (!cancelled) {
          setCurrentUser(null);
        }
      } catch {
        if (!cancelled) setCurrentUser(null);
      } finally {
        if (!cancelled) setIsAuthChecking(false);
      }
    };

    verifySession();
    return () => {
      cancelled = true;
    };
  }, []);

  // Hydration from IndexedDB + LocalStorage & Cloud Sync (Neon PostgreSQL)
  const [isHydrated, setIsHydrated] = useState(false);
  const [isSupabaseConnected, setIsSupabaseConnected] = useState(false);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'local' | 'syncing' | 'synced'>('local');
  const [syncConflict, setSyncConflict] = useState<SyncConflictState | null>(null);
  const syncConflictRef = useRef<SyncConflictState | null>(null);

  // Cloud sync coordination refs (guarantee zero echo loops, zero race conditions, zero data loss)
  const cloudConfiguredRef = useRef(false);
  const cloudReadyRef = useRef(false);
  const cloudRevisionRef = useRef<number>(0);
  const lastSyncedFingerprintRef = useRef<string>('');
  const cloudSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isCloudWritingRef = useRef(false);
  const pendingCloudPayloadRef = useRef<CloudWorkspacePayload | null>(null);
  const cloudWriteChainRef = useRef<Promise<void>>(Promise.resolve());
  const localMutationSeqRef = useRef(0);

  const applySharedWorkspaceSnapshot = useCallback(
    (raw: Partial<CloudWorkspacePayload>): CloudWorkspacePayload => {
      const rawFichas: EditorialFicha[] = Array.isArray(raw.fichas)
        ? (raw.fichas as EditorialFicha[])
        : [];
      const rawAssets: Asset[] = Array.isArray(raw.assets) ? (raw.assets as Asset[]) : [];
      const reconciled = reconcileFichasAndAssets(rawFichas, rawAssets);

      const activeFichaIds = new Set(reconciled.fichas.map((f: EditorialFicha) => f.id));
      const activeFichaTitles = reconciled.fichas
        .map((f: EditorialFicha) => f.title.toLowerCase().trim())
        .filter(Boolean);

      const validTasks: WeeklyTask[] = Array.isArray(raw.tasks)
        ? (raw.tasks as WeeklyTask[]).filter((t) => {
            if (t.fichaId && !activeFichaIds.has(t.fichaId)) return false;
            if (t.title.startsWith('Publicar en ')) {
              if (activeFichaIds.size === 0) return false;
              const matched = activeFichaTitles.some((title: string) =>
                t.title.toLowerCase().includes(title)
              );
              if (!matched) return false;
            }
            return true;
          })
        : [];

      const nextInterventions: CompanyIntervention[] = Array.isArray(raw.interventions)
        ? (raw.interventions as CompanyIntervention[])
        : [];
      const nextHistory: ActivityEvent[] = Array.isArray(raw.history)
        ? (raw.history as ActivityEvent[])
        : [];
      const nextComments: FichaComment[] = Array.isArray(raw.comments)
        ? (raw.comments as FichaComment[])
        : [];
      const lsSeen = readSeenMapFromLS();
      const mergedSeen = mergeCommentSeenMaps(raw.commentSeenMap, lsSeen);
      const nextProfiles: UserProfile[] =
        Array.isArray(raw.profiles) && raw.profiles.length > 0
          ? (raw.profiles as UserProfile[])
          : OFFICIAL_PROFILES;
      const nextFinanceVasijas: FinanceVasija[] = Array.isArray(raw.financeVasijas)
        ? (raw.financeVasijas as FinanceVasija[])
        : [];
      const nextFinanceExpenses: FinanceExpense[] = Array.isArray(raw.financeExpenses)
        ? (raw.financeExpenses as FinanceExpense[])
        : [];
      const nextFinanceTitheStatus: FinanceTitheStatusMap =
        raw.financeTitheStatus && typeof raw.financeTitheStatus === 'object'
          ? (raw.financeTitheStatus as FinanceTitheStatusMap)
          : {};

      const normalized: CloudWorkspacePayload = {
        fichas: reconciled.fichas,
        assets: reconciled.assets,
        tasks: validTasks,
        interventions: nextInterventions,
        history: nextHistory,
        comments: nextComments,
        commentSeenMap: mergedSeen,
        profiles: nextProfiles,
        financeVasijas: nextFinanceVasijas,
        financeExpenses: nextFinanceExpenses,
        financeTitheStatus: nextFinanceTitheStatus,
      };

      // Update fingerprint BEFORE setting React state so auto-save effect recognizes this snapshot
      lastSyncedFingerprintRef.current = computeWorkspaceFingerprint(normalized);

      setFichas(normalized.fichas);
      setAssets(normalized.assets);
      setTasks(normalized.tasks);
      setInterventions(normalized.interventions);
      setHistory(normalized.history);
      setComments(normalized.comments);
      setCommentSeenMap(normalized.commentSeenMap);
      setProfiles(normalized.profiles);
      setFinanceVasijas(nextFinanceVasijas);
      setFinanceExpenses(nextFinanceExpenses);
      setFinanceTitheStatus(nextFinanceTitheStatus);

      // Refresh currentUser details if profile name/avatar changed remotely, without switching who is logged in
      setCurrentUser((prev) => {
        if (!prev) return prev;
        return normalized.profiles.find((p) => p.id === prev.id) || prev;
      });

      return normalized;
    },
    []
  );

  const enqueueCloudPush = useCallback(
    (
      payload: CloudWorkspacePayload,
      options?: { allowEmpty?: boolean; silent?: boolean; forceOverwrite?: boolean }
    ) => {
      if (!cloudConfiguredRef.current) return Promise.resolve();
      const seqAtDispatch = localMutationSeqRef.current;

      const runPush = async () => {
        if (syncConflictRef.current && !options?.forceOverwrite) {
          return;
        }
        isCloudWritingRef.current = true;
        setCloudSyncStatus('syncing');
        const baseRevision = cloudRevisionRef.current;
        try {
          const {
            result,
            externalizedPayload,
            replacedCount,
            unauthorized,
            forbidden,
            conflict,
            serverRevision,
            serverPayload,
            serverUpdatedAt,
            error,
          } = await pushCloudWorkspace(payload, {
            allowEmpty: options?.allowEmpty,
            baseRevision: baseRevision > 0 ? baseRevision : undefined,
            forceOverwrite: options?.forceOverwrite,
          });

          if (unauthorized) {
            cloudReadyRef.current = false;
            setCloudSyncStatus('local');
            setIsSupabaseConnected(false);
            setCurrentUser(null);
            showToast('Tu sesión expiró. Inicia sesión nuevamente.');
            return;
          }

          if (conflict) {
            const conflictState: SyncConflictState = {
              baseRevision,
              serverRevision: serverRevision ?? baseRevision,
              serverPayload: serverPayload ?? null,
              serverUpdatedAt,
              localPayload: externalizedPayload,
            };
            syncConflictRef.current = conflictState;
            setSyncConflict(conflictState);
            setCloudSyncStatus('local');
            showToast('Conflicto de sincronización detectado (revisión actualizada en la nube)');
            return;
          }

          if (forbidden) {
            showToast(error || 'Acción rechazada por los permisos del servidor.');
            const authoritative = await fetchCloudWorkspace();
            if (authoritative && authoritative.configured && authoritative.payload) {
              cloudRevisionRef.current = authoritative.revision;
              applySharedWorkspaceSnapshot(authoritative.payload);
            }
            setCloudSyncStatus('synced');
            return;
          }

          if (result && result.configured) {
            if (typeof result.revision === 'number' && result.revision >= cloudRevisionRef.current) {
              cloudRevisionRef.current = result.revision;
            }
            const cleanFp = computeWorkspaceFingerprint(externalizedPayload);
            lastSyncedFingerprintRef.current = cleanFp;

            if (replacedCount > 0 && localMutationSeqRef.current === seqAtDispatch) {
              setFichas(externalizedPayload.fichas);
              setAssets(externalizedPayload.assets);
              if (externalizedPayload.profiles.length > 0) {
                setProfiles(externalizedPayload.profiles);
              }
            }
            setIsSupabaseConnected(true);
            setCloudSyncStatus('synced');
          } else {
            setCloudSyncStatus('local');
          }
        } catch {
          setCloudSyncStatus('local');
        } finally {
          isCloudWritingRef.current = false;
        }
      };

      cloudWriteChainRef.current = cloudWriteChainRef.current.then(runPush, runPush);
      return cloudWriteChainRef.current;
    },
    [applySharedWorkspaceSnapshot, showToast]
  );

  const resolveSyncConflict = useCallback(
    async (strategy: 'merge' | 'server' | 'local') => {
      const current = syncConflictRef.current;
      if (!current) return;

      if (strategy === 'server') {
        syncConflictRef.current = null;
        setSyncConflict(null);
        cloudRevisionRef.current = current.serverRevision;
        if (current.serverPayload) {
          applySharedWorkspaceSnapshot(current.serverPayload);
        }
        setCloudSyncStatus('synced');
        showToast('Se aplicó la versión más reciente de la nube');
        return;
      }

      const payloadToSave =
        strategy === 'merge' && current.serverPayload
          ? mergeConflictWorkspacePayloads(current.serverPayload, current.localPayload)
          : current.localPayload;

      syncConflictRef.current = null;
      setSyncConflict(null);
      cloudRevisionRef.current = current.serverRevision;
      const normalized = applySharedWorkspaceSnapshot(payloadToSave);
      await enqueueCloudPush(normalized, { allowEmpty: true, forceOverwrite: true });
      showToast(
        strategy === 'merge'
          ? 'Cambios combinados y sincronizados en la nube'
          : 'Tus cambios locales fueron guardados en la nube'
      );
    },
    [applySharedWorkspaceSnapshot, enqueueCloudPush, showToast]
  );

  const syncWithCloudNow = useCallback(async () => {
    if (!currentUser) return;
    if (!cloudConfiguredRef.current) {
      const check = await fetchCloudWorkspace();
      if (check?.unauthorized) {
        setCurrentUser(null);
        showToast('Tu sesión expiró. Inicia sesión nuevamente.');
        return;
      }
      if (!check || !check.configured) {
        showToast('Modo local activo (sin conexión a la nube)');
        return;
      }
      cloudConfiguredRef.current = true;
      setIsSupabaseConnected(true);
    }

    setCloudSyncStatus('syncing');
    try {
      // Flush any pending local save first
      if (cloudSaveTimerRef.current) {
        clearTimeout(cloudSaveTimerRef.current);
        cloudSaveTimerRef.current = null;
      }
      if (pendingCloudPayloadRef.current) {
        const toPush = pendingCloudPayloadRef.current;
        pendingCloudPayloadRef.current = null;
        await enqueueCloudPush(toPush, { allowEmpty: true });
      }

      const remote = await fetchCloudWorkspace();
      if (remote?.unauthorized) {
        setCurrentUser(null);
        showToast('Tu sesión expiró. Inicia sesión nuevamente.');
        return;
      }
      if (remote && remote.configured) {
        if (remote.revision > 0 && remote.payload && remote.revision >= cloudRevisionRef.current) {
          cloudRevisionRef.current = remote.revision;
          applySharedWorkspaceSnapshot(remote.payload);
        }
        setIsSupabaseConnected(true);
        setCloudSyncStatus('synced');
        showToast('Sincronizado con la nube');
      } else {
        setCloudSyncStatus('local');
      }
    } catch {
      setCloudSyncStatus('local');
    }
  }, [currentUser, applySharedWorkspaceSnapshot, enqueueCloudPush, showToast]);

  const authenticatedUserId = currentUser?.id ?? null;

  useEffect(() => {
    if (!authenticatedUserId) {
      cloudReadyRef.current = false;
      return;
    }

    let cancelled = false;
    requestDurableStoragePermission();

    const applyPersistedSnapshot = (parsed: PersistedPayload) => {
      // Nunca hidratar currentUser desde almacenamiento local: la sesión viene exclusivamente de /api/auth/session
      applySharedWorkspaceSnapshot({
        fichas: (parsed.fichas as EditorialFicha[]) || [],
        assets: (parsed.assets as Asset[]) || [],
        tasks: (parsed.tasks as WeeklyTask[]) || [],
        interventions: (parsed.interventions as CompanyIntervention[]) || [],
        history: (parsed.history as ActivityEvent[]) || [],
        comments: (parsed.comments as FichaComment[]) || [],
        commentSeenMap: parsed.commentSeenMap || {},
        profiles: (parsed.profiles as UserProfile[]) || OFFICIAL_PROFILES,
        financeVasijas: (parsed.financeVasijas as FinanceVasija[]) || [],
        financeExpenses: (parsed.financeExpenses as FinanceExpense[]) || [],
        financeTitheStatus: parsed.financeTitheStatus || {},
      });
    };

    // 1. Instant local preview if localStorage has a complete (non-stripped) snapshot
    const quickLs = readStateFromLocalStorage(STORAGE_KEY);
    if (quickLs && !quickLs.__mediaInIdb) {
      applyPersistedSnapshot(quickLs);
    }

    // 2. Authoritative async hydration from IndexedDB + Cloud PostgreSQL Sync (/api/sync)
    const initializeLocalAndCloud = async () => {
      let localPersisted: PersistedPayload | null = null;
      try {
        localPersisted = await loadBestPersistedState(STORAGE_KEY);
        if (cancelled) return;
        if (localPersisted) {
          applyPersistedSnapshot(localPersisted);
        } else {
          const fallbackSeen = readSeenMapFromLS();
          if (Object.keys(fallbackSeen).length > 0) {
            setCommentSeenMap((prev) => mergeCommentSeenMaps(prev, fallbackSeen));
          }
        }
      } catch (err) {
        console.warn('[Soulmar Storage] Hydration warning:', err);
      } finally {
        if (!cancelled) setIsHydrated(true);
      }

      if (cancelled) return;

      // Connect to Neon PostgreSQL Cloud Sync API (/api/sync)
      try {
        setCloudSyncStatus('syncing');
        const remote = await fetchCloudWorkspace();
        if (cancelled) return;

        if (remote?.unauthorized) {
          cloudReadyRef.current = false;
          setIsSupabaseConnected(false);
          setCloudSyncStatus('local');
          setCurrentUser(null);
          return;
        }

        if (remote && remote.configured) {
          cloudConfiguredRef.current = true;
          setIsSupabaseConnected(true);

          const localWorkspace: CloudWorkspacePayload = {
            fichas: Array.isArray(localPersisted?.fichas)
              ? (localPersisted.fichas as EditorialFicha[])
              : [],
            assets: Array.isArray(localPersisted?.assets) ? (localPersisted.assets as Asset[]) : [],
            tasks: Array.isArray(localPersisted?.tasks)
              ? (localPersisted.tasks as WeeklyTask[])
              : [],
            interventions: Array.isArray(localPersisted?.interventions)
              ? (localPersisted.interventions as CompanyIntervention[])
              : [],
            history: Array.isArray(localPersisted?.history)
              ? (localPersisted.history as ActivityEvent[])
              : [],
            comments: Array.isArray(localPersisted?.comments)
              ? (localPersisted.comments as FichaComment[])
              : [],
            commentSeenMap: mergeCommentSeenMaps(localPersisted?.commentSeenMap, readSeenMapFromLS()),
            profiles:
              Array.isArray(localPersisted?.profiles) && localPersisted.profiles.length > 0
                ? (localPersisted.profiles as UserProfile[])
                : OFFICIAL_PROFILES,
            financeVasijas: Array.isArray(localPersisted?.financeVasijas)
              ? (localPersisted.financeVasijas as FinanceVasija[])
              : [],
            financeExpenses: Array.isArray(localPersisted?.financeExpenses)
              ? (localPersisted.financeExpenses as FinanceExpense[])
              : [],
            financeTitheStatus: localPersisted?.financeTitheStatus || {},
          };

          let alreadyMigrated = false;
          try {
            alreadyMigrated = localStorage.getItem(CLOUD_MIGRATED_LS_KEY) === '1';
          } catch {
            alreadyMigrated = false;
          }

          if (remote.revision > 0 && remote.payload) {
            // Neon PostgreSQL es la fuente de verdad cuando ya existe una revisión guardada en la nube
            if (hasRealWorkspaceContent(remote.payload)) {
              cloudRevisionRef.current = remote.revision;
              applySharedWorkspaceSnapshot(remote.payload);
            } else if (!alreadyMigrated && hasRealWorkspaceContent(localWorkspace)) {
              const merged = mergeCloudAndLocalOnFirstMigration(remote.payload, localWorkspace);
              const normalized = applySharedWorkspaceSnapshot(merged);
              cloudRevisionRef.current = remote.revision;
              await enqueueCloudPush(normalized, { allowEmpty: false });
              if (!cancelled) {
                showToast('Tus datos locales se combinaron y sincronizaron en la nube');
              }
            } else {
              cloudRevisionRef.current = remote.revision;
              applySharedWorkspaceSnapshot(remote.payload);
            }
          } else if (hasRealWorkspaceContent(localWorkspace)) {
            const normalized = applySharedWorkspaceSnapshot(localWorkspace);
            await enqueueCloudPush(normalized, { allowEmpty: false });
            if (!cancelled) {
              showToast('Datos respaldados y sincronizados automáticamente en la nube');
            }
          } else {
            cloudRevisionRef.current = 0;
            lastSyncedFingerprintRef.current = computeWorkspaceFingerprint(localWorkspace);
          }

          try {
            localStorage.setItem(CLOUD_MIGRATED_LS_KEY, '1');
          } catch {
            // ignore storage quota
          }

          cloudReadyRef.current = true;
          if (!cancelled) setCloudSyncStatus('synced');
        } else {
          if (!cancelled) {
            setCloudSyncStatus('local');
          }
        }
      } catch (err) {
        console.warn('[Cloud Sync] Initial sync warning:', err);
        if (!cancelled) {
          setCloudSyncStatus('local');
        }
      }
    };

    // Sincronización en tiempo real mediante stream SSE único (/api/sync/stream) + ?since= ligero al enfocar
    let syncEventSource: EventSource | null = null;
    let sseReconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const closeSyncStream = () => {
      if (sseReconnectTimer) {
        clearTimeout(sseReconnectTimer);
        sseReconnectTimer = null;
      }
      if (syncEventSource) {
        syncEventSource.close();
        syncEventSource = null;
      }
    };

    const checkRemoteSince = async () => {
      if (
        cancelled ||
        !cloudConfiguredRef.current ||
        !cloudReadyRef.current ||
        syncConflictRef.current
      ) {
        return;
      }
      if (isCloudWritingRef.current || cloudSaveTimerRef.current || pendingCloudPayloadRef.current) {
        return;
      }
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
        return;
      }

      const remote = await fetchCloudWorkspace(cloudRevisionRef.current);
      if (cancelled) return;
      if (remote?.unauthorized) {
        closeSyncStream();
        cloudReadyRef.current = false;
        setCurrentUser(null);
        showToast('Tu sesión expiró. Inicia sesión nuevamente.');
        return;
      }
      if (!remote || !remote.configured) return;
      if (
        isCloudWritingRef.current ||
        cloudSaveTimerRef.current ||
        pendingCloudPayloadRef.current ||
        syncConflictRef.current
      ) {
        return;
      }

      if (remote.changed && remote.payload && remote.revision > cloudRevisionRef.current) {
        cloudRevisionRef.current = remote.revision;
        applySharedWorkspaceSnapshot(remote.payload);
      }
    };

    const connectSyncStream = () => {
      if (
        cancelled ||
        !cloudConfiguredRef.current ||
        !cloudReadyRef.current ||
        typeof EventSource === 'undefined'
      ) {
        return;
      }
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
        return;
      }

      closeSyncStream();
      const es = new EventSource(`/api/sync/stream?since=${cloudRevisionRef.current}`);
      syncEventSource = es;

      es.addEventListener('workspace', (evt) => {
        if (cancelled) return;
        if (
          isCloudWritingRef.current ||
          cloudSaveTimerRef.current ||
          pendingCloudPayloadRef.current ||
          syncConflictRef.current
        ) {
          return;
        }
        try {
          const parsed = JSON.parse((evt as MessageEvent).data) as {
            revision?: number;
            payload?: Partial<CloudWorkspacePayload>;
          };
          if (
            typeof parsed.revision === 'number' &&
            parsed.payload &&
            parsed.revision > cloudRevisionRef.current
          ) {
            cloudRevisionRef.current = parsed.revision;
            applySharedWorkspaceSnapshot(parsed.payload);
          }
        } catch {
          // Ignore malformed SSE payload
        }
      });

      es.addEventListener('disabled', () => {
        closeSyncStream();
      });

      es.onerror = () => {
        closeSyncStream();
        if (!cancelled && document.visibilityState === 'visible' && cloudConfiguredRef.current) {
          sseReconnectTimer = setTimeout(() => {
            if (!cancelled) connectSyncStream();
          }, 2500);
        }
      };
    };

    initializeLocalAndCloud().then(() => {
      if (!cancelled && cloudConfiguredRef.current && cloudReadyRef.current) {
        connectSyncStream();
      }
    });

    const handleFocus = () => {
      void checkRemoteSince();
      if (!syncEventSource && cloudConfiguredRef.current && cloudReadyRef.current) {
        connectSyncStream();
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void checkRemoteSince();
        connectSyncStream();
      } else {
        closeSyncStream();
        if (pendingCloudPayloadRef.current && cloudConfiguredRef.current) {
          if (cloudSaveTimerRef.current) {
            clearTimeout(cloudSaveTimerRef.current);
            cloudSaveTimerRef.current = null;
          }
          const toFlush = pendingCloudPayloadRef.current;
          pendingCloudPayloadRef.current = null;
          enqueueCloudPush(toFlush, { allowEmpty: true });
        }
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      closeSyncStream();
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (cloudSaveTimerRef.current) {
        clearTimeout(cloudSaveTimerRef.current);
        cloudSaveTimerRef.current = null;
      }
    };
  }, [authenticatedUserId, applySharedWorkspaceSnapshot, enqueueCloudPush, showToast]);

  // Save to IndexedDB + LocalStorage AND sync to Neon Cloud DB on every change after hydration (only while authenticated)
  useEffect(() => {
    if (!isHydrated || !currentUser) return;
    const payload = {
      fichas,
      assets,
      tasks,
      interventions,
      history,
      comments,
      commentSeenMap,
      profiles,
      financeVasijas,
      financeExpenses,
      financeTitheStatus,
      currentUserId: null,
    };
    saveDualLayerState(STORAGE_KEY, payload);
    writeSeenMapToLS(commentSeenMap);

    // Push shared workspace mutations to cloud database (per-browser currentUserId is never synced)
    if (cloudReadyRef.current && cloudConfiguredRef.current) {
      const sharedPayload: CloudWorkspacePayload = {
        fichas,
        assets,
        tasks,
        interventions,
        history,
        comments,
        commentSeenMap,
        profiles,
        financeVasijas,
        financeExpenses,
        financeTitheStatus,
      };
      const fp = computeWorkspaceFingerprint(sharedPayload);
      if (fp !== lastSyncedFingerprintRef.current) {
        localMutationSeqRef.current += 1;
        pendingCloudPayloadRef.current = sharedPayload;
        if (cloudSaveTimerRef.current) {
          clearTimeout(cloudSaveTimerRef.current);
        }
        cloudSaveTimerRef.current = setTimeout(() => {
          cloudSaveTimerRef.current = null;
          const nextToPush = pendingCloudPayloadRef.current;
          pendingCloudPayloadRef.current = null;
          if (nextToPush) {
            enqueueCloudPush(nextToPush, { allowEmpty: true });
          }
        }, 350);
      }
    }
  }, [
    fichas,
    assets,
    tasks,
    interventions,
    history,
    comments,
    commentSeenMap,
    profiles,
    financeVasijas,
    financeExpenses,
    financeTitheStatus,
    currentUser,
    isHydrated,
    enqueueCloudPush,
  ]);

  // Log audit event helper
  const logEvent = useCallback((action: string, targetType: ActivityEvent['targetType'], targetId: string, details: string, metadata?: Record<string, unknown>) => {
    const newEvent: ActivityEvent = {
      id: `event-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      timestamp: new Date().toISOString(),
      authorId: currentUser?.id || 'sistema',
      authorName: currentUser?.name || 'Sistema',
      targetType,
      targetId,
      action,
      details,
      metadata,
    };
    setHistory((prev) => [newEvent, ...prev]);
  }, [currentUser]);

  // Auth & Profile actions (server-verified httpOnly cookie session)
  const login = useCallback(
    async (
      email: string,
      password: string
    ): Promise<{ ok: boolean; error?: string; code?: string }> => {
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          credentials: 'same-origin',
          body: JSON.stringify({ email: email.trim(), password }),
        });

        const data = (await res.json()) as {
          ok?: boolean;
          user?: UserProfile;
          error?: string;
          code?: string;
        };

        if (!res.ok || !data.ok || !data.user) {
          return {
            ok: false,
            error: data.error || 'No fue posible iniciar sesión. Verifica tus credenciales.',
            code: data.code,
          };
        }

        cloudReadyRef.current = false;
        setCurrentUser(data.user);
        showToast(`Sesión iniciada: ${data.user.name}`);
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: 'No se pudo conectar con el servidor de autenticación.',
        };
      }
    },
    [showToast]
  );

  const logout = useCallback(async () => {
    if (cloudSaveTimerRef.current) {
      clearTimeout(cloudSaveTimerRef.current);
      cloudSaveTimerRef.current = null;
    }
    pendingCloudPayloadRef.current = null;
    cloudReadyRef.current = false;

    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        cache: 'no-store',
        credentials: 'same-origin',
      });
    } catch {
      // Clear local session state even if network is offline
    }

    setCurrentUser(null);
    setSelectedFichaId(null);
    setIsProfileModalOpen(false);
    setCloudSyncStatus('local');
    setIsSupabaseConnected(false);
    showToast('Sesión cerrada de forma segura');
  }, [showToast]);

  const changePassword = useCallback(
    async (
      currentPassword: string,
      newPassword: string
    ): Promise<{ ok: boolean; error?: string; message?: string }> => {
      try {
        const res = await fetch('/api/auth/change-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          credentials: 'same-origin',
          body: JSON.stringify({ currentPassword, newPassword }),
        });
        const data = (await res.json()) as { ok?: boolean; error?: string; message?: string };
        if (res.status === 401 && !data.error?.includes('actual')) {
          setCurrentUser(null);
        }
        if (!res.ok || !data.ok) {
          return {
            ok: false,
            error: data.error || 'No se pudo actualizar la contraseña.',
          };
        }
        showToast(data.message || 'Contraseña actualizada correctamente');
        return { ok: true, message: data.message };
      } catch {
        return { ok: false, error: 'Error de red al actualizar la contraseña.' };
      }
    },
    [showToast]
  );

  const updateProfile = useCallback((profileId: string, updates: { name?: string; roleTitle?: string; avatarUrl?: string }) => {
    if (!currentUser || currentUser.id !== profileId) {
      showToast('Solo puedes editar tu propio perfil.');
      return;
    }
    setProfiles((prev) =>
      prev.map((p) => {
        if (p.id !== profileId) return p;
        // Protected: systemRole is NEVER overwritten!
        const updated: UserProfile = {
          ...p,
          name: updates.name?.trim() || p.name,
          roleTitle: updates.roleTitle?.trim() || p.roleTitle,
          avatarUrl: updates.avatarUrl?.trim() || p.avatarUrl,
        };
        if (currentUser.id === profileId) {
          setCurrentUser(updated);
        }
        return updated;
      })
    );
    showToast('Perfil actualizado');
    logEvent('Perfil actualizado', 'perfil', profileId, `Datos visibles actualizados para ${updates.name || profileId}`);
  }, [currentUser, logEvent, showToast]);

  // Navigation actions
  const openFicha = useCallback((id: string) => {
    setSelectedFichaId(id);
  }, []);

  const closeFicha = useCallback(() => {
    setSelectedFichaId(null);
  }, []);

  const openCalendarAtDate = useCallback((dateStr: string) => {
    setCalendarFocusedDate(dateStr);
    setActiveTab('calendario');
  }, []);

  const clearFilters = useCallback(() => {
    setFilterStage('all');
    setFilterChannel('all');
    setFilterAssignee('all');
    setSearchQuery('');
  }, []);

  // Quick Capture Ficha ("Nueva idea" / "Crear evento")
  const createQuickFicha = useCallback((data: {
    title?: string;
    subtitle?: string;
    originalIdea?: string;
    format?: string;
    coverAssetUrl?: string;
    coverAssetId?: string;
    channels?: Record<string, ChannelDistribution>;
    assigneeId?: string;
    stage?: StageId;
    autoOpen?: boolean;
    dueDate?: string;
    createLinkedTask?: boolean;
  }) => {
    const rawTitle = data.title?.trim();
    const finalTitle = rawTitle && rawTitle.length > 0 ? rawTitle : 'Idea sin título';
    const newId = finalTitle
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '') || `idea-${Date.now()}`;

    // Ensure unique id
    let uniqueId = newId;
    let counter = 1;
    while (fichas.some((f) => f.id === uniqueId)) {
      uniqueId = `${newId}-${counter++}`;
    }

    const assignedUser = data.assigneeId || currentUser?.id || 'rich-moshe';
    const chosenStage = data.stage || 'planificacion';
    const newFicha: EditorialFicha = {
      id: uniqueId,
      title: finalTitle,
      topic: '',
      originalIdea: data.originalIdea || '',
      hook: '',
      subtitle: data.subtitle || '',
      description: '',
      hashtags: ['#Soulmar'],
      format: data.format || 'Reel',
      assigneeId: assignedUser,
      reviewerId: assignedUser === 'rich-moshe' ? 'mariana-caicedo' : 'rich-moshe',
      collaboratorIds: [],
      mainCoverAssetId: data.coverAssetId || undefined,
      mainCoverUrl: data.coverAssetUrl || undefined,
      variantAssetIds: [],
      attachedAssetIds: [],
      stage: chosenStage,
      channels: data.channels || {
        instagram: { channelId: 'instagram', status: 'pendiente' },
      },
      version: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setFichas((prev) => [newFicha, ...prev]);

    // Link cover asset bidirectionally if provided
    if (data.coverAssetId) {
      setAssets((prev) =>
        prev.map((a) => {
          if (a.id !== data.coverAssetId) return a;
          if (a.referencedFichaIds.includes(uniqueId)) return a;
          const updated = {
            ...a,
            referencedFichaIds: [...a.referencedFichaIds, uniqueId],
          };
          return updated;
        })
      );
    }

    // Create linked task in Weekly Tasks for the assigned person
    if (data.createLinkedTask !== false) {
      const taskDueDate = data.dueDate || getBogotaDateString();
      const newTask: WeeklyTask = {
        id: `task-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        title: finalTitle,
        assigneeId: assignedUser,
        dueDate: taskDueDate,
        status: 'pendiente',
        fichaId: uniqueId,
        isRolledOverToCurrentWeek: true,
        createdAt: new Date().toISOString(),
      };
      setTasks((prev) => [newTask, ...prev]);
      logEvent('Tarea creada', 'tarea', newTask.id, `Tarea automática para nueva idea "${finalTitle}" asignada a ${assignedUser}`);
    }

    const assigneeName = profiles.find((p) => p.id === assignedUser)?.name || assignedUser;
    logEvent('Idea capturada', 'ficha', newFicha.id, `Ficha "${finalTitle}" creada en ${chosenStage} asignada a ${assigneeName}`);
    showToast(`"${finalTitle}" guardada y asignada a ${assigneeName}`);
    if (data.autoOpen) {
      setSelectedFichaId(newFicha.id);
    }
    return newFicha;
  }, [currentUser, fichas, profiles, logEvent, showToast]);

  // Update Ficha with smart change detection and optimistic locking
  const updateFicha = useCallback((id: string, updates: Partial<EditorialFicha>, expectedVersion?: number) => {
    const targetFicha = fichas.find((f) => f.id === id);
    if (targetFicha && currentUser && targetFicha.assigneeId !== currentUser.id) {
      const ownerName = profiles.find((p) => p.id === targetFicha.assigneeId)?.name || 'su responsable';
      showToast(`Esta ficha le corresponde a ${ownerName}. Solo su perfil asignado puede editarla.`);
      return { success: false };
    }

    let hasConflict = false;
    const realChanges: string[] = [];

    setFichas((prev) =>
      prev.map((f) => {
        if (f.id !== id) return f;
        if (expectedVersion !== undefined && f.version !== expectedVersion) {
          hasConflict = true;
          return f;
        }

        // Smart detection of real modifications
        if (updates.title !== undefined && updates.title.trim() !== f.title.trim()) {
          realChanges.push(`Título actualizado a "${updates.title.trim()}"`);
        }
        if (updates.subtitle !== undefined && (updates.subtitle || '').trim() !== (f.subtitle || '').trim()) {
          realChanges.push(`Subtítulo actualizado a "${(updates.subtitle || '').trim()}"`);
        }
        if (updates.topic !== undefined && updates.topic.trim() !== f.topic.trim()) {
          realChanges.push(`Tema cambiado a "${updates.topic.trim()}"`);
        }
        if (updates.hook !== undefined && (updates.hook || '').trim() !== (f.hook || '').trim()) {
          realChanges.push(`Gancho editorial modificado`);
        }
        if (updates.description !== undefined && updates.description.trim() !== f.description.trim()) {
          realChanges.push(`Copy / descripción editado`);
        }
        if (updates.hashtags !== undefined) {
          const oldTags = (f.hashtags || []).join(' ');
          const newTags = updates.hashtags.join(' ');
          if (oldTags !== newTags) {
            realChanges.push(`Hashtags actualizados`);
          }
        }
        if (updates.format !== undefined && updates.format !== f.format) {
          realChanges.push(`Formato cambiado a ${updates.format}`);
        }
        if ('mainCoverUrl' in updates && updates.mainCoverUrl !== f.mainCoverUrl) {
          realChanges.push(updates.mainCoverUrl ? `Nueva portada asignada` : `Portada retirada`);
        }
        if (updates.assigneeId !== undefined && updates.assigneeId !== f.assigneeId) {
          const profile = profiles.find((p) => p.id === updates.assigneeId);
          realChanges.push(`Responsable asignado a ${profile?.name || updates.assigneeId}`);
        }
        if (updates.reviewerId !== undefined && updates.reviewerId !== f.reviewerId) {
          const profile = profiles.find((p) => p.id === updates.reviewerId);
          realChanges.push(`Revisor actualizado a ${profile?.name || updates.reviewerId}`);
        }
        if (updates.stage !== undefined && updates.stage !== f.stage) {
          realChanges.push(`Etapa cambiada a ${STAGES[updates.stage]?.name || updates.stage}`);
        }
        if (updates.channels !== undefined) {
          const oldKeys = Object.keys(f.channels).sort().join(',');
          const newKeys = Object.keys(updates.channels).sort().join(',');
          if (oldKeys !== newKeys) {
            realChanges.push(`Canales de salida actualizados`);
          }
        }

        // If no field actually changed, avoid redundant updates
        if (realChanges.length === 0 && Object.keys(updates).length > 0) {
          const updateKeys = Object.keys(updates) as Array<keyof EditorialFicha>;
          const isIdentical = updateKeys.every((k) => f[k] === updates[k]);
          if (isIdentical) {
            return f;
          }
        }

        const updated: EditorialFicha = {
          ...f,
          ...updates,
          version: f.version + 1,
          updatedAt: new Date().toISOString(),
        };
        return updated;
      })
    );

    // Synchronize tasks linked to this ficha
    if (updates.assigneeId !== undefined) {
      setTasks((prev) =>
        prev.map((t) => {
          if (t.fichaId === id && t.assigneeId !== updates.assigneeId) {
            return { ...t, assigneeId: updates.assigneeId! };
          }
          return t;
        })
      );
    }

    if (updates.title !== undefined && updates.title.trim()) {
      setTasks((prev) =>
        prev.map((t) => {
          if (t.fichaId === id && t.title !== updates.title!.trim()) {
            return { ...t, title: updates.title!.trim() };
          }
          return t;
        })
      );
    }

    if (hasConflict) {
      showToast('⚠️ Conflicto detectado: la ficha fue modificada en otra sesión.');
      return { success: false, conflict: true };
    }

    // Only log history when genuine changes occurred
    if (realChanges.length > 0) {
      logEvent('Ficha editada', 'ficha', id, realChanges.join(' · '));
      showToast('Cambios guardados correctamente');
    }

    return { success: true, changed: realChanges.length > 0 };
  }, [fichas, currentUser, profiles, logEvent, showToast]);

  // Change Stage (Smart, with no redundant transitions)
  const changeFichaStage = useCallback((fichaId: string, newStage: StageId, note?: string) => {
    const targetFicha = fichas.find((f) => f.id === fichaId);
    if (targetFicha && currentUser && targetFicha.assigneeId !== currentUser.id) {
      const ownerName = profiles.find((p) => p.id === targetFicha.assigneeId)?.name || 'su responsable';
      showToast(`Esta pieza le corresponde a ${ownerName}. Solo su perfil asignado puede cambiar su etapa.`);
      return;
    }

    let previousStage: StageId | undefined = undefined;
    let fichaTitle = '';

    setFichas((prev) =>
      prev.map((f) => {
        if (f.id !== fichaId) return f;
        if (f.stage === newStage) {
          // Already in requested stage, skip redundant transition
          return f;
        }
        previousStage = f.stage;
        fichaTitle = f.title;

        // When moving to 'publicada', update all channels to status: 'publicada'
        const updatedChannels = { ...f.channels };
        if (newStage === 'publicada') {
          const today = getBogotaDateString();
          Object.keys(updatedChannels).forEach((chKey) => {
            if (updatedChannels[chKey].status === 'cancelada') return;
            updatedChannels[chKey] = {
              ...updatedChannels[chKey],
              status: 'publicada',
              publishedDate: updatedChannels[chKey].publishedDate || today,
              publishedAt: updatedChannels[chKey].publishedAt || new Date().toISOString(),
            };
          });
        } else if (f.stage === 'publicada') {
          // Reverting from publicada: restore channels back to 'programada' with their scheduled date so they reappear in Agenda de eventos
          const fallbackDate = getBogotaDateString();
          Object.keys(updatedChannels).forEach((chKey) => {
            if (updatedChannels[chKey].status === 'publicada') {
              const ch = updatedChannels[chKey];
              updatedChannels[chKey] = {
                ...ch,
                status: 'programada',
                scheduledDate: ch.scheduledDate || ch.publishedDate || fallbackDate,
                scheduledTime: ch.scheduledTime || '18:00',
                publishedDate: undefined,
                publishedAt: undefined,
              };
            }
          });
        }

        const updated: EditorialFicha = {
          ...f,
          stage: newStage,
          channels: updatedChannels,
          changeRequestNote: note !== undefined ? note : f.changeRequestNote,
          version: f.version + 1,
          updatedAt: new Date().toISOString(),
        };
        return updated;
      })
    );

    // If stage was already active, do nothing
    if (!previousStage || previousStage === newStage) {
      return;
    }

    const prevStageId = previousStage as StageId;
    const stageNameOld = STAGES[prevStageId]?.name || prevStageId;
    const stageNameNew = STAGES[newStage]?.name || newStage;

    let actionLabel = `Cambio de etapa: ${stageNameNew}`;
    let detailsText = `Movida de ${stageNameOld} a ${stageNameNew}`;

    if (newStage === 'aprobada') {
      actionLabel = 'Ficha aprobada';
      detailsText = note || 'Ficha aprobada sin objeciones para producción y programación.';
    } else if (newStage === 'produccion' && note) {
      actionLabel = 'Ajustes solicitados';
      detailsText = `Ajustes solicitados: "${note}". Devuelta a Producción.`;
    } else if (newStage === 'revision') {
      actionLabel = 'Enviada a Revisión';
      detailsText = `Enviada para revisión editorial y médica.`;
    } else if (newStage === 'publicada') {
      actionLabel = 'Pieza Publicada';
      detailsText = `Distribución cerrada como Publicada.`;
      // Automatically complete linked tasks
      setTasks((prev) =>
        prev.map((t) => {
          if (t.fichaId === fichaId && t.status !== 'completada') {
            return {
              ...t,
              status: 'completada' as const,
              completedAt: new Date().toISOString(),
            };
          }
          return t;
        })
      );
    }

    if (previousStage === 'publicada' && newStage !== 'publicada') {
      // Reopen linked tasks if moved back from publicada
      setTasks((prev) =>
        prev.map((t) => {
          if (t.fichaId === fichaId && t.status === 'completada') {
            return {
              ...t,
              status: 'pendiente' as const,
              completedAt: undefined,
            };
          }
          return t;
        })
      );
    }

    logEvent(actionLabel, 'ficha', fichaId, detailsText, { fromStage: prevStageId, toStage: newStage });
    showToast(`${actionLabel}`);
  }, [fichas, currentUser, profiles, logEvent, showToast]);

  // Update channel schedule
  const updateChannelSchedule = useCallback((fichaId: string, channelId: string, schedule: { scheduledDate: string; scheduledTime?: string }) => {
    const targetFicha = fichas.find((f) => f.id === fichaId);
    if (targetFicha && currentUser && targetFicha.assigneeId !== currentUser.id) {
      const ownerName = profiles.find((p) => p.id === targetFicha.assigneeId)?.name || 'su responsable';
      showToast(`Esta ficha le corresponde a ${ownerName}. Solo su perfil asignado puede programar entregas.`);
      return;
    }

    setFichas((prev) =>
      prev.map((f) => {
        if (f.id !== fichaId) return f;
        const currentChannel = f.channels[channelId] || { channelId, status: 'pendiente' };
        const updatedChannel: ChannelDistribution = {
          ...currentChannel,
          scheduledDate: schedule.scheduledDate,
          scheduledTime: schedule.scheduledTime || currentChannel.scheduledTime || '12:00',
          status: currentChannel.status === 'publicada' ? 'publicada' : 'programada',
        };

        const updated = {
          ...f,
          channels: {
            ...f.channels,
            [channelId]: updatedChannel,
          },
          version: f.version + 1,
          updatedAt: new Date().toISOString(),
        };
        return updated;
      })
    );

    logEvent('Canal programado', 'canal', `${fichaId}-${channelId}`, `${channelId.toUpperCase()} programado para el ${schedule.scheduledDate} a las ${schedule.scheduledTime || '12:00'}`);
    showToast(`${channelId.toUpperCase()} programado en calendario`);
  }, [fichas, currentUser, profiles, logEvent, showToast]);

  // Remove channel schedule (unschedule delivery)
  const removeChannelSchedule = useCallback((fichaId: string, channelId: string) => {
    const targetFicha = fichas.find((f) => f.id === fichaId);
    if (targetFicha && currentUser && targetFicha.assigneeId !== currentUser.id) {
      const ownerName = profiles.find((p) => p.id === targetFicha.assigneeId)?.name || 'su responsable';
      showToast(`Esta entrega le corresponde a ${ownerName}. Solo su perfil asignado puede retirarla.`);
      return;
    }

    setFichas((prev) =>
      prev.map((f) => {
        if (f.id !== fichaId) return f;
        const currentChannel = f.channels[channelId];
        if (!currentChannel) return f;

        const updatedChannel: ChannelDistribution = {
          ...currentChannel,
          status: 'pendiente',
          scheduledDate: undefined,
          scheduledTime: undefined,
        };

        const updated = {
          ...f,
          channels: {
            ...f.channels,
            [channelId]: updatedChannel,
          },
          version: f.version + 1,
          updatedAt: new Date().toISOString(),
        };
        return updated;
      })
    );

    logEvent('Entrega desprogramada', 'canal', `${fichaId}-${channelId}`, `Entrega en ${channelId.toUpperCase()} retirada del calendario`);
    showToast(`Entrega eliminada de la agenda`);
  }, [fichas, currentUser, profiles, logEvent, showToast]);

  // Register Channel Publication
  const registerChannelPublication = useCallback((fichaId: string, channelId: string, data: { publishedDate: string; publishedUrl?: string }) => {
    const targetFicha = fichas.find((f) => f.id === fichaId);
    if (targetFicha && currentUser && targetFicha.assigneeId !== currentUser.id) {
      const ownerName = profiles.find((p) => p.id === targetFicha.assigneeId)?.name || 'su responsable';
      showToast(`Esta ficha le corresponde a ${ownerName}. Solo su perfil asignado puede registrar publicaciones.`);
      return;
    }

    setFichas((prev) =>
      prev.map((f) => {
        if (f.id !== fichaId) return f;
        const currentChannel = f.channels[channelId] || { channelId, status: 'pendiente' };

        // Deduplication: if already published with same date, update url if provided
        const updatedChannel: ChannelDistribution = {
          ...currentChannel,
          status: 'publicada',
          publishedDate: data.publishedDate,
          publishedAt: new Date().toISOString(),
          publishedBy: currentUser?.id || 'rich-moshe',
          publishedUrl: data.publishedUrl || currentChannel.publishedUrl,
        };

        const updatedChannels = {
          ...f.channels,
          [channelId]: updatedChannel,
        };

        // Check if ALL active channels (status != 'cancelada') are now published
        const activeChannels = Object.values(updatedChannels).filter((c) => c.status !== 'cancelada');
        const allPublished = activeChannels.length > 0 && activeChannels.every((c) => c.status === 'publicada');

        const newStage = allPublished ? 'publicada' : f.stage;

        if (allPublished) {
          setTasks((prevTasks) =>
            prevTasks.map((t) => {
              if (t.fichaId === fichaId && t.status !== 'completada') {
                return {
                  ...t,
                  status: 'completada' as const,
                  completedAt: new Date().toISOString(),
                };
              }
              return t;
            })
          );
        }

        const updated = {
          ...f,
          channels: updatedChannels,
          stage: newStage,
          version: f.version + 1,
          updatedAt: new Date().toISOString(),
        };
        return updated;
      })
    );

    logEvent('Publicación registrada', 'canal', `${fichaId}-${channelId}`, `Publicación efectiva en ${channelId.toUpperCase()} el ${data.publishedDate}`, { url: data.publishedUrl });
    showToast(`Publicación registrada en ${channelId.toUpperCase()}`);
  }, [fichas, currentUser, profiles, logEvent, showToast]);

  // Cancel channel
  const cancelChannel = useCallback((fichaId: string, channelId: string, reason: string) => {
    const targetFicha = fichas.find((f) => f.id === fichaId);
    if (targetFicha && currentUser && targetFicha.assigneeId !== currentUser.id) {
      const ownerName = profiles.find((p) => p.id === targetFicha.assigneeId)?.name || 'su responsable';
      showToast(`Esta ficha le corresponde a ${ownerName}. Solo su perfil asignado puede cancelar canales.`);
      return;
    }

    setFichas((prev) =>
      prev.map((f) => {
        if (f.id !== fichaId) return f;
        const currentChannel = f.channels[channelId];
        if (!currentChannel) return f;

        const updatedChannel: ChannelDistribution = {
          ...currentChannel,
          status: 'cancelada',
          cancelledAt: new Date().toISOString(),
          cancelledReason: reason,
        };

        const updatedChannels = {
          ...f.channels,
          [channelId]: updatedChannel,
        };

        // Recalculate piece closure considering only remaining active channels
        const activeChannels = Object.values(updatedChannels).filter((c) => c.status !== 'cancelada');
        const allPublished = activeChannels.length > 0 && activeChannels.every((c) => c.status === 'publicada');

        const updated = {
          ...f,
          channels: updatedChannels,
          stage: allPublished ? 'publicada' : f.stage,
          version: f.version + 1,
          updatedAt: new Date().toISOString(),
        };
        return updated;
      })
    );

    logEvent('Canal cancelado', 'canal', `${fichaId}-${channelId}`, `Canal ${channelId} cancelado: ${reason}`);
    showToast(`Canal ${channelId.toUpperCase()} cancelado`);
  }, [fichas, currentUser, profiles, logEvent, showToast]);

  // Delete Ficha and all its linked publishing tasks
  const deleteFicha = useCallback((fichaId: string) => {
    const targetFicha = fichas.find((f) => f.id === fichaId);
    if (
      targetFicha &&
      currentUser &&
      targetFicha.assigneeId !== currentUser.id &&
      currentUser.systemRole !== 'admin'
    ) {
      const ownerName = profiles.find((p) => p.id === targetFicha.assigneeId)?.name || 'su responsable';
      showToast(`Esta ficha le corresponde a ${ownerName}. Solo su perfil o el administrador puede eliminarla.`);
      return;
    }
    const targetTitle = targetFicha?.title?.trim().toLowerCase();

    // 1. Delete ficha
    setFichas((prev) => prev.filter((f) => f.id !== fichaId));

    // 2. Also delete all tasks belonging to this ficha OR mentioning its title in automated publish tasks
    setTasks((prev) => {
      const tasksToRemove = prev.filter((t) => {
        if (t.fichaId === fichaId) return true;
        if (targetTitle && t.title.toLowerCase().includes(targetTitle)) return true;
        return false;
      });
      return prev.filter((t) => !tasksToRemove.some((rm) => rm.id === t.id));
    });

    // 3. Delete comments
    setComments((prev) => prev.filter((c) => c.fichaId !== fichaId));

    // 4. Clean up references in Biblioteca assets so deleted fichas never leave ghost links
    setAssets((prev) =>
      prev.map((a) => {
        if (!a.referencedFichaIds.includes(fichaId)) return a;
        return {
          ...a,
          referencedFichaIds: a.referencedFichaIds.filter((id) => id !== fichaId),
        };
      })
    );

    logEvent('Ficha eliminada', 'ficha', fichaId, `Ficha y sus tareas eliminadas definitivamente`);
    showToast('Ficha y tareas vinculadas eliminadas');
  }, [fichas, currentUser, profiles, logEvent, showToast]);

  // Task operations
  const createTask = useCallback((data: Omit<WeeklyTask, 'id' | 'createdAt' | 'status'>) => {
    const newTask: WeeklyTask = {
      ...data,
      id: `task-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      status: 'pendiente',
      createdAt: new Date().toISOString(),
    };
    setTasks((prev) => [newTask, ...prev]);
    logEvent('Tarea creada', 'tarea', newTask.id, `Tarea: "${newTask.title}" asignada a ${newTask.assigneeId}`);
    showToast('Tarea creada');
  }, [logEvent, showToast]);

  const toggleTaskStatus = useCallback((taskId: string) => {
    const currentTask = tasks.find((t) => t.id === taskId);
    if (!currentTask) return;

    // Strict access control: only the assigned profile can mark their task as completed/pending
    if (currentUser && currentTask.assigneeId !== currentUser.id) {
      const assigneeName = profiles.find((p) => p.id === currentTask.assigneeId)?.name || 'su responsable';
      showToast(`Esta tarea le corresponde a ${assigneeName}. Solo su perfil puede marcarla como realizada.`);
      return;
    }

    const isCurrentlyCompleted = currentTask.status === 'completada';
    const newStatus: TaskStatus = isCurrentlyCompleted ? 'pendiente' : 'completada';
    const isNowCompleted = newStatus === 'completada';
    const nowIso = new Date().toISOString();

    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t;
        return {
          ...t,
          status: newStatus,
          completedAt: isNowCompleted ? nowIso : undefined,
        };
      })
    );

    // If reopening a completed task that has a linked ficha, reactivate the ficha and channels so it IMMEDIATELY manifests in Agenda de eventos!
    if (!isNowCompleted) {
      const normalizedTaskTitle = currentTask.title.trim().toLowerCase();
      const linkedFichaId =
        currentTask.fichaId ||
        fichas.find(
          (f) =>
            f.assigneeId === currentTask.assigneeId &&
            (f.title.trim().toLowerCase() === normalizedTaskTitle ||
              normalizedTaskTitle.endsWith(`: ${f.title.trim().toLowerCase()}`))
        )?.id;

      if (linkedFichaId) {
        setFichas((prevFichas) =>
          prevFichas.map((f) => {
            if (f.id !== linkedFichaId) return f;
            const updatedChannels = { ...f.channels };
            const channelKeys = Object.keys(updatedChannels);
            const fallbackDate = currentTask.dueDate || getBogotaDateString();

            if (channelKeys.length === 0) {
              updatedChannels['instagram'] = {
                channelId: 'instagram',
                status: 'programada',
                scheduledDate: fallbackDate,
                scheduledTime: '18:00',
              };
            } else {
              let hasProgramada = false;
              channelKeys.forEach((chKey) => {
                const ch = updatedChannels[chKey];
                if (ch.status === 'publicada') {
                  updatedChannels[chKey] = {
                    ...ch,
                    status: 'programada',
                    scheduledDate: ch.scheduledDate || ch.publishedDate || fallbackDate,
                    scheduledTime: ch.scheduledTime || '18:00',
                    publishedDate: undefined,
                    publishedAt: undefined,
                  };
                  hasProgramada = true;
                } else if (ch.status === 'programada' && ch.scheduledDate) {
                  hasProgramada = true;
                }
              });

              // If no channel is currently scheduled (e.g. all were 'pendiente' or removed from agenda), schedule the primary active channel
              if (!hasProgramada) {
                const targetKey =
                  channelKeys.find((k) => updatedChannels[k].status !== 'cancelada') || channelKeys[0];
                const ch = updatedChannels[targetKey];
                updatedChannels[targetKey] = {
                  ...ch,
                  status: 'programada',
                  scheduledDate: ch.scheduledDate || ch.publishedDate || fallbackDate,
                  scheduledTime: ch.scheduledTime || '18:00',
                  publishedDate: undefined,
                  publishedAt: undefined,
                };
              }
            }

            const newStage: StageId = f.stage === 'publicada' ? 'produccion' : f.stage;
            const updatedFicha: EditorialFicha = {
              ...f,
              stage: newStage,
              channels: updatedChannels,
              version: f.version + 1,
              updatedAt: nowIso,
            };
            return updatedFicha;
          })
        );
      }
    }

    const assigneeName = profiles.find((p) => p.id === currentTask.assigneeId)?.name || 'Responsable';
    logEvent(
      isNowCompleted ? 'Tarea completada' : 'Tarea reabierta',
      'tarea',
      taskId,
      `Tarea "${currentTask.title}" marcada como ${isNowCompleted ? 'realizada' : 'pendiente'} (${assigneeName})`
    );
    showToast(
      isNowCompleted
        ? `Tarea finalizada: ${currentTask.title}`
        : `Tarea marcada como pendiente y restaurada en Agenda de eventos`
    );
  }, [currentUser, tasks, fichas, profiles, logEvent, showToast]);

  const cancelTask = useCallback((taskId: string, reason: string) => {
    const targetTask = tasks.find((t) => t.id === taskId);
    if (targetTask && currentUser && targetTask.assigneeId !== currentUser.id) {
      const ownerName = profiles.find((p) => p.id === targetTask.assigneeId)?.name || 'su responsable';
      showToast(`Esta tarea le corresponde a ${ownerName}. Solo su perfil puede cancelarla.`);
      return;
    }
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t;
        return {
          ...t,
          status: 'cancelada' as TaskStatus,
          cancelledAt: new Date().toISOString(),
          cancelReason: reason,
        };
      })
    );
    logEvent('Tarea cancelada', 'tarea', taskId, `Tarea cancelada: ${reason}`);
    showToast('Tarea cancelada');
  }, [tasks, currentUser, profiles, logEvent, showToast]);

  const rolloverTask = useCallback((taskId: string) => {
    const targetTask = tasks.find((t) => t.id === taskId);
    if (targetTask && currentUser && targetTask.assigneeId !== currentUser.id) {
      const ownerName = profiles.find((p) => p.id === targetTask.assigneeId)?.name || 'su responsable';
      showToast(`Esta tarea le corresponde a ${ownerName}. Solo su perfil puede moverla.`);
      return;
    }
    const currentMonday = getWeekMonday();
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t;
        return {
          ...t,
          dueDate: currentMonday,
          isRolledOverToCurrentWeek: true,
        };
      })
    );
    showToast('Tarea incorporada a la semana actual');
  }, [tasks, currentUser, profiles, showToast]);

  const deleteTask = useCallback((taskId: string) => {
    const targetTask = tasks.find((t) => t.id === taskId);
    if (targetTask && currentUser && targetTask.assigneeId !== currentUser.id) {
      const ownerName = profiles.find((p) => p.id === targetTask.assigneeId)?.name || 'su responsable';
      showToast(`Esta tarea le corresponde a ${ownerName}. Solo su perfil puede eliminarla.`);
      return;
    }
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    logEvent('Tarea eliminada', 'tarea', taskId, `Tarea eliminada definitivamente`);
    showToast('Tarea eliminada');
  }, [tasks, currentUser, profiles, logEvent, showToast]);

  // Interventions
  const createIntervention = useCallback((data: Omit<CompanyIntervention, 'id' | 'createdAt'>) => {
    const newIntervention: CompanyIntervention = {
      ...data,
      id: `intervention-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    setInterventions((prev) => [newIntervention, ...prev]);
    logEvent('Intervención registrada', 'intervencion', newIntervention.id, `${newIntervention.category}: ${newIntervention.title}`);
    showToast('Intervención de empresa registrada');
    return newIntervention;
  }, [logEvent, showToast]);

  // Asset operations
  const addAsset = useCallback((asset: Omit<Asset, 'id' | 'createdAt' | 'referencedFichaIds'> & { referencedFichaIds?: string[] }) => {
    const newAsset: Asset = {
      ...asset,
      id: `asset-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      referencedFichaIds: asset.referencedFichaIds || [],
      createdAt: new Date().toISOString(),
    };
    setAssets((prev) => [newAsset, ...prev]);
    logEvent('Activo añadido', 'ficha', newAsset.id, `Nuevo activo en biblioteca: ${newAsset.name}`);
    showToast('Activo guardado en biblioteca');
    return newAsset;
  }, [logEvent, showToast]);

  const updateAsset = useCallback((assetId: string, updates: { name?: string; type?: Asset['type'] }) => {
    setAssets((prev) =>
      prev.map((a) => {
        if (a.id !== assetId) return a;
        return {
          ...a,
          name: updates.name !== undefined ? updates.name.trim() || a.name : a.name,
          type: updates.type !== undefined ? updates.type : a.type,
        };
      })
    );
    showToast('Categoría y datos del activo actualizados');
  }, [showToast]);

  const linkAssetToFicha = useCallback(
    (
      assetId: string,
      fichaId: string,
      role?: 'portada_principal' | 'variante' | 'imagen'
    ): { success: boolean; error?: string } => {
      const targetFicha = fichas.find((f) => f.id === fichaId);
      const targetAsset = assets.find((a) => a.id === assetId);

      if (!targetFicha || !targetAsset) {
        return { success: false, error: 'Ficha o activo no encontrado.' };
      }

      if (currentUser && targetFicha.assigneeId !== currentUser.id) {
        const ownerName = profiles.find((p) => p.id === targetFicha.assigneeId)?.name || 'su responsable';
        const msg = `Esta ficha le corresponde a ${ownerName}. Solo su perfil asignado puede vincular activos.`;
        showToast(msg);
        return { success: false, error: msg };
      }

      const effectiveRole: 'portada_principal' | 'variante' | 'imagen' =
        role ||
        (targetAsset.type === 'portada_principal'
          ? 'portada_principal'
          : targetAsset.type === 'variante'
          ? 'variante'
          : !targetFicha.mainCoverUrl
          ? 'portada_principal'
          : 'imagen');

      const oldCoverAssetId =
        effectiveRole === 'portada_principal' &&
        targetFicha.mainCoverAssetId &&
        targetFicha.mainCoverAssetId !== assetId
          ? targetFicha.mainCoverAssetId
          : undefined;

      const oldCoverUrl =
        effectiveRole === 'portada_principal' &&
        targetFicha.mainCoverUrl &&
        targetFicha.mainCoverUrl !== targetAsset.url
          ? targetFicha.mainCoverUrl
          : undefined;

      const nextVariantIds =
        effectiveRole === 'variante'
          ? Array.from(new Set([...(targetFicha.variantAssetIds || []), assetId]))
          : targetFicha.variantAssetIds || [];

      const nextAttachedIds =
        effectiveRole === 'imagen'
          ? Array.from(new Set([...(targetFicha.attachedAssetIds || []), assetId]))
          : targetFicha.attachedAssetIds || [];

      // 1. Update ficha immutably
      setFichas((prev) =>
        prev.map((f) => {
          if (f.id !== fichaId) return f;
          return {
            ...f,
            mainCoverUrl: effectiveRole === 'portada_principal' ? targetAsset.url : f.mainCoverUrl,
            mainCoverAssetId: effectiveRole === 'portada_principal' ? assetId : f.mainCoverAssetId,
            variantAssetIds: nextVariantIds,
            attachedAssetIds: nextAttachedIds,
            version: f.version + 1,
            updatedAt: new Date().toISOString(),
          };
        })
      );

      // 2. Update assets immutably (add reference to new asset & clean up replaced cover if no longer used in variants/attached)
      setAssets((prev) =>
        prev.map((a) => {
          if (a.id === assetId) {
            const nextRefs = a.referencedFichaIds.includes(fichaId)
              ? a.referencedFichaIds
              : [...a.referencedFichaIds, fichaId];
            return { ...a, referencedFichaIds: nextRefs };
          }
          const wasOldCover =
            (oldCoverAssetId && a.id === oldCoverAssetId) ||
            (oldCoverUrl && a.url === oldCoverUrl);
          if (
            wasOldCover &&
            !nextVariantIds.includes(a.id) &&
            !nextAttachedIds.includes(a.id) &&
            a.referencedFichaIds.includes(fichaId)
          ) {
            return {
              ...a,
              referencedFichaIds: a.referencedFichaIds.filter((fid) => fid !== fichaId),
            };
          }
          return a;
        })
      );

      const roleLabel =
        effectiveRole === 'portada_principal'
          ? 'Portada principal'
          : effectiveRole === 'variante'
          ? 'Variante de diseño'
          : 'Imagen adjunta';
      logEvent('Activo vinculado', 'ficha', fichaId, `"${targetAsset.name}" vinculado como ${roleLabel} en "${targetFicha.title}"`);
      showToast(`Vinculado como ${roleLabel} en "${targetFicha.title}"`);
      return { success: true };
    },
    [fichas, assets, currentUser, profiles, logEvent, showToast]
  );

  const unlinkAssetFromFicha = useCallback((assetId: string, fichaId: string) => {
    const targetFicha = fichas.find((f) => f.id === fichaId);
    const targetAsset = assets.find((a) => a.id === assetId);
    if (targetFicha && currentUser && targetFicha.assigneeId !== currentUser.id) {
      const ownerName = profiles.find((p) => p.id === targetFicha.assigneeId)?.name || 'su responsable';
      showToast(`Esta ficha le corresponde a ${ownerName}. Solo su perfil asignado puede modificar sus archivos.`);
      return;
    }
    setAssets((prev) =>
      prev.map((a) => {
        if (a.id !== assetId) return a;
        return {
          ...a,
          referencedFichaIds: a.referencedFichaIds.filter((id) => id !== fichaId),
        };
      })
    );
    setFichas((prev) =>
      prev.map((f) => {
        if (f.id !== fichaId) return f;
        const isMainCover =
          f.mainCoverAssetId === assetId ||
          Boolean(targetAsset && f.mainCoverUrl === targetAsset.url);
        return {
          ...f,
          mainCoverAssetId: isMainCover ? undefined : f.mainCoverAssetId,
          mainCoverUrl: isMainCover ? undefined : f.mainCoverUrl,
          variantAssetIds: f.variantAssetIds.filter((id) => id !== assetId),
          attachedAssetIds: f.attachedAssetIds.filter((id) => id !== assetId),
          version: f.version + 1,
          updatedAt: new Date().toISOString(),
        };
      })
    );
    showToast('Activo desvinculado de la ficha');
  }, [fichas, assets, currentUser, profiles, showToast]);

  const deleteAsset = useCallback((assetId: string, forceUnlink = false) => {
    const target = assets.find((a) => a.id === assetId);
    if (!target) return { success: false, error: 'Activo no encontrado' };

    // Determine all live fichas referencing this asset (by id, url, or referencedFichaIds)
    const referencingFichas = fichas.filter(
      (f) =>
        target.referencedFichaIds.includes(f.id) ||
        f.mainCoverAssetId === assetId ||
        f.mainCoverUrl === target.url ||
        f.variantAssetIds.includes(assetId) ||
        f.attachedAssetIds.includes(assetId)
    );

    if (referencingFichas.length > 0 && !forceUnlink) {
      const titles = referencingFichas.map((f) => f.title);
      return {
        success: false,
        referencingFichaTitles: titles,
        error: `Este activo está en uso en: ${titles.join(', ')}. Desvincúlalo primero para eliminarlo.`,
      };
    }

    if (referencingFichas.length > 0 && forceUnlink) {
      const blockedFicha = referencingFichas.find(
        (f) => currentUser && f.assigneeId !== currentUser.id
      );
      if (blockedFicha) {
        const ownerName = profiles.find((p) => p.id === blockedFicha.assigneeId)?.name || 'su responsable';
        const msg = `No puedes eliminar este activo porque está en uso en "${blockedFicha.title}" (pertenece a ${ownerName}).`;
        showToast(msg);
        return { success: false, error: msg };
      }

      const refIds = new Set(referencingFichas.map((f) => f.id));
      setFichas((prev) =>
        prev.map((f) => {
          if (!refIds.has(f.id)) return f;
          const isMainCover = f.mainCoverAssetId === assetId || f.mainCoverUrl === target.url;
          return {
            ...f,
            mainCoverAssetId: isMainCover ? undefined : f.mainCoverAssetId,
            mainCoverUrl: isMainCover ? undefined : f.mainCoverUrl,
            variantAssetIds: f.variantAssetIds.filter((id) => id !== assetId),
            attachedAssetIds: f.attachedAssetIds.filter((id) => id !== assetId),
            version: f.version + 1,
            updatedAt: new Date().toISOString(),
          };
        })
      );
    }

    setAssets((prev) => prev.filter((a) => a.id !== assetId));
    showToast('Activo eliminado de biblioteca');
    return { success: true };
  }, [assets, fichas, currentUser, profiles, showToast]);

  // Comments & change requests (with floating cover pills & per-user unread tracking)
  const addComment = useCallback(
    (
      fichaId: string,
      text: string,
      type: 'comentario' | 'solicitud_cambio' | 'aprobacion',
      options?: { pinnedOnCover?: boolean }
    ): FichaComment => {
      const authorId = currentUser?.id || 'rich-moshe';
      const newComment: FichaComment = {
        id: `comment-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        fichaId,
        authorId,
        authorName: currentUser?.name || 'Rich Moshe',
        text: text.trim(),
        type,
        pinnedOnCover: options?.pinnedOnCover ?? false,
        createdAt: new Date().toISOString(),
      };
      setComments((prev) => [newComment, ...prev]);

      // Automatically mark this comment as seen by its own author
      setCommentSeenMap((prev) => {
        const userMap = prev[authorId] || {};
        const existing = userMap[fichaId] || [];
        if (existing.includes(newComment.id)) return prev;
        const next: CommentSeenMap = {
          ...prev,
          [authorId]: {
            ...userMap,
            [fichaId]: [...existing, newComment.id],
          },
        };
        writeSeenMapToLS(next);
        return next;
      });

      // Don't duplicate activity event if it is an approval (already logged cleanly by changeFichaStage)
      if (type !== 'aprobacion') {
        logEvent(
          type === 'solicitud_cambio' ? 'Cambios solicitados' : 'Comentario añadido',
          'ficha',
          fichaId,
          text
        );
      }
      return newComment;
    },
    [currentUser, logEvent]
  );

  const deleteComment = useCallback(
    (commentId: string) => {
      const target = comments.find((c) => c.id === commentId);
      if (!target) return;
      if (currentUser && target.authorId !== currentUser.id) {
        showToast('Solo el autor del comentario puede eliminarlo.');
        return;
      }
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      showToast('Comentario eliminado');
    },
    [comments, currentUser, showToast]
  );

  const markFichaCommentsAsRead = useCallback(
    (fichaId: string) => {
      const viewerId = currentUser?.id;
      if (!viewerId) return;
      const targetCommentIds = comments
        .filter((c) => c.fichaId === fichaId)
        .map((c) => c.id);
      if (targetCommentIds.length === 0) return;

      setCommentSeenMap((prev) => {
        const userMap = prev[viewerId] || {};
        const existing = userMap[fichaId] || [];
        const existingSet = new Set(existing);
        const missing = targetCommentIds.filter((id) => !existingSet.has(id));
        if (missing.length === 0) return prev;
        const next: CommentSeenMap = {
          ...prev,
          [viewerId]: {
            ...userMap,
            [fichaId]: [...existing, ...missing],
          },
        };
        writeSeenMapToLS(next);
        return next;
      });
    },
    [currentUser, comments]
  );

  const isCommentUnread = useCallback(
    (comment: FichaComment): boolean => {
      const viewerId = currentUser?.id;
      if (!viewerId) return false;
      if (comment.authorId === viewerId) return false;
      const seenIds = commentSeenMap[viewerId]?.[comment.fichaId];
      return !seenIds || !seenIds.includes(comment.id);
    },
    [currentUser, commentSeenMap]
  );

  const getUnreadCommentsCount = useCallback(
    (fichaId: string): number => {
      const viewerId = currentUser?.id;
      if (!viewerId) return 0;
      const seenSet = new Set(commentSeenMap[viewerId]?.[fichaId] || []);
      let count = 0;
      for (const c of comments) {
        if (c.fichaId === fichaId && c.authorId !== viewerId && !seenSet.has(c.id)) {
          count += 1;
        }
      }
      return count;
    },
    [currentUser, comments, commentSeenMap]
  );

  // Reset to seed data
  const resetToSeedData = useCallback(() => {
    setFichas(SEED_FICHAS);
    setAssets(SEED_ASSETS);
    setTasks(SEED_TASKS);
    setInterventions(SEED_INTERVENTIONS);
    setHistory(SEED_HISTORY);
    setProfiles(OFFICIAL_PROFILES);
    setComments([]);
    setCommentSeenMap({});
    setFinanceVasijas([]);
    setFinanceExpenses([]);
    setFinanceTitheStatus({});
    setCurrentUser(OFFICIAL_PROFILES[0]);
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(COMMENT_SEEN_LS_KEY);
    clearStateFromIDB(STORAGE_KEY);
    showToast('Datos reiniciados al estado base de Soulmar');
  }, [showToast]);

  // Finanzas CRUD (Diezmo 10% automático + Vasijas ilimitadas + Gastos)
  const addFinanceVasija = useCallback(
    (data: Omit<FinanceVasija, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>) => {
      const cleanName = data.name.trim();
      if (!cleanName) {
        return { success: false, error: 'Escribe un nombre para la vasija.' };
      }
      const pct = Math.round(Number(data.percentage) * 10) / 10;
      if (!Number.isFinite(pct) || pct <= 0 || pct > 90) {
        return { success: false, error: 'El porcentaje debe estar entre 0.5% y 90%.' };
      }
      const currentUsed = financeVasijas.reduce((sum, v) => sum + v.percentage, 0);
      if (currentUsed + pct > 90 + 0.001) {
        const available = Math.max(0, Math.round((90 - currentUsed) * 10) / 10);
        return {
          success: false,
          error: `Excede el 100% total (10% Diezmo reservado). Disponible: ${available}%.`,
        };
      }
      const cleanGoalAmount =
        data.goalAmount !== undefined && Number(data.goalAmount) > 0
          ? Math.round(Number(data.goalAmount))
          : undefined;
      const cleanGoalMonths =
        cleanGoalAmount && data.goalMonths !== undefined && Number(data.goalMonths) > 0
          ? Math.max(1, Math.min(120, Math.round(Number(data.goalMonths))))
          : undefined;
      const now = new Date().toISOString();
      const newVasija: FinanceVasija = {
        id: `vasija-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        percentage: pct,
        color: data.color || '#067EFC',
        icon: data.icon || 'piggy',
        description: data.description?.trim() || '',
        goalAmount: cleanGoalAmount,
        goalMonths: cleanGoalMonths,
        goalStartMonth: cleanGoalAmount
          ? data.goalStartMonth || getBogotaDateString().slice(0, 7)
          : undefined,
        deposits: Array.isArray(data.deposits) ? data.deposits : [],
        createdBy: currentUser?.id || 'mariana-caicedo',
        createdAt: now,
        updatedAt: now,
      };
      setFinanceVasijas((prev) => [...prev, newVasija]);
      showToast(
        cleanGoalAmount && cleanGoalMonths
          ? `Vasija "${cleanName}" creada (${pct}% · meta en ${cleanGoalMonths} ${cleanGoalMonths === 1 ? 'mes' : 'meses'})`
          : `Vasija "${cleanName}" creada (${pct}%)`
      );
      return { success: true, vasija: newVasija };
    },
    [financeVasijas, currentUser, showToast]
  );

  const updateFinanceVasija = useCallback(
    (id: string, updates: Partial<Omit<FinanceVasija, 'id' | 'createdBy' | 'createdAt'>>) => {
      const target = financeVasijas.find((v) => v.id === id);
      if (!target) return { success: false, error: 'Vasija no encontrada.' };

      const nextName = updates.name !== undefined ? updates.name.trim() : target.name;
      if (!nextName) return { success: false, error: 'Escribe un nombre para la vasija.' };

      const nextPct =
        updates.percentage !== undefined
          ? Math.round(Number(updates.percentage) * 10) / 10
          : target.percentage;

      if (!Number.isFinite(nextPct) || nextPct <= 0 || nextPct > 90) {
        return { success: false, error: 'El porcentaje debe estar entre 0.5% y 90%.' };
      }

      const otherUsed = financeVasijas
        .filter((v) => v.id !== id)
        .reduce((sum, v) => sum + v.percentage, 0);
      if (otherUsed + nextPct > 90 + 0.001) {
        const available = Math.max(0, Math.round((90 - otherUsed) * 10) / 10);
        return {
          success: false,
          error: `Excede el 100% total (10% Diezmo reservado). Máximo para esta vasija: ${available}%.`,
        };
      }

      setFinanceVasijas((prev) =>
        prev.map((v) => {
          if (v.id !== id) return v;
          const nextGoalAmount =
            'goalAmount' in updates
              ? updates.goalAmount && Number(updates.goalAmount) > 0
                ? Math.round(Number(updates.goalAmount))
                : undefined
              : v.goalAmount;
          const nextGoalMonths = nextGoalAmount
            ? 'goalMonths' in updates && updates.goalMonths
              ? Math.max(1, Math.min(120, Math.round(Number(updates.goalMonths))))
              : v.goalMonths || 6
            : undefined;
          const nextGoalStartMonth = nextGoalAmount
            ? updates.goalStartMonth || v.goalStartMonth || getBogotaDateString().slice(0, 7)
            : undefined;
          return {
            ...v,
            ...updates,
            name: nextName,
            percentage: nextPct,
            description:
              updates.description !== undefined ? updates.description.trim() : v.description,
            goalAmount: nextGoalAmount,
            goalMonths: nextGoalMonths,
            goalStartMonth: nextGoalStartMonth,
            updatedAt: new Date().toISOString(),
          };
        })
      );
      showToast(`Vasija "${nextName}" actualizada`);
      return { success: true };
    },
    [financeVasijas, showToast]
  );

  const deleteFinanceVasija = useCallback(
    (id: string) => {
      const target = financeVasijas.find((v) => v.id === id);
      setFinanceVasijas((prev) => prev.filter((v) => v.id !== id));
      if (target) showToast(`Vasija "${target.name}" eliminada`);
    },
    [financeVasijas, showToast]
  );

  const addVasijaDeposit = useCallback(
    (
      vasijaId: string,
      data: { monthKey: string; amount: number; date?: string; note?: string }
    ): FinanceVasijaDeposit | null => {
      const cleanAmount = Math.max(0, Math.round(Number(data.amount) || 0));
      if (cleanAmount <= 0) return null;
      const target = financeVasijas.find((v) => v.id === vasijaId);
      if (!target) return null;

      const deposit: FinanceVasijaDeposit = {
        id: `vdep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        monthKey: data.monthKey,
        amount: cleanAmount,
        date: data.date || getBogotaDateString(),
        note: data.note?.trim() || undefined,
        createdBy: currentUser?.id || 'mariana-caicedo',
        createdAt: new Date().toISOString(),
      };

      const prevSaved = (target.deposits || []).reduce((sum, d) => sum + d.amount, 0);
      const nextSaved = prevSaved + cleanAmount;
      const pctText =
        target.goalAmount && target.goalAmount > 0
          ? ` · ${Math.min(100, Math.round((nextSaved / target.goalAmount) * 100))}% de tu meta`
          : '';

      setFinanceVasijas((prev) =>
        prev.map((v) =>
          v.id === vasijaId
            ? {
                ...v,
                deposits: [deposit, ...(v.deposits || [])],
                updatedAt: new Date().toISOString(),
              }
            : v
        )
      );
      const formatted = cleanAmount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
      showToast(`+$${formatted} COP agregados a "${target.name}"${pctText}`);
      return deposit;
    },
    [financeVasijas, currentUser, showToast]
  );

  const deleteVasijaDeposit = useCallback(
    (vasijaId: string, depositId: string) => {
      setFinanceVasijas((prev) =>
        prev.map((v) =>
          v.id === vasijaId
            ? {
                ...v,
                deposits: (v.deposits || []).filter((d) => d.id !== depositId),
                updatedAt: new Date().toISOString(),
              }
            : v
        )
      );
      showToast('Abono retirado de la vasija');
    },
    [showToast]
  );

  const addFinanceExpense = useCallback(
    (data: Omit<FinanceExpense, 'id' | 'createdBy' | 'createdAt'>) => {
      const newExpense: FinanceExpense = {
        id: `gasto-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: data.title.trim(),
        amount: Math.max(0, Math.round(Number(data.amount) || 0)),
        category: data.category || 'operacion',
        date: data.date || getBogotaDateString(),
        notes: data.notes?.trim() || '',
        isRecurring: Boolean(data.isRecurring),
        paidBy: data.paidBy || currentUser?.id || 'mariana-caicedo',
        createdBy: currentUser?.id || 'mariana-caicedo',
        createdAt: new Date().toISOString(),
      };
      setFinanceExpenses((prev) => [newExpense, ...prev]);
      showToast(`Gasto "${newExpense.title}" registrado`);
      return newExpense;
    },
    [currentUser, showToast]
  );

  const updateFinanceExpense = useCallback(
    (id: string, updates: Partial<Omit<FinanceExpense, 'id' | 'createdBy' | 'createdAt'>>) => {
      setFinanceExpenses((prev) =>
        prev.map((e) =>
          e.id === id
            ? {
                ...e,
                ...updates,
                title: updates.title !== undefined ? updates.title.trim() : e.title,
                amount:
                  updates.amount !== undefined
                    ? Math.max(0, Math.round(Number(updates.amount) || 0))
                    : e.amount,
                notes: updates.notes !== undefined ? updates.notes.trim() : e.notes,
              }
            : e
        )
      );
      showToast('Gasto actualizado');
    },
    [showToast]
  );

  const deleteFinanceExpense = useCallback(
    (id: string) => {
      setFinanceExpenses((prev) => prev.filter((e) => e.id !== id));
      showToast('Gasto eliminado');
    },
    [showToast]
  );

  const toggleFinanceTithePaid = useCallback(
    (monthKey: string) => {
      setFinanceTitheStatus((prev) => {
        const current = prev[monthKey];
        const nextPaid = !current?.paid;
        showToast(
          nextPaid
            ? 'Diezmo del mes marcado como entregado'
            : 'Diezmo del mes marcado como pendiente'
        );
        return {
          ...prev,
          [monthKey]: {
            paid: nextPaid,
            paidAt: nextPaid ? new Date().toISOString() : undefined,
            paidBy: nextPaid ? currentUser?.id || 'mariana-caicedo' : undefined,
          },
        };
      });
    },
    [currentUser, showToast]
  );

  const value = useMemo(
    () => ({
      currentUser,
      isAuthChecking,
      profiles,
      login,
      logout,
      changePassword,
      updateProfile,

      activeTab,
      setActiveTab,
      selectedFichaId,
      openFicha,
      closeFicha,
      calendarFocusedDate,
      setCalendarFocusedDate,
      openCalendarAtDate,

      filterStage,
      setFilterStage,
      filterChannel,
      setFilterChannel,
      filterAssignee,
      setFilterAssignee,
      searchQuery,
      setSearchQuery,
      clearFilters,

      isCreateEventOpen,
      setIsCreateEventOpen,
      createEventDefaultDate,
      openCreateEventModal,
      closeCreateEventModal,
      isQuickCaptureOpen: isCreateEventOpen,
      setIsQuickCaptureOpen,
      isInterventionModalOpen,
      setIsInterventionModalOpen,
      isProfileModalOpen,
      setIsProfileModalOpen,

      fichas,
      assets,
      tasks,
      interventions,
      history,
      comments,
      channelsCatalog,

      createQuickFicha,
      updateFicha,
      changeFichaStage,
      updateChannelSchedule,
      removeChannelSchedule,
      registerChannelPublication,
      cancelChannel,
      deleteFicha,
      isSupabaseConnected,
      cloudSyncStatus,
      syncConflict,
      resolveSyncConflict,
      syncWithCloudNow,

      createTask,
      toggleTaskStatus,
      cancelTask,
      rolloverTask,
      deleteTask,

      createIntervention,

      addAsset,
      updateAsset,
      linkAssetToFicha,
      unlinkAssetFromFicha,
      deleteAsset,

      commentSeenMap,
      addComment,
      deleteComment,
      markFichaCommentsAsRead,
      getUnreadCommentsCount,
      isCommentUnread,

      financeVasijas,
      financeExpenses,
      financeTitheStatus,
      addFinanceVasija,
      updateFinanceVasija,
      deleteFinanceVasija,
      addVasijaDeposit,
      deleteVasijaDeposit,
      addFinanceExpense,
      updateFinanceExpense,
      deleteFinanceExpense,
      toggleFinanceTithePaid,

      resetToSeedData,

      toastMessage,
      showToast,

      confirmDialog,
      requestConfirm,
      closeConfirmDialog,

      theme,
      setTheme,
      toggleTheme,
    }),
    [
      currentUser,
      isAuthChecking,
      profiles,
      login,
      logout,
      changePassword,
      updateProfile,
      activeTab,
      selectedFichaId,
      openFicha,
      closeFicha,
      calendarFocusedDate,
      openCalendarAtDate,
      filterStage,
      filterChannel,
      filterAssignee,
      searchQuery,
      clearFilters,
      isCreateEventOpen,
      setIsCreateEventOpen,
      createEventDefaultDate,
      openCreateEventModal,
      closeCreateEventModal,
      setIsQuickCaptureOpen,
      isInterventionModalOpen,
      setIsInterventionModalOpen,
      isProfileModalOpen,
      fichas,
      assets,
      tasks,
      interventions,
      history,
      comments,
      channelsCatalog,
      createQuickFicha,
      updateFicha,
      changeFichaStage,
      updateChannelSchedule,
      removeChannelSchedule,
      registerChannelPublication,
      cancelChannel,
      deleteFicha,
      isSupabaseConnected,
      cloudSyncStatus,
      syncConflict,
      resolveSyncConflict,
      syncWithCloudNow,
      createTask,
      toggleTaskStatus,
      cancelTask,
      rolloverTask,
      deleteTask,
      createIntervention,
      addAsset,
      updateAsset,
      linkAssetToFicha,
      unlinkAssetFromFicha,
      deleteAsset,
      commentSeenMap,
      addComment,
      deleteComment,
      markFichaCommentsAsRead,
      getUnreadCommentsCount,
      isCommentUnread,
      financeVasijas,
      financeExpenses,
      financeTitheStatus,
      addFinanceVasija,
      updateFinanceVasija,
      deleteFinanceVasija,
      addVasijaDeposit,
      deleteVasijaDeposit,
      addFinanceExpense,
      updateFinanceExpense,
      deleteFinanceExpense,
      toggleFinanceTithePaid,
      resetToSeedData,
      toastMessage,
      showToast,
      confirmDialog,
      requestConfirm,
      closeConfirmDialog,
      theme,
      setTheme,
      toggleTheme,
    ]
  );

  return <SoulmarContext.Provider value={value}>{children}</SoulmarContext.Provider>;
}

export function useSoulmar() {
  const context = useContext(SoulmarContext);
  if (!context) {
    throw new Error('useSoulmar must be used within a SoulmarProvider');
  }
  return context;
}
