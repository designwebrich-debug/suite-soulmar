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
  Users,
  Check,
  RotateCcw,
  Layers,
  ArrowUpRight,
  Sparkles,
  FileText,
  Globe,
  Megaphone,
  Palette,
  Briefcase,
  PenTool,
} from 'lucide-react';

type TimeScope = 'week' | 'month' | 'all';
type SectionTab = 'all' | 'publications' | 'tasks' | 'interventions';

const INTERVENTION_STYLE: Record<
  string,
  { accent: string; softLight: string; textLight: string; softDark: string; textDark: string; icon: React.ReactNode }
> = {
  Web: {
    accent: '#067EFC',
    softLight: 'bg-[#067EFC]/12',
    textLight: 'text-[#0058B8]',
    softDark: 'dark:bg-[#067EFC]/20',
    textDark: 'dark:text-[#6EB5FF]',
    icon: <Globe className="w-3.5 h-3.5" />,
  },
  Redes: {
    accent: '#A78BF7',
    softLight: 'bg-[#A78BF7]/15',
    textLight: 'text-[#5B35C9]',
    softDark: 'dark:bg-[#A78BF7]/22',
    textDark: 'dark:text-[#CDBBFF]',
    icon: <Megaphone className="w-3.5 h-3.5" />,
  },
  Diseño: {
    accent: '#C1FF38',
    softLight: 'bg-[#C1FF38]/45',
    textLight: 'text-[#131314]',
    softDark: 'dark:bg-[#C1FF38]/20',
    textDark: 'dark:text-[#C1FF38]',
    icon: <Palette className="w-3.5 h-3.5" />,
  },
  Corporativo: {
    accent: '#FFC876',
    softLight: 'bg-[#FFC876]/35',
    textLight: 'text-[#6B4200]',
    softDark: 'dark:bg-[#FFC876]/20',
    textDark: 'dark:text-[#FFC876]',
    icon: <Briefcase className="w-3.5 h-3.5" />,
  },
  Contenido: {
    accent: '#8DA9C4',
    softLight: 'bg-[#8DA9C4]/22',
    textLight: 'text-[#2B4A6F]',
    softDark: 'dark:bg-[#8DA9C4]/22',
    textDark: 'dark:text-[#C1D7EC]',
    icon: <PenTool className="w-3.5 h-3.5" />,
  },
};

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
    profiles,
    openFicha,
    setIsInterventionModalOpen,
    showToast,
    filterChannel,
    setFilterChannel,
  } = useSoulmar();

  const currentWeekMonday = getWeekMonday();
  const [selectedMonday, setSelectedMonday] = useState<string>(currentWeekMonday);
  const [timeScope, setTimeScope] = useState<TimeScope>(
    filterChannel !== 'all' ? 'all' : 'week'
  );
  const [activeTab, setActiveTab] = useState<SectionTab>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterAssignee, setFilterAssignee] = useState<string>('all');
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);

  const [openPopover, setOpenPopover] = useState<'period' | 'assignee' | null>(null);
  const periodPopoverRef = useRef<HTMLDivElement>(null);
  const assigneePopoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (
        openPopover === 'period' &&
        periodPopoverRef.current &&
        !periodPopoverRef.current.contains(target)
      ) {
        setOpenPopover(null);
      }
      if (
        openPopover === 'assignee' &&
        assigneePopoverRef.current &&
        !assigneePopoverRef.current.contains(target)
      ) {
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
  }, [openPopover]);

  const normalizedSearch = normalizeText(searchQuery);

  // Todas las publicaciones efectivas (para contar en el popover de periodos sin recalcular)
  const allPublishedItems = useMemo(() => {
    const list: Array<{
      fichaId: string;
      title: string;
      topic?: string;
      format?: string;
      channelId: string;
      channelName: string;
      channelColor: string;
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

        const chMeta = INITIAL_CHANNELS.find((c) => c.id === ch.channelId);
        list.push({
          fichaId: f.id,
          title: f.title,
          topic: f.topic,
          format: f.format,
          channelId: ch.channelId,
          channelName: chMeta?.name || ch.channelId,
          channelColor: chMeta?.color || '#067EFC',
          publishedDate: effectiveDate,
          publishedBy: ch.publishedBy || f.assigneeId,
          publishedUrl: ch.publishedUrl,
          coverUrl: ch.customCoverUrl || f.mainCoverUrl,
        });
      });
    });

    list.sort((a, b) => b.publishedDate.localeCompare(a.publishedDate));
    return list;
  }, [fichas]);

  // Base publications in active timeScope
  const scopedPublicationsBase = useMemo(() => {
    return allPublishedItems.filter((item) => {
      if (timeScope === 'week') return isDateInWeek(item.publishedDate, selectedMonday);
      if (timeScope === 'month') {
        return item.publishedDate.startsWith(selectedMonday.substring(0, 7));
      }
      return true;
    });
  }, [allPublishedItems, timeScope, selectedMonday]);

  // 1. Effective Publications filtered
  const weekPublications = useMemo(() => {
    return scopedPublicationsBase.filter((pub) => {
      if (filterChannel !== 'all' && pub.channelId !== filterChannel) return false;
      if (filterAssignee !== 'all' && pub.publishedBy !== filterAssignee) return false;
      if (normalizedSearch) {
        const assigneeName = profiles.find((p) => p.id === pub.publishedBy)?.name || '';
        const haystack = normalizeText(
          `${pub.title} ${pub.topic || ''} ${pub.format || ''} ${pub.channelId} ${pub.channelName} ${assigneeName}`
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

  // Total tasks in scope (for completion rate %)
  const totalScopedTasksCount = useMemo(() => {
    return tasks.filter((t) => {
      if (t.status === 'cancelada') return false;
      if (filterAssignee !== 'all' && t.assigneeId !== filterAssignee) return false;
      if (timeScope === 'week') return isDateInWeek(t.dueDate, selectedMonday);
      if (timeScope === 'month') return t.dueDate.startsWith(selectedMonday.substring(0, 7));
      return true;
    }).length;
  }, [tasks, filterAssignee, timeScope, selectedMonday]);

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

  const completionPct =
    totalScopedTasksCount > 0
      ? Math.min(100, Math.round((weekTasks.length / totalScopedTasksCount) * 100))
      : weekTasks.length > 0
      ? 100
      : 0;

  // 3. Company Interventions in this scope
  const scopedInterventionsBase = useMemo(() => {
    return interventions.filter((item) => {
      if (timeScope === 'week' && !isDateInWeek(item.date, selectedMonday)) return false;
      if (timeScope === 'month' && !item.date.startsWith(selectedMonday.substring(0, 7))) {
        return false;
      }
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

  // Period options for Apple Glassmorphic Popover (last 8 weeks or last 8 months)
  const periodOptions = useMemo(() => {
    if (timeScope === 'month') {
      return Array.from({ length: 8 }, (_, idx) => {
        const monday = shiftMonthMonday(currentWeekMonday, -idx);
        const prefix = monday.substring(0, 7);
        const count = allPublishedItems.filter((p) => p.publishedDate.startsWith(prefix)).length;
        return {
          key: prefix,
          monday,
          label: formatMonthLabel(monday),
          isCurrent: idx === 0,
          isSelected: selectedMonday.substring(0, 7) === prefix,
          count,
        };
      });
    }
    return Array.from({ length: 8 }, (_, idx) => {
      const monday = shiftWeek(currentWeekMonday, -idx);
      const count = allPublishedItems.filter((p) => isDateInWeek(p.publishedDate, monday)).length;
      return {
        key: monday,
        monday,
        label: formatWeekRange(monday),
        isCurrent: idx === 0,
        isSelected: selectedMonday === monday,
        count,
      };
    });
  }, [timeScope, currentWeekMonday, selectedMonday, allPublishedItems]);

  // Channel distribution breakdown for the visual strip
  const channelBreakdown = useMemo(() => {
    const map = new Map<string, { id: string; name: string; color: string; count: number }>();
    for (const pub of weekPublications) {
      const prev = map.get(pub.channelId);
      if (prev) {
        prev.count += 1;
      } else {
        map.set(pub.channelId, {
          id: pub.channelId,
          name: pub.channelName,
          color: pub.channelColor,
          count: 1,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [weekPublications]);

  // Team participation breakdown
  const teamContribution = useMemo(() => {
    return profiles.map((p) => {
      const pubs = weekPublications.filter((x) => x.publishedBy === p.id).length;
      const done = weekTasks.filter((x) => x.assigneeId === p.id).length;
      const intervs = weekInterventions.filter((x) => x.assigneeId === p.id).length;
      return { profile: p, pubs, done, intervs, total: pubs + done + intervs };
    });
  }, [profiles, weekPublications, weekTasks, weekInterventions]);

  const activeProfile =
    filterAssignee !== 'all' ? profiles.find((p) => p.id === filterAssignee) || null : null;

  const activeFiltersCount =
    (filterChannel !== 'all' ? 1 : 0) +
    (filterAssignee !== 'all' ? 1 : 0) +
    (searchQuery.trim() !== '' ? 1 : 0);
  const hasActiveFilters = activeFiltersCount > 0;
  const totalActivityCount =
    weekPublications.length + weekTasks.length + weekInterventions.length;

  const isCurrentPeriod =
    timeScope === 'all' ||
    (timeScope === 'week'
      ? selectedMonday === currentWeekMonday
      : selectedMonday.substring(0, 7) === currentWeekMonday.substring(0, 7));

  const activePeriodLabel =
    timeScope === 'all'
      ? 'Historial completo'
      : timeScope === 'month'
      ? formatMonthLabel(selectedMonday)
      : formatWeekRange(selectedMonday);

  const handleClearFilters = () => {
    setSearchQuery('');
    setFilterChannel('all');
    setFilterAssignee('all');
    setActiveTab('all');
    setOpenPopover(null);
  };

  const handleShiftPeriod = (direction: -1 | 1) => {
    if (timeScope === 'month') {
      setSelectedMonday(shiftMonthMonday(selectedMonday, direction));
    } else {
      setSelectedMonday(shiftWeek(selectedMonday, direction));
    }
  };

  const showPublications = activeTab === 'all' || activeTab === 'publications';
  const showTasks = activeTab === 'all' || activeTab === 'tasks';
  const showInterventions = activeTab === 'all' || activeTab === 'interventions';

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* ======================================================================
          1. CABECERA EJECUTIVA — APPLE SILICON VALLEY COMMAND BAR
          ====================================================================== */}
      <header className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 pb-4 border-b border-[#DFDEDE]/80 dark:border-white/10">
        <div>
          <div className="flex items-center flex-wrap gap-2.5">
            <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-[#131314] dark:text-white font-title">
              Publicaciones
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold transition-all ${
                isCurrentPeriod
                  ? 'bg-[#067EFC]/10 text-[#0058B8] dark:bg-[#067EFC]/20 dark:text-[#7BB9FF] border border-[#067EFC]/25'
                  : 'bg-[#A78BF7]/14 text-[#5B35C9] dark:bg-[#A78BF7]/20 dark:text-[#D1C0FF] border border-[#A78BF7]/30'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isCurrentPeriod ? 'bg-[#067EFC] animate-pulse' : 'bg-[#A78BF7]'
                }`}
                aria-hidden="true"
              />
              <span>{activePeriodLabel}</span>
            </span>
            {totalActivityCount > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#C1FF38]/40 dark:bg-[#C1FF38]/15 text-[#131314] dark:text-[#C1FF38]">
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                {totalActivityCount} {totalActivityCount === 1 ? 'registro' : 'registros'}
              </span>
            )}
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 font-body">
            Salidas publicadas por canal, hitos cerrados e intervenciones corporativas de Soulmar
          </p>
        </div>

        {/* Acciones Apple Pill con identidad de marca */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsInterventionModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#FFC876]/30 hover:bg-[#FFC876]/50 text-[#131314] dark:bg-[#FFC876]/18 dark:hover:bg-[#FFC876]/28 dark:text-[#FFC876] border border-[#FFC876]/55 dark:border-[#FFC876]/30 shadow-[0_2px_10px_rgba(255,200,118,0.18)] active:scale-[0.97] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#067EFC] focus-visible:outline-offset-2"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
            <span>Nueva intervención</span>
          </button>

          <button
            type="button"
            onClick={() => setIsExportModalOpen(true)}
            className="group inline-flex items-center gap-2 pl-4 pr-2.5 py-1.5 rounded-full text-xs font-semibold bg-[#131314] hover:bg-[#232328] text-white dark:bg-white dark:hover:bg-neutral-100 dark:text-[#131314] shadow-[0_6px_20px_rgba(19,19,20,0.16)] active:scale-[0.97] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#067EFC] focus-visible:outline-offset-2"
          >
            <Download className="w-3.5 h-3.5 stroke-[2.2]" aria-hidden="true" />
            <span>Informe semanal</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#C1FF38] text-[#131314]">
              PDF
            </span>
          </button>
        </div>
      </header>

      {/* ======================================================================
          2. 4 TARJETAS KPI — PALETA OFICIAL SOULMAR (CLICABLES COMO FILTRO RÁPIDO)
          ====================================================================== */}
      <section
        aria-label="Resumen del periodo"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
      >
        {/* KPI 1: Piezas únicas (Lavanda #A78BF7 con icono blanco) */}
        <button
          type="button"
          onClick={() => setActiveTab(activeTab === 'publications' ? 'all' : 'publications')}
          className={`text-left card-perla bg-white dark:bg-[#16161B] p-5 grid grid-rows-[36px_auto_24px] gap-3.5 h-full transition-all duration-200 cursor-pointer hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(167,139,247,0.14)] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#A78BF7] focus-visible:outline-offset-2 ${
            activeTab === 'publications'
              ? 'ring-2 ring-[#A78BF7] border-[#A78BF7]/50'
              : ''
          }`}
        >
          <div className="h-9 flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-[#A78BF7] shrink-0" aria-hidden="true" />
              <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 truncate leading-none">
                Piezas únicas
              </span>
            </div>
            <div className="w-9 h-9 rounded-2xl bg-[#A78BF7] flex items-center justify-center text-white shadow-[0_6px_16px_rgba(167,139,247,0.35)] shrink-0">
              <Layers className="w-4 h-4 stroke-[2.2]" aria-hidden="true" />
            </div>
          </div>

          <div className="flex items-baseline gap-2">
            <p className="text-[28px] font-bold text-[#131314] dark:text-white font-title tabular-nums tracking-tight leading-none">
              {uniqueFichaIds.size}
            </p>
            <span className="text-[11px] font-semibold text-[#A78BF7]">
              {uniqueFichaIds.size === 1 ? 'pieza' : 'piezas'}
            </span>
          </div>

          <div className="h-6 flex items-center min-w-0">
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 font-medium truncate leading-none">
              {timeScope === 'week'
                ? 'Contenidos únicos de la semana'
                : timeScope === 'month'
                ? 'Contenidos únicos del mes'
                : 'Total histórico publicado'}
            </p>
          </div>
        </button>

        {/* KPI 2: Salidas en canales (Azul Eléctrico #067EFC con icono blanco) */}
        <button
          type="button"
          onClick={() => setActiveTab(activeTab === 'publications' ? 'all' : 'publications')}
          className={`text-left card-perla bg-white dark:bg-[#16161B] p-5 grid grid-rows-[36px_auto_24px] gap-3.5 h-full transition-all duration-200 cursor-pointer hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(6,126,252,0.14)] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#067EFC] focus-visible:outline-offset-2 ${
            activeTab === 'publications'
              ? 'ring-2 ring-[#067EFC] border-[#067EFC]/50'
              : ''
          }`}
        >
          <div className="h-9 flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-[#067EFC] shrink-0" aria-hidden="true" />
              <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 truncate leading-none">
                Salidas por canal
              </span>
            </div>
            <div className="w-9 h-9 rounded-2xl bg-[#067EFC] flex items-center justify-center text-white shadow-[0_6px_16px_rgba(6,126,252,0.32)] shrink-0">
              <Send className="w-4 h-4 stroke-[2.2]" aria-hidden="true" />
            </div>
          </div>

          <div className="flex items-baseline gap-2">
            <p className="text-[28px] font-bold text-[#131314] dark:text-white font-title tabular-nums tracking-tight leading-none">
              {weekPublications.length}
            </p>
            <span className="text-[11px] font-semibold text-[#067EFC]">
              {channelBreakdown.length}{' '}
              {channelBreakdown.length === 1 ? 'canal activo' : 'canales activos'}
            </span>
          </div>

          <div className="h-6 flex items-center gap-1.5 min-w-0">
            {channelBreakdown.length > 0 ? (
              <>
                <div className="flex items-center -space-x-1">
                  {channelBreakdown.slice(0, 4).map((c) => (
                    <span
                      key={c.id}
                      className="w-5 h-5 rounded-full flex items-center justify-center text-white ring-2 ring-white dark:ring-[#16161B]"
                      style={{ backgroundColor: c.color }}
                      title={`${c.name}: ${c.count}`}
                    >
                      {renderMiniChannelIcon(c.id, 'w-2.5 h-2.5 text-white')}
                    </span>
                  ))}
                </div>
                <span className="text-[11px] text-neutral-500 dark:text-neutral-400 font-medium truncate">
                  {channelBreakdown[0].name} lidera ({channelBreakdown[0].count})
                </span>
              </>
            ) : (
              <span className="text-[11px] text-neutral-400 font-medium truncate">
                Sin distribuciones en este periodo
              </span>
            )}
          </div>
        </button>

        {/* KPI 3: Trabajo realizado e hitos (Verde Lima #C1FF38 con icono negro) */}
        <button
          type="button"
          onClick={() => setActiveTab(activeTab === 'tasks' ? 'all' : 'tasks')}
          className={`text-left card-perla bg-white dark:bg-[#16161B] p-5 grid grid-rows-[36px_auto_24px] gap-3.5 h-full transition-all duration-200 cursor-pointer hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(193,255,56,0.22)] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#131314] dark:focus-visible:outline-[#C1FF38] focus-visible:outline-offset-2 ${
            activeTab === 'tasks'
              ? 'ring-2 ring-[#C1FF38] border-[#C1FF38]'
              : ''
          }`}
        >
          <div className="h-9 flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-[#C1FF38] shrink-0" aria-hidden="true" />
              <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 truncate leading-none">
                Hitos completados
              </span>
            </div>
            <div className="w-9 h-9 rounded-2xl bg-[#C1FF38] flex items-center justify-center text-[#131314] shadow-[0_6px_16px_rgba(193,255,56,0.38)] shrink-0">
              <CheckCircle2 className="w-4 h-4 stroke-[2.3]" aria-hidden="true" />
            </div>
          </div>

          <div className="flex items-baseline gap-2">
            <p className="text-[28px] font-bold text-[#131314] dark:text-white font-title tabular-nums tracking-tight leading-none">
              {weekTasks.length}
            </p>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#C1FF38]/45 dark:bg-[#C1FF38]/20 text-[#131314] dark:text-[#C1FF38]">
              {completionPct}% cerrado
            </span>
          </div>

          <div className="h-6 flex items-center gap-2 min-w-0">
            <div className="flex-1 h-1.5 rounded-full bg-neutral-100 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#C1FF38] transition-all duration-500"
                style={{ width: `${completionPct}%` }}
              />
            </div>
            <span className="text-[11px] text-neutral-500 dark:text-neutral-400 font-medium tabular-nums shrink-0">
              {weekTasks.length}/{Math.max(weekTasks.length, totalScopedTasksCount)}
            </span>
          </div>
        </button>

        {/* KPI 4: Intervenciones de Empresa (Ámbar #FFC876 + botón rápido + Nueva) */}
        <div
          className={`card-perla bg-white dark:bg-[#16161B] p-5 grid grid-rows-[36px_auto_24px] gap-3.5 h-full transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(255,200,118,0.18)] ${
            activeTab === 'interventions'
              ? 'ring-2 ring-[#FFC876] border-[#FFC876]/70'
              : ''
          }`}
        >
          <div className="h-9 flex items-center justify-between gap-2 min-w-0">
            <button
              type="button"
              onClick={() =>
                setActiveTab(activeTab === 'interventions' ? 'all' : 'interventions')
              }
              className="flex items-center gap-2 min-w-0 cursor-pointer text-left"
            >
              <span className="w-2 h-2 rounded-full bg-[#FFC876] shrink-0" aria-hidden="true" />
              <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 truncate leading-none">
                Intervenciones
              </span>
            </button>
            <button
              type="button"
              onClick={() => setIsInterventionModalOpen(true)}
              className="h-8 inline-flex items-center gap-1 px-3 rounded-full bg-[#FFC876]/35 hover:bg-[#FFC876]/60 text-[#131314] dark:bg-[#FFC876]/20 dark:hover:bg-[#FFC876]/30 dark:text-[#FFC876] text-[11px] font-semibold leading-none transition-all active:scale-95 cursor-pointer shrink-0"
              title="Registrar intervención de empresa"
            >
              <Plus className="w-3 h-3 stroke-[2.5]" aria-hidden="true" />
              <span>Nueva</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              setActiveTab(activeTab === 'interventions' ? 'all' : 'interventions')
            }
            className="flex items-baseline gap-2 text-left cursor-pointer"
          >
            <p className="text-[28px] font-bold text-[#131314] dark:text-white font-title tabular-nums tracking-tight leading-none">
              {weekInterventions.length}
            </p>
            <span className="text-[11px] font-semibold text-neutral-500 dark:text-[#FFC876]">
              corporativas
            </span>
          </button>

          <div className="h-6 flex items-center min-w-0">
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 font-medium truncate leading-none">
              Acciones en web, diseño y marca
            </p>
          </div>
        </div>
      </section>

      {/* ======================================================================
          3. BARRA DE CONTROL APPLE GLASSMORPHIC (BUSCADOR + PERIODO + CANALES)
          ====================================================================== */}
      <section
        aria-label="Filtros y periodo"
        className="relative z-30 rounded-[28px] p-3.5 sm:p-4 bg-white/90 dark:bg-[#16161B]/90 backdrop-blur-xl border border-[#DFDEDE]/90 dark:border-white/10 shadow-[0_8px_28px_rgba(19,19,20,0.04)] space-y-3"
      >
        {/* Fila 1: Buscador Spotlight + Control Segmentado Azul Eléctrico + Popover de Periodo */}
        <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-2.5">
          {/* Spotlight Search Pill */}
          <div className="relative flex-1 min-w-[220px]">
            <Search
              className="w-4 h-4 text-neutral-400 dark:text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              placeholder="Buscar pieza, canal, hito o intervención..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Buscar publicaciones, hitos o intervenciones"
              className="w-full pl-10 pr-9 py-2 rounded-full bg-[#F5F5F7] dark:bg-white/[0.06] hover:bg-[#ECEEF2] dark:hover:bg-white/[0.09] focus:bg-white dark:focus:bg-[#20202C] border border-transparent focus:border-[#067EFC]/40 text-xs text-[#131314] dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 transition-all outline-none focus:ring-2 focus:ring-[#067EFC]/20 font-medium"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full flex items-center justify-center text-neutral-400 hover:text-[#131314] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Limpiar búsqueda"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Control Segmentado de Alcance (Semana | Mes | Todo) — Activo en Azul Eléctrico */}
            <div
              role="group"
              aria-label="Alcance temporal"
              className="inline-flex items-center gap-0.5 p-1 rounded-full bg-[#F5F5F7] dark:bg-white/[0.06] border border-[#DFDEDE]/80 dark:border-white/10"
            >
              {(
                [
                  { id: 'week', label: 'Semana' },
                  { id: 'month', label: 'Mes' },
                  { id: 'all', label: 'Todo' },
                ] as const
              ).map((scope) => {
                const active = timeScope === scope.id;
                return (
                  <button
                    key={scope.id}
                    type="button"
                    onClick={() => {
                      setTimeScope(scope.id);
                      setOpenPopover(null);
                    }}
                    className={`px-3.5 py-1.5 rounded-full text-xs transition-all duration-200 cursor-pointer active:scale-95 ${
                      active
                        ? 'bg-[#067EFC] text-white font-semibold shadow-[0_4px_12px_rgba(6,126,252,0.32)]'
                        : 'text-neutral-600 dark:text-neutral-400 hover:text-[#131314] dark:hover:text-white font-medium'
                    }`}
                  >
                    {scope.label}
                  </button>
                );
              })}
            </div>

            {/* Navegador de Periodo Apple Pill + Popover Glassmorphic (sin date input nativo) */}
            {timeScope !== 'all' && (
              <div ref={periodPopoverRef} className="relative">
                <div className="inline-flex items-center p-1 rounded-full bg-white dark:bg-[#1E1E28] border border-[#DFDEDE] dark:border-white/12 shadow-[0_2px_8px_rgba(19,19,20,0.04)]">
                  <button
                    type="button"
                    onClick={() => handleShiftPeriod(-1)}
                    className="w-7 h-7 rounded-full flex items-center justify-center text-[#131314] dark:text-white hover:bg-[#F5F5F7] dark:hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
                    title={timeScope === 'month' ? 'Mes anterior' : 'Semana anterior'}
                    aria-label={timeScope === 'month' ? 'Mes anterior' : 'Semana anterior'}
                  >
                    <ChevronLeft className="w-3.5 h-3.5 stroke-[2.3]" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setOpenPopover(openPopover === 'period' ? null : 'period')
                    }
                    aria-expanded={openPopover === 'period'}
                    aria-haspopup="listbox"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold text-[#131314] dark:text-white hover:bg-[#F5F5F7] dark:hover:bg-white/[0.07] transition-colors cursor-pointer min-w-[154px]"
                  >
                    <Calendar className="w-3.5 h-3.5 text-[#067EFC] shrink-0" aria-hidden="true" />
                    <span className="truncate">{activePeriodLabel}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-neutral-400 transition-transform duration-200 ${
                        openPopover === 'period' ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleShiftPeriod(1)}
                    className="w-7 h-7 rounded-full flex items-center justify-center text-[#131314] dark:text-white hover:bg-[#F5F5F7] dark:hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
                    title={timeScope === 'month' ? 'Mes siguiente' : 'Semana siguiente'}
                    aria-label={timeScope === 'month' ? 'Mes siguiente' : 'Semana siguiente'}
                  >
                    <ChevronRight className="w-3.5 h-3.5 stroke-[2.3]" aria-hidden="true" />
                  </button>
                </div>

                {openPopover === 'period' && (
                  <div
                    role="listbox"
                    aria-label="Seleccionar periodo"
                    className="absolute right-0 top-full mt-2 z-50 w-72 rounded-[24px] p-2 bg-white/95 dark:bg-[#1A1A22]/95 backdrop-blur-2xl border border-[#DFDEDE] dark:border-white/15 shadow-[0_24px_60px_rgba(19,19,20,0.18)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.72)] origin-top-right animate-in fade-in-0 zoom-in-95 duration-150"
                  >
                    <div className="px-3 py-1.5 flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                        {timeScope === 'month' ? 'Meses recientes' : 'Semanas recientes'}
                      </span>
                      {!isCurrentPeriod && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedMonday(currentWeekMonday);
                            setOpenPopover(null);
                          }}
                          className="text-[10px] font-bold text-[#067EFC] hover:underline cursor-pointer"
                        >
                          Ir al actual
                        </button>
                      )}
                    </div>
                    <div className="max-h-64 overflow-y-auto space-y-0.5 pr-0.5">
                      {periodOptions.map((opt) => (
                        <button
                          key={opt.key}
                          type="button"
                          role="option"
                          aria-selected={opt.isSelected}
                          onClick={() => {
                            setSelectedMonday(opt.monday);
                            setOpenPopover(null);
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-2xl text-xs transition-all cursor-pointer ${
                            opt.isSelected
                              ? 'bg-[#131314] text-white dark:bg-white dark:text-[#131314] font-semibold'
                              : 'text-[#131314] dark:text-neutral-200 hover:bg-[#F5F5F7] dark:hover:bg-white/[0.07]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="truncate">{opt.label}</span>
                            {opt.isCurrent && (
                              <span
                                className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold shrink-0 ${
                                  opt.isSelected
                                    ? 'bg-[#C1FF38] text-[#131314]'
                                    : 'bg-[#067EFC]/12 text-[#067EFC]'
                                }`}
                              >
                                Actual
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full tabular-nums ${
                                opt.isSelected
                                  ? 'bg-white/15 dark:bg-black/10'
                                  : opt.count > 0
                                  ? 'bg-[#A78BF7]/16 text-[#5B35C9] dark:text-[#D1C0FF]'
                                  : 'text-neutral-400'
                              }`}
                            >
                              {opt.count} pub
                            </span>
                            {opt.isSelected && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Selector de Responsable con Avatares */}
            <div ref={assigneePopoverRef} className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenPopover(openPopover === 'assignee' ? null : 'assignee')
                }
                aria-expanded={openPopover === 'assignee'}
                aria-haspopup="listbox"
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer active:scale-95 ${
                  activeProfile
                    ? 'bg-[#131314] text-white dark:bg-white dark:text-[#131314] shadow-xs'
                    : 'bg-[#F5F5F7] dark:bg-white/[0.06] hover:bg-[#ECEEF2] dark:hover:bg-white/[0.1] text-[#131314] dark:text-neutral-200 border border-[#DFDEDE]/80 dark:border-white/10'
                }`}
              >
                {activeProfile ? (
                  <img
                    src={activeProfile.avatarUrl}
                    alt={activeProfile.name}
                    className="w-4 h-4 rounded-full object-cover ring-1 ring-white/30 shrink-0"
                  />
                ) : (
                  <Users className="w-3.5 h-3.5 text-[#A78BF7]" aria-hidden="true" />
                )}
                <span className="truncate max-w-[130px]">
                  {activeProfile ? activeProfile.name : 'Equipo'}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 opacity-60 transition-transform duration-200 ${
                    openPopover === 'assignee' ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {openPopover === 'assignee' && (
                <div
                  role="listbox"
                  aria-label="Filtrar por responsable"
                  className="absolute right-0 top-full mt-2 z-50 w-64 rounded-[24px] p-2 bg-white/95 dark:bg-[#1A1A22]/95 backdrop-blur-2xl border border-[#DFDEDE] dark:border-white/15 shadow-[0_24px_60px_rgba(19,19,20,0.18)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.72)] origin-top-right animate-in fade-in-0 zoom-in-95 duration-150"
                >
                  <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                    Responsable
                  </div>
                  <button
                    type="button"
                    role="option"
                    aria-selected={filterAssignee === 'all'}
                    onClick={() => {
                      setFilterAssignee('all');
                      setOpenPopover(null);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-2xl text-xs transition-all cursor-pointer ${
                      filterAssignee === 'all'
                        ? 'bg-[#131314] text-white dark:bg-white dark:text-[#131314] font-semibold'
                        : 'text-[#131314] dark:text-neutral-200 hover:bg-[#F5F5F7] dark:hover:bg-white/[0.07]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-7 h-7 rounded-full flex items-center justify-center ${
                          filterAssignee === 'all'
                            ? 'bg-white/15 dark:bg-black/10'
                            : 'bg-[#A78BF7]/15 text-[#A78BF7]'
                        }`}
                      >
                        <Users className="w-3.5 h-3.5" />
                      </div>
                      <div className="text-left">
                        <div className="font-semibold">Todo el equipo</div>
                        <div className="text-[10px] opacity-65">Soulmar completo</div>
                      </div>
                    </div>
                    {filterAssignee === 'all' && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                  </button>

                  <div className="my-1.5 border-t border-black/[0.05] dark:border-white/[0.07]" />

                  {profiles.map((p) => {
                    const selected = filterAssignee === p.id;
                    const count =
                      scopedPublicationsBase.filter(
                        (pub) =>
                          pub.publishedBy === p.id &&
                          (filterChannel === 'all' || pub.channelId === filterChannel)
                      ).length +
                      scopedTasksBase.filter((t) => t.assigneeId === p.id).length +
                      scopedInterventionsBase.filter((i) => i.assigneeId === p.id).length;

                    return (
                      <button
                        key={p.id}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => {
                          setFilterAssignee(p.id);
                          setOpenPopover(null);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-2xl text-xs transition-all cursor-pointer ${
                          selected
                            ? 'bg-[#131314] text-white dark:bg-white dark:text-[#131314] font-semibold'
                            : 'text-[#131314] dark:text-neutral-200 hover:bg-[#F5F5F7] dark:hover:bg-white/[0.07]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={p.avatarUrl}
                            alt={p.name}
                            className="w-7 h-7 rounded-full object-cover ring-1 ring-black/10 dark:ring-white/15 shrink-0"
                          />
                          <div className="min-w-0 text-left">
                            <div className="font-semibold truncate">{p.name}</div>
                            <div className="text-[10px] opacity-65 truncate">{p.roleTitle}</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full tabular-nums ${
                              selected
                                ? 'bg-[#C1FF38] text-[#131314]'
                                : 'bg-black/5 dark:bg-white/10 text-neutral-500 dark:text-neutral-400'
                            }`}
                          >
                            {count}
                          </span>
                          {selected && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Fila 2: Píldoras táctiles de Canal con color oficial (1 clic, scroll snap en móvil) */}
        <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-black/[0.05] dark:border-white/[0.07]">
          <div
            role="group"
            aria-label="Filtrar por canal"
            className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scroll-snap-type:x_mandatory] no-scrollbar"
          >
            <button
              type="button"
              onClick={() => setFilterChannel('all')}
              className={`[scroll-snap-align:start] shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold transition-all cursor-pointer active:scale-95 ${
                filterChannel === 'all'
                  ? 'bg-[#131314] text-white dark:bg-white dark:text-[#131314] shadow-2xs'
                  : 'bg-[#F5F5F7] dark:bg-white/[0.05] text-neutral-600 dark:text-neutral-300 hover:bg-[#ECEEF2] dark:hover:bg-white/[0.1]'
              }`}
            >
              <span>Todos los canales</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] tabular-nums ${
                  filterChannel === 'all'
                    ? 'bg-[#C1FF38] text-[#131314] font-bold'
                    : 'bg-black/5 dark:bg-white/10 text-neutral-500 dark:text-neutral-400'
                }`}
              >
                {
                  scopedPublicationsBase.filter(
                    (p) => filterAssignee === 'all' || p.publishedBy === filterAssignee
                  ).length
                }
              </span>
            </button>

            {INITIAL_CHANNELS.map((ch) => {
              const selected = filterChannel === ch.id;
              const count = scopedPublicationsBase.filter(
                (p) =>
                  p.channelId === ch.id &&
                  (filterAssignee === 'all' || p.publishedBy === filterAssignee)
              ).length;

              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setFilterChannel(selected ? 'all' : ch.id)}
                  className={`[scroll-snap-align:start] shrink-0 inline-flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer active:scale-95 border ${
                    selected
                      ? 'bg-[#131314] text-white border-[#131314] dark:bg-white dark:text-[#131314] dark:border-white shadow-xs'
                      : count > 0
                      ? 'bg-white dark:bg-white/[0.06] text-[#131314] dark:text-neutral-200 border-[#DFDEDE] dark:border-white/12 hover:border-[#067EFC]/40'
                      : 'bg-[#F5F5F7]/70 dark:bg-white/[0.03] text-neutral-400 dark:text-neutral-500 border-transparent hover:bg-[#ECEEF2] dark:hover:bg-white/[0.07]'
                  }`}
                >
                  <span
                    className="w-5 h-5 rounded-full flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: ch.color }}
                  >
                    {renderMiniChannelIcon(ch.id, 'w-2.5 h-2.5 text-white')}
                  </span>
                  <span>{ch.name}</span>
                  {count > 0 && (
                    <span
                      className={`text-[10px] font-bold px-1.5 rounded-full tabular-nums ${
                        selected
                          ? 'bg-[#C1FF38] text-[#131314]'
                          : 'bg-[#F5F5F7] dark:bg-white/10 text-[#131314] dark:text-white'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-200/70 dark:border-rose-800/40 transition-all cursor-pointer active:scale-95"
              title="Restablecer filtros"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Limpiar</span>
              <span className="w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                {activeFiltersCount}
              </span>
            </button>
          )}
        </div>
      </section>

      {/* ======================================================================
          4. PULSO VISUAL DEL PERIODO (BARRA DE CANALES + PARTICIPACIÓN EQUIPO)
          ====================================================================== */}
      {totalActivityCount > 0 && (
        <section
          aria-label="Distribución visual del periodo"
          className="card-perla bg-white dark:bg-[#16161B] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
        >
          {/* Distribución proporcional por canal */}
          <div className="flex-1 min-w-0 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#131314] dark:text-white font-title">
                Distribución de salidas por canal
              </span>
              <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 tabular-nums">
                {weekPublications.length}{' '}
                {weekPublications.length === 1 ? 'publicación' : 'publicaciones'}
              </span>
            </div>

            {channelBreakdown.length > 0 ? (
              <>
                <div className="h-2.5 w-full rounded-full bg-[#F2F3F6] dark:bg-white/[0.07] overflow-hidden flex gap-0.5 p-0.5">
                  {channelBreakdown.map((ch) => (
                    <div
                      key={ch.id}
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${(ch.count / Math.max(1, weekPublications.length)) * 100}%`,
                        backgroundColor: ch.color,
                      }}
                      title={`${ch.name}: ${ch.count}`}
                    />
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {channelBreakdown.map((ch) => {
                    const pct = Math.round((ch.count / Math.max(1, weekPublications.length)) * 100);
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() =>
                          setFilterChannel(filterChannel === ch.id ? 'all' : ch.id)
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F5F5F7] dark:bg-white/[0.06] hover:bg-[#ECEEF2] dark:hover:bg-white/[0.11] text-[11px] font-semibold text-[#131314] dark:text-neutral-200 transition-colors cursor-pointer"
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: ch.color }}
                        />
                        <span>{ch.name}</span>
                        <span className="text-neutral-400 tabular-nums">{pct}%</span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <p className="text-xs text-neutral-400">
                Aún no hay publicaciones por canal en este periodo.
              </p>
            )}
          </div>

          <div className="hidden lg:block w-px h-14 bg-[#DFDEDE]/80 dark:bg-white/10" aria-hidden="true" />

          {/* Participación del equipo con avatares */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {teamContribution.map(({ profile, pubs, done, intervs, total }) => {
              const isSelected = filterAssignee === profile.id;
              return (
                <button
                  key={profile.id}
                  type="button"
                  onClick={() =>
                    setFilterAssignee(isSelected ? 'all' : profile.id)
                  }
                  className={`flex items-center gap-2.5 px-3.5 py-2 rounded-2xl border transition-all cursor-pointer active:scale-[0.98] ${
                    isSelected
                      ? 'bg-[#131314] text-white border-[#131314] dark:bg-white dark:text-[#131314] dark:border-white shadow-sm'
                      : 'bg-[#F8F9FB] dark:bg-white/[0.04] border-[#DFDEDE]/80 dark:border-white/10 hover:border-[#A78BF7]/60 text-[#131314] dark:text-white'
                  }`}
                >
                  <img
                    src={profile.avatarUrl}
                    alt={profile.name}
                    className="w-8 h-8 rounded-full object-cover ring-2 ring-white dark:ring-[#16161B] shrink-0"
                  />
                  <div className="text-left">
                    <div className="text-xs font-bold leading-tight">{profile.name}</div>
                    <div
                      className={`text-[10px] font-medium mt-0.5 tabular-nums ${
                        isSelected ? 'opacity-80' : 'text-neutral-500 dark:text-neutral-400'
                      }`}
                    >
                      {pubs} pub · {done} hitos{intervs > 0 ? ` · ${intervs} int` : ''}
                    </div>
                  </div>
                  <span
                    className={`ml-1 px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                      isSelected
                        ? 'bg-[#C1FF38] text-[#131314]'
                        : 'bg-[#A78BF7]/15 text-[#5B35C9] dark:text-[#D1C0FF]'
                    }`}
                  >
                    {total}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* ======================================================================
          5. PESTAÑAS INTELIGENTES DE SECCIÓN (NAVEGACIÓN RÁPIDA)
          ====================================================================== */}
      <div
        role="tablist"
        aria-label="Secciones de publicaciones"
        className="inline-flex flex-wrap items-center gap-1 p-1.5 rounded-full bg-white dark:bg-[#16161B] border border-[#DFDEDE]/90 dark:border-white/10 shadow-[0_2px_10px_rgba(19,19,20,0.04)]"
      >
        {(
          [
            {
              id: 'all',
              label: 'Todo el resumen',
              count: totalActivityCount,
              dot: '#131314',
            },
            {
              id: 'publications',
              label: 'Publicaciones',
              count: weekPublications.length,
              dot: '#067EFC',
            },
            {
              id: 'tasks',
              label: 'Trabajo e hitos',
              count: weekTasks.length,
              dot: '#C1FF38',
            },
            {
              id: 'interventions',
              label: 'Intervenciones',
              count: weekInterventions.length,
              dot: '#FFC876',
            },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer active:scale-95 ${
                active
                  ? 'bg-[#131314] text-white dark:bg-white dark:text-[#131314] shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-[#131314] dark:hover:text-white hover:bg-[#F5F5F7] dark:hover:bg-white/[0.06]'
              }`}
            >
              {tab.id !== 'all' && (
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: tab.dot }}
                  aria-hidden="true"
                />
              )}
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums ${
                  active
                    ? 'bg-[#C1FF38] text-[#131314]'
                    : 'bg-black/5 dark:bg-white/10 text-neutral-500 dark:text-neutral-400'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* ======================================================================
          6. SECCIÓN 1: PUBLICADO EFECTIVAMENTE (CUADRÍCULA EDITORIAL APPLE)
          ====================================================================== */}
      {showPublications && (
        <section className="card-perla bg-white dark:bg-[#16161B] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[#DFDEDE]/70 dark:border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-2xl bg-[#067EFC]/12 dark:bg-[#067EFC]/20 flex items-center justify-center text-[#067EFC] shrink-0">
                <Send className="w-4 h-4 stroke-[2.2]" aria-hidden="true" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-bold text-sm sm:text-[15px] text-[#131314] dark:text-white font-title">
                    Publicado efectivamente
                  </h2>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#067EFC] text-white tabular-nums">
                    {weekPublications.length}
                  </span>
                </div>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  {uniqueFichaIds.size}{' '}
                  {uniqueFichaIds.size === 1 ? 'pieza única distribuida' : 'piezas únicas distribuidas'} en{' '}
                  {activePeriodLabel.toLowerCase()}
                </p>
              </div>
            </div>
          </div>

          {weekPublications.length === 0 ? (
            <div className="py-10 px-4 rounded-3xl bg-[#F8F9FB] dark:bg-white/[0.03] border border-dashed border-[#DFDEDE] dark:border-white/12 text-center space-y-2.5">
              <div className="w-11 h-11 rounded-2xl bg-[#067EFC]/12 text-[#067EFC] flex items-center justify-center mx-auto">
                <Send className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="text-xs font-semibold text-[#131314] dark:text-white">
                Sin publicaciones registradas en este periodo
              </p>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 max-w-sm mx-auto">
                Cambia el alcance a <strong>Mes</strong> o <strong>Todo</strong>, o limpia los filtros activos para explorar otras salidas.
              </p>
              {(hasActiveFilters || timeScope === 'week') && (
                <div className="pt-1 flex items-center justify-center gap-2">
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={handleClearFilters}
                      className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#131314] text-white dark:bg-white dark:text-[#131314] cursor-pointer active:scale-95 transition-all"
                    >
                      Limpiar filtros
                    </button>
                  )}
                  {timeScope === 'week' && (
                    <button
                      type="button"
                      onClick={() => setTimeScope('month')}
                      className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#067EFC]/12 text-[#067EFC] hover:bg-[#067EFC]/20 cursor-pointer active:scale-95 transition-all"
                    >
                      Ver todo el mes
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {weekPublications.map((pub, idx) => {
                const author = profiles.find((p) => p.id === pub.publishedBy);
                return (
                  <article
                    key={`${pub.fichaId}-${pub.channelId}-${idx}`}
                    className="group relative rounded-[24px] p-3.5 bg-[#F8F9FB] dark:bg-white/[0.04] hover:bg-white dark:hover:bg-white/[0.07] border border-[#DFDEDE]/70 dark:border-white/10 hover:border-[#067EFC]/35 hover:shadow-[0_12px_30px_rgba(19,19,20,0.08)] transition-all duration-200 flex items-stretch gap-3.5"
                  >
                    {/* Portada editorial vertical */}
                    <button
                      type="button"
                      onClick={() => openFicha(pub.fichaId)}
                      className="relative w-16 sm:w-[70px] h-[86px] rounded-2xl overflow-hidden shrink-0 cursor-pointer shadow-xs ring-1 ring-black/[0.06] dark:ring-white/10 focus-visible:outline-2 focus-visible:outline-[#067EFC]"
                      title={`Abrir ficha: ${pub.title}`}
                    >
                      {pub.coverUrl ? (
                        <img
                          src={pub.coverUrl}
                          alt={pub.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div
                          className="w-full h-full flex items-center justify-center text-white"
                          style={{
                            background: `linear-gradient(135deg, ${pub.channelColor}, #A78BF7)`,
                          }}
                        >
                          {renderMiniChannelIcon(pub.channelId, 'w-6 h-6 text-white')}
                        </div>
                      )}
                      <span
                        className="absolute bottom-1.5 right-1.5 w-5 h-5 rounded-full flex items-center justify-center text-white shadow-sm ring-2 ring-white dark:ring-[#16161B]"
                        style={{ backgroundColor: pub.channelColor }}
                      >
                        {renderMiniChannelIcon(pub.channelId, 'w-2.5 h-2.5 text-white')}
                      </span>
                    </button>

                    {/* Contenido y metadatos */}
                    <div className="flex-1 min-w-0 flex flex-col justify-between gap-2 py-0.5">
                      <div className="space-y-1.5">
                        <div className="flex items-center flex-wrap gap-1.5">
                          <span
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold text-white shadow-2xs"
                            style={{ backgroundColor: pub.channelColor }}
                          >
                            {renderMiniChannelIcon(pub.channelId, 'w-2.5 h-2.5 text-white')}
                            <span>{pub.channelName}</span>
                          </span>
                          {pub.format && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#A78BF7]/15 text-[#5B35C9] dark:bg-[#A78BF7]/22 dark:text-[#D1C0FF]">
                              {pub.format}
                            </span>
                          )}
                          <span className="text-[11px] font-medium text-neutral-400 ml-auto tabular-nums">
                            {formatShortDate(pub.publishedDate)}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => openFicha(pub.fichaId)}
                          className="block text-left text-[13px] font-bold text-[#131314] dark:text-white hover:text-[#067EFC] dark:hover:text-[#7BB9FF] transition-colors leading-snug line-clamp-2 cursor-pointer font-title"
                        >
                          {pub.title}
                        </button>
                      </div>

                      {/* Pie de tarjeta: Avatar + Acciones táctiles */}
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {author ? (
                            <img
                              src={author.avatarUrl}
                              alt={author.name}
                              className="w-5 h-5 rounded-full object-cover ring-1 ring-black/10 dark:ring-white/15 shrink-0"
                            />
                          ) : null}
                          <span className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400 truncate">
                            {author?.name || pub.publishedBy || 'Soulmar'}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {pub.publishedUrl && (
                            <a
                              href={pub.publishedUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-semibold bg-[#067EFC]/12 hover:bg-[#067EFC] text-[#067EFC] hover:text-white transition-all active:scale-95"
                              title="Abrir publicación original"
                            >
                              <span>Post</span>
                              <ExternalLink className="w-2.5 h-2.5" aria-hidden="true" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => openFicha(pub.fichaId)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-semibold bg-white dark:bg-white/10 hover:bg-[#131314] hover:text-white dark:hover:bg-white dark:hover:text-[#131314] text-[#131314] dark:text-white border border-[#DFDEDE] dark:border-white/12 transition-all cursor-pointer active:scale-95"
                          >
                            <span>Ficha</span>
                            <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ======================================================================
          7. SECCIÓN 2: TRABAJO REALIZADO E HITOS (VERDE LIMA SOULMAR)
          ====================================================================== */}
      {showTasks && (
        <section className="card-perla bg-white dark:bg-[#16161B] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[#DFDEDE]/70 dark:border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-2xl bg-[#C1FF38] flex items-center justify-center text-[#131314] shrink-0 shadow-[0_4px_12px_rgba(193,255,56,0.35)]">
                <CheckCircle2 className="w-4 h-4 stroke-[2.3]" aria-hidden="true" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-bold text-sm sm:text-[15px] text-[#131314] dark:text-white font-title">
                    Trabajo realizado e hitos
                  </h2>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#C1FF38] text-[#131314] tabular-nums">
                    {weekTasks.length}
                  </span>
                </div>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Tareas cerradas y entregables completados en el periodo
                </p>
              </div>
            </div>

            {weekTasks.length > 0 && (
              <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-[#C1FF38]/35 dark:bg-[#C1FF38]/18 text-[#131314] dark:text-[#C1FF38]">
                {completionPct}% de cumplimiento
              </span>
            )}
          </div>

          {weekTasks.length === 0 ? (
            <div className="py-9 px-4 rounded-3xl bg-[#F8F9FB] dark:bg-white/[0.03] border border-dashed border-[#DFDEDE] dark:border-white/12 text-center space-y-1.5">
              <div className="w-10 h-10 rounded-2xl bg-[#C1FF38]/35 text-[#131314] dark:text-[#C1FF38] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="text-xs font-semibold text-[#131314] dark:text-white">
                Sin hitos cerrados en este periodo
              </p>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Cuando el equipo marque tareas como completadas aparecerán automáticamente aquí.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {weekTasks.map((task) => {
                const owner = profiles.find((p) => p.id === task.assigneeId);
                const doneDate = task.completedAt
                  ? getBogotaDateString(new Date(task.completedAt))
                  : task.dueDate;

                return (
                  <div
                    key={task.id}
                    className="group flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#F8F9FB] dark:bg-white/[0.04] hover:bg-white dark:hover:bg-white/[0.07] border border-[#DFDEDE]/70 dark:border-white/10 hover:border-[#C1FF38] transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-7 h-7 rounded-xl bg-[#C1FF38] text-[#131314] flex items-center justify-center shrink-0">
                        <Check className="w-4 h-4 stroke-[2.6]" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#131314] dark:text-white truncate">
                          {task.title}
                        </p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          {owner && (
                            <img
                              src={owner.avatarUrl}
                              alt={owner.name}
                              className="w-4 h-4 rounded-full object-cover shrink-0"
                            />
                          )}
                          <span className="text-[10.5px] text-neutral-500 dark:text-neutral-400 truncate">
                            {owner?.name || task.assigneeId}
                          </span>
                          {doneDate && (
                            <>
                              <span className="text-neutral-300 dark:text-neutral-600">·</span>
                              <span className="text-[10.5px] text-neutral-400 tabular-nums">
                                {formatShortDate(doneDate)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {task.fichaId && (
                      <button
                        type="button"
                        onClick={() => openFicha(task.fichaId!)}
                        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-semibold bg-white dark:bg-white/10 hover:bg-[#131314] hover:text-white dark:hover:bg-white dark:hover:text-[#131314] text-[#131314] dark:text-white border border-[#DFDEDE] dark:border-white/12 transition-all cursor-pointer active:scale-95"
                      >
                        <span>Ficha</span>
                        <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ======================================================================
          8. SECCIÓN 3: INTERVENCIONES DE EMPRESA (ÁMBAR + ACENTOS POR CATEGORÍA)
          ====================================================================== */}
      {showInterventions && (
        <section className="card-perla bg-white dark:bg-[#16161B] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[#DFDEDE]/70 dark:border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-2xl bg-[#FFC876] flex items-center justify-center text-[#131314] shrink-0 shadow-[0_4px_12px_rgba(255,200,118,0.35)]">
                <Building2 className="w-4 h-4 stroke-[2.2]" aria-hidden="true" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-bold text-sm sm:text-[15px] text-[#131314] dark:text-white font-title">
                    Intervenciones de empresa
                  </h2>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FFC876] text-[#131314] tabular-nums">
                    {weekInterventions.length}
                  </span>
                </div>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Mejoras en web, marca, procesos y acciones corporativas de impacto
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsInterventionModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#FFC876]/30 hover:bg-[#FFC876]/55 text-[#131314] dark:bg-[#FFC876]/20 dark:hover:bg-[#FFC876]/30 dark:text-[#FFC876] transition-all cursor-pointer active:scale-95"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.4]" aria-hidden="true" />
              <span>Registrar intervención</span>
            </button>
          </div>

          {weekInterventions.length === 0 ? (
            <div className="py-10 px-4 rounded-3xl bg-[#F8F9FB] dark:bg-white/[0.03] border border-dashed border-[#FFC876]/60 dark:border-[#FFC876]/25 text-center space-y-2.5">
              <div className="w-11 h-11 rounded-2xl bg-[#FFC876]/30 text-[#131314] dark:text-[#FFC876] flex items-center justify-center mx-auto">
                <Building2 className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="text-xs font-bold text-[#131314] dark:text-white">
                Sin intervenciones registradas en este periodo
              </p>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 max-w-md mx-auto">
                Documenta actualizaciones de soulmar.org, mejoras de diseño, automatizaciones o acciones estratégicas para que entren en tu informe semanal PDF.
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setIsInterventionModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#131314] text-white dark:bg-white dark:text-[#131314] hover:opacity-90 active:scale-95 transition-all cursor-pointer shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                  <span>Registrar primera intervención</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {weekInterventions.map((item) => {
                const owner = profiles.find((p) => p.id === item.assigneeId);
                const style =
                  INTERVENTION_STYLE[item.category] || INTERVENTION_STYLE.Corporativo;

                return (
                  <article
                    key={item.id}
                    className="relative overflow-hidden rounded-[24px] p-4 pl-5 bg-[#F8F9FB] dark:bg-white/[0.04] hover:bg-white dark:hover:bg-white/[0.07] border border-[#DFDEDE]/75 dark:border-white/10 hover:shadow-[0_12px_28px_rgba(19,19,20,0.07)] transition-all space-y-3"
                  >
                    {/* Franja lateral de color por categoría */}
                    <span
                      className="absolute left-0 top-3.5 bottom-3.5 w-1 rounded-r-full"
                      style={{ backgroundColor: style.accent }}
                      aria-hidden="true"
                    />

                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1.5 min-w-0">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${style.softLight} ${style.textLight} ${style.softDark} ${style.textDark}`}
                        >
                          {style.icon}
                          <span>{item.category}</span>
                        </span>
                        <h3 className="font-bold text-[13px] text-[#131314] dark:text-white leading-snug font-title">
                          {item.title}
                        </h3>
                      </div>
                      <span className="shrink-0 px-2.5 py-1 rounded-full text-[10.5px] font-semibold bg-white dark:bg-white/[0.08] text-neutral-500 dark:text-neutral-300 border border-[#DFDEDE]/70 dark:border-white/10 tabular-nums">
                        {formatShortDate(item.date)}
                      </span>
                    </div>

                    <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
                      {item.summary}
                    </p>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/[0.05] dark:border-white/[0.07]">
                      <div className="flex items-center gap-2 min-w-0">
                        {owner && (
                          <img
                            src={owner.avatarUrl}
                            alt={owner.name}
                            className="w-5 h-5 rounded-full object-cover ring-1 ring-black/10 dark:ring-white/15 shrink-0"
                          />
                        )}
                        <span className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400 truncate">
                          {owner?.name || item.assigneeId}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {item.fichaId && (
                          <button
                            type="button"
                            onClick={() => openFicha(item.fichaId!)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-semibold bg-white dark:bg-white/10 hover:bg-[#131314] hover:text-white dark:hover:bg-white dark:hover:text-[#131314] text-[#131314] dark:text-white border border-[#DFDEDE] dark:border-white/12 transition-all cursor-pointer active:scale-95"
                          >
                            <FileText className="w-3 h-3" aria-hidden="true" />
                            <span>Ficha</span>
                          </button>
                        )}
                        {item.evidenceUrl && (
                          <a
                            href={item.evidenceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-semibold bg-[#067EFC]/12 hover:bg-[#067EFC] text-[#067EFC] hover:text-white transition-all active:scale-95"
                          >
                            <span>Evidencia</span>
                            <ExternalLink className="w-2.5 h-2.5" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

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
