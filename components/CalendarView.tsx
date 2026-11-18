'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { STAGES, INITIAL_CHANNELS } from '@/lib/constants';
import { StageId } from '@/types/soulmar';
import { SocialChannelCards } from './SocialChannelCards';
import { ScheduleDeliveryModal } from './ScheduleDeliveryModal';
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

function MiniInstagramIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
    </svg>
  );
}

function MiniTikTokIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 3 15.68 6.34 6.34 0 0 0 9.35 22a6.33 6.33 0 0 0 6.32-6.32V8.71a8.42 8.42 0 0 0 4.92 1.57v-3.42a4.86 4.86 0 0 1-1-.17z"/>
    </svg>
  );
}

function MiniYouTubeIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814z"/>
      <polygon points="9.545,15.568 9.545,8.432 15.818,12" fill="#ffffff" />
    </svg>
  );
}

function MiniFacebookIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
    </svg>
  );
}

function MiniLinkedInIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/>
    </svg>
  );
}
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

export function CalendarView() {
  const {
    fichas,
    profiles,
    openFicha,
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
  } = useSoulmar();

  // Calendar Mode: 'mes' | 'agenda' | 'ano'
  const [calendarMode, setCalendarMode] = useState<'mes' | 'agenda' | 'ano'>('mes');

  // Currently focused navigation month (defaults to today in America/Bogota)
  const todayStr = getBogotaDateString();
  const [navDateStr, setNavDateStr] = useState<string>(todayStr);
  // Selected day to filter details below (null = all month entries, toggleable on click)
  const [selectedDateStr, setSelectedDateStr] = useState<string | null>(null);

  // Quick schedule modal state
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);

  // Auto-focus calendar when directed from Tablero's Agenda Editorial
  useEffect(() => {
    if (calendarFocusedDate) {
      setNavDateStr(calendarFocusedDate);
      setSelectedDateStr(calendarFocusedDate);
      setCalendarFocusedDate(null);
    }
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

  const renderChannelIcon = (id: string, className = 'w-4 h-4') => {
    switch (id) {
      case 'instagram':
        return <MiniInstagramIcon className={className} />;
      case 'tiktok':
        return <MiniTikTokIcon className={className} />;
      case 'youtube':
        return <MiniYouTubeIcon className={className} />;
      case 'facebook':
        return <MiniFacebookIcon className={className} />;
      case 'linkedin':
        return <MiniLinkedInIcon className={className} />;
      case 'web':
        return <Globe className={className} />;
      default:
        return <Share2 className={className} />;
    }
  };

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

  // Group entries for the selected day (if a day is selected)
  const selectedDayEntries = selectedDateStr
    ? filteredEntries.filter((e) => e.dateStr === selectedDateStr)
    : [];

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Top Header: Title, View Switcher & Navigation */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-2 border-b border-black/5">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-black">
            Calendario Editorial
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            Programación y publicaciones reales en tiempo operativo (America/Bogota)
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
            onClick={() => setIsScheduleModalOpen(true)}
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
              <span className="truncate max-w-[130px]">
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
              onClick={clearFilters}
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

              // Entries for this cell
              const dayEntries = filteredEntries.filter((e) => e.dateStr === cellDateStr);

              return (
                <div
                  key={cellDateStr}
                  onClick={() => setSelectedDateStr((prev) => (prev === cellDateStr ? null : cellDateStr))}
                  className={`h-24 sm:h-28 p-2 rounded-2xl transition-all cursor-pointer flex flex-col justify-between overflow-hidden relative group ${
                    isSelected
                      ? 'bg-white dark:bg-[#202028] border-2 border-neutral-900/80 dark:border-white/80 shadow-xs'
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
                    {dayEntries.length > 0 && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.1] text-neutral-600 dark:text-neutral-300">
                        {dayEntries.length}
                      </span>
                    )}
                  </div>

                  {/* Badges for entries in this day */}
                  <div className="overflow-y-auto space-y-1 my-1">
                    {dayEntries.slice(0, 2).map((item, entryIdx) => (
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
                    {dayEntries.length > 2 && (
                      <span className="text-[10px] text-neutral-400 dark:text-neutral-500 block text-right font-semibold">
                        +{dayEntries.length - 2} más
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
                    <>Detalle del {formatLongDate(selectedDateStr)} ({selectedDayEntries.length} entrega{selectedDayEntries.length === 1 ? '' : 's'})</>
                  ) : (
                    <>Próximas entregas de {monthNameCapitalized} ({filteredEntries.length} en total)</>
                  )}
                </h4>
                {selectedDateStr && (
                  <button
                    type="button"
                    onClick={() => setIsScheduleModalOpen(true)}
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

            {(selectedDateStr ? selectedDayEntries : filteredEntries).length === 0 ? (
              <p className="text-xs text-neutral-400 italic">
                {selectedDateStr
                  ? 'No hay publicaciones programadas ni realizadas en esta fecha.'
                  : 'No hay entregas para este mes.'}
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(selectedDateStr ? selectedDayEntries : filteredEntries.slice(0, 6)).map((item, idx) => (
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
                      {!item.isPublished && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeChannelSchedule(item.fichaId, item.channelId);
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
            )}
          </div>
        </div>
      )}

      {/* VIEW 2: AGENDA (CHRONOLOGICAL LIST) */}
      {calendarMode === 'agenda' && (
        <div className="card-perla bg-white p-5 space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
            Agenda Cronológica
          </h3>

          {filteredEntries.length === 0 ? (
            <div className="py-12 text-center text-xs text-neutral-400">
              No hay publicaciones registradas en la agenda.
            </div>
          ) : (
            <div className="divide-y divide-black/5">
              {filteredEntries
                .sort((a, b) => a.dateStr.localeCompare(b.dateStr))
                .map((item, idx) => (
                  <div
                    key={`${item.fichaId}-${item.channelId}-${idx}`}
                    onClick={() => openFicha(item.fichaId)}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-black/[0.02] px-3 rounded-xl cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      <div className="text-center min-w-[70px] shrink-0">
                        <span className="text-xs font-bold text-black block">
                          {formatShortDate(item.dateStr)}
                        </span>
                        <span className="text-[10px] text-neutral-500">
                          {getDayName(item.dateStr)}
                        </span>
                      </div>

                      <div>
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-neutral-100 text-black">
                            {item.channelId}
                          </span>
                          {item.isPublished ? (
                            <span className="text-[10px] font-semibold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full">
                              Publicado
                            </span>
                          ) : (
                            <span className="text-[10px] text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full">
                              {item.time ? `Hora: ${item.time}` : 'Programado'}
                            </span>
                          )}
                        </div>
                        <h4 className="text-xs font-semibold text-black hover:underline">
                          {item.title}
                        </h4>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 sm:self-center">
                      <span
                        className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider"
                        style={{
                          backgroundColor: STAGES[item.stage].badgeBg,
                          color: STAGES[item.stage].textColor,
                        }}
                      >
                        {STAGES[item.stage].name}
                      </span>
                    </div>
                  </div>
                ))}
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
                  <div className="flex items-center justify-between pb-2 border-b border-black/5">
                    <span className="font-bold text-xs text-black group-hover:underline">
                      {mNameCap}
                    </span>
                    <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-700">
                      {monthEntries.length} piezas
                    </span>
                  </div>

                  <div className="py-3 space-y-1 max-h-24 overflow-hidden">
                    {monthEntries.slice(0, 3).map((e, idx) => (
                      <div key={idx} className="text-[11px] text-neutral-600 truncate">
                        • {e.title}
                      </div>
                    ))}
                    {monthEntries.length > 3 && (
                      <span className="text-[10px] text-neutral-400 italic">
                        +{monthEntries.length - 3} más
                      </span>
                    )}
                    {monthEntries.length === 0 && (
                      <span className="text-[11px] text-neutral-400 italic">Sin publicaciones</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      {/* Apple Design Premium Quick Schedule Modal */}
      <ScheduleDeliveryModal
        isOpen={isScheduleModalOpen}
        onClose={() => setIsScheduleModalOpen(false)}
        defaultDate={selectedDateStr || navDateStr}
      />
    </div>
  );
}
