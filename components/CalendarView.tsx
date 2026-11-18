'use client';

import React, { useState } from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { STAGES, INITIAL_CHANNELS } from '@/lib/constants';
import { StageId } from '@/types/soulmar';
import { SocialChannelCards } from './SocialChannelCards';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Clock,
  CheckCircle2,
  Filter,
  X,
  Layers,
} from 'lucide-react';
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
  } = useSoulmar();

  // Calendar Mode: 'mes' | 'agenda' | 'ano'
  const [calendarMode, setCalendarMode] = useState<'mes' | 'agenda' | 'ano'>('mes');

  // Currently focused navigation month (defaults to today in America/Bogota)
  const todayStr = getBogotaDateString();
  const [navDateStr, setNavDateStr] = useState<string>(todayStr);
  // Selected day to filter details below (null = all month entries, toggleable on click)
  const [selectedDateStr, setSelectedDateStr] = useState<string | null>(null);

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
          <div className="p-1 rounded-xl bg-neutral-100 flex items-center gap-1">
            {(['mes', 'agenda', 'ano'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setCalendarMode(mode)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                  calendarMode === mode
                    ? 'bg-white text-black shadow-xs'
                    : 'text-neutral-500 hover:text-black'
                }`}
              >
                {mode === 'mes' ? 'Mes' : mode === 'agenda' ? 'Agenda' : 'Año'}
              </button>
            ))}
          </div>

          <button
            onClick={handleToday}
            className="btn-secondary text-xs py-2 px-3.5 cursor-pointer"
          >
            Hoy
          </button>
        </div>
      </div>

      {/* 5 Social Media Performance Cards */}
      <SocialChannelCards />

      {/* Date Navigation & Filters Bar */}
      <div className="card-perla bg-white p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Navigation Arrows & Current Month Display */}
        <div className="flex items-center gap-3">
          <button
            onClick={handlePrev}
            className="w-8 h-8 rounded-full bg-white hover:bg-neutral-100 border border-neutral-200 flex items-center justify-center text-black cursor-pointer shadow-2xs"
            title="Anterior"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <span className="font-bold text-base text-black min-w-[160px] text-center">
            {calendarMode === 'ano' ? currentYear : monthNameCapitalized}
          </span>

          <button
            onClick={handleNext}
            className="w-8 h-8 rounded-full bg-white hover:bg-neutral-100 border border-neutral-200 flex items-center justify-center text-black cursor-pointer shadow-2xs"
            title="Siguiente"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filterStage}
            onChange={(e) => setFilterStage(e.target.value as any)}
            className="px-3 py-1.5 rounded-xl bg-white border border-neutral-200 text-xs font-medium text-black cursor-pointer"
          >
            <option value="all">Todas las etapas</option>
            {Object.keys(STAGES).map((stId) => (
              <option key={stId} value={stId}>
                {STAGES[stId as StageId].name}
              </option>
            ))}
          </select>

          <select
            value={filterChannel}
            onChange={(e) => setFilterChannel(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-white border border-neutral-200 text-xs font-medium text-black cursor-pointer"
          >
            <option value="all">Todos los canales</option>
            {INITIAL_CHANNELS.map((ch) => (
              <option key={ch.id} value={ch.id}>
                {ch.name}
              </option>
            ))}
          </select>

          <select
            value={filterAssignee}
            onChange={(e) => setFilterAssignee(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-white border border-neutral-200 text-xs font-medium text-black cursor-pointer"
          >
            <option value="all">Todos los responsables</option>
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          {(filterStage !== 'all' || filterChannel !== 'all' || filterAssignee !== 'all') && (
            <button
              onClick={clearFilters}
              className="p-1.5 rounded-xl bg-neutral-200 hover:bg-neutral-300 text-black cursor-pointer"
              title="Limpiar filtros"
            >
              <X className="w-4 h-4" />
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
              const cellDate = new Date(Date.UTC(currentYear, currentMonth, dayNum));
              const cellDateStr = getBogotaDateString(cellDate);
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
            <div className="flex items-center justify-between mb-3">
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
                  onClick={() => setSelectedDateStr(null)}
                  className="text-[11px] text-neutral-400 hover:text-black dark:hover:text-white transition-colors cursor-pointer flex items-center gap-1"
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

                    <span
                      className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider shrink-0"
                      style={{
                        backgroundColor: STAGES[item.stage].badgeBg,
                        color: STAGES[item.stage].textColor,
                      }}
                    >
                      {STAGES[item.stage].name}
                    </span>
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
                    const newDate = new Date(Date.UTC(currentYear, mIdx, 1));
                    setSelectedDateStr(getBogotaDateString(newDate));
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
    </div>
  );
}
