'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { INITIAL_CHANNELS } from '@/lib/constants';
import {
  getBogotaDateString,
  getWeekMonday,
  shiftWeek,
  isDateInWeek,
  formatWeekRange,
  formatShortDate,
} from '@/lib/date-utils';
import { WeeklyReportExportModal } from './WeeklyReportExportModal';
import { renderMiniChannelIcon } from './MiniSocialIcons';
import {
  Download,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Plus,
  ExternalLink,
  CheckCircle2,
  Building2,
  Search,
  X,
  Send,
  Share2,
  Users,
  Globe,
  Check,
  RotateCcw,
} from 'lucide-react';

function normalizeText(value: string): string {
  return (value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function formatMonthLabel(dateStr: string): string {
  const [y, m] = dateStr.split('-').map(Number);
  const d = new Date(Date.UTC(y, (m || 1) - 1, 15, 12, 0, 0));
  const raw = d.toLocaleDateString('es-CO', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

function shiftMonthMonday(mondayStr: string, deltaMonths: number): string {
  const [y, m] = mondayStr.split('-').map(Number);
  const target = new Date(Date.UTC(y, (m || 1) - 1 + deltaMonths, 15, 12, 0, 0));
  const yyyy = target.getUTCFullYear();
  const mm = String(target.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(target.getUTCDate()).padStart(2, '0');
  return getWeekMonday(`${yyyy}-${mm}-${dd}`);
}

export function PublicacionesView() {
  const {
    fichas,
    tasks,
    interventions,
    history,
    profiles,
    openFicha,
    setIsInterventionModalOpen,
    showToast,
    filterChannel,
    setFilterChannel,
  } = useSoulmar();

  // Active selected Monday (defaults to current week's Monday)
  const currentWeekMonday = getWeekMonday();
  const [selectedMonday, setSelectedMonday] = useState<string>(currentWeekMonday);

  // Time scope filter: 'all' (default if filtered by channel) | 'month' | 'week'
  const [timeScope, setTimeScope] = useState<'week' | 'month' | 'all'>(
    filterChannel !== 'all' ? 'all' : 'week'
  );

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterAssignee, setFilterAssignee] = useState<string>('all');
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);

  // Apple Filter Popover State (matching Fichas & Biblioteca)
  const [openPopover, setOpenPopover] = useState<'channel' | 'assignee' | null>(null);
  const filterBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (filterBarRef.current && !filterBarRef.current.contains(event.target as Node)) {
        setOpenPopover(null);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpenPopover(null);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const normalizedSearch = normalizeText(searchQuery);

  // Base publications in active timeScope (before channel/assignee filters) for live popover badges
  const scopedPublicationsBase = useMemo(() => {
    const list: Array<{
      fichaId: string;
      title: string;
      topic?: string;
      channelId: string;
      channelName: string;
      publishedDate: string;
      publishedBy?: string;
      publishedUrl?: string;
      coverUrl?: string;
    }> = [];

    fichas.forEach((f) => {
      const isFichaPublished = f.stage === 'publicada';
      Object.values(f.channels || {}).forEach((ch) => {
        if (ch.status === 'cancelada') return;
        const isChannelPublished = ch.status === 'publicada' || isFichaPublished;
        if (!isChannelPublished) return;

        const effectiveDate =
          ch.publishedDate ||
          ch.scheduledDate ||
          (f.updatedAt ? getBogotaDateString(new Date(f.updatedAt)) : undefined);
        if (!effectiveDate) return;

        if (timeScope === 'week' && !isDateInWeek(effectiveDate, selectedMonday)) return;
        if (timeScope === 'month' && !effectiveDate.startsWith(selectedMonday.substring(0, 7))) return;

        const chMeta = INITIAL_CHANNELS.find((c) => c.id === ch.channelId);
        list.push({
          fichaId: f.id,
          title: f.title,
          topic: f.topic,
          channelId: ch.channelId,
          channelName: chMeta?.name || ch.channelId,
          publishedDate: effectiveDate,
          publishedBy: ch.publishedBy || f.assigneeId,
          publishedUrl: ch.publishedUrl,
          coverUrl: f.mainCoverUrl,
        });
      });
    });

    return list;
  }, [fichas, timeScope, selectedMonday]);

  // 1. Effective Publications based on selected filters, search and timeScope
  const weekPublications = useMemo(() => {
    return scopedPublicationsBase.filter((pub) => {
      if (filterChannel !== 'all' && pub.channelId !== filterChannel) return false;
      if (filterAssignee !== 'all' && pub.publishedBy !== filterAssignee) return false;
      if (normalizedSearch) {
        const assigneeName = profiles.find((p) => p.id === pub.publishedBy)?.name || '';
        const haystack = normalizeText(
          `${pub.title} ${pub.topic || ''} ${pub.channelId} ${pub.channelName} ${assigneeName}`
        );
        if (!haystack.includes(normalizedSearch)) return false;
      }
      return true;
    });
  }, [scopedPublicationsBase, filterChannel, filterAssignee, normalizedSearch, profiles]);

  const uniqueFichaIds = useMemo(
    () => new Set(weekPublications.map((p) => p.fichaId)),
    [weekPublications]
  );

  // 2. Completed Work (Tasks finished in this scope)
  const scopedTasksBase = useMemo(() => {
    return tasks.filter((t) => {
      if (t.status !== 'completada') return false;
      const dateToCheck = t.completedAt ? getBogotaDateString(new Date(t.completedAt)) : t.dueDate;
      if (timeScope === 'week') {
        if (!isDateInWeek(dateToCheck, selectedMonday) && !isDateInWeek(t.dueDate, selectedMonday)) {
          return false;
        }
      } else if (timeScope === 'month') {
        const monthPrefix = selectedMonday.substring(0, 7);
        if (!dateToCheck.startsWith(monthPrefix) && !t.dueDate.startsWith(monthPrefix)) {
          return false;
        }
      }
      return true;
    });
  }, [tasks, timeScope, selectedMonday]);

  const weekTasks = useMemo(() => {
    return scopedTasksBase.filter((t) => {
      if (filterAssignee !== 'all' && t.assigneeId !== filterAssignee) return false;
      if (normalizedSearch) {
        const assigneeName = profiles.find((p) => p.id === t.assigneeId)?.name || '';
        const haystack = normalizeText(`${t.title} ${assigneeName}`);
        if (!haystack.includes(normalizedSearch)) return false;
      }
      return true;
    });
  }, [scopedTasksBase, filterAssignee, normalizedSearch, profiles]);

  // 3. Company Interventions in this scope
  const scopedInterventionsBase = useMemo(() => {
    return interventions.filter((item) => {
      if (timeScope === 'week' && !isDateInWeek(item.date, selectedMonday)) return false;
      if (timeScope === 'month' && !item.date.startsWith(selectedMonday.substring(0, 7))) return false;
      return true;
    });
  }, [interventions, timeScope, selectedMonday]);

  const weekInterventions = useMemo(() => {
    return scopedInterventionsBase.filter((item) => {
      if (filterAssignee !== 'all' && item.assigneeId !== filterAssignee) return false;
      if (normalizedSearch) {
        const assigneeName = profiles.find((p) => p.id === item.assigneeId)?.name || '';
        const haystack = normalizeText(
          `${item.title} ${item.category} ${item.summary} ${assigneeName}`
        );
        if (!haystack.includes(normalizedSearch)) return false;
      }
      return true;
    });
  }, [scopedInterventionsBase, filterAssignee, normalizedSearch, profiles]);

  const activeChannel =
    filterChannel !== 'all' ? INITIAL_CHANNELS.find((c) => c.id === filterChannel) || null : null;
  const activeProfile =
    filterAssignee !== 'all' ? profiles.find((p) => p.id === filterAssignee) || null : null;

  const activeFiltersCount =
    (filterChannel !== 'all' ? 1 : 0) +
    (filterAssignee !== 'all' ? 1 : 0) +
    (searchQuery.trim() !== '' ? 1 : 0);
  const hasActiveFilters = activeFiltersCount > 0;

  const handleClearFilters = () => {
    setSearchQuery('');
    setFilterChannel('all');
    setFilterAssignee('all');
    setOpenPopover(null);
  };

  const handleShiftPeriod = (direction: -1 | 1) => {
    if (timeScope === 'month') {
      setSelectedMonday(shiftMonthMonday(selectedMonday, direction));
    } else {
      setSelectedMonday(shiftWeek(selectedMonday, direction));
    }
  };

  // Open Apple Week Selector & Report Export Modal
  const handleDownloadPDF = () => {
    setIsExportModalOpen(true);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-2 border-b border-black/5">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-black">
            Publicaciones e Intervenciones
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            Registro formal de salidas efectivas, tareas cerradas y acciones corporativas
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setIsInterventionModalOpen(true)}
            className="btn-secondary text-xs py-2 px-3.5 flex items-center gap-1.5 cursor-pointer border border-neutral-300"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Registrar intervención</span>
          </button>

          <button
            onClick={handleDownloadPDF}
            className="btn-primary text-xs py-2 px-4 flex items-center gap-2 cursor-pointer shadow-xs"
          >
            <Download className="w-4 h-4" />
            <span>Descargar informe semanal (PDF)</span>
          </button>
        </div>
      </div>

      {/* Apple Silicon Valley Glassmorphic Filter & Search Bar */}
      <div className="relative z-30 bg-white/80 dark:bg-[#181822]/80 backdrop-blur-xl p-3.5 sm:p-4 rounded-3xl border border-black/[0.06] dark:border-white/[0.08] shadow-2xs space-y-3">
        {/* Row 1: Search Input + Apple Pill Filter Popovers */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          {/* Apple Pill Search Input */}
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-neutral-400 dark:text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition-colors" />
            <input
              type="text"
              placeholder="Buscar por pieza, canal, tarea o intervención..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-9 py-2 rounded-full bg-neutral-100/90 dark:bg-white/[0.06] hover:bg-neutral-200/80 dark:hover:bg-white/[0.1] focus:bg-white dark:focus:bg-[#20202c] border border-neutral-200/80 dark:border-white/10 text-xs text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 transition-all outline-none focus:ring-2 focus:ring-black/10 dark:focus:ring-white/20 font-medium"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-neutral-400 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                title="Limpiar búsqueda"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Apple Premium UX/UI Filter Popover Pills */}
          <div ref={filterBarRef} className="flex flex-wrap items-center gap-2 shrink-0">
            {/* 1. Canal (Channel) Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === 'channel' ? null : 'channel')}
                className={`group inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-all duration-200 select-none active:scale-95 ${
                  filterChannel !== 'all'
                    ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-semibold shadow-xs'
                    : 'bg-neutral-100/90 dark:bg-white/[0.06] hover:bg-neutral-200/80 dark:hover:bg-white/[0.1] text-neutral-800 dark:text-neutral-200 border border-neutral-200/80 dark:border-white/10'
                }`}
              >
                {activeChannel ? (
                  <span className="flex items-center justify-center">
                    {renderMiniChannelIcon(activeChannel.id, 'w-3.5 h-3.5')}
                  </span>
                ) : (
                  <Share2 className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400" />
                )}
                <span className="truncate max-w-[130px]">
                  {activeChannel ? activeChannel.name : 'Todos los canales'}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 opacity-60 transition-transform duration-200 ${
                    openPopover === 'channel' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {openPopover === 'channel' && (
                <div className="absolute right-0 sm:left-0 sm:right-auto top-full mt-2 z-50 w-60 rounded-2xl p-1.5 bg-white/95 dark:bg-[#181822]/95 backdrop-blur-2xl border border-black/[0.08] dark:border-white/[0.12] shadow-2xl animate-in fade-in-0 zoom-in-95 duration-150">
                  <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                    Canal de Salida
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFilterChannel('all');
                      setOpenPopover(null);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer text-left ${
                      filterChannel === 'all'
                        ? 'bg-neutral-100/90 dark:bg-white/[0.1] text-neutral-900 dark:text-white font-semibold'
                        : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100/60 dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-5 h-5 rounded-lg bg-neutral-100 dark:bg-white/10 flex items-center justify-center text-neutral-600 dark:text-neutral-300">
                        <Globe className="w-3.5 h-3.5" />
                      </div>
                      <span>Todos los canales</span>
                    </div>
                    {filterChannel === 'all' && (
                      <Check className="w-4 h-4 text-neutral-900 dark:text-white shrink-0 stroke-[2.5]" />
                    )}
                  </button>

                  <div className="my-1 border-t border-black/[0.04] dark:border-white/[0.06]" />

                  {INITIAL_CHANNELS.map((ch) => {
                    const isSelected = filterChannel === ch.id;
                    const channelCount = scopedPublicationsBase.filter(
                      (p) =>
                        p.channelId === ch.id &&
                        (filterAssignee === 'all' || p.publishedBy === filterAssignee)
                    ).length;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => {
                          setFilterChannel(ch.id);
                          setOpenPopover(null);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer text-left ${
                          isSelected
                            ? 'bg-neutral-100/90 dark:bg-white/[0.1] text-neutral-900 dark:text-white font-semibold'
                            : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100/60 dark:hover:bg-white/[0.06]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className="w-5 h-5 rounded-lg flex items-center justify-center text-white shrink-0 shadow-2xs"
                            style={{ backgroundColor: ch.color }}
                          >
                            {renderMiniChannelIcon(ch.id, 'w-3 h-3 text-white')}
                          </div>
                          <span className="truncate">{ch.name}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-black/5 dark:bg-white/10 text-neutral-500 dark:text-neutral-400 font-mono">
                            {channelCount}
                          </span>
                          {isSelected && (
                            <Check className="w-4 h-4 text-neutral-900 dark:text-white shrink-0 stroke-[2.5]" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 2. Responsable (Assignee) Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === 'assignee' ? null : 'assignee')}
                className={`group inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-all duration-200 select-none active:scale-95 ${
                  filterAssignee !== 'all'
                    ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-semibold shadow-xs'
                    : 'bg-neutral-100/90 dark:bg-white/[0.06] hover:bg-neutral-200/80 dark:hover:bg-white/[0.1] text-neutral-800 dark:text-neutral-200 border border-neutral-200/80 dark:border-white/10'
                }`}
              >
                {activeProfile ? (
                  <img
                    src={activeProfile.avatarUrl}
                    alt={activeProfile.name}
                    className="w-4 h-4 rounded-full object-cover border border-white/20 dark:border-black/20 shrink-0"
                  />
                ) : (
                  <Users className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400" />
                )}
                <span className="truncate max-w-[140px] sm:max-w-[180px]">
                  {activeProfile ? activeProfile.name : 'Todos los responsables'}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 opacity-60 transition-transform duration-200 ${
                    openPopover === 'assignee' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {openPopover === 'assignee' && (
                <div className="absolute right-0 top-full mt-2 z-50 w-64 rounded-2xl p-1.5 bg-white/95 dark:bg-[#181822]/95 backdrop-blur-2xl border border-black/[0.08] dark:border-white/[0.12] shadow-2xl animate-in fade-in-0 zoom-in-95 duration-150">
                  <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                    Responsable Asignado
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFilterAssignee('all');
                      setOpenPopover(null);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer text-left ${
                      filterAssignee === 'all'
                        ? 'bg-neutral-100/90 dark:bg-white/[0.1] text-neutral-900 dark:text-white font-semibold'
                        : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100/60 dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-neutral-100 dark:bg-white/10 flex items-center justify-center text-neutral-600 dark:text-neutral-300">
                        <Users className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-medium text-neutral-900 dark:text-white">
                          Todos los responsables
                        </div>
                        <div className="text-[10px] text-neutral-400 dark:text-neutral-500">
                          Equipo Soulmar
                        </div>
                      </div>
                    </div>
                    {filterAssignee === 'all' && (
                      <Check className="w-4 h-4 text-neutral-900 dark:text-white shrink-0 stroke-[2.5]" />
                    )}
                  </button>

                  <div className="my-1 border-t border-black/[0.04] dark:border-white/[0.06]" />

                  {profiles.map((p) => {
                    const isSelected = filterAssignee === p.id;
                    const assigneePubs = scopedPublicationsBase.filter(
                      (pub) =>
                        pub.publishedBy === p.id &&
                        (filterChannel === 'all' || pub.channelId === filterChannel)
                    ).length;
                    const assigneeTasks = scopedTasksBase.filter((t) => t.assigneeId === p.id).length;
                    const assigneeIntervs = scopedInterventionsBase.filter(
                      (i) => i.assigneeId === p.id
                    ).length;
                    const totalForProfile = assigneePubs + assigneeTasks + assigneeIntervs;

                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setFilterAssignee(p.id);
                          setOpenPopover(null);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer text-left ${
                          isSelected
                            ? 'bg-neutral-100/90 dark:bg-white/[0.1] text-neutral-900 dark:text-white font-semibold'
                            : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100/60 dark:hover:bg-white/[0.06]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={p.avatarUrl}
                            alt={p.name}
                            className="w-7 h-7 rounded-full object-cover border border-black/10 dark:border-white/10 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-neutral-900 dark:text-white truncate">
                              {p.name}
                            </div>
                            <div className="text-[10px] text-neutral-400 dark:text-neutral-500 truncate">
                              {p.id === 'rich-moshe' ? 'Admin / Productor' : 'Doctora / Clínica'}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-black/5 dark:bg-white/10 text-neutral-500 dark:text-neutral-400 font-mono">
                            {totalForProfile}
                          </span>
                          {isSelected && (
                            <Check className="w-4 h-4 text-neutral-900 dark:text-white shrink-0 stroke-[2.5]" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 3. Limpiar Filtros Button */}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-200/60 dark:border-rose-800/40 transition-all cursor-pointer shadow-2xs active:scale-95"
                title="Restablecer todos los filtros"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Limpiar</span>
                <span className="w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {activeFiltersCount}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Row 2: Period Navigator & Apple Segmented Scope Pills */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-2.5 border-t border-black/[0.04] dark:border-white/[0.06]">
          {/* Left: Apple Segmented Period Control (Semana | Mes | Todo) */}
          <div className="inline-flex items-center gap-1 bg-neutral-100/90 dark:bg-white/[0.06] border border-neutral-200/80 dark:border-white/10 p-1 rounded-full self-start">
            {(
              [
                { id: 'week', label: 'Semana' },
                { id: 'month', label: 'Mes' },
                { id: 'all', label: 'Todo' },
              ] as const
            ).map((scope) => {
              const isActive = timeScope === scope.id;
              return (
                <button
                  key={scope.id}
                  type="button"
                  onClick={() => setTimeScope(scope.id)}
                  className={`px-3.5 py-1 rounded-full text-xs transition-all duration-200 cursor-pointer active:scale-95 ${
                    isActive
                      ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-semibold shadow-xs'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white font-medium'
                  }`}
                >
                  {scope.label}
                </button>
              );
            })}
          </div>

          {/* Right: Sleek Pill Period Stepper + Date Picker */}
          <div className="flex flex-wrap items-center gap-2">
            {timeScope !== 'all' ? (
              <div className="inline-flex items-center gap-1 bg-neutral-100/90 dark:bg-white/[0.06] border border-neutral-200/80 dark:border-white/10 p-1 rounded-full">
                <button
                  type="button"
                  onClick={() => handleShiftPeriod(-1)}
                  className="w-7 h-7 rounded-full hover:bg-white dark:hover:bg-white/10 flex items-center justify-center text-neutral-700 dark:text-neutral-200 cursor-pointer transition-all active:scale-95"
                  title={timeScope === 'month' ? 'Mes anterior' : 'Semana anterior'}
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <label
                  className="relative px-3 py-1 rounded-full bg-white dark:bg-[#22222E] hover:bg-neutral-50 dark:hover:bg-[#2A2A38] border border-black/[0.05] dark:border-white/[0.08] text-xs font-semibold text-neutral-900 dark:text-white min-w-[172px] text-center flex items-center justify-center gap-2 cursor-pointer transition-all shadow-2xs"
                  title="Haz clic para saltar a cualquier fecha pasada o futura"
                >
                  <Calendar className="w-3.5 h-3.5 text-[#8DA9C4] shrink-0" />
                  <span className="truncate">
                    {timeScope === 'month'
                      ? formatMonthLabel(selectedMonday)
                      : formatWeekRange(selectedMonday)}
                  </span>
                  <input
                    type="date"
                    value={selectedMonday}
                    onChange={(e) => {
                      if (e.target.value) {
                        setSelectedMonday(getWeekMonday(e.target.value));
                      }
                    }}
                    aria-label="Seleccionar fecha para cambiar de periodo"
                    className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => handleShiftPeriod(1)}
                  className="w-7 h-7 rounded-full hover:bg-white dark:hover:bg-white/10 flex items-center justify-center text-neutral-700 dark:text-neutral-200 cursor-pointer transition-all active:scale-95"
                  title={timeScope === 'month' ? 'Mes siguiente' : 'Semana siguiente'}
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-neutral-100/90 dark:bg-white/[0.06] border border-neutral-200/80 dark:border-white/10 text-xs font-medium text-neutral-600 dark:text-neutral-300">
                <Calendar className="w-3.5 h-3.5 text-[#8DA9C4]" />
                <span>Mostrando historial completo</span>
              </div>
            )}

            {timeScope !== 'all' && selectedMonday !== currentWeekMonday && (
              <button
                type="button"
                onClick={() => setSelectedMonday(currentWeekMonday)}
                className="px-3 py-1.5 rounded-full text-xs font-semibold bg-[#EEF3F8] dark:bg-[#8DA9C4]/15 text-[#233B54] dark:text-[#8DA9C4] hover:bg-[#DFEAF3] dark:hover:bg-[#8DA9C4]/25 border border-[#C9D8E6] dark:border-[#8DA9C4]/30 transition-all cursor-pointer active:scale-95"
              >
                {timeScope === 'month' ? 'Mes actual' : 'Semana actual'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Metric Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-perla bg-white p-4 space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
            Piezas únicas
          </span>
          <div className="text-2xl font-bold font-mono text-black">{uniqueFichaIds.size}</div>
          <p className="text-[10px] text-neutral-400">
            {timeScope === 'week'
              ? 'Contenidos publicados en la semana'
              : timeScope === 'month'
              ? 'Contenidos publicados en el mes'
              : 'Contenidos publicados totales'}
          </p>
        </div>

        <div className="card-perla bg-white p-4 space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
            Publicaciones (canales)
          </span>
          <div className="text-2xl font-bold font-mono text-black">{weekPublications.length}</div>
          <p className="text-[10px] text-neutral-400">Distribuciones efectivas totales</p>
        </div>

        <div className="card-perla bg-white p-4 space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
            Trabajo realizado
          </span>
          <div className="text-2xl font-bold font-mono text-black">{weekTasks.length}</div>
          <p className="text-[10px] text-neutral-400">Tareas e hitos cerrados</p>
        </div>

        <div className="card-perla bg-white p-4 space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
            Intervenciones empresa
          </span>
          <div className="text-2xl font-bold font-mono text-black">{weekInterventions.length}</div>
          <p className="text-[10px] text-neutral-400">Acciones en web / redes / corporativo</p>
        </div>
      </div>

      {/* Section 1: Publicado (Effective publications) */}
      <div className="card-perla bg-white p-6 space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-black/5">
          <div className="flex items-center gap-2">
            <Send className="w-4 h-4 text-black" />
            <h3 className="font-bold text-sm text-black">
              1. Publicado efectivamente ({weekPublications.length})
            </h3>
          </div>
          <span className="text-xs text-neutral-400">
            {uniqueFichaIds.size} piezas únicas distribuidas
          </span>
        </div>

        {weekPublications.length === 0 ? (
          <div className="py-8 text-center text-xs text-neutral-400">
            No se han registrado publicaciones efectivas durante esta semana.
          </div>
        ) : (
          <div className="divide-y divide-black/5">
            {weekPublications.map((pub, idx) => (
              <div
                key={`${pub.fichaId}-${pub.channelId}-${idx}`}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  {pub.coverUrl && (
                    <img
                      src={pub.coverUrl}
                      alt={pub.title}
                      className="w-10 h-12 rounded-lg object-cover border border-black/5"
                    />
                  )}
                  <div>
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-purple-100 text-purple-900">
                        {pub.channelId}
                      </span>
                      <span className="text-xs text-neutral-500">
                        Publicado el {formatShortDate(pub.publishedDate)}
                      </span>
                    </div>
                    <button
                      onClick={() => openFicha(pub.fichaId)}
                      className="text-xs font-semibold text-black hover:underline text-left"
                    >
                      {pub.title}
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-3 self-end sm:self-center">
                  <span className="text-xs text-neutral-500">
                    Por: {profiles.find((p) => p.id === pub.publishedBy)?.name || pub.publishedBy}
                  </span>
                  {pub.publishedUrl && (
                    <a
                      href={pub.publishedUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-semibold text-neutral-900 underline flex items-center gap-1 hover:text-black"
                    >
                      Enlace <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Section 2: Trabajo Realizado (Completed Tasks) */}
      <div className="card-perla bg-white p-6 space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-black/5">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-black" />
            <h3 className="font-bold text-sm text-black">
              2. Trabajo Realizado e Hitos ({weekTasks.length})
            </h3>
          </div>
        </div>

        {weekTasks.length === 0 ? (
          <div className="py-8 text-center text-xs text-neutral-400">
            Sin tareas completadas en este periodo.
          </div>
        ) : (
          <div className="divide-y divide-black/5">
            {weekTasks.map((task) => (
              <div key={task.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="text-black font-medium">{task.title}</span>
                </div>
                <div className="flex items-center gap-3 text-neutral-500 text-[11px]">
                  <span>
                    {profiles.find((p) => p.id === task.assigneeId)?.name || task.assigneeId}
                  </span>
                  {task.fichaId && (
                    <button
                      onClick={() => openFicha(task.fichaId!)}
                      className="text-black underline cursor-pointer"
                    >
                      Ficha
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Section 3: Intervenciones de Empresa */}
      <div className="card-perla bg-white p-6 space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-black/5">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-black" />
            <h3 className="font-bold text-sm text-black">
              3. Intervenciones de Empresa ({weekInterventions.length})
            </h3>
          </div>
          <button
            onClick={() => setIsInterventionModalOpen(true)}
            className="text-xs font-semibold text-black hover:underline flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Nueva intervención
          </button>
        </div>

        {weekInterventions.length === 0 ? (
          <div className="py-8 text-center text-xs text-neutral-400">
            Sin intervenciones de empresa registradas durante esta semana.
          </div>
        ) : (
          <div className="space-y-3">
            {weekInterventions.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-2xl bg-white border border-neutral-100 space-y-2 shadow-2xs"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-neutral-100 text-neutral-800">
                      {item.category}
                    </span>
                    <h4 className="font-semibold text-xs text-black">{item.title}</h4>
                  </div>
                  <span className="text-[11px] text-neutral-400 font-mono">
                    {formatShortDate(item.date)}
                  </span>
                </div>

                <p className="text-xs text-neutral-700 leading-relaxed">{item.summary}</p>

                <div className="flex items-center justify-between pt-1 text-[11px] text-neutral-500">
                  <span>
                    Responsable: {profiles.find((p) => p.id === item.assigneeId)?.name || item.assigneeId}
                  </span>
                  {item.evidenceUrl && (
                    <a
                      href={item.evidenceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-neutral-900 underline flex items-center gap-1 hover:text-black font-semibold"
                    >
                      Evidencia <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      {/* Apple Week Selector & Bento PDF Export Modal */}
      <WeeklyReportExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        initialMonday={selectedMonday}
        initialChannel={filterChannel}
        initialAssignee={filterAssignee}
        fichas={fichas}
        tasks={tasks}
        interventions={interventions}
        profiles={profiles}
        onExportSuccess={(exportedMonday) => {
          setSelectedMonday(exportedMonday);
          showToast(`Informe PDF generado (${formatWeekRange(exportedMonday)})`);
        }}
      />
    </div>
  );
}
