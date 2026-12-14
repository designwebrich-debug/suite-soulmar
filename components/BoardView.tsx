'use client';

import React, { useState } from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { STAGES, INITIAL_CHANNELS } from '@/lib/constants';
import { StageId } from '@/types/soulmar';
import { AppleFitnessRings } from './AppleFitnessRings';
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
  ChevronDown,
  FileText,
  Plus,
  ShieldAlert,
  Lock,
  Trash2,
} from 'lucide-react';
import { getWeekMonday, isDateInWeek, formatShortDate, getBogotaDateString, parseBogotaDate } from '@/lib/date-utils';

export function BoardView() {
  const {
    currentUser,
    showToast,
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
    openCreateEventModal,
    removeChannelSchedule,
    openCalendarAtDate,
    deleteTask,
    requestConfirm,
  } = useSoulmar();

  const currentMonday = getWeekMonday();

  // Filtered fichas according to global filters with intelligent multi-field token matching
  const filteredFichas = fichas.filter((f) => {
    if (filterStage !== 'all' && f.stage !== filterStage) return false;
    if (filterChannel !== 'all') {
      const channelConfig = f.channels[filterChannel as keyof typeof f.channels];
      if (!channelConfig) return false;
    }
    if (filterAssignee !== 'all' && f.assigneeId !== filterAssignee) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const tokens = q.split(/\s+/).filter(Boolean);
      const assigneeName = profiles.find((p) => p.id === f.assigneeId)?.name.toLowerCase() || '';
      const channelsList = Object.keys(f.channels).join(' ').toLowerCase();
      const tagsList = (f.hashtags || []).join(' ').toLowerCase();
      const stageName = STAGES[f.stage]?.name.toLowerCase() || '';

      const searchable = `${f.title} ${f.topic} ${f.description} ${f.hook || ''} ${f.format || ''} ${assigneeName} ${channelsList} ${tagsList} ${stageName}`.toLowerCase();

      return tokens.every((token) => searchable.includes(token));
    }
    return true;
  });

  // Stage card counts
  const stageCounts: Record<StageId, number> = {
    planificacion: fichas.filter((f) => f.stage === 'planificacion').length,
    produccion: fichas.filter((f) => f.stage === 'produccion').length,
    revision: fichas.filter((f) => f.stage === 'revision').length,
    aprobada: fichas.filter((f) => f.stage === 'aprobada').length,
    publicada: fichas.filter((f) => f.stage === 'publicada').length,
  };

  const handleStageCardClick = (stageId: StageId) => {
    setFilterStage(stageId);
    setActiveTab('fichas');
  };

  // Upcoming scheduled channel publications (only active/pending deliveries; completed or published items leave Agenda and reappear immediately if reopened)
  const upcomingSchedule: Array<{
    fichaId: string;
    title: string;
    channelId: string;
    date: string;
    time?: string;
    stage: StageId;
    format?: string;
    assigneeId: string;
  }> = [];

  fichas.forEach((f) => {
    if (f.stage === 'publicada') return;
    const activeLinkedTasks = tasks.filter(
      (t) => t.fichaId === f.id && t.status !== 'cancelada'
    );
    const allLinkedTasksCompleted =
      activeLinkedTasks.length > 0 &&
      activeLinkedTasks.every((t) => t.status === 'completada');
    if (allLinkedTasksCompleted) return;

    Object.values(f.channels).forEach((ch) => {
      if (ch.status === 'programada' && ch.scheduledDate) {
        upcomingSchedule.push({
          fichaId: f.id,
          title: f.title,
          channelId: ch.channelId,
          date: ch.scheduledDate,
          time: ch.scheduledTime,
          stage: f.stage,
          format: f.format,
          assigneeId: f.assigneeId,
        });
      }
    });
  });

  upcomingSchedule.sort((a, b) => a.date.localeCompare(b.date));

  // Filter state for Checklist: 'semana' | 'hoy'
  const [taskFilter, setTaskFilter] = useState<'hoy' | 'semana'>('semana');
  const [showCompletedTasks, setShowCompletedTasks] = useState(false);
  const [showAllPendingTasks, setShowAllPendingTasks] = useState(false);
  const [isProductionTasksCollapsed, setIsProductionTasksCollapsed] = useState(false);
  const [isEditorialAgendaCollapsed, setIsEditorialAgendaCollapsed] = useState(false);
  const todayBogota = getBogotaDateString();

  // Profile separation: default to active currentUser or rich-moshe
  const [selectedTaskProfileId, setSelectedTaskProfileId] = useState<string>(
    currentUser?.id || 'rich-moshe'
  );
  const [prevUserId, setPrevUserId] = useState<string | undefined>(currentUser?.id);
  if (currentUser?.id && currentUser.id !== prevUserId) {
    setPrevUserId(currentUser.id);
    setSelectedTaskProfileId(currentUser.id);
  }

  // Reset to initial 4 tasks view whenever switching profile or filter
  const resetScopeKey = `${selectedTaskProfileId}:${taskFilter}`;
  const [prevResetScopeKey, setPrevResetScopeKey] = useState(resetScopeKey);
  if (resetScopeKey !== prevResetScopeKey) {
    setPrevResetScopeKey(resetScopeKey);
    if (showAllPendingTasks) {
      setShowAllPendingTasks(false);
    }
  }

  const richProfile = profiles.find((p) => p.id === 'rich-moshe') || profiles[0];
  const marianaProfile = profiles.find((p) => p.id === 'mariana-caicedo') || profiles[1];
  const activeTaskProfile =
    profiles.find((p) => p.id === selectedTaskProfileId) || richProfile;
  const isMyChecklist = currentUser?.id === selectedTaskProfileId;

  // Sorting: Tareas más cercanas a la fecha de hoy de PRIMERAS
  // 1. Vence hoy (diffDays === 0) -> Primer lugar absoluto
  // 2. Próximas a vencer en el futuro (diffDays > 0) -> Ordenadas cronológicamente de menor a mayor (mañana, pasado mañana...)
  // 3. Tareas vencidas pendientes (diffDays < 0) -> Ordenadas de la más reciente vencida hacia atrás
  const sortTasksByProximity = (taskList: typeof tasks) => {
    return [...taskList].sort((a, b) => {
      const timeA = new Date(a.dueDate + 'T00:00:00').getTime();
      const timeB = new Date(b.dueDate + 'T00:00:00').getTime();
      const todayTime = new Date(todayBogota + 'T00:00:00').getTime();
      const diffA = Math.round((timeA - todayTime) / 86400000);
      const diffB = Math.round((timeB - todayTime) / 86400000);

      const rankA = diffA === 0 ? 0 : diffA > 0 ? 1 : 2;
      const rankB = diffB === 0 ? 0 : diffB > 0 ? 1 : 2;

      if (rankA !== rankB) {
        return rankA - rankB;
      }

      if (rankA === 1) {
        // Futuro próximo: menor diferencia en días va de primeras (+1, +2, +3...)
        return diffA - diffB;
      }

      if (rankA === 2) {
        // Vencidas: de la más reciente (ayer -1) hacia atrás
        return diffB - diffA;
      }

      return a.title.localeCompare(b.title);
    });
  };

  const getDueDateBadge = (dueDate: string) => {
    const dueTime = new Date(dueDate + 'T00:00:00').getTime();
    const todayTime = new Date(todayBogota + 'T00:00:00').getTime();
    const diffDays = Math.round((dueTime - todayTime) / 86400000);

    if (diffDays === 0) {
      return {
        label: 'Vence hoy',
        className:
          'bg-amber-500/15 text-amber-700 dark:text-amber-300 font-bold px-2 py-0.5 rounded-md text-[10px] border border-amber-500/20',
      };
    }
    if (diffDays === 1) {
      return {
        label: 'Mañana',
        className:
          'bg-blue-500/10 text-blue-700 dark:text-blue-300 font-semibold px-2 py-0.5 rounded-md text-[10px] border border-blue-500/15',
      };
    }
    if (diffDays < 0) {
      return {
        label: `Vencida · ${formatShortDate(dueDate)}`,
        className:
          'bg-rose-500/15 text-rose-700 dark:text-rose-300 font-bold px-2 py-0.5 rounded-md text-[10px] border border-rose-500/20',
      };
    }
    return {
      label: formatShortDate(dueDate),
      className: 'text-neutral-500 dark:text-neutral-400 font-mono text-[10px]',
    };
  };

  const handleToggleTask = (taskId: string, taskAssigneeId: string) => {
    if (currentUser && taskAssigneeId !== currentUser.id) {
      const assigneeName =
        profiles.find((p) => p.id === taskAssigneeId)?.name || 'su responsable';
      showToast(
        `Esta tarea le corresponde a ${assigneeName}. Solo su perfil puede marcarla como realizada (Modo solo lectura).`
      );
      return;
    }
    toggleTaskStatus(taskId);
  };

  const handleDeleteTask = (taskId: string, taskTitle: string, taskAssigneeId?: string) => {
    if (taskAssigneeId && currentUser && taskAssigneeId !== currentUser.id) {
      const assigneeName =
        profiles.find((p) => p.id === taskAssigneeId)?.name || 'su responsable';
      showToast(`Solo ${assigneeName} puede eliminar esta tarea.`);
      return;
    }
    requestConfirm({
      title: '¿Eliminar tarea?',
      itemName: taskTitle,
      description: 'Esta tarea se eliminará de tu lista permanentemente.',
      confirmLabel: 'Eliminar',
      onConfirm: () => deleteTask(taskId),
    });
  };

  // Scope tasks: filtradas estrictamente por el perfil seleccionado
  const profileScopeTasks = tasks.filter((t) => {
    if (t.status === 'cancelada') return false;
    if (t.assigneeId !== selectedTaskProfileId) return false;
    const inCurrentWeek = isDateInWeek(t.dueDate, currentMonday);
    const wasCompletedThisWeek = Boolean(
      t.completedAt && isDateInWeek(getBogotaDateString(new Date(t.completedAt)), currentMonday)
    );
    const isRolledOver = Boolean(t.isRolledOverToCurrentWeek);
    const isFichaTask = Boolean(t.fichaId);

    if (taskFilter === 'hoy') {
      return (
        t.dueDate === todayBogota ||
        (t.status === 'completada' && Boolean(t.completedAt && t.completedAt.startsWith(todayBogota))) ||
        (t.status === 'pendiente' && (isRolledOver || isFichaTask))
      );
    }
    return inCurrentWeek || wasCompletedThisWeek || isRolledOver || isFichaTask;
  });

  const pendingTasks = sortTasksByProximity(
    profileScopeTasks.filter((t) => t.status === 'pendiente')
  );

  // De primera vista solo se muestran las 4 tareas más cercanas
  const visiblePendingTasks = showAllPendingTasks
    ? pendingTasks
    : pendingTasks.slice(0, 4);

  const completedTasks = sortTasksByProximity(
    profileScopeTasks.filter((t) => t.status === 'completada')
  );

  const pendingCount = pendingTasks.length;

  const getProfilePendingCount = (profileId: string) => {
    return tasks.filter((t) => {
      if (t.status !== 'pendiente' || t.assigneeId !== profileId) return false;
      if (taskFilter === 'hoy') {
        return (
          t.dueDate === todayBogota ||
          Boolean(t.isRolledOverToCurrentWeek) ||
          Boolean(t.fichaId)
        );
      }
      return (
        isDateInWeek(t.dueDate, currentMonday) ||
        Boolean(t.isRolledOverToCurrentWeek) ||
        Boolean(t.fichaId)
      );
    }).length;
  };

  const richPendingCount = getProfilePendingCount(richProfile?.id || 'rich-moshe');
  const marianaPendingCount = getProfilePendingCount(
    marianaProfile?.id || 'mariana-caicedo'
  );

  const hasActiveFilters =
    filterStage !== 'all' || filterChannel !== 'all' || filterAssignee !== 'all' || searchQuery.trim() !== '';

  const stageIcons = {
    planificacion: Lightbulb,
    produccion: PenTool,
    revision: CheckSquare,
    aprobada: CheckCircle2,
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
              <span>Nueva Idea</span>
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

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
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
                  {stageId === 'revision' && 'Control de calidad'}
                  {stageId === 'aprobada' && 'Lista para salida'}
                  {stageId === 'publicada' && 'Distribución cerrada'}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Apple Two-Column Overview: Checklist de Producción (Izquierda) & Agenda Editorial (Derecha) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* Card 1 (Izquierda): Checklist Editorial / Tareas de Producción */}
        <div className="rounded-3xl bg-white dark:bg-[#15151A] border border-black/[0.06] dark:border-white/10 shadow-[0_4px_24px_rgba(0,0,0,0.03)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.3)] p-5 transition-all duration-300">
          <div>
            {/* Header (Clickable to collapse/expand) */}
            <div
              onClick={() => setIsProductionTasksCollapsed(!isProductionTasksCollapsed)}
              className={`flex items-center justify-between gap-2 cursor-pointer select-none transition-all ${
                isProductionTasksCollapsed ? '' : 'pb-3.5 border-b border-black/[0.04] dark:border-white/[0.08]'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-black/[0.04] dark:bg-white/[0.08] flex items-center justify-center text-neutral-800 dark:text-neutral-200 shrink-0">
                  <CheckSquare className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-bold text-sm text-black dark:text-white font-title">
                      Tareas pendientes
                    </h4>
                    {isProductionTasksCollapsed && pendingCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-black text-white dark:bg-white dark:text-black">
                        {pendingCount}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-neutral-400 dark:text-neutral-500">
                    {isProductionTasksCollapsed
                      ? `${pendingCount} pendientes · Toca para desplegar`
                      : 'Checklist de prioridades'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                {/* Segmented Control Hoy / Semana */}
                {!isProductionTasksCollapsed && (
                  <div className="inline-flex items-center bg-black/[0.04] dark:bg-white/[0.06] p-0.5 rounded-full border border-black/[0.04] dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => setTaskFilter('hoy')}
                      className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                        taskFilter === 'hoy'
                          ? 'bg-white text-black dark:bg-white/[0.2] dark:text-white shadow-2xs'
                          : 'text-neutral-500 hover:text-black dark:text-neutral-400 dark:hover:text-white'
                      }`}
                    >
                      Hoy
                    </button>
                    <button
                      type="button"
                      onClick={() => setTaskFilter('semana')}
                      className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                        taskFilter === 'semana'
                          ? 'bg-white text-black dark:bg-white/[0.2] dark:text-white shadow-2xs'
                          : 'text-neutral-500 hover:text-black dark:text-neutral-400 dark:hover:text-white'
                      }`}
                    >
                      Semana
                    </button>
                  </div>
                )}

                {!isProductionTasksCollapsed && pendingCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-black text-white dark:bg-white dark:text-black">
                    {pendingCount}
                  </span>
                )}

                {/* Apple Chevron Button */}
                <button
                  type="button"
                  onClick={() => setIsProductionTasksCollapsed(!isProductionTasksCollapsed)}
                  className="w-7 h-7 rounded-full bg-black/[0.04] dark:bg-white/[0.08] hover:bg-black/[0.08] dark:hover:bg-white/[0.14] text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white flex items-center justify-center transition-all cursor-pointer"
                  title={isProductionTasksCollapsed ? 'Desplegar caja' : 'Recoger caja'}
                  aria-label={isProductionTasksCollapsed ? 'Desplegar tareas pendientes' : 'Recoger tareas pendientes'}
                >
                  <ChevronDown
                    className={`w-4 h-4 transition-transform duration-200 ${
                      isProductionTasksCollapsed ? '-rotate-90' : 'rotate-0'
                    }`}
                  />
                </button>
              </div>
            </div>

            {!isProductionTasksCollapsed && (
              <>
                {/* Profile Tabs: Rich Moshé vs Dra. Mariana (Separación estricta de tareas por perfil) */}
            <div className="mt-3.5 grid grid-cols-2 gap-2 p-1 bg-black/[0.03] dark:bg-white/[0.04] rounded-2xl border border-black/[0.04] dark:border-white/[0.06]">
              {/* Tab Rich Moshé */}
              <button
                type="button"
                onClick={() => setSelectedTaskProfileId(richProfile.id)}
                className={`flex items-center justify-between p-2 rounded-xl transition-all cursor-pointer ${
                  selectedTaskProfileId === richProfile.id
                    ? 'bg-white dark:bg-white/[0.12] text-black dark:text-white shadow-2xs font-semibold'
                    : 'text-neutral-500 hover:text-black dark:text-neutral-400 dark:hover:text-white hover:bg-black/[0.02] dark:hover:bg-white/[0.02]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <img
                    src={richProfile.avatarUrl}
                    alt={richProfile.name}
                    className="w-5 h-5 rounded-full object-contain p-0.5 border border-black/10 dark:border-white/10 shrink-0 bg-white"
                  />
                  <span className="text-xs truncate">
                    {richProfile.name}
                  </span>
                  {currentUser?.id === richProfile.id && (
                    <span className="text-[9px] px-1 py-0.2 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold uppercase tracking-wider shrink-0">
                      Tú
                    </span>
                  )}
                </div>
                {richPendingCount > 0 && (
                  <span
                    className={`ml-1.5 px-1.5 py-0.2 rounded-full text-[10px] font-bold shrink-0 ${
                      selectedTaskProfileId === richProfile.id
                        ? 'bg-black text-white dark:bg-white dark:text-black'
                        : 'bg-black/10 text-neutral-700 dark:bg-white/10 dark:text-neutral-300'
                    }`}
                  >
                    {richPendingCount}
                  </span>
                )}
              </button>

              {/* Tab Dra. Mariana */}
              <button
                type="button"
                onClick={() => setSelectedTaskProfileId(marianaProfile.id)}
                className={`flex items-center justify-between p-2 rounded-xl transition-all cursor-pointer ${
                  selectedTaskProfileId === marianaProfile.id
                    ? 'bg-white dark:bg-white/[0.12] text-black dark:text-white shadow-2xs font-semibold'
                    : 'text-neutral-500 hover:text-black dark:text-neutral-400 dark:hover:text-white hover:bg-black/[0.02] dark:hover:bg-white/[0.02]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <img
                    src={marianaProfile.avatarUrl}
                    alt={marianaProfile.name}
                    className="w-5 h-5 rounded-full object-cover border border-black/10 dark:border-white/10 shrink-0"
                  />
                  <span className="text-xs truncate">
                    Dra. Mariana
                  </span>
                  {currentUser?.id === marianaProfile.id && (
                    <span className="text-[9px] px-1 py-0.2 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold uppercase tracking-wider shrink-0">
                      Tú
                    </span>
                  )}
                </div>
                {marianaPendingCount > 0 && (
                  <span
                    className={`ml-1.5 px-1.5 py-0.2 rounded-full text-[10px] font-bold shrink-0 ${
                      selectedTaskProfileId === marianaProfile.id
                        ? 'bg-black text-white dark:bg-white dark:text-black'
                        : 'bg-black/10 text-neutral-700 dark:bg-white/10 dark:text-neutral-300'
                    }`}
                  >
                    {marianaPendingCount}
                  </span>
                )}
              </button>
            </div>

            {/* Read-Only Safety Banner if inspecting the other profile */}
            {!isMyChecklist && (
              <div className="mt-2.5 px-3 py-2 rounded-xl bg-amber-500/[0.08] dark:bg-amber-400/[0.1] border border-amber-500/20 text-amber-900 dark:text-amber-200 text-xs flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span className="truncate">
                    Tareas de <strong>{activeTaskProfile.name}</strong> (Solo lectura).
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-200 text-[10px] font-bold uppercase tracking-wider shrink-0">
                  Solo lectura
                </span>
              </div>
            )}

            {/* Pending Tasks List (Máximo 4 más cercanas a la fecha de primera vista) */}
            <div className="mt-3.5 space-y-1.5">
              {pendingTasks.length === 0 ? (
                <div className="py-8 text-center text-xs text-neutral-400 font-body">
                  🎉 ¡{activeTaskProfile.name.split(' ')[0]} no tiene tareas pendientes para este período!
                </div>
              ) : (
                <>
                  {visiblePendingTasks.map((task) => {
                    const isMine = currentUser?.id === task.assigneeId;
                    const badge = getDueDateBadge(task.dueDate);

                    return (
                      <div
                        key={task.id}
                        className="p-2.5 rounded-2xl hover:bg-black/[0.03] dark:hover:bg-white/[0.04] flex items-center justify-between gap-3 transition-colors group"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          {/* Apple Checkbox with Solo Lectura protection */}
                          <button
                            type="button"
                            onClick={() => handleToggleTask(task.id, task.assigneeId)}
                            disabled={!isMine}
                            className={`w-4.5 h-4.5 rounded-full border-2 transition-all flex items-center justify-center shrink-0 active:scale-90 ${
                              isMine
                                ? 'border-neutral-300 dark:border-neutral-600 hover:border-black dark:hover:border-white cursor-pointer'
                                : 'border-neutral-200 dark:border-neutral-800 opacity-40 cursor-not-allowed'
                            }`}
                            aria-label={isMine ? "Marcar como completada" : "Modo solo lectura"}
                            title={
                              isMine
                                ? "Marcar como completada"
                                : `Modo solo lectura: tarea de ${activeTaskProfile.name}`
                            }
                          >
                            {!isMine && <Lock className="w-2.5 h-2.5 text-neutral-400" />}
                          </button>

                          {/* Title and Due Date Badge */}
                          <div className="min-w-0 flex-1">
                            <div
                              onClick={() => isMine && handleToggleTask(task.id, task.assigneeId)}
                              className={`text-xs font-semibold truncate ${
                                isMine
                                  ? 'text-neutral-900 dark:text-neutral-100 hover:text-black dark:hover:text-white cursor-pointer'
                                  : 'text-neutral-700 dark:text-neutral-300 cursor-default'
                              }`}
                            >
                              {task.title}
                            </div>

                            <div className="text-[11px] text-neutral-500 dark:text-neutral-400 flex items-center gap-2 mt-0.5">
                              <span className={badge.className}>
                                {badge.label}
                              </span>
                              {task.fichaId && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openFicha(task.fichaId!);
                                  }}
                                  className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800/40 hover:bg-blue-100 dark:hover:bg-blue-900/40 transition-colors cursor-pointer"
                                  title="Abrir ficha relacionada"
                                >
                                  <FileText className="w-2.5 h-2.5" />
                                  <span>Ficha</span>
                                </button>
                              )}
                              {!isMine && (
                                <span className="text-[10px] text-neutral-400 flex items-center gap-1">
                                  · Asignada a {activeTaskProfile.name.split(' ')[0]}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {task.fichaId && (
                            <button
                              type="button"
                              onClick={() => openFicha(task.fichaId!)}
                              className="p-1 rounded-lg text-neutral-400 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                              title="Abrir ficha relacionada"
                            >
                              <FileText className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {isMine && (
                            <button
                              type="button"
                              onClick={() => handleDeleteTask(task.id, task.title, task.assigneeId)}
                              className="p-1 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                              title="Eliminar tarea definitivamente"
                            >
                              <Trash2 className="w-3.5 h-3.5 stroke-[1.8]" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {/* Desplegable si hay más de 4 tareas pendientes */}
                  {pendingTasks.length > 4 && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => setShowAllPendingTasks(!showAllPendingTasks)}
                        className="w-full py-2 px-3 rounded-xl bg-black/[0.02] dark:bg-white/[0.03] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] text-neutral-500 dark:text-neutral-400 text-xs font-medium flex items-center justify-between transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5 text-neutral-400" />
                          <span>
                            {showAllPendingTasks
                              ? `Mostrar solo las 4 más cercanas de ${activeTaskProfile.name.split(' ')[0]}`
                              : `Ver ${pendingTasks.length - 4} tarea${pendingTasks.length - 4 === 1 ? '' : 's'} pendiente${pendingTasks.length - 4 === 1 ? '' : 's'} más de ${activeTaskProfile.name.split(' ')[0]}`}
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform duration-200 ${
                            showAllPendingTasks ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                    </div>
                  )}
                </>
              )}

              {/* Collapsible Completed Tasks Section (Apple Reminders Style) */}
              {completedTasks.length > 0 && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCompletedTasks(!showCompletedTasks)}
                    className="w-full py-2 px-3 rounded-xl bg-black/[0.02] dark:bg-white/[0.03] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] text-neutral-500 dark:text-neutral-400 text-xs font-medium flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-neutral-400" />
                      <span>{completedTasks.length} completada{completedTasks.length === 1 ? '' : 's'}</span>
                    </div>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        showCompletedTasks ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {showCompletedTasks && (
                    <div className="mt-1 space-y-1 pl-1">
                      {completedTasks.map((task) => {
                        const isMine = currentUser?.id === task.assigneeId;
                        return (
                          <div
                            key={task.id}
                            className="py-1.5 px-2.5 rounded-xl flex items-center justify-between gap-3 opacity-60 hover:opacity-100 transition-opacity"
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <button
                                type="button"
                                onClick={() => handleToggleTask(task.id, task.assigneeId)}
                                disabled={!isMine}
                                className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                                  isMine
                                    ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/30 cursor-pointer'
                                    : 'bg-neutral-200 dark:bg-neutral-800 text-neutral-400 opacity-40 cursor-not-allowed'
                                }`}
                                title={
                                  isMine
                                    ? 'Marcar como pendiente'
                                    : `Modo solo lectura: tarea de ${activeTaskProfile.name}`
                                }
                              >
                                <Check className="w-2.5 h-2.5 stroke-[3]" />
                              </button>
                              <span
                                onClick={() => isMine && handleToggleTask(task.id, task.assigneeId)}
                                className={`text-xs line-through text-neutral-400 truncate ${
                                  isMine ? 'cursor-pointer hover:text-neutral-600 dark:hover:text-neutral-300' : 'cursor-default'
                                }`}
                              >
                                {task.title}
                              </span>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {task.fichaId && (
                                <button
                                  type="button"
                                  onClick={() => openFicha(task.fichaId!)}
                                  className="text-[10px] text-neutral-400 hover:text-black dark:hover:text-white cursor-pointer"
                                >
                                  Ficha
                                </button>
                              )}
                              {isMine && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteTask(task.id, task.title, task.assigneeId)}
                                  className="p-1 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                                  title="Eliminar tarea definitivamente"
                                >
                                  <Trash2 className="w-3.5 h-3.5 stroke-[1.8]" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>

          {!isProductionTasksCollapsed && (
            <div className="mt-4 pt-3 border-t border-black/[0.04] dark:border-white/[0.08] flex items-center justify-between text-[11px] text-neutral-400">
              {pendingTasks.length > 4 ? (
                <button
                  type="button"
                  onClick={() => setShowAllPendingTasks(!showAllPendingTasks)}
                  className="flex items-center gap-1.5 hover:text-black dark:hover:text-white transition-colors cursor-pointer group"
                  title={showAllPendingTasks ? 'Ver solo las 4 más cercanas' : 'Desplegar todas las tareas pendientes'}
                >
                  <span className="font-semibold text-neutral-700 dark:text-neutral-300 group-hover:underline">
                    {pendingCount} pendiente{pendingCount === 1 ? '' : 's'} de {activeTaskProfile.name.split(' ')[0]}
                  </span>
                  <span className="text-[10px] text-neutral-400 font-medium">
                    {showAllPendingTasks ? '(ver 4 más cercanas)' : `(+${pendingTasks.length - 4} más)`}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 text-neutral-500 ${
                      showAllPendingTasks ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              ) : (
                <span>{pendingCount} pendiente{pendingCount === 1 ? '' : 's'} de {activeTaskProfile.name.split(' ')[0]}</span>
              )}
              <span>{profileScopeTasks.length} total</span>
            </div>
          )}
        </div>

        {/* Card 2 (Derecha): Agenda Editorial (Apple Calendar Up Next Style) */}
        <div className="rounded-3xl bg-white dark:bg-[#15151A] border border-black/[0.06] dark:border-white/10 shadow-[0_4px_24px_rgba(0,0,0,0.03)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.3)] p-5 transition-all duration-300">
          <div>
            {/* Header (Clickable to collapse/expand) */}
            <div
              onClick={() => setIsEditorialAgendaCollapsed(!isEditorialAgendaCollapsed)}
              className={`flex items-center justify-between gap-2 cursor-pointer select-none transition-all ${
                isEditorialAgendaCollapsed ? '' : 'pb-3.5 border-b border-black/[0.04] dark:border-white/[0.08]'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-black/[0.04] dark:bg-white/[0.08] flex items-center justify-center text-neutral-800 dark:text-neutral-200 shrink-0">
                  <Calendar className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-bold text-sm text-black dark:text-white font-title">
                      Agenda de eventos
                    </h4>
                    {isEditorialAgendaCollapsed && upcomingSchedule.length > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-black text-white dark:bg-white dark:text-black">
                        {upcomingSchedule.length}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-neutral-400 dark:text-neutral-500">
                    {isEditorialAgendaCollapsed
                      ? `${upcomingSchedule.length} entrega${upcomingSchedule.length === 1 ? '' : 's'} en cola · Toca para desplegar`
                      : 'Próximas salidas programadas'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => {
                    if (upcomingSchedule.length > 0) {
                      openCalendarAtDate(upcomingSchedule[0].date);
                    } else {
                      setActiveTab('calendario');
                    }
                  }}
                  className="text-xs text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <span>Ver calendario</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>

                {/* Apple Chevron Button */}
                <button
                  type="button"
                  onClick={() => setIsEditorialAgendaCollapsed(!isEditorialAgendaCollapsed)}
                  className="w-7 h-7 rounded-full bg-black/[0.04] dark:bg-white/[0.08] hover:bg-black/[0.08] dark:hover:bg-white/[0.14] text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white flex items-center justify-center transition-all cursor-pointer"
                  title={isEditorialAgendaCollapsed ? 'Desplegar caja' : 'Recoger caja'}
                  aria-label={isEditorialAgendaCollapsed ? 'Desplegar agenda de eventos' : 'Recoger agenda de eventos'}
                >
                  <ChevronDown
                    className={`w-4 h-4 transition-transform duration-200 ${
                      isEditorialAgendaCollapsed ? '-rotate-90' : 'rotate-0'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* List */}
            {!isEditorialAgendaCollapsed && (
              <>
                {upcomingSchedule.length === 0 ? (
                  <div className="py-12 text-center flex flex-col items-center justify-center">
                    <div className="w-10 h-10 rounded-full bg-black/[0.03] dark:bg-white/[0.05] flex items-center justify-center text-neutral-400 mb-2">
                      <Calendar className="w-5 h-5 opacity-40" />
                    </div>
                    <p className="text-xs text-neutral-400">No hay publicaciones programadas pendientes.</p>
                  </div>
                ) : (
                  <div className="space-y-2 mt-3.5 max-h-[420px] overflow-y-auto pr-0.5 custom-scrollbar">
                    {upcomingSchedule.map((item, idx) => {
                      const parsed = parseBogotaDate(item.date);
                      const dayName = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', weekday: 'short' }).format(parsed).toUpperCase().replace('.', '');
                      const monthName = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', month: 'short' }).format(parsed).toUpperCase().replace('.', '');
                      const dayNum = parsed.getUTCDate();
                      const channel = INITIAL_CHANNELS.find((ch) => ch.id === item.channelId);
                      const stage = STAGES[item.stage];
                      const chColor = channel?.id === 'tiktok' ? '#155DFC' : channel?.color || '#888';

                      return (
                        <div
                          key={`${item.fichaId}-${item.channelId}-${idx}`}
                          onClick={() => openFicha(item.fichaId)}
                          className="p-3 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] hover:bg-black/[0.05] dark:hover:bg-white/[0.06] border border-black/[0.04] dark:border-white/[0.06] flex items-center justify-between gap-3 transition-all cursor-pointer group"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {/* Apple Calendar Tile */}
                            <div
                              onClick={(e) => {
                                e.stopPropagation();
                                openCalendarAtDate(item.date);
                              }}
                              className="w-12 h-12 rounded-xl bg-white dark:bg-white/[0.08] border border-black/[0.06] dark:border-white/10 flex flex-col items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-transform overflow-hidden cursor-pointer"
                              title={`Ir al día ${dayNum} de ${monthName} en el Calendario`}
                            >
                              <div className="w-full bg-rose-500/10 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-[8px] font-bold uppercase tracking-wider text-center py-0.5 border-b border-black/[0.04] dark:border-white/[0.06]">
                                {monthName}
                              </div>
                              <div className="flex-1 flex flex-col items-center justify-center leading-none py-0.5">
                                <span className="text-sm font-bold text-black dark:text-white font-title">
                                  {dayNum}
                                </span>
                                <span className="text-[8px] font-bold text-neutral-400 dark:text-neutral-400 uppercase tracking-tight">
                                  {dayName}
                                </span>
                              </div>
                            </div>

                            {/* Title & Metadata */}
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-black dark:text-white truncate group-hover:text-black dark:group-hover:text-white">
                                {item.title}
                              </div>
                              <div className="text-[11px] text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5 mt-0.5 truncate">
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: chColor }}
                                />
                                <span className="font-medium text-neutral-700 dark:text-neutral-300">
                                  {channel?.name || item.channelId}
                                </span>
                                {item.time && (
                                  <>
                                    <span>·</span>
                                    <span className="flex items-center gap-1">
                                      <Clock className="w-3 h-3 text-neutral-400" />
                                      <span>{item.time}</span>
                                    </span>
                                  </>
                                )}
                                {item.format && (
                                  <>
                                    <span>·</span>
                                    <span className="text-[10px] text-neutral-400">
                                      {item.format}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {/* Stage status pill (High contrast for light & dark mode) */}
                            <span
                              className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 border"
                              style={{
                                backgroundColor: stage?.badgeBg || 'rgba(0,0,0,0.04)',
                                color: stage?.textColor || '#1c1917',
                                borderColor: stage ? `${stage.color}40` : 'rgba(0,0,0,0.08)',
                              }}
                            >
                              {stage?.name || item.stage}
                            </span>

                            {/* Go to calendar direct button */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openCalendarAtDate(item.date);
                              }}
                              className="w-7 h-7 rounded-xl flex items-center justify-center text-neutral-400 hover:text-black dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.08] transition-all cursor-pointer opacity-70 group-hover:opacity-100"
                              title="Ver entrega en el calendario"
                              aria-label="Ver entrega en el calendario"
                            >
                              <Calendar className="w-3.5 h-3.5" />
                            </button>

                            {/* Intuitive Delete Schedule Button (only for assigned owner) */}
                            {(!currentUser || item.assigneeId === currentUser.id) && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  requestConfirm({
                                    title: '¿Retirar de la agenda?',
                                    itemName: `${item.title} · ${channel?.name || item.channelId}`,
                                    description: 'Se quitará esta programación de la Agenda y el Calendario.',
                                    confirmLabel: 'Retirar',
                                    onConfirm: () => removeChannelSchedule(item.fichaId, item.channelId),
                                  });
                                }}
                                className="w-7 h-7 rounded-xl flex items-center justify-center text-neutral-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 transition-all cursor-pointer opacity-70 group-hover:opacity-100"
                                title="Eliminar entrega de la agenda"
                                aria-label="Eliminar entrega"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    {/* Subtle add/schedule slot to balance card height */}
                    <button
                      type="button"
                      onClick={() => openCreateEventModal()}
                      className="w-full p-2.5 rounded-2xl border border-dashed border-black/15 dark:border-white/15 hover:border-black/30 dark:hover:border-white/30 hover:bg-black/[0.02] dark:hover:bg-white/[0.03] flex items-center justify-center gap-2 text-xs font-semibold text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white transition-all cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Programar nueva entrega en calendario</span>
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          {!isEditorialAgendaCollapsed && (
            <div className="mt-4 pt-3 border-t border-black/[0.04] dark:border-white/[0.08] flex items-center justify-between text-[11px] text-neutral-400">
              <span>Zona horaria Bogotá (UTC-5)</span>
              <span>{upcomingSchedule.length} entrega{upcomingSchedule.length === 1 ? '' : 's'} sincronizadas con calendario</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
