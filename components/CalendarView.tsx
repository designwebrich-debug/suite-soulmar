'use client';

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { STAGES, INITIAL_CHANNELS } from '@/lib/constants';
import { StageId } from '@/types/soulmar';
import { SoulmarAnalyticsPayload } from '@/lib/analytics-types';
import { SocialChannelCards } from './SocialChannelCards';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Calendar as CalendarIcon,
  Clock,
  CheckCircle2,
  Filter,
  X,
  Layers,
  Share2,
  User,
  Users,
  Check,
  Globe,
  RotateCcw,
  Plus,
  Trash2,
} from 'lucide-react';
import { renderMiniChannelIcon as renderChannelIcon } from './MiniSocialIcons';
import {
  getBogotaDateString,
  parseBogotaDate,
  formatShortDate,
  formatLongDate,
  getDayName,
} from '@/lib/date-utils';

interface CalendarEntry {
  fichaId: string;
  title: string;
  channelId: string;
  stage: StageId;
  dateStr: string;
  time?: string;
  isPublished: boolean;
  publishedUrl?: string;
  assigneeId: string;
}

interface WebAppointmentEntry {
  id: string;
  dateStr: string;
  time: string;
  reason: string;
  patientName: string;
}

export function CalendarView() {
  const {
    currentUser,
    fichas,
    profiles,
    openFicha,
    setActiveTab,
    filterStage,
    setFilterStage,
    filterChannel,
    setFilterChannel,
    filterAssignee,
    setFilterAssignee,
    clearFilters,
    calendarFocusedDate,
    setCalendarFocusedDate,
    removeChannelSchedule,
    openCreateEventModal,
    requestConfirm,
  } = useSoulmar();

  // Live Confirmed Patient Appointments from soulmar.org (/api/analytics + SSE)
  const [analytics, setAnalytics] = useState<SoulmarAnalyticsPayload | null>(null);
  const [webStreamConnected, setWebStreamConnected] = useState<boolean>(false);
  const analyticsRevisionRef = useRef<number>(0);

  const fetchWebAppointments = useCallback(async () => {
    try {
      const res = await fetch('/api/analytics', { method: 'GET', cache: 'no-store' });
      const json = await res.json();
      if (res.ok && json?.ok) {
        const payload = json as SoulmarAnalyticsPayload;
        setAnalytics(payload);
        if (typeof payload.revision === 'number' && payload.revision > analyticsRevisionRef.current) {
          analyticsRevisionRef.current = payload.revision;
        }
      }
    } catch {
      // Non-fatal; editorial calendar continues normally
    }
  }, []);

  useEffect(() => {
    let active = true;
    let eventSource: EventSource | null = null;
    let reconnectTimer: number | null = null;

    const closeStream = () => {
      if (reconnectTimer) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (eventSource) {
        eventSource.close();
        eventSource = null;
      }
      setWebStreamConnected(false);
    };

    const connectStream = () => {
      if (!active || document.visibilityState !== 'visible') return;
      closeStream();

      const es = new EventSource(`/api/analytics/stream?since=${analyticsRevisionRef.current}`);
      eventSource = es;

      es.onopen = () => {
        if (active) setWebStreamConnected(true);
      };

      es.addEventListener('analytics', (evt) => {
        if (!active) return;
        try {
          const payload = JSON.parse((evt as MessageEvent).data) as SoulmarAnalyticsPayload;
          if (payload && payload.ok) {
            if (typeof payload.revision === 'number') {
              analyticsRevisionRef.current = Math.max(analyticsRevisionRef.current, payload.revision);
            }
            setAnalytics(payload);
          }
        } catch {
          // ignore malformed event
        }
      });

      es.onerror = () => {
        if (!active) return;
        closeStream();
        reconnectTimer = window.setTimeout(() => {
          if (active && document.visibilityState === 'visible') {
            connectStream();
          }
        }, 3000);
      };
    };

    void Promise.resolve().then(() => {
      if (!active) return;
      fetchWebAppointments();
      connectStream();
    });

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchWebAppointments();
        connectStream();
      } else {
        closeStream();
      }
    };

    const fallbackInterval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchWebAppointments();
      }
    }, 30000);

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      active = false;
      closeStream();
      window.clearInterval(fallbackInterval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [fetchWebAppointments]);

  const confirmedWebAppointments = useMemo<WebAppointmentEntry[]>(() => {
    const items = analytics?.timelineItems || [];
    return items
      .filter((item) => item.status === 'confirmed' && Boolean(item.date))
      .map((item, idx) => ({
        id: `web-appt-${item.date}-${item.time}-${idx}`,
        dateStr: item.date,
        time: item.time || '',
        reason: item.reason?.trim() || 'Sesión psicológica',
        patientName: item.patientName?.trim() || 'Paciente web',
      }))
      .sort((a, b) => a.dateStr.localeCompare(b.dateStr) || a.time.localeCompare(b.time));
  }, [analytics]);

  // Calendar Mode: 'mes' | 'agenda' | 'ano'
  const [calendarMode, setCalendarMode] = useState<'mes' | 'agenda' | 'ano'>('mes');

  // Currently focused navigation month (defaults to today in America/Bogota)
  const todayStr = getBogotaDateString();
  const [navDateStr, setNavDateStr] = useState<string>(todayStr);
  // Selected day to filter details below (null = all month entries, toggleable on click)
  const [selectedDateStr, setSelectedDateStr] = useState<string | null>(null);

  // Auto-focus calendar when directed from Tablero's Agenda Editorial
  useEffect(() => {
    if (!calendarFocusedDate) return;
    const focused = calendarFocusedDate;
    queueMicrotask(() => {
      setNavDateStr(focused);
      setSelectedDateStr(focused);
      setCalendarFocusedDate(null);
    });
  }, [calendarFocusedDate, setCalendarFocusedDate]);

  // Apple Filter Popovers: 'stage' | 'channel' | 'assignee' | null
  const [openPopover, setOpenPopover] = useState<'stage' | 'channel' | 'assignee' | null>(null);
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

  // Active filters count
  const activeFiltersCount =
    (filterStage !== 'all' ? 1 : 0) +
    (filterChannel !== 'all' ? 1 : 0) +
    (filterAssignee !== 'all' ? 1 : 0);

  // Selected stage details
  const activeStageConfig = filterStage !== 'all' ? STAGES[filterStage as StageId] : null;

  // Selected channel details
  const activeChannel = filterChannel !== 'all' ? INITIAL_CHANNELS.find((c) => c.id === filterChannel) : null;

  // Selected assignee details
  const activeProfile = filterAssignee !== 'all' ? profiles.find((p) => p.id === filterAssignee) : null;

  // Parse year and month from navigation date
  const selectedDate = parseBogotaDate(navDateStr);
  const currentYear = selectedDate.getUTCFullYear();
  const currentMonth = selectedDate.getUTCMonth(); // 0-indexed

  // Gather all calendar entries directly from channel schedules & published dates!
  // If Instagram is on Tuesday and YouTube on Thursday -> two distinct entries!
  // If YouTube moves to Friday, Thursday vanishes and Friday shows it!
  const allEntries: CalendarEntry[] = [];

  fichas.forEach((f) => {
    Object.values(f.channels).forEach((ch) => {
      // If published, entry on publishedDate
      if (ch.status === 'publicada' && ch.publishedDate) {
        allEntries.push({
          fichaId: f.id,
          title: f.title,
          channelId: ch.channelId,
          stage: f.stage,
          dateStr: ch.publishedDate,
          isPublished: true,
          publishedUrl: ch.publishedUrl,
          assigneeId: f.assigneeId,
        });
      } else if (ch.status === 'programada' && ch.scheduledDate) {
        // Scheduled entry
        allEntries.push({
          fichaId: f.id,
          title: f.title,
          channelId: ch.channelId,
          stage: f.stage,
          dateStr: ch.scheduledDate,
          time: ch.scheduledTime,
          isPublished: false,
          assigneeId: f.assigneeId,
        });
      }
    });
  });

  // Filter entries
  const filteredEntries = allEntries.filter((entry) => {
    if (filterStage !== 'all' && entry.stage !== filterStage) return false;
    if (filterChannel !== 'all' && entry.channelId !== filterChannel) return false;
    if (filterAssignee !== 'all' && entry.assigneeId !== filterAssignee) return false;
    return true;
  });

  // Navigation handlers
  const handlePrev = () => {
    const d = parseBogotaDate(navDateStr);
    if (calendarMode === 'ano') {
      d.setUTCFullYear(d.getUTCFullYear() - 1);
    } else {
      d.setUTCMonth(d.getUTCMonth() - 1);
    }
    setNavDateStr(getBogotaDateString(d));
  };

  const handleNext = () => {
    const d = parseBogotaDate(navDateStr);
    if (calendarMode === 'ano') {
      d.setUTCFullYear(d.getUTCFullYear() + 1);
    } else {
      d.setUTCMonth(d.getUTCMonth() + 1);
    }
    setNavDateStr(getBogotaDateString(d));
  };

  const handleToday = () => {
    setNavDateStr(todayStr);
    setSelectedDateStr(null);
  };

  // Month Grid Calculation
  const firstDayOfMonth = new Date(Date.UTC(currentYear, currentMonth, 1));
  const daysInMonth = new Date(Date.UTC(currentYear, currentMonth + 1, 0)).getUTCDate();
  
  // Day of week: 0 is Sun, 1 is Mon. We want Monday as day 0 of the grid.
  const rawFirstDayOfWeek = firstDayOfMonth.getUTCDay();
  const startOffset = rawFirstDayOfWeek === 0 ? 6 : rawFirstDayOfWeek - 1;

  const monthName = new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota',
    month: 'long',
    year: 'numeric',
  }).format(selectedDate);

  const monthNameCapitalized = monthName.charAt(0).toUpperCase() + monthName.slice(1);

  // Group entries & confirmed web appointments for active month / selected day
  const currentMonthPrefix = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`;
  const currentMonthAppointments = useMemo(
    () => confirmedWebAppointments.filter((a) => a.dateStr.startsWith(currentMonthPrefix)),
    [confirmedWebAppointments, currentMonthPrefix]
  );

  const selectedDayEntries = selectedDateStr
    ? filteredEntries.filter((e) => e.dateStr === selectedDateStr)
    : [];
  const selectedDayAppointments = selectedDateStr
    ? confirmedWebAppointments.filter((a) => a.dateStr === selectedDateStr)
    : [];

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Top Header: Title, View Switcher & Navigation */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-2 border-b border-black/5">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-2xl font-bold tracking-tight text-black">
              Calendario Editorial
            </h2>
            <button
              type="button"
              onClick={() => setActiveTab('analytics')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FFC876] text-[#131314] border border-[#EAB25E]/80 shadow-2xs hover:brightness-95 transition-all cursor-pointer"
              title="Citas confirmadas desde soulmar.org sincronizadas en tiempo real · Clic para abrir Analytics"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full bg-[#131314] ${
                  webStreamConnected ? 'animate-pulse' : 'opacity-60'
                }`}
              />
              <span>
                {currentMonthAppointments.length}{' '}
                {currentMonthAppointments.length === 1 ? 'cita web' : 'citas web'}
              </span>
            </button>
          </div>
          <p className="text-xs text-neutral-500 mt-0.5">
            Programación editorial y citas confirmadas de pacientes desde soulmar.org en tiempo real
          </p>
        </div>

        {/* View Switcher: Mes | Agenda | Año */}
        <div className="flex items-center gap-2">
          <div className="p-1 rounded-xl bg-neutral-100 dark:bg-white/[0.06] border border-black/[0.04] dark:border-white/[0.08] flex items-center gap-1">
            {(['mes', 'agenda', 'ano'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setCalendarMode(mode)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer ${
                  calendarMode === mode
                    ? 'bg-white text-black dark:bg-[#252530] dark:text-white shadow-xs'
                    : 'text-neutral-500 hover:text-black dark:text-neutral-400 dark:hover:text-white'
                }`}
              >
                {mode === 'mes' ? 'Mes' : mode === 'agenda' ? 'Agenda' : 'Año'}
              </button>
            ))}
          </div>

          <button
            onClick={handleToday}
            className="btn-secondary text-xs py-2 px-3.5 cursor-pointer dark:bg-[#1e1e24] dark:text-white dark:border-white/10 dark:hover:bg-[#282832]"
          >
            Hoy
          </button>

          <button
            onClick={() => openCreateEventModal(selectedDateStr || navDateStr)}
            className="btn-primary text-xs py-2 px-3.5 cursor-pointer flex items-center gap-1.5 shadow-2xs active:scale-95 transition-all"
            title="Programar nueva entrega en calendario"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Programar entrega</span>
          </button>
        </div>
      </div>

      {/* 5 Social Media Performance Cards */}
      <SocialChannelCards />

      {/* Date Navigation & Filters Bar */}
      <div className="card-perla bg-white dark:bg-[#16161b] p-3 sm:p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 relative z-30">
        {/* Navigation Arrows & Current Month Display */}
        <div className="flex items-center gap-3">
          <button
            onClick={handlePrev}
            className="w-8 h-8 rounded-full bg-white dark:bg-[#1e1e24] hover:bg-neutral-100 dark:hover:bg-[#282832] border border-neutral-200 dark:border-white/10 flex items-center justify-center text-black dark:text-white cursor-pointer shadow-2xs transition-colors"
            title="Anterior"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <span className="font-bold text-base text-black dark:text-white min-w-[160px] text-center font-heading tracking-tight">
            {calendarMode === 'ano' ? currentYear : monthNameCapitalized}
          </span>

          <button
            onClick={handleNext}
            className="w-8 h-8 rounded-full bg-white dark:bg-[#1e1e24] hover:bg-neutral-100 dark:hover:bg-[#282832] border border-neutral-200 dark:border-white/10 flex items-center justify-center text-black dark:text-white cursor-pointer shadow-2xs transition-colors"
            title="Siguiente"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Apple Premium UX/UI Filter Bar */}
        <div ref={filterBarRef} className="flex flex-wrap items-center gap-2">
          {/* 1. Etapa (Stage) Filter */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenPopover(openPopover === 'stage' ? null : 'stage')}
              className={`group inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-all duration-200 select-none active:scale-95 ${
                filterStage !== 'all'
                  ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-semibold shadow-xs'
                  : 'bg-neutral-100/90 dark:bg-white/[0.06] hover:bg-neutral-200/80 dark:hover:bg-white/[0.1] text-neutral-800 dark:text-neutral-200 border border-neutral-200/80 dark:border-white/10'
              }`}
            >
              {activeStageConfig ? (
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0 shadow-2xs"
                  style={{ backgroundColor: activeStageConfig.color }}
                />
              ) : (
                <Layers className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400" />
              )}
              <span className="truncate max-w-[130px]">
                {activeStageConfig ? activeStageConfig.name : 'Todas las etapas'}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 opacity-60 transition-transform duration-200 ${
                  openPopover === 'stage' ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openPopover === 'stage' && (
              <div className="absolute right-0 sm:left-0 sm:right-auto top-full mt-2 z-50 w-60 rounded-2xl p-1.5 bg-white/95 dark:bg-[#181822]/95 backdrop-blur-2xl border border-black/[0.08] dark:border-white/[0.12] shadow-2xl animate-in fade-in-0 zoom-in-95 duration-150">
                <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                  Etapa de Entrega
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFilterStage('all');
                    setOpenPopover(null);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer text-left ${
                    filterStage === 'all'
                      ? 'bg-neutral-100/90 dark:bg-white/[0.1] text-neutral-900 dark:text-white font-semibold'
                      : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100/60 dark:hover:bg-white/[0.06]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-5 h-5 rounded-lg bg-neutral-100 dark:bg-white/10 flex items-center justify-center text-neutral-600 dark:text-neutral-300">
                      <Layers className="w-3.5 h-3.5" />
                    </div>
                    <span>Todas las etapas</span>
                  </div>
                  {filterStage === 'all' && (
                    <Check className="w-4 h-4 text-neutral-900 dark:text-white shrink-0 stroke-[2.5]" />
                  )}
                </button>

                <div className="my-1 border-t border-black/[0.04] dark:border-white/[0.06]" />

                {(Object.keys(STAGES) as StageId[]).map((stId) => {
                  const cfg = STAGES[stId];
                  const isSelected = filterStage === stId;
                  return (
                    <button
                      key={stId}
                      type="button"
                      onClick={() => {
                        setFilterStage(stId);
                        setOpenPopover(null);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer text-left ${
                        isSelected
                          ? 'bg-neutral-100/90 dark:bg-white/[0.1] text-neutral-900 dark:text-white font-semibold'
                          : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100/60 dark:hover:bg-white/[0.06]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0 shadow-2xs"
                          style={{ backgroundColor: cfg.color }}
                        />
                        <span className="truncate">{cfg.name}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-black/5 dark:bg-white/10 text-neutral-500 dark:text-neutral-400 font-mono">
                          {cfg.progressPercent}%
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

          {/* 2. Canal (Channel) Filter */}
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
                  {renderChannelIcon(activeChannel.id, 'w-3.5 h-3.5')}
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
                          {renderChannelIcon(ch.id, 'w-3 h-3 text-white')}
                        </div>
                        <span className="truncate">{ch.name}</span>
                      </div>
                      {isSelected && (
                        <Check className="w-4 h-4 text-neutral-900 dark:text-white shrink-0 stroke-[2.5]" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 3. Responsable (Assignee) Filter */}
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
                      {isSelected && (
                        <Check className="w-4 h-4 text-neutral-900 dark:text-white shrink-0 stroke-[2.5]" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 4. Restablecer / Limpiar Filtros Pill */}
          {activeFiltersCount > 0 && (
            <button
              type="button"
              onClick={() => {
                clearFilters();
                setOpenPopover(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-200/70 dark:border-rose-800/40 transition-all duration-150 active:scale-95 cursor-pointer shadow-2xs"
              title="Restablecer filtros"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Limpiar</span>
              <span className="w-4 h-4 rounded-full bg-rose-200/80 dark:bg-rose-800/80 text-rose-800 dark:text-rose-100 text-[10px] flex items-center justify-center font-bold">
                {activeFiltersCount}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* VIEW 1: MES (MONTH GRID) */}
      {calendarMode === 'mes' && (
        <div className="card-perla bg-white p-5">
          {/* Day of Week Headers */}
          <div className="grid grid-cols-7 gap-2 mb-2 text-center text-xs font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
            {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          {/* Grid Cells */}
          <div className="grid grid-cols-7 gap-2">
            {/* Empty slots before first day */}
            {Array.from({ length: startOffset }).map((_, idx) => (
              <div
                key={`empty-${idx}`}
                className="h-24 sm:h-28 rounded-2xl border border-dashed border-black/[0.04] dark:border-white/[0.04] bg-black/[0.01] dark:bg-white/[0.01] opacity-40"
              />
            ))}

            {/* Days of current month */}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const dayNum = idx + 1;
              const cellDateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
              const isToday = cellDateStr === todayStr;
              const isSelected = cellDateStr === selectedDateStr;

              // Entries & confirmed web appointments for this cell
              const dayEntries = filteredEntries.filter((e) => e.dateStr === cellDateStr);
              const dayAppointments = confirmedWebAppointments.filter((a) => a.dateStr === cellDateStr);
              const totalDayItems = dayEntries.length + dayAppointments.length;

              // Prioritize showing at least 1 confirmed web appointment (Soulmar Yellow) + 1 editorial entry when both exist
              const visibleAppointments =
                dayEntries.length > 0 ? dayAppointments.slice(0, 1) : dayAppointments.slice(0, 2);
              const remainingSlots = Math.max(0, 2 - visibleAppointments.length);
              const visibleEntries = dayEntries.slice(0, remainingSlots);
              const hiddenCount = Math.max(
                0,
                totalDayItems - (visibleAppointments.length + visibleEntries.length)
              );

              return (
                <div
                  key={cellDateStr}
                  onClick={() => setSelectedDateStr((prev) => (prev === cellDateStr ? null : cellDateStr))}
                  className={`h-24 sm:h-28 p-2 rounded-2xl transition-all cursor-pointer flex flex-col justify-between overflow-hidden relative group ${
                    isSelected
                      ? 'bg-white dark:bg-[#202028] border-2 border-neutral-900/80 dark:border-white/80 shadow-xs'
                      : dayAppointments.length > 0
                      ? 'bg-[#FFC876]/[0.14] hover:bg-[#FFC876]/[0.22] dark:bg-[#FFC876]/[0.10] dark:hover:bg-[#FFC876]/[0.16] border border-[#FFC876]/60 dark:border-[#FFC876]/45 shadow-[0_1px_3px_rgba(255,200,118,0.12)]'
                      : 'bg-[#F8F9FA] hover:bg-white dark:bg-[#1c1c24] dark:hover:bg-[#22222c] border border-black/[0.07] dark:border-white/[0.08] hover:border-black/25 dark:hover:border-white/25 shadow-[0_1px_3px_rgba(0,0,0,0.02)]'
                  }`}
                >
                  {/* Day header */}
                  <div className="flex items-center justify-between text-xs">
                    <span
                      className={`font-mono font-bold w-6 h-6 rounded-full flex items-center justify-center transition-all ${
                        isToday
                          ? 'bg-black text-white dark:bg-white dark:text-black shadow-2xs'
                          : isSelected
                          ? 'bg-black/15 text-black dark:bg-white/25 dark:text-white font-bold'
                          : 'text-neutral-700 dark:text-neutral-300'
                      }`}
                    >
                      {dayNum}
                    </span>
                    <div className="flex items-center gap-1">
                      {dayAppointments.length > 0 && (
                        <span
                          className="w-2 h-2 rounded-full bg-[#FFC876] ring-2 ring-[#FFC876]/30"
                          title={`${dayAppointments.length} cita${dayAppointments.length === 1 ? '' : 's'} web confirmada${dayAppointments.length === 1 ? '' : 's'}`}
                        />
                      )}
                      {totalDayItems > 0 && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.1] text-neutral-600 dark:text-neutral-300">
                          {totalDayItems}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Badges for confirmed web appointments (Amarillo Soulmar #FFC876) & editorial entries */}
                  <div className="overflow-y-auto space-y-1 my-1">
                    {visibleAppointments.map((appt) => (
                      <div
                        key={appt.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedDateStr(cellDateStr);
                        }}
                        className="px-1.5 py-0.5 rounded text-[10px] truncate font-semibold flex items-center gap-1 cursor-pointer transition-transform hover:scale-102 bg-[#FFC876] text-[#131314] border border-[#EAB25E]/80 shadow-2xs"
                        title={`Cita web confirmada · ${appt.patientName} · ${appt.time} · ${appt.reason}`}
                      >
                        <span className="uppercase text-[8.5px] font-extrabold font-mono shrink-0">
                          CITA
                        </span>
                        <span className="truncate">
                          {appt.time ? `${appt.time} · ` : ''}
                          {appt.patientName}
                        </span>
                      </div>
                    ))}
                    {visibleEntries.map((item, entryIdx) => (
                      <div
                        key={`${item.fichaId}-${item.channelId}-${entryIdx}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          openFicha(item.fichaId);
                        }}
                        className={`px-1.5 py-0.5 rounded text-[10px] truncate font-medium flex items-center gap-1 cursor-pointer transition-transform hover:scale-102 ${
                          item.isPublished
                            ? 'bg-purple-100 text-purple-900 border border-purple-200 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800/40 font-semibold'
                            : 'bg-blue-50 text-blue-900 border border-blue-100 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800/40'
                        }`}
                        title={`${item.title} (${item.channelId.toUpperCase()})`}
                      >
                        <span className="uppercase text-[9px] font-bold font-mono">
                          {item.channelId.slice(0, 2)}
                        </span>
                        <span className="truncate">{item.title}</span>
                      </div>
                    ))}
                    {hiddenCount > 0 && (
                      <span className="text-[10px] text-neutral-500 dark:text-neutral-400 block text-right font-semibold">
                        +{hiddenCount} más
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Selected Day Expanded Drawer / Details */}
          <div className="mt-6 pt-5 border-t border-black/5 dark:border-white/5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h4 className="text-xs font-bold uppercase tracking-wider text-black dark:text-white">
                  {selectedDateStr ? (
                    <>
                      Detalle del {formatLongDate(selectedDateStr)} (
                      {selectedDayEntries.length + selectedDayAppointments.length}{' '}
                      {selectedDayEntries.length + selectedDayAppointments.length === 1
                        ? 'evento'
                        : 'eventos'}
                      )
                    </>
                  ) : (
                    <>
                      Actividad de {monthNameCapitalized} ({filteredEntries.length} editoriales ·{' '}
                      {currentMonthAppointments.length}{' '}
                      {currentMonthAppointments.length === 1 ? 'cita web' : 'citas web'})
                    </>
                  )}
                </h4>
                {selectedDateStr && (
                  <button
                    type="button"
                    onClick={() => openCreateEventModal(selectedDateStr)}
                    className="px-2.5 py-1 rounded-full bg-black dark:bg-white text-white dark:text-black text-[11px] font-semibold flex items-center gap-1 cursor-pointer hover:opacity-90 active:scale-95 transition-all shadow-2xs"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Programar entrega aquí</span>
                  </button>
                )}
              </div>
              {selectedDateStr && (
                <button
                  type="button"
                  onClick={() => setSelectedDateStr(null)}
                  className="text-[11px] text-neutral-400 hover:text-black dark:hover:text-white transition-colors cursor-pointer flex items-center gap-1 self-start sm:self-auto"
                >
                  <X className="w-3 h-3" />
                  <span>Deseleccionar día</span>
                </button>
              )}
            </div>

            {(() => {
              const drawerAppointments = selectedDateStr
                ? selectedDayAppointments
                : currentMonthAppointments;
              const drawerEntries = selectedDateStr
                ? selectedDayEntries
                : filteredEntries.slice(0, 6);

              if (drawerAppointments.length === 0 && drawerEntries.length === 0) {
                return (
                  <p className="text-xs text-neutral-400 italic">
                    {selectedDateStr
                      ? 'No hay publicaciones ni citas web confirmadas en esta fecha.'
                      : 'No hay entregas ni citas web confirmadas para este mes.'}
                  </p>
                );
              }

              return (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Citas Web Confirmadas (Amarillo Soulmar #FFC876) */}
                  {drawerAppointments.map((appt) => (
                    <div
                      key={appt.id}
                      onClick={() => setActiveTab('analytics')}
                      className="p-3.5 rounded-xl bg-[#FFC876]/20 dark:bg-[#FFC876]/12 border border-[#FFC876]/80 dark:border-[#FFC876]/45 flex items-start justify-between gap-3 hover:border-[#E5A94E] dark:hover:border-[#FFC876] transition-colors cursor-pointer group shadow-2xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className="text-[10px] font-mono font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#FFC876] text-[#131314]">
                            CITA WEB
                          </span>
                          <span className="text-[10px] font-semibold text-[#131314] dark:text-[#FFC876] bg-[#FFC876]/30 dark:bg-[#FFC876]/20 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {appt.time || 'Confirmada'}
                          </span>
                          {!selectedDateStr && (
                            <span className="text-[10px] font-medium text-neutral-500 dark:text-neutral-400">
                              {formatShortDate(appt.dateStr)}
                            </span>
                          )}
                        </div>
                        <h5 className="font-bold text-xs text-[#131314] dark:text-white group-hover:underline truncate">
                          {appt.patientName} · {appt.reason}
                        </h5>
                        <span className="text-[10px] text-neutral-500 dark:text-neutral-400 mt-1 block">
                          Agendada desde soulmar.org · Confirmada
                        </span>
                      </div>

                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider shrink-0 bg-[#FFC876] text-[#131314]">
                        Confirmada
                      </span>
                    </div>
                  ))}

                  {/* Entregas Editoriales */}
                  {drawerEntries.map((item, idx) => (
                    <div
                      key={`${item.fichaId}-${item.channelId}-${idx}`}
                      onClick={() => openFicha(item.fichaId)}
                      className="p-3.5 rounded-xl bg-white dark:bg-[#1e1e24] border border-neutral-200 dark:border-white/[0.08] flex items-start justify-between gap-3 hover:border-black dark:hover:border-white/30 transition-colors cursor-pointer group shadow-2xs"
                    >
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-800">
                            {item.channelId}
                          </span>
                          {item.isPublished ? (
                            <span className="text-[10px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full">
                              Publicado
                            </span>
                          ) : (
                            <span className="text-[10px] font-medium text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {item.time || 'Programado'}
                            </span>
                          )}
                        </div>
                        <h5 className="font-semibold text-xs text-black group-hover:underline">
                          {item.title}
                        </h5>
                        <span className="text-[10px] text-neutral-400 mt-1 block">
                          Ficha #{item.fichaId}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider shrink-0"
                          style={{
                            backgroundColor: STAGES[item.stage].badgeBg,
                            color: STAGES[item.stage].textColor,
                          }}
                        >
                          {STAGES[item.stage].name}
                        </span>
                        {!item.isPublished && (!currentUser || item.assigneeId === currentUser.id) && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              requestConfirm({
                                title: '¿Retirar del calendario?',
                                itemName: item.title,
                                description: 'Se eliminará esta fecha programada del calendario y la agenda.',
                                confirmLabel: 'Retirar',
                                onConfirm: () => removeChannelSchedule(item.fichaId, item.channelId),
                              });
                            }}
                            className="w-7 h-7 rounded-lg bg-black/[0.03] dark:bg-white/[0.05] hover:bg-rose-50 dark:hover:bg-rose-950/40 text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 flex items-center justify-center transition-all cursor-pointer opacity-70 group-hover:opacity-100"
                            title="Retirar entrega del calendario"
                            aria-label={`Retirar entrega de ${item.title}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* VIEW 2: AGENDA (CHRONOLOGICAL LIST) */}
      {calendarMode === 'agenda' && (
        <div className="card-perla bg-white p-5 space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
            Agenda Cronológica (Editorial + Citas Web)
          </h3>

          {filteredEntries.length === 0 && confirmedWebAppointments.length === 0 ? (
            <div className="py-12 text-center text-xs text-neutral-400">
              No hay publicaciones ni citas confirmadas registradas en la agenda.
            </div>
          ) : (
            <div className="divide-y divide-black/5">
              {[
                ...confirmedWebAppointments.map((appt) => ({
                  kind: 'appointment' as const,
                  dateStr: appt.dateStr,
                  appt,
                })),
                ...filteredEntries.map((item, idx) => ({
                  kind: 'editorial' as const,
                  dateStr: item.dateStr,
                  item,
                  idx,
                })),
              ]
                .sort((a, b) => a.dateStr.localeCompare(b.dateStr))
                .map((row) =>
                  row.kind === 'appointment' ? (
                    <div
                      key={row.appt.id}
                      onClick={() => setActiveTab('analytics')}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FFC876]/15 px-3 rounded-xl cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-4">
                        <div className="text-center min-w-[70px] shrink-0">
                          <span className="text-xs font-bold text-black block">
                            {formatShortDate(row.appt.dateStr)}
                          </span>
                          <span className="text-[10px] text-neutral-500">
                            {getDayName(row.appt.dateStr)}
                          </span>
                        </div>

                        <div>
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#FFC876] text-[#131314]">
                              CITA WEB
                            </span>
                            <span className="text-[10px] font-semibold text-[#131314] dark:text-[#FFC876] bg-[#FFC876]/25 px-2 py-0.5 rounded-full">
                              {row.appt.time ? `Hora: ${row.appt.time}` : 'Confirmada'}
                            </span>
                          </div>
                          <h4 className="text-xs font-semibold text-black hover:underline">
                            {row.appt.patientName} · {row.appt.reason}
                          </h4>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 sm:self-center">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#FFC876] text-[#131314]">
                          Confirmada · Web
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div
                      key={`${row.item.fichaId}-${row.item.channelId}-${row.idx}`}
                      onClick={() => openFicha(row.item.fichaId)}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-black/[0.02] px-3 rounded-xl cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-4">
                        <div className="text-center min-w-[70px] shrink-0">
                          <span className="text-xs font-bold text-black block">
                            {formatShortDate(row.item.dateStr)}
                          </span>
                          <span className="text-[10px] text-neutral-500">
                            {getDayName(row.item.dateStr)}
                          </span>
                        </div>

                        <div>
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-neutral-100 text-black">
                              {row.item.channelId}
                            </span>
                            {row.item.isPublished ? (
                              <span className="text-[10px] font-semibold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full">
                                Publicado
                              </span>
                            ) : (
                              <span className="text-[10px] text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full">
                                {row.item.time ? `Hora: ${row.item.time}` : 'Programado'}
                              </span>
                            )}
                          </div>
                          <h4 className="text-xs font-semibold text-black hover:underline">
                            {row.item.title}
                          </h4>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 sm:self-center">
                        <span
                          className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider"
                          style={{
                            backgroundColor: STAGES[row.item.stage].badgeBg,
                            color: STAGES[row.item.stage].textColor,
                          }}
                        >
                          {STAGES[row.item.stage].name}
                        </span>
                      </div>
                    </div>
                  )
                )}
            </div>
          )}
        </div>
      )}

      {/* VIEW 3: AÑO (YEAR 12 MONTHS MINI MATRIX) */}
      {calendarMode === 'ano' && (
        <div className="card-perla bg-white p-6 space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              Vista Anual · {currentYear}
            </h3>
            <span className="text-xs text-neutral-400">Selecciona un mes o día para inspeccionar</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {Array.from({ length: 12 }).map((_, mIdx) => {
              const monthDate = new Date(Date.UTC(currentYear, mIdx, 1));
              const mName = new Intl.DateTimeFormat('es-CO', {
                timeZone: 'America/Bogota',
                month: 'long',
              }).format(monthDate);
              const mNameCap = mName.charAt(0).toUpperCase() + mName.slice(1);

              const monthEntries = filteredEntries.filter((e) => {
                const eDate = parseBogotaDate(e.dateStr);
                return eDate.getUTCFullYear() === currentYear && eDate.getUTCMonth() === mIdx;
              });
              const monthAppts = confirmedWebAppointments.filter((a) => {
                const aDate = parseBogotaDate(a.dateStr);
                return aDate.getUTCFullYear() === currentYear && aDate.getUTCMonth() === mIdx;
              });

              return (
                <div
                  key={mIdx}
                  onClick={() => {
                    const newDateStr = `${currentYear}-${String(mIdx + 1).padStart(2, '0')}-01`;
                    setNavDateStr(newDateStr);
                    setSelectedDateStr(null);
                    setCalendarMode('mes');
                  }}
                  className="p-4 rounded-2xl bg-[#F8F9FA] hover:bg-white dark:bg-[#1c1c24] dark:hover:bg-[#22222c] border border-black/[0.07] dark:border-white/[0.08] hover:border-black/30 dark:hover:border-white/30 transition-all cursor-pointer shadow-[0_1px_2px_rgba(0,0,0,0.02)] group flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between gap-1.5 pb-2 border-b border-black/5">
                    <span className="font-bold text-xs text-black group-hover:underline">
                      {mNameCap}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      {monthAppts.length > 0 && (
                        <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded-full bg-[#FFC876] text-[#131314]">
                          {monthAppts.length} {monthAppts.length === 1 ? 'cita' : 'citas'}
                        </span>
                      )}
                      <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-700">
                        {monthEntries.length} piezas
                      </span>
                    </div>
                  </div>

                  <div className="py-3 space-y-1 max-h-24 overflow-hidden">
                    {monthAppts.slice(0, 2).map((a) => (
                      <div
                        key={a.id}
                        className="text-[11px] font-semibold text-[#131314] dark:text-[#FFC876] truncate flex items-center gap-1.5"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-[#FFC876] shrink-0" />
                        <span className="truncate">
                          {formatShortDate(a.dateStr)} · {a.patientName}
                        </span>
                      </div>
                    ))}
                    {monthEntries.slice(0, Math.max(1, 3 - Math.min(2, monthAppts.length))).map((e, idx) => (
                      <div key={idx} className="text-[11px] text-neutral-600 truncate">
                        • {e.title}
                      </div>
                    ))}
                    {monthEntries.length === 0 && monthAppts.length === 0 && (
                      <span className="text-[11px] text-neutral-400 italic">Sin actividad</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
