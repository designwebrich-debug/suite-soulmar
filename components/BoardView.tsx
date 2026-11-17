'use client';

import React, { useState } from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { STAGES, INITIAL_CHANNELS } from '@/lib/constants';
import { StageId } from '@/types/soulmar';
import { AppleFitnessRings } from './AppleFitnessRings';
import { SocialChannelCards } from './SocialChannelCards';
import { DailyPublicationsChart } from './DailyPublicationsChart';
import { FichaProgressMilestone } from './FichaProgressMilestone';
import {
  Lightbulb,
  PenTool,
  CheckSquare,
  Send,
  Calendar,
  CheckCircle2,
  Circle,
  Check,
  Filter,
  Search,
  X,
  ArrowRight,
  Clock,
  Sparkles,
  Globe,
  ExternalLink,
} from 'lucide-react';
import { getWeekMonday, isDateInWeek, formatShortDate, getBogotaDateString } from '@/lib/date-utils';

export function BoardView() {
  const {
    fichas,
    tasks,
    profiles,
    setActiveTab,
    setFilterStage,
    filterStage,
    filterChannel,
    setFilterChannel,
    filterAssignee,
    setFilterAssignee,
    searchQuery,
    setSearchQuery,
    clearFilters,
    openFicha,
    toggleTaskStatus,
    setIsQuickCaptureOpen,
  } = useSoulmar();

  const currentMonday = getWeekMonday();

  // Filtered fichas according to global filters
  const filteredFichas = fichas.filter((f) => {
    if (filterStage !== 'all' && f.stage !== filterStage) return false;
    if (filterChannel !== 'all' && !f.channels[filterChannel]) return false;
    if (filterAssignee !== 'all' && f.assigneeId !== filterAssignee) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = f.title.toLowerCase().includes(q);
      const matchTopic = f.topic.toLowerCase().includes(q);
      const matchDesc = f.description.toLowerCase().includes(q);
      if (!matchTitle && !matchTopic && !matchDesc) return false;
    }
    return true;
  });

  // Stage card counts
  const stageCounts: Record<StageId, number> = {
    planificacion: fichas.filter((f) => f.stage === 'planificacion').length,
    produccion: fichas.filter((f) => f.stage === 'produccion').length,
    revision: fichas.filter((f) => f.stage === 'revision').length,
    publicada: fichas.filter((f) => f.stage === 'publicada').length,
  };

  const handleStageCardClick = (stageId: StageId) => {
    setFilterStage(stageId);
    setActiveTab('fichas');
  };

  // Upcoming scheduled channel publications
  const upcomingSchedule: Array<{
    fichaId: string;
    title: string;
    channelId: string;
    date: string;
    time?: string;
    stage: StageId;
  }> = [];

  fichas.forEach((f) => {
    Object.values(f.channels).forEach((ch) => {
      if (ch.status === 'programada' && ch.scheduledDate) {
        upcomingSchedule.push({
          fichaId: f.id,
          title: f.title,
          channelId: ch.channelId,
          date: ch.scheduledDate,
          time: ch.scheduledTime,
          stage: f.stage,
        });
      }
    });
  });

  upcomingSchedule.sort((a, b) => a.date.localeCompare(b.date));

  // Filter state for Checklist: 'semana' | 'hoy'
  const [taskFilter, setTaskFilter] = useState<'hoy' | 'semana'>('semana');
  const todayBogota = getBogotaDateString();

  // Tasks for the Checklist: Hoy vs Semana
  const scopeTasks = tasks.filter((t) => {
    if (t.status === 'cancelada') return false;
    if (taskFilter === 'hoy') {
      return t.dueDate === todayBogota || (t.isRolledOverToCurrentWeek && t.status === 'pendiente');
    }
    return isDateInWeek(t.dueDate, currentMonday) || t.isRolledOverToCurrentWeek;
  });

  const pendingCount = scopeTasks.filter((t) => t.status === 'pendiente').length;

  // Show up to the first 7 tasks (pending first, then completed)
  const displayedTasks = [...scopeTasks]
    .sort((a, b) => {
      if (a.status === 'pendiente' && b.status === 'completada') return -1;
      if (a.status === 'completada' && b.status === 'pendiente') return 1;
      return a.dueDate.localeCompare(b.dueDate);
    })
    .slice(0, 7);

  const hasActiveFilters =
    filterStage !== 'all' || filterChannel !== 'all' || filterAssignee !== 'all' || searchQuery.trim() !== '';

  const stageIcons = {
    planificacion: Lightbulb,
    produccion: PenTool,
    revision: CheckSquare,
    publicada: Send,
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* 1. Header: Estudio Editorial con degradado horizontal de alta altura y tonalidad futurista */}
      <div
        className="relative rounded-3xl overflow-hidden shadow-2xl p-8 sm:p-12 lg:p-14 text-white flex flex-col justify-center min-h-[260px] sm:min-h-[300px] transition-all"
        style={{
          backgroundColor: '#07080D',
          backgroundImage: `
            radial-gradient(circle at 10% 50%, rgba(6, 126, 252, 0.75) 0%, rgba(6, 126, 252, 0) 55%),
            radial-gradient(circle at 90% 50%, rgba(167, 139, 247, 0.7) 0%, rgba(167, 139, 247, 0) 55%),
            url('/assets/banner-horizontal.jpg')
          `,
          backgroundSize: '100% 100%, 100% 100%, cover',
          backgroundPosition: 'center, center, center',
          backgroundRepeat: 'no-repeat',
        }}
      >
        {/* Subtle glass reflection overlay to enhance futuristic depth */}
        <div className="absolute inset-0 bg-gradient-to-r from-blue-950/20 via-transparent to-purple-950/20 pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/15 backdrop-blur-md text-[11px] font-bold uppercase tracking-wider text-white border border-white/20 mb-3 shadow-xs">
              <Sparkles className="w-3.5 h-3.5 text-blue-300" />
              Estudio Editorial · Soulmar
            </div>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white font-title leading-tight">
              Centro de Producción y Estrategia
            </h2>
            <p className="text-sm sm:text-base text-white/90 font-normal max-w-2xl mt-3 font-body leading-relaxed">
              Captura ideas, coordina piezas con Dra. Mariana Caicedo y Rich Moshe, y documenta resultados semanales.
            </p>
          </div>

          <div className="flex flex-col gap-2.5 items-stretch sm:items-end shrink-0 w-full sm:w-auto">
            <button
              onClick={() => setIsQuickCaptureOpen(true)}
              className="bg-white text-black hover:bg-neutral-100 font-semibold text-xs sm:text-sm py-3 px-6 rounded-full shadow-2xl hover:scale-105 active:scale-95 transition-all cursor-pointer font-body flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4 text-neutral-800" />
              <span>Capturar nueva idea</span>
            </button>

            {/* Acciones directas: Ir a web e Ir a Canva con el mismo estilo blanco que el primer botón */}
            <div className="flex items-center gap-2 w-full justify-end">
              <a
                href="https://www.soulmar.org/"
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-white text-black hover:bg-neutral-100 font-semibold text-xs shadow-xl hover:scale-105 active:scale-95 transition-all cursor-pointer font-body"
              >
                <Globe className="w-3.5 h-3.5 text-blue-600" />
                <span>Ir a web</span>
              </a>

              <a
                href="https://www.canva.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-white text-black hover:bg-neutral-100 font-semibold text-xs shadow-xl hover:scale-105 active:scale-95 transition-all cursor-pointer font-body"
              >
                <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24">
                  <defs>
                    <linearGradient id="canvaBannerGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#00C4CC" />
                      <stop offset="100%" stopColor="#7D2AE8" />
                    </linearGradient>
                  </defs>
                  <path fill="url(#canvaBannerGrad)" d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zM6.962 7.68c.754 0 1.337.549 1.405 1.2.069.583-.171 1.097-.822 1.406-.343.171-.48.172-.549.069-.034-.069 0-.137.069-.206.617-.514.617-.926.548-1.508-.034-.378-.308-.618-.583-.618-1.2 0-2.914 2.674-2.674 4.629.103.754.549 1.646 1.509 1.646.308 0 .65-.103.96-.24.5-.264.799-.47 1.097-.8-.073-.885.704-2.046 1.851-2.046.515 0 .926.205.96.583.068.514-.377.582-.514.582s-.378-.034-.378-.17c-.034-.138.309-.07.275-.378-.035-.206-.24-.274-.446-.274-.72 0-1.131.994-1.029 1.611.035.275.172.549.447.549.205 0 .514-.31.617-.755.068-.308.343-.514.583-.514.102 0 .17.034.205.171v.138c-.034.137-.137.548-.102.651 0 .069.034.171.17.171.092 0 .436-.18.777-.459.117-.59.253-1.298.253-1.357.034-.24.137-.48.617-.48.103 0 .171.034.205.171v.138l-.136.617c.445-.583 1.097-.994 1.508-.994.172 0 .309.102.309.274 0 .103 0 .274-.069.446-.137.377-.309.96-.412 1.474 0 .137.035.274.207.274.171 0 .685-.206 1.096-.754l.007-.004c-.002-.068-.007-.134-.007-.202 0-.411.035-.754.104-.994.068-.274.411-.514.617-.514.103 0 .205.069.205.171 0 .035 0 .103-.034.137-.137.446-.24.857-.24 1.269 0 .24.034.582.102.788 0 .034.035.069.07.069.068 0 .548-.445.89-1.028-.308-.206-.48-.549-.48-.96 0-.72.446-1.097.858-1.097.343 0 .617.24.617.72 0 .308-.103.65-.274.96h.102a.77.77 0 0 0 .584-.24.293.293 0 0 1 .134-.117c.335-.425.83-.74 1.41-.74.48 0 .924.205.959.582.068.515-.378.618-.515.618l-.002-.002c-.138 0-.377-.035-.377-.172 0-.137.309-.068.274-.376-.034-.206-.24-.275-.446-.275-.686 0-1.13.891-1.028 1.611.034.275.171.583.445.583.206 0 .515-.308.652-.754.068-.274.343-.514.583-.514.103 0 .17.034.205.171 0 .069 0 .206-.137.652-.17.308-.171.48-.137.617.034.274.171.48.309.583.034.034.068.102.068.102 0 .069-.034.138-.137.138-.034 0-.068 0-.103-.035-.514-.205-.72-.548-.789-.891-.205.24-.445.377-.72.377-.445 0-.89-.411-.96-.926a1.609 1.609 0 0 1 .075-.649c-.203.13-.422.203-.623.203h-.17c-.447.652-.927 1.098-1.27 1.303a.896.896 0 0 1-.377.104c-.068 0-.171-.035-.205-.104-.095-.152-.156-.392-.193-.667-.481.527-1.145.805-1.453.805-.343 0-.548-.206-.582-.55v-.376c.102-.754.377-1.2.377-1.337a.074.074 0 0 0-.069-.07c-.24 0-1.028.824-1.166 1.373l-.103.445c-.068.309-.377.515-.582.515-.103 0-.172-.035-.206-.172v-.137l.046-.233c-.435.31-.87.508-1.075.508-.308 0-.48-.172-.514-.412-.206.274-.445.412-.754.412-.352 0-.696-.24-.862-.593-.244.275-.523.553-.852.764-.48.309-1.028.549-1.68.549-.582 0-1.097-.309-1.371-.583-.412-.377-.651-.96-.686-1.509-.205-1.68.823-3.84 2.4-4.8.378-.205.755-.343 1.132-.343zm9.77 3.291c-.104 0-.172.172-.172.343 0 .274.137.583.309.755a1.74 1.74 0 0 0 .102-.583c0-.343-.137-.515-.24-.515z"/>
                </svg>
                <span>Ir a Canva</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Apple Fitness Rings Component */}
      <AppleFitnessRings />

      {/* 2.5. Social Channels Monthly Metrics Cards */}
      <SocialChannelCards />

      {/* 3. Daily Publications Trend Chart (Lima + Lavanda Fusion with interactive drill-down) */}
      <DailyPublicationsChart />

      {/* 4. Four Stage Cards */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
            Flujo Editorial (Etapas Activas)
          </h3>
          <span className="text-xs text-neutral-400">Pulsa para filtrar en Fichas</span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {(Object.keys(STAGES) as StageId[]).map((stageId) => {
            const stage = STAGES[stageId];
            const Icon = stageIcons[stageId];
            const count = stageCounts[stageId];
            const isCurrentFilter = filterStage === stageId;

            return (
              <button
                key={stageId}
                onClick={() => handleStageCardClick(stageId)}
                className={`card-perla bg-white p-5 text-left transition-all active:scale-98 cursor-pointer group relative overflow-hidden ${
                  isCurrentFilter ? 'ring-2 ring-black ring-offset-2' : ''
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <div
                    className="w-10 h-10 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-105"
                    style={{ backgroundColor: stage.color, color: stage.iconColor || stage.textColor }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-2xl font-bold text-black font-mono">
                    {count}
                  </span>
                </div>

                <div className="font-semibold text-sm text-black flex items-center justify-between">
                  <span>{stage.name}</span>
                  <ArrowRight className="w-4 h-4 text-neutral-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
                <div className="text-[11px] text-neutral-500 mt-0.5">
                  {stageId === 'planificacion' && 'Captura y tema base'}
                  {stageId === 'produccion' && 'Diseño y grabación'}
                  {stageId === 'revision' && 'Aprobación y notas'}
                  {stageId === 'publicada' && 'Distribución cerrada'}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Filter Bar */}
      <div className="card-perla bg-white p-4 space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Buscar por título, tema o hook..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-xl bg-[#F9F9FB] border border-neutral-200 text-xs text-black placeholder:text-neutral-400 focus:bg-white transition-colors"
            />
          </div>

          {/* Quick Selectors */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
            {/* Responsable */}
            <select
              value={filterAssignee}
              onChange={(e) => setFilterAssignee(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#F9F9FB] border border-neutral-200 text-xs font-medium text-black cursor-pointer"
            >
              <option value="all">Todos los responsables</option>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.roleTitle})
                </option>
              ))}
            </select>

            {/* Canal */}
            <select
              value={filterChannel}
              onChange={(e) => setFilterChannel(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#F9F9FB] border border-neutral-200 text-xs font-medium text-black cursor-pointer"
            >
              <option value="all">Todos los canales</option>
              {INITIAL_CHANNELS.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.name}
                </option>
              ))}
            </select>

            {/* Clear Filters Button */}
            {hasActiveFilters && (
              <button
                onClick={clearFilters}
                className="px-3 py-2 rounded-xl bg-neutral-200 dark:bg-white/10 text-neutral-700 dark:text-neutral-200 hover:text-black dark:hover:text-white hover:bg-neutral-300 dark:hover:bg-white/20 text-xs font-medium flex items-center gap-1 cursor-pointer transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                <span>Limpiar</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 5. Two Columns: Próximas Publicaciones & Tareas Pendientes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Próximas publicaciones programadas */}
        <div className="card-perla bg-white dark:bg-[#16161B] p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-black/5 dark:border-white/10">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-black dark:text-white" />
                <h4 className="font-semibold text-sm text-black dark:text-white">Próximas publicaciones en calendario</h4>
              </div>
              <button
                onClick={() => setActiveTab('calendario')}
                className="text-xs text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white font-semibold flex items-center gap-1 cursor-pointer"
              >
                Ver calendario
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            <div className="divide-y divide-black/5 mt-2">
              {upcomingSchedule.length === 0 ? (
                <div className="py-8 text-center text-xs text-neutral-400">
                  No hay publicaciones programadas pendientes en el calendario.
                </div>
              ) : (
                upcomingSchedule.slice(0, 5).map((item, idx) => (
                  <div
                    key={`${item.fichaId}-${item.channelId}-${idx}`}
                    onClick={() => openFicha(item.fichaId)}
                    className="py-3 flex items-center justify-between gap-3 hover:bg-black/[0.02] px-2 rounded-lg cursor-pointer transition-colors"
                  >
                    <div className="overflow-hidden">
                      <div className="text-xs font-semibold text-black truncate">{item.title}</div>
                      <div className="text-[11px] text-neutral-500 flex items-center gap-2 mt-0.5">
                        <span className="uppercase font-bold text-neutral-700">{item.channelId}</span>
                        <span>·</span>
                        <span>{formatShortDate(item.date)}</span>
                        {item.time && <span>({item.time})</span>}
                      </div>
                    </div>
                    <span
                      className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase shrink-0"
                      style={{
                        backgroundColor: STAGES[item.stage].badgeBg,
                        color: STAGES[item.stage].textColor,
                      }}
                    >
                      {STAGES[item.stage].name}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Checklist interactivo: Tareas de Hoy / de la Semana con relleno Lima/Lavanda y nombre resaltado */}
        <div className="card-perla bg-white p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-black/5 gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <CheckSquare className="w-4 h-4 text-black shrink-0" />
                <h4 className="font-bold text-sm text-black font-title">
                  Tareas {taskFilter === 'hoy' ? 'de Hoy' : 'de la Semana'}
                </h4>
              </div>

              <div className="flex items-center gap-2">
                {/* Selector Hoy / Semana estilo Apple */}
                <div className="inline-flex items-center bg-neutral-100 dark:bg-white/[0.06] p-0.5 rounded-full border border-neutral-200/50 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => setTaskFilter('hoy')}
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                      taskFilter === 'hoy'
                        ? 'bg-white text-black dark:bg-white/[0.18] dark:text-white shadow-xs'
                        : 'text-neutral-500 hover:text-black dark:text-neutral-400 dark:hover:text-white'
                    }`}
                  >
                    Hoy
                  </button>
                  <button
                    type="button"
                    onClick={() => setTaskFilter('semana')}
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                      taskFilter === 'semana'
                        ? 'bg-white text-black dark:bg-white/[0.18] dark:text-white shadow-xs'
                        : 'text-neutral-500 hover:text-black dark:text-neutral-400 dark:hover:text-white'
                    }`}
                  >
                    Semana
                  </button>
                </div>

                <span className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400 font-semibold shrink-0">
                  {pendingCount} {pendingCount === 1 ? 'pendiente' : 'pendientes'}
                </span>
              </div>
            </div>

            <div className="divide-y divide-black/5 dark:divide-white/10 mt-2">
              {displayedTasks.length === 0 ? (
                <div className="py-8 text-center text-xs text-neutral-400 font-body">
                  🎉 ¡No hay tareas pendientes para este período!
                </div>
              ) : (
                displayedTasks.map((task) => {
                  const isCompleted = task.status === 'completada';
                  const isRich = task.assigneeId === 'rich-moshe';

                  return (
                    <div
                      key={task.id}
                      className="py-2.5 flex items-start justify-between gap-3 hover:bg-black/[0.02] dark:hover:bg-white/[0.04] px-2 rounded-xl transition-colors"
                    >
                      <div className="flex items-start gap-3 flex-1 min-w-0">
                        {/* Círculo interactivo con relleno dinámico según perfil (Lima / Lavanda) */}
                        <button
                          type="button"
                          onClick={() => toggleTaskStatus(task.id)}
                          className="shrink-0 mt-0.5 cursor-pointer p-0.5 focus:outline-none transition-transform active:scale-90"
                          aria-label={isCompleted ? 'Marcar como pendiente' : 'Marcar como completada'}
                        >
                          {isCompleted ? (
                            <div
                              className="w-4 h-4 rounded-full flex items-center justify-center shadow-2xs transition-all animate-in zoom-in-75 duration-150"
                              style={{
                                backgroundColor: isRich ? '#C1FF38' : '#A78BF7',
                                color: isRich ? '#131314' : '#FFFFFF',
                              }}
                            >
                              <Check className="w-2.5 h-2.5 stroke-[3.5]" />
                            </div>
                          ) : (
                            <div
                              className={`w-4 h-4 rounded-full border-2 bg-white dark:bg-[#16161B] transition-all ${
                                isRich
                                  ? 'border-neutral-300 dark:border-neutral-600 hover:border-[#C1FF38] hover:shadow-[0_0_8px_rgba(193,255,56,0.6)]'
                                  : 'border-neutral-300 dark:border-neutral-600 hover:border-[#A78BF7] hover:shadow-[0_0_8px_rgba(167,139,247,0.6)]'
                              }`}
                            />
                          )}
                        </button>

                        <div className="min-w-0 flex-1">
                          <div
                            onClick={() => toggleTaskStatus(task.id)}
                            className={`text-xs font-semibold cursor-pointer transition-all ${
                              isCompleted
                                ? 'line-through text-neutral-400 font-normal'
                                : 'text-neutral-900 dark:text-neutral-100 hover:text-black dark:hover:text-white'
                            }`}
                          >
                            {task.title}
                          </div>

                          {/* Nombre resaltado en el color correspondiente de su perfil */}
                          <div className="text-[11px] text-neutral-500 mt-1 flex items-center gap-1.5 flex-wrap">
                            <span className="text-neutral-400 text-[10px]">Para:</span>
                            {isRich ? (
                              <span className="inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded-full text-[10px] bg-[#C1FF38] text-black shadow-2xs">
                                <span className="w-1.5 h-1.5 rounded-full bg-black/40" />
                                Rich Moshe
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded-full text-[10px] bg-[#A78BF7] text-white shadow-2xs">
                                <span className="w-1.5 h-1.5 rounded-full bg-white/60" />
                                Dra. Mariana
                              </span>
                            )}
                            <span className="text-neutral-300">·</span>
                            <span className="text-neutral-400 font-mono text-[10px]">
                              Vence: {task.dueDate}
                            </span>
                          </div>
                        </div>
                      </div>

                      {task.fichaId && (
                        <button
                          type="button"
                          onClick={() => openFicha(task.fichaId!)}
                          className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400 hover:text-black dark:hover:text-white underline shrink-0 mt-0.5 cursor-pointer font-body"
                        >
                          Ficha
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
