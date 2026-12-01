'use client';

import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import {
  UserProfile,
  EditorialFicha,
  WeeklyTask,
  CompanyIntervention,
  ActivityEvent,
  Asset,
  FichaComment,
  ChannelItem,
  StageId,
  TaskStatus,
  ChannelDistribution,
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
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import {
  fetchAllSupabaseData,
  dbUpsertFicha,
  dbDeleteFicha,
  dbUpsertTask,
  dbDeleteTask,
  dbUpsertIntervention,
  dbUpsertAsset,
  dbDeleteAsset,
  dbUpsertActivity,
  dbUpsertComment,
  dbUpsertProfile,
} from '@/lib/supabase-service';

const STORAGE_KEY = 'suite_soulmar_v6_clean';

interface SoulmarContextType {
  // Session & Profiles
  currentUser: UserProfile | null;
  profiles: UserProfile[];
  switchUser: (profileId: string) => void;
  loginAs: (profileId: string) => void;
  logout: () => void;
  updateProfile: (profileId: string, updates: { name?: string; roleTitle?: string; avatarUrl?: string }) => void;

  // Navigation
  activeTab: 'tablero' | 'calendario' | 'fichas' | 'biblioteca' | 'publicaciones';
  setActiveTab: (tab: 'tablero' | 'calendario' | 'fichas' | 'biblioteca' | 'publicaciones') => void;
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
    channels?: Record<string, ChannelDistribution>;
    assigneeId?: string;
    stage?: StageId;
    autoOpen?: boolean;
    dueDate?: string;
    createLinkedTask?: boolean;
  }) => EditorialFicha;
  updateFicha: (id: string, updates: Partial<EditorialFicha>, expectedVersion?: number) => { success: boolean; conflict?: boolean };
  changeFichaStage: (fichaId: string, newStage: StageId, note?: string) => void;
  updateChannelSchedule: (fichaId: string, channelId: string, schedule: { scheduledDate: string; scheduledTime?: string }) => void;
  removeChannelSchedule: (fichaId: string, channelId: string) => void;
  registerChannelPublication: (fichaId: string, channelId: string, data: { publishedDate: string; publishedUrl?: string }) => void;
  cancelChannel: (fichaId: string, channelId: string, reason: string) => void;
  deleteFicha: (fichaId: string) => void;
  isSupabaseConnected: boolean;
  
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
  unlinkAssetFromFicha: (assetId: string, fichaId: string) => void;
  deleteAsset: (assetId: string) => { success: boolean; error?: string };

  // Comments
  addComment: (fichaId: string, text: string, type: 'comentario' | 'solicitud_cambio' | 'aprobacion') => void;

  // Reset
  resetToSeedData: () => void;

  // Feedback Toast
  toastMessage: string | null;
  showToast: (msg: string) => void;

  // Theme (Modo Claro / Modo Oscuro)
  theme: 'light' | 'dark';
  setTheme: (theme: 'light' | 'dark') => void;
  toggleTheme: () => void;
}

const SoulmarContext = createContext<SoulmarContextType | null>(null);

