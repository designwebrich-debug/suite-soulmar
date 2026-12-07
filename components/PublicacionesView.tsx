'use client';

import React, { useState } from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { INITIAL_CHANNELS } from '@/lib/constants';
import {
  getBogotaDateString,
  getWeekMonday,
  getWeekSunday,
  shiftWeek,
  isDateInWeek,
  formatWeekRange,
  formatShortDate,
  formatLongDate,
} from '@/lib/date-utils';
import { WeeklyReportExportModal } from './WeeklyReportExportModal';
import {
  Download,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Plus,
  ExternalLink,
  CheckCircle2,
  Building2,
  FileText,
  Filter,
  X,
  Send,
  Layers,
} from 'lucide-react';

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

  // Filters
  const [filterAssignee, setFilterAssignee] = useState<string>('all');
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);

  // 1. Effective Publications based on selected filters and timeScope
  const weekPublications: Array<{
    fichaId: string;
    title: string;
    topic?: string;
    channelId: string;
    publishedDate: string;
    publishedBy?: string;
    publishedUrl?: string;
    coverUrl?: string;
  }> = [];

  const uniqueFichaIds = new Set<string>();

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

      if (filterChannel !== 'all' && ch.channelId !== filterChannel) return;
      if (filterAssignee !== 'all' && (ch.publishedBy || f.assigneeId) !== filterAssignee) return;

      // Apply time scope
      if (timeScope === 'week' && !isDateInWeek(effectiveDate, selectedMonday)) return;
      if (timeScope === 'month' && !effectiveDate.startsWith(selectedMonday.substring(0, 7))) return;

      uniqueFichaIds.add(f.id);
      weekPublications.push({
        fichaId: f.id,
        title: f.title,
        topic: f.topic,
        channelId: ch.channelId,
        publishedDate: effectiveDate,
        publishedBy: ch.publishedBy || f.assigneeId,
        publishedUrl: ch.publishedUrl,
        coverUrl: f.mainCoverUrl,
      });
    });
  });

  // 2. Completed Work (Tasks finished in this week)
  const weekTasks = tasks.filter((t) => {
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
    if (filterAssignee !== 'all' && t.assigneeId !== filterAssignee) return false;
    return true;
  });

  // 3. Company Interventions in this week
  const weekInterventions = interventions.filter((item) => {
    if (timeScope === 'week' && !isDateInWeek(item.date, selectedMonday)) return false;
    if (timeScope === 'month' && !item.date.startsWith(selectedMonday.substring(0, 7))) return false;
    if (filterAssignee !== 'all' && item.assigneeId !== filterAssignee) return false;
    return true;
  });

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

      {/* Week Selector Bar & Filters */}
      <div className="card-perla bg-white p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Navigation Weeks */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSelectedMonday(shiftWeek(selectedMonday, -1))}
            className="w-8 h-8 rounded-full bg-white hover:bg-neutral-100 border border-neutral-200 flex items-center justify-center text-black cursor-pointer shadow-2xs"
            title="Semana anterior"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <label
            className="relative px-3 py-1.5 rounded-xl bg-white dark:bg-white/[0.06] hover:bg-neutral-50 dark:hover:bg-white/[0.1] border border-neutral-200 dark:border-white/10 text-xs font-bold text-black dark:text-white min-w-[180px] text-center flex items-center justify-center gap-2 cursor-pointer transition-colors"
            title="Haz clic para saltar a cualquier semana pasada o futura"
          >
            <Calendar className="w-3.5 h-3.5 text-[#8DA9C4]" />
            <span>{formatWeekRange(selectedMonday)}</span>
            <input
              type="date"
              value={selectedMonday}
              onChange={(e) => {
                if (e.target.value) {
                  setSelectedMonday(getWeekMonday(e.target.value));
                }
              }}
              aria-label="Seleccionar fecha para cambiar de semana"
              className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
            />
          </label>

          <button
            onClick={() => setSelectedMonday(shiftWeek(selectedMonday, 1))}
            className="w-8 h-8 rounded-full bg-white hover:bg-neutral-100 border border-neutral-200 flex items-center justify-center text-black cursor-pointer shadow-2xs"
            title="Semana siguiente"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {selectedMonday !== currentWeekMonday && (
            <button
              onClick={() => setSelectedMonday(currentWeekMonday)}
              className="text-xs font-semibold text-neutral-600 hover:text-black underline ml-2 cursor-pointer"
            >
              Semana actual
            </button>
          )}
        </div>

        {/* Filters & Scope */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Scope Selector: Semana | Mes | Todo */}
          <div className="flex items-center gap-1 bg-neutral-100 dark:bg-white/10 p-1 rounded-xl text-xs font-medium">
            <button
              type="button"
              onClick={() => setTimeScope('week')}
              className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                timeScope === 'week'
                  ? 'bg-white dark:bg-[#1E1E24] text-black dark:text-white shadow-2xs font-semibold'
                  : 'text-neutral-500 hover:text-black dark:hover:text-white'
              }`}
            >
              Semana
            </button>
            <button
              type="button"
              onClick={() => setTimeScope('month')}
              className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                timeScope === 'month'
                  ? 'bg-white dark:bg-[#1E1E24] text-black dark:text-white shadow-2xs font-semibold'
                  : 'text-neutral-500 hover:text-black dark:hover:text-white'
              }`}
            >
              Mes
            </button>
            <button
              type="button"
              onClick={() => setTimeScope('all')}
              className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                timeScope === 'all'
                  ? 'bg-white dark:bg-[#1E1E24] text-black dark:text-white shadow-2xs font-semibold'
                  : 'text-neutral-500 hover:text-black dark:hover:text-white'
              }`}
            >
              Todo
            </button>
          </div>

          <select
            value={filterChannel}
            onChange={(e) => setFilterChannel(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-white border border-neutral-200 text-xs text-black cursor-pointer font-medium"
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
            className="px-3 py-1.5 rounded-xl bg-white border border-neutral-200 text-xs text-black cursor-pointer font-medium"
          >
            <option value="all">Todos los responsables</option>
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Metric Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-perla bg-white p-4 space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
            Piezas únicas
          </span>
          <div className="text-2xl font-bold font-mono text-black">{uniqueFichaIds.size}</div>
          <p className="text-[10px] text-neutral-400">Contenidos publicados en la semana</p>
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