export function SoulmarProvider({ children }: { children: React.ReactNode }) {
  // Profiles
  const [profiles, setProfiles] = useState<UserProfile[]>(OFFICIAL_PROFILES);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(OFFICIAL_PROFILES[0]); // default to Rich Moshe

  // Navigation
  const [activeTab, setActiveTab] = useState<'tablero' | 'calendario' | 'fichas' | 'biblioteca' | 'publicaciones'>('tablero');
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
  const [channelsCatalog] = useState<ChannelItem[]>(INITIAL_CHANNELS);

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3000);
  }, []);

  // Theme (Modo Claro / Modo Oscuro)
  const [theme, setThemeState] = useState<'light' | 'dark'>('light');

  const setTheme = useCallback((newTheme: 'light' | 'dark') => {
    setThemeState(newTheme);
    try {
      localStorage.setItem('suite_soulmar_theme', newTheme);
      if (typeof document !== 'undefined') {
        // Disable transitions across the entire DOM during theme switch for an instant, immediate cut
        const css = document.createElement('style');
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

        if (newTheme === 'dark') {
          document.documentElement.classList.add('dark');
          document.documentElement.setAttribute('data-theme', 'dark');
        } else {
          document.documentElement.classList.remove('dark');
          document.documentElement.setAttribute('data-theme', 'light');
        }

        // Force synchronous browser layout/style recalculation
        const _ = window.getComputedStyle(css).opacity;

        // Clean up temporary style on the next frame so interactive hovers/taps resume normally
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (css.parentNode) {
              css.parentNode.removeChild(css);
            }
          });
        });
      }
    } catch (e) {
      console.warn('Theme storage failed:', e);
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'light' ? 'dark' : 'light');
  }, [theme, setTheme]);

  // Initial theme detection from localStorage (default to light)
  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem('suite_soulmar_theme') as 'light' | 'dark' | null;
      if (savedTheme === 'dark') {
        setTheme('dark');
      } else {
        setTheme('light');
      }
    } catch (e) {
      console.warn('Could not read saved theme:', e);
    }
  }, [setTheme]);

  // Hydration from LocalStorage & Cloud Supabase Sync
  const [isHydrated, setIsHydrated] = useState(false);
  const [isSupabaseConnected, setIsSupabaseConnected] = useState(isSupabaseConfigured);

  useEffect(() => {
    // 1. Instant local hydration (prevents blank screen)
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.fichas) setFichas(parsed.fichas);
        if (parsed.assets) setAssets(parsed.assets);
        if (parsed.tasks) {
          const currentFichas = parsed.fichas || [];
          const activeFichaIds = new Set(currentFichas.map((f: EditorialFicha) => f.id));
          const activeFichaTitles = currentFichas.map((f: EditorialFicha) => f.title.toLowerCase().trim()).filter(Boolean);
          const validTasks = parsed.tasks.filter((t: WeeklyTask) => {
            if (t.fichaId && !activeFichaIds.has(t.fichaId)) return false;
            if (t.title.startsWith('Publicar en ')) {
              if (activeFichaIds.size === 0) return false;
              const matched = activeFichaTitles.some((title: string) => t.title.toLowerCase().includes(title));
              if (!matched) return false;
            }
            return true;
          });
          setTasks(validTasks);
        }
        if (parsed.interventions) setInterventions(parsed.interventions);
        if (parsed.history) setHistory(parsed.history);
        if (parsed.comments) setComments(parsed.comments);
        if (parsed.profiles) setProfiles(parsed.profiles);
        if (parsed.currentUserId) {
          const found = parsed.profiles?.find((p: UserProfile) => p.id === parsed.currentUserId) 
            || OFFICIAL_PROFILES.find((p) => p.id === parsed.currentUserId) 
            || OFFICIAL_PROFILES[0];
          setCurrentUser(found);
        }
      }
    } catch (e) {
      console.warn('Could not read from localStorage:', e);
    }
    setIsHydrated(true);

    // 2. Cloud Supabase background sync + Realtime subscriptions
    if (isSupabaseConfigured) {
      fetchAllSupabaseData().then((data) => {
        if (data) {
          setIsSupabaseConnected(true);
          if (data.fichas) setFichas(data.fichas);
          if (data.assets) setAssets(data.assets);
          if (data.tasks) setTasks(data.tasks);
          if (data.interventions) setInterventions(data.interventions);
          if (data.history) setHistory(data.history);
          if (data.comments) setComments(data.comments);
          if (data.profiles && data.profiles.length > 0) setProfiles(data.profiles);
        }
      });

      if (supabase) {
        const channel = supabase
          .channel('public:suite_soulmar_realtime')
          .on('postgres_changes', { event: '*', schema: 'public', table: 'editorial_fichas' }, () => {
            fetchAllSupabaseData().then((d) => d && setFichas(d.fichas));
          })
          .on('postgres_changes', { event: '*', schema: 'public', table: 'channel_distributions' }, () => {
            fetchAllSupabaseData().then((d) => d && setFichas(d.fichas));
          })
          .on('postgres_changes', { event: '*', schema: 'public', table: 'weekly_tasks' }, () => {
            fetchAllSupabaseData().then((d) => d && setTasks(d.tasks));
          })
          .on('postgres_changes', { event: '*', schema: 'public', table: 'assets' }, () => {
            fetchAllSupabaseData().then((d) => d && setAssets(d.assets));
          })
          .on('postgres_changes', { event: '*', schema: 'public', table: 'company_interventions' }, () => {
            fetchAllSupabaseData().then((d) => d && setInterventions(d.interventions));
          })
          .on('postgres_changes', { event: '*', schema: 'public', table: 'ficha_comments' }, () => {
            fetchAllSupabaseData().then((d) => d && setComments(d.comments));
          })
          .subscribe();

        return () => {
          if (supabase) {
            supabase.removeChannel(channel);
          }
        };
      }
    }
  }, []);

  // Save to LocalStorage on changes
  useEffect(() => {
    if (!isHydrated) return;
    try {
      const payload = {
        fichas,
        assets,
        tasks,
        interventions,
        history,
        comments,
        profiles,
        currentUserId: currentUser?.id || null,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (e) {
      console.warn('Could not save to localStorage:', e);
    }
  }, [fichas, assets, tasks, interventions, history, comments, profiles, currentUser, isHydrated]);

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
    dbUpsertActivity(newEvent);
  }, [currentUser]);

  // Auth & Profile actions
  const switchUser = useCallback((profileId: string) => {
    const user = profiles.find((p) => p.id === profileId) || null;
    if (user) {
      setCurrentUser(user);
      showToast(`Sesión activa: ${user.name}`);
      logEvent('Cambio de usuario activo', 'perfil', user.id, `Sesión cambiada a ${user.name}`);
    }
  }, [profiles, logEvent, showToast]);

  const loginAs = useCallback((profileId: string) => {
    switchUser(profileId);
  }, [switchUser]);

  const logout = useCallback(() => {
    setCurrentUser(null);
    showToast('Sesión cerrada');
  }, [showToast]);

  const updateProfile = useCallback((profileId: string, updates: { name?: string; roleTitle?: string; avatarUrl?: string }) => {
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
        if (currentUser?.id === profileId) {
          setCurrentUser(updated);
        }
        dbUpsertProfile(updated);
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
    dbUpsertFicha(newFicha);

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
      dbUpsertTask(newTask);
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
        if (updates.format !== undefined && updates.format !== f.format) {
          realChanges.push(`Formato cambiado a ${updates.format}`);
        }
        if (updates.mainCoverUrl !== undefined && updates.mainCoverUrl !== f.mainCoverUrl) {
          realChanges.push(updates.mainCoverUrl ? `Nueva portada asignada` : `Portada retirada`);
        }
        if (updates.assigneeId !== undefined && updates.assigneeId !== f.assigneeId) {
          const profile = profiles.find((p) => p.id === updates.assigneeId);
          realChanges.push(`Responsable asignado a ${profile?.name || updates.assigneeId}`);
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
          const isIdentical = Object.keys(updates).every((k) => (f as any)[k] === (updates as any)[k]);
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
        dbUpsertFicha(updated);
        return updated;
      })
    );

    // Synchronize tasks linked to this ficha
    if (updates.assigneeId !== undefined) {
      setTasks((prev) =>
        prev.map((t) => {
          if (t.fichaId === id && t.assigneeId !== updates.assigneeId) {
            const updatedTask = { ...t, assigneeId: updates.assigneeId! };
            dbUpsertTask(updatedTask);
            return updatedTask;
          }
          return t;
        })
      );
    }

    if (updates.title !== undefined && updates.title.trim()) {
      setTasks((prev) =>
        prev.map((t) => {
          if (t.fichaId === id && t.title !== updates.title!.trim()) {
            const updatedTask = { ...t, title: updates.title!.trim() };
            dbUpsertTask(updatedTask);
            return updatedTask;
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
      showToast('Modificaciones guardadas en ficha');
    }

    return { success: true };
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
        dbUpsertFicha(updated);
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
            const completed = {
              ...t,
              status: 'completada' as const,
              completedAt: new Date().toISOString(),
            };
            dbUpsertTask(completed);
            return completed;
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
            const reopened = {
              ...t,
              status: 'pendiente' as const,
              completedAt: undefined,
            };
            dbUpsertTask(reopened);
            return reopened;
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
        dbUpsertFicha(updated);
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
        dbUpsertFicha(updated);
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
                const completed = {
                  ...t,
                  status: 'completada' as const,
                  completedAt: new Date().toISOString(),
                };
                dbUpsertTask(completed);
                return completed;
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
        dbUpsertFicha(updated);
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
        dbUpsertFicha(updated);
        return updated;
      })
    );

    logEvent('Canal cancelado', 'canal', `${fichaId}-${channelId}`, `Canal ${channelId} cancelado: ${reason}`);
    showToast(`Canal ${channelId.toUpperCase()} cancelado`);
  }, [fichas, currentUser, profiles, logEvent, showToast]);

  // Delete Ficha and all its linked publishing tasks
  const deleteFicha = useCallback((fichaId: string) => {
    const targetFicha = fichas.find((f) => f.id === fichaId);
    if (targetFicha && currentUser && targetFicha.assigneeId !== currentUser.id) {
      const ownerName = profiles.find((p) => p.id === targetFicha.assigneeId)?.name || 'su responsable';
      showToast(`Esta ficha le corresponde a ${ownerName}. Solo su perfil asignado puede eliminarla.`);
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
      tasksToRemove.forEach((t) => dbDeleteTask(t.id));
      return prev.filter((t) => !tasksToRemove.some((rm) => rm.id === t.id));
    });

    // 3. Delete comments
    setComments((prev) => prev.filter((c) => c.fichaId !== fichaId));

    // 4. Supabase DB delete
    dbDeleteFicha(fichaId);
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
    dbUpsertTask(newTask);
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
        const updated = {
          ...t,
          status: newStatus,
          completedAt: isNowCompleted ? nowIso : undefined,
        };
        dbUpsertTask(updated);
        return updated;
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
            dbUpsertFicha(updatedFicha);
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
        const updated = {
          ...t,
          status: 'cancelada' as TaskStatus,
          cancelledAt: new Date().toISOString(),
          cancelReason: reason,
        };
        dbUpsertTask(updated);
        return updated;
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
        const updated = {
          ...t,
          dueDate: currentMonday,
          isRolledOverToCurrentWeek: true,
        };
        dbUpsertTask(updated);
        return updated;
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
    dbDeleteTask(taskId);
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
    dbUpsertIntervention(newIntervention);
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
    dbUpsertAsset(newAsset);
    logEvent('Activo añadido', 'ficha', newAsset.id, `Nuevo activo en biblioteca: ${newAsset.name}`);
    showToast('Activo guardado en biblioteca');
    return newAsset;
  }, [logEvent, showToast]);

  const unlinkAssetFromFicha = useCallback((assetId: string, fichaId: string) => {
    const targetFicha = fichas.find((f) => f.id === fichaId);
    if (targetFicha && currentUser && targetFicha.assigneeId !== currentUser.id) {
      const ownerName = profiles.find((p) => p.id === targetFicha.assigneeId)?.name || 'su responsable';
      showToast(`Esta ficha le corresponde a ${ownerName}. Solo su perfil asignado puede modificar sus archivos.`);
      return;
    }
    setAssets((prev) =>
      prev.map((a) => {
        if (a.id !== assetId) return a;
        const updated = {
          ...a,
          referencedFichaIds: a.referencedFichaIds.filter((id) => id !== fichaId),
        };
        dbUpsertAsset(updated);
        return updated;
      })
    );
    setFichas((prev) =>
      prev.map((f) => {
        if (f.id !== fichaId) return f;
        const updated = {
          ...f,
          mainCoverAssetId: f.mainCoverAssetId === assetId ? undefined : f.mainCoverAssetId,
          variantAssetIds: f.variantAssetIds.filter((id) => id !== assetId),
          attachedAssetIds: f.attachedAssetIds.filter((id) => id !== assetId),
        };
        dbUpsertFicha(updated);
        return updated;
      })
    );
    showToast('Activo desvinculado de la ficha');
  }, [fichas, currentUser, profiles, showToast]);

  const deleteAsset = useCallback((assetId: string) => {
    const target = assets.find((a) => a.id === assetId);
    if (!target) return { success: false, error: 'Activo no encontrado' };

    // Check if referenced in any ficha
    if (target.referencedFichaIds.length > 0) {
      const names = target.referencedFichaIds.join(', ');
      return {
        success: false,
        error: `No se puede eliminar: el activo está en uso en las fichas: ${names}. Desvincula primero esas fichas.`,
      };
    }

    setAssets((prev) => prev.filter((a) => a.id !== assetId));
    dbDeleteAsset(assetId);
    showToast('Activo eliminado de biblioteca');
    return { success: true };
  }, [assets, showToast]);

  // Comments & change requests
  const addComment = useCallback((fichaId: string, text: string, type: 'comentario' | 'solicitud_cambio' | 'aprobacion') => {
    const newComment: FichaComment = {
      id: `comment-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      fichaId,
      authorId: currentUser?.id || 'rich-moshe',
      authorName: currentUser?.name || 'Rich Moshe',
      text: text.trim(),
      type,
      createdAt: new Date().toISOString(),
    };
    setComments((prev) => [newComment, ...prev]);
    dbUpsertComment(newComment);
    // Don't duplicate activity event if it is an approval (already logged cleanly by changeFichaStage)
    if (type !== 'aprobacion') {
      logEvent(
        type === 'solicitud_cambio' ? 'Cambios solicitados' : 'Comentario añadido',
        'ficha',
        fichaId,
        text
      );
    }
  }, [currentUser, logEvent]);

  // Reset to seed data
  const resetToSeedData = useCallback(() => {
    setFichas(SEED_FICHAS);
    setAssets(SEED_ASSETS);
    setTasks(SEED_TASKS);
    setInterventions(SEED_INTERVENTIONS);
    setHistory(SEED_HISTORY);
    setProfiles(OFFICIAL_PROFILES);
    setComments([]);
    setCurrentUser(OFFICIAL_PROFILES[0]);
    localStorage.removeItem(STORAGE_KEY);
    showToast('Datos reiniciados al estado base de Soulmar');
  }, [showToast]);

  const value = useMemo(
    () => ({
      currentUser,
      profiles,
      switchUser,
      loginAs,
      logout,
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

      createTask,
      toggleTaskStatus,
      cancelTask,
      rolloverTask,
      deleteTask,

      createIntervention,

      addAsset,
      unlinkAssetFromFicha,
      deleteAsset,

      addComment,

      resetToSeedData,

      toastMessage,
      showToast,

      theme,
      setTheme,
      toggleTheme,
    }),
    [
      currentUser,
      profiles,
      switchUser,
      loginAs,
      logout,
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
      createTask,
      toggleTaskStatus,
      cancelTask,
      rolloverTask,
      deleteTask,
      createIntervention,
      addAsset,
      unlinkAssetFromFicha,
      deleteAsset,
      addComment,
      resetToSeedData,
      toastMessage,
      showToast,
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
