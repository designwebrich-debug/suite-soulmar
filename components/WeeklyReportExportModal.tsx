'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  Download,
  ChevronLeft,
  ChevronRight,
  Calendar,
  Check,
  Sparkles,
  FileText,
  Layers,
  CheckCircle2,
  Building2,
  Send,
  Loader2,
} from 'lucide-react';
import {
  EditorialFicha,
  WeeklyTask,
  CompanyIntervention,
  UserProfile,
} from '@/types/soulmar';
import { INITIAL_CHANNELS } from '@/lib/constants';
import {
  getBogotaDateString,
  getWeekMonday,
  getWeekSunday,
  shiftWeek,
  isDateInWeek,
  formatWeekRange,
} from '@/lib/date-utils';
import {
  generateWeeklyReportPDF,
  WeeklyReportPublication,
  WeeklyReportWorkItem,
  WeeklyReportIntervention,
  WeeklyReportMemberSummary,
} from '@/lib/pdf-generator';

interface WeeklyReportExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMonday: string;
  initialChannel: string;
  initialAssignee: string;
  fichas: EditorialFicha[];
  tasks: WeeklyTask[];
  interventions: CompanyIntervention[];
  profiles: UserProfile[];
  onExportSuccess?: (exportedMonday: string) => void;
}

// Compute all data for any given week (Monday..Sunday)
export function computeWeekReportMetrics(
  mondayStr: string,
  channelFilter: string,
  assigneeFilter: string,
  fichas: EditorialFicha[],
  tasks: WeeklyTask[],
  interventions: CompanyIntervention[],
  profiles: UserProfile[]
) {
  const publications: WeeklyReportPublication[] = [];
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
      if (!isDateInWeek(effectiveDate, mondayStr)) return;

      if (channelFilter !== 'all' && ch.channelId !== channelFilter) return;
      const ownerId = ch.publishedBy || f.assigneeId;
      if (assigneeFilter !== 'all' && ownerId !== assigneeFilter) return;

      uniqueFichaIds.add(f.id);
      publications.push({
        fichaId: f.id,
        title: f.title,
        format: f.format,
        channelId: ch.channelId,
        publishedDate: effectiveDate,
        assigneeId: ownerId,
        assigneeName: profiles.find((p) => p.id === ownerId)?.name || ownerId,
        url: ch.publishedUrl,
        coverUrl: f.mainCoverUrl,
      });
    });
  });

  // Sort publications chronologically
  publications.sort((a, b) => a.publishedDate.localeCompare(b.publishedDate));

  // Completed tasks in this week
  const completedTasks = tasks.filter((t) => {
    if (t.status !== 'completada') return false;
    const completedDate = t.completedAt
      ? getBogotaDateString(new Date(t.completedAt))
      : t.dueDate;
    if (!isDateInWeek(completedDate, mondayStr) && !isDateInWeek(t.dueDate, mondayStr)) {
      return false;
    }
    if (assigneeFilter !== 'all' && t.assigneeId !== assigneeFilter) return false;
    return true;
  });

  // Total tasks scoped to this week (for completion %)
  const weekAllTasks = tasks.filter((t) => {
    if (t.status === 'cancelada') return false;
    const completedDate = t.completedAt
      ? getBogotaDateString(new Date(t.completedAt))
      : undefined;
    const inWeek =
      isDateInWeek(t.dueDate, mondayStr) ||
      (completedDate ? isDateInWeek(completedDate, mondayStr) : false);
    if (!inWeek) return false;
    if (assigneeFilter !== 'all' && t.assigneeId !== assigneeFilter) return false;
    return true;
  });

  const completedWork: WeeklyReportWorkItem[] = completedTasks.map((t) => {
    const associatedFicha = fichas.find((f) => f.id === t.fichaId);
    return {
      title: t.title,
      type: 'tarea',
      date: t.completedAt ? getBogotaDateString(new Date(t.completedAt)) : t.dueDate,
      assigneeId: t.assigneeId,
      assigneeName: profiles.find((p) => p.id === t.assigneeId)?.name || t.assigneeId,
      fichaTitle: associatedFicha?.title,
    };
  });

  // Company interventions in this week
  const weekInterventions: WeeklyReportIntervention[] = interventions
    .filter((item) => {
      if (!isDateInWeek(item.date, mondayStr)) return false;
      if (assigneeFilter !== 'all' && item.assigneeId !== assigneeFilter) return false;
      return true;
    })
    .map((item) => ({
      title: item.title,
      category: item.category,
      date: item.date,
      assigneeId: item.assigneeId,
      assigneeName: profiles.find((p) => p.id === item.assigneeId)?.name || item.assigneeId,
      summary: item.summary,
      evidenceUrl: item.evidenceUrl,
    }));

  // Per-member summary
  const teamSummary: WeeklyReportMemberSummary[] = profiles.map((p) => {
    const memberPubs = publications.filter((pub) => pub.assigneeId === p.id).length;
    const memberDone = completedTasks.filter((t) => t.assigneeId === p.id).length;
    const memberTotal = weekAllTasks.filter((t) => t.assigneeId === p.id).length;
    return {
      id: p.id,
      name: p.name,
      roleTitle: p.roleTitle,
      avatarUrl: p.avatarUrl,
      publicationsCount: memberPubs,
      completedTasksCount: memberDone,
      totalTasksCount: Math.max(memberTotal, memberDone),
    };
  });

  return {
    uniquePiecesCount: uniqueFichaIds.size,
    totalPublicationsCount: publications.length,
    completedTasksCount: completedWork.length,
    totalTasksInWeekCount: Math.max(weekAllTasks.length, completedWork.length),
    interventionsCount: weekInterventions.length,
    publications,
    completedWork,
    interventions: weekInterventions,
    teamSummary,
  };
}

export function WeeklyReportExportModal({
  isOpen,
  onClose,
  initialMonday,
  initialChannel,
  initialAssignee,
  fichas,
  tasks,
  interventions,
  profiles,
  onExportSuccess,
}: WeeklyReportExportModalProps) {
  const currentWeekMonday = getWeekMonday();
  const [chosenMonday, setChosenMonday] = useState<string>(initialMonday);
  const [exportChannel, setExportChannel] = useState<string>(initialChannel);
  const [exportAssignee, setExportAssignee] = useState<string>(initialAssignee);
  const [isGenerating, setIsGenerating] = useState(false);

  // Sync defaults each time modal opens
  const [prevWasOpen, setPrevWasOpen] = useState(false);
  if (isOpen && !prevWasOpen) {
    setPrevWasOpen(true);
    setChosenMonday(initialMonday);
    setExportChannel(initialChannel);
    setExportAssignee(initialAssignee);
    setIsGenerating(false);
  } else if (!isOpen && prevWasOpen) {
    setPrevWasOpen(false);
  }

  // Escape to close
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  // Build smart list of recent weeks (last 6) + any historical week with recorded activity
  const candidateWeeks = useMemo(() => {
    const mondaySet = new Set<string>();
    // Always include current week + 5 previous weeks
    for (let i = 0; i < 6; i++) {
      mondaySet.add(shiftWeek(currentWeekMonday, -i));
    }
    // Also add any week that actually has publications, tasks, or interventions
    fichas.forEach((f) => {
      const isFichaPub = f.stage === 'publicada';
      Object.values(f.channels || {}).forEach((ch) => {
        if (ch.status === 'publicada' || isFichaPub) {
          const d =
            ch.publishedDate ||
            ch.scheduledDate ||
            (f.updatedAt ? getBogotaDateString(new Date(f.updatedAt)) : undefined);
          if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
            mondaySet.add(getWeekMonday(d));
          }
        }
      });
    });
    tasks.forEach((t) => {
      if (t.status === 'completada') {
        const d = t.completedAt ? getBogotaDateString(new Date(t.completedAt)) : t.dueDate;
        if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) mondaySet.add(getWeekMonday(d));
      }
    });
    interventions.forEach((item) => {
      if (item.date && /^\d{4}-\d{2}-\d{2}$/.test(item.date)) {
        mondaySet.add(getWeekMonday(item.date));
      }
    });

    const sortedMondays = Array.from(mondaySet).sort((a, b) => b.localeCompare(a));

    return sortedMondays.map((monday) => {
      const stats = computeWeekReportMetrics(
        monday,
        exportChannel,
        exportAssignee,
        fichas,
        tasks,
        interventions,
        profiles
      );
      let relLabel = 'Semana histórica';
      if (monday === currentWeekMonday) relLabel = 'Esta semana';
      else if (monday === shiftWeek(currentWeekMonday, -1)) relLabel = 'Semana pasada';
      else if (monday === shiftWeek(currentWeekMonday, -2)) relLabel = 'Hace 2 semanas';
      else if (monday === shiftWeek(currentWeekMonday, -3)) relLabel = 'Hace 3 semanas';
      else if (monday > currentWeekMonday) relLabel = 'Próxima semana';

      const totalActivity =
        stats.totalPublicationsCount + stats.completedTasksCount + stats.interventionsCount;

      return {
        monday,
        rangeLabel: formatWeekRange(monday),
        relLabel,
        pubs: stats.totalPublicationsCount,
        tasksCount: stats.completedTasksCount,
        intervs: stats.interventionsCount,
        totalActivity,
      };
    });
  }, [currentWeekMonday, fichas, tasks, interventions, profiles, exportChannel, exportAssignee]);

  // Live preview metrics for the currently chosen week
  const preview = useMemo(() => {
    return computeWeekReportMetrics(
      chosenMonday,
      exportChannel,
      exportAssignee,
      fichas,
      tasks,
      interventions,
      profiles
    );
  }, [chosenMonday, exportChannel, exportAssignee, fichas, tasks, interventions, profiles]);

  if (!isOpen) return null;

  const handleDateJump = (dateStr: string) => {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return;
    setChosenMonday(getWeekMonday(dateStr));
  };

  const handleGenerate = async () => {
    if (isGenerating) return;
    setIsGenerating(true);
    try {
      const activeFiltersList: string[] = [];
      if (exportChannel !== 'all') {
        const ch = INITIAL_CHANNELS.find((c) => c.id === exportChannel);
        activeFiltersList.push(`Canal: ${ch?.name || exportChannel.toUpperCase()}`);
      }
      if (exportAssignee !== 'all') {
        const prof = profiles.find((p) => p.id === exportAssignee);
        if (prof) activeFiltersList.push(`Responsable: ${prof.name}`);
      }

      await generateWeeklyReportPDF({
        mondayStr: chosenMonday,
        sundayStr: getWeekSunday(chosenMonday),
        generatedAt: new Date().toLocaleString('es-CO', { timeZone: 'America/Bogota' }),
        uniquePiecesCount: preview.uniquePiecesCount,
        totalPublicationsCount: preview.totalPublicationsCount,
        completedTasksCount: preview.completedTasksCount,
        totalTasksInWeekCount: preview.totalTasksInWeekCount,
        interventionsCount: preview.interventionsCount,
        publications: preview.publications,
        completedWork: preview.completedWork,
        interventions: preview.interventions,
        teamSummary: preview.teamSummary,
        activeFilterSummary: activeFiltersList.length > 0 ? activeFiltersList.join(' · ') : undefined,
      });

      onExportSuccess?.(chosenMonday);
      onClose();
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-report-title"
      className="fixed inset-0 z-[95] bg-black/50 dark:bg-black/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[580px] rounded-[28px] bg-white/95 dark:bg-[#16161C]/95 backdrop-blur-2xl border border-black/[0.08] dark:border-white/[0.12] shadow-[0_28px_80px_rgba(0,0,0,0.24)] dark:shadow-[0_28px_90px_rgba(0,0,0,0.75)] overflow-hidden flex flex-col max-h-[92vh] animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 pt-5 pb-4 flex items-center justify-between border-b border-black/[0.05] dark:border-white/[0.08] shrink-0">
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-2xl flex items-center justify-center shadow-2xs border"
              style={{
                backgroundColor: '#EEF3F8',
                borderColor: '#C9D8E6',
                color: '#233B54',
              }}
            >
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="export-report-title"
                className="text-[16px] font-bold tracking-tight text-neutral-900 dark:text-white leading-tight"
              >
                Descargar Informe Semanal (PDF)
              </h2>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                Elige cualquier semana pasada o actual · Diseño Presentación Apple Bento
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-white/[0.08] text-neutral-500 hover:text-neutral-900 dark:hover:text-white flex items-center justify-center transition-all hover:scale-105 active:scale-95 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 overflow-y-auto space-y-5 custom-scrollbar">
          {/* 1. Direct Week Stepper + Any-Date Picker */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                1. Selecciona la semana del informe
              </label>
              {chosenMonday !== currentWeekMonday && (
                <button
                  type="button"
                  onClick={() => setChosenMonday(currentWeekMonday)}
                  className="text-[11px] font-semibold text-[#6B8CAE] hover:text-[#233B54] dark:text-[#8DA9C4] dark:hover:text-white transition-colors cursor-pointer"
                >
                  Ir a esta semana
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              {/* Stepper */}
              <div className="flex-1 flex items-center justify-between gap-2 p-1.5 rounded-2xl bg-neutral-100/90 dark:bg-white/[0.06] border border-black/[0.05] dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setChosenMonday(shiftWeek(chosenMonday, -1))}
                  className="w-8 h-8 rounded-xl bg-white dark:bg-[#22222B] hover:bg-neutral-50 dark:hover:bg-[#2C2C38] border border-black/[0.06] dark:border-white/10 flex items-center justify-center text-neutral-800 dark:text-white transition-all active:scale-95 cursor-pointer shadow-2xs"
                  title="Semana anterior"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <div className="flex items-center gap-2 px-2 text-center">
                  <Calendar className="w-3.5 h-3.5 text-[#8DA9C4] shrink-0" />
                  <span className="text-xs sm:text-[13px] font-bold text-neutral-900 dark:text-white tracking-tight">
                    {formatWeekRange(chosenMonday)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setChosenMonday(shiftWeek(chosenMonday, 1))}
                  className="w-8 h-8 rounded-xl bg-white dark:bg-[#22222B] hover:bg-neutral-50 dark:hover:bg-[#2C2C38] border border-black/[0.06] dark:border-white/10 flex items-center justify-center text-neutral-800 dark:text-white transition-all active:scale-95 cursor-pointer shadow-2xs"
                  title="Semana siguiente"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Pick any historical date */}
              <div className="relative shrink-0">
                <label className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-white dark:bg-white/[0.05] hover:bg-neutral-50 dark:hover:bg-white/[0.09] border border-neutral-200/90 dark:border-white/10 text-xs font-semibold text-neutral-700 dark:text-neutral-200 cursor-pointer transition-all shadow-2xs">
                  <Calendar className="w-3.5 h-3.5 text-[#8DA9C4]" />
                  <span>Elegir fecha</span>
                  <input
                    type="date"
                    value={chosenMonday}
                    onChange={(e) => handleDateJump(e.target.value)}
                    aria-label="Elegir cualquier fecha para seleccionar su semana"
                    className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* 2. Quick Historical Weeks Picker with Live Activity Badges */}
          <div className="space-y-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block">
              Semanas recientes y con actividad registrada
            </label>
            <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1 custom-scrollbar">
              {candidateWeeks.map((wk) => {
                const isSelected = wk.monday === chosenMonday;
                return (
                  <button
                    key={wk.monday}
                    type="button"
                    onClick={() => setChosenMonday(wk.monday)}
                    className={`w-full px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-2 text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#EEF3F8] dark:bg-[#8DA9C4]/20 border-[#8DA9C4] shadow-2xs'
                        : 'bg-neutral-50/70 dark:bg-white/[0.03] border-black/[0.05] dark:border-white/[0.06] hover:bg-neutral-100/80 dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 border transition-all ${
                          isSelected
                            ? 'bg-[#8DA9C4] border-[#8DA9C4] text-white'
                            : 'border-neutral-300 dark:border-neutral-600'
                        }`}
                      >
                        {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-neutral-900 dark:text-white truncate">
                          {wk.rangeLabel}
                        </div>
                        <div className="text-[10px] font-medium text-neutral-500 dark:text-neutral-400">
                          {wk.relLabel}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {wk.totalActivity > 0 ? (
                        <>
                          {wk.pubs > 0 && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#8DA9C4]/20 text-[#233B54] dark:text-[#C8DDF0]">
                              {wk.pubs} pub
                            </span>
                          )}
                          {wk.tasksCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-black/[0.06] dark:bg-white/10 text-neutral-700 dark:text-neutral-200">
                              {wk.tasksCount} {wk.tasksCount === 1 ? 'tarea' : 'tareas'}
                            </span>
                          )}
                          {wk.intervs > 0 && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-black/[0.06] dark:bg-white/10 text-neutral-700 dark:text-neutral-200">
                              {wk.intervs} int.
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-[10px] text-neutral-400 dark:text-neutral-500 font-medium">
                          Sin registros
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Optional Filters (Responsable & Canal) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block">
                Responsable
              </label>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setExportAssignee('all')}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                    exportAssignee === 'all'
                      ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950'
                      : 'bg-neutral-100 dark:bg-white/[0.06] text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/80 dark:hover:bg-white/[0.12]'
                  }`}
                >
                  Todo el equipo
                </button>
                {profiles.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setExportAssignee(p.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                      exportAssignee === p.id
                        ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950'
                        : 'bg-neutral-100 dark:bg-white/[0.06] text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/80 dark:hover:bg-white/[0.12]'
                    }`}
                  >
                    {p.id === 'mariana-caicedo' ? 'Dra. Mariana' : p.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block">
                Canal
              </label>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setExportChannel('all')}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                    exportChannel === 'all'
                      ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950'
                      : 'bg-neutral-100 dark:bg-white/[0.06] text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/80 dark:hover:bg-white/[0.12]'
                  }`}
                >
                  Todos
                </button>
                {INITIAL_CHANNELS.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setExportChannel(ch.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                      exportChannel === ch.id
                        ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950'
                        : 'bg-neutral-100 dark:bg-white/[0.06] text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/80 dark:hover:bg-white/[0.12]'
                    }`}
                  >
                    {ch.name}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 4. Live Mini Bento Preview of the PDF */}
          <div className="p-3.5 rounded-3xl bg-neutral-100/80 dark:bg-white/[0.04] border border-black/[0.05] dark:border-white/[0.08] space-y-2.5">
            <div className="flex items-center justify-between px-0.5">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                <Sparkles className="w-3 h-3 text-[#8DA9C4]" />
                <span>Vista previa del informe · {formatWeekRange(chosenMonday)}</span>
              </div>
              <span className="text-[10px] font-mono text-neutral-400">A4 Horizontal · Bento</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="p-3 rounded-2xl bg-[#0D0E12] text-white space-y-0.5">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-[#8DA9C4]">
                    Piezas
                  </span>
                  <Layers className="w-3 h-3 text-[#8DA9C4]" />
                </div>
                <div className="text-xl font-bold font-mono">{preview.uniquePiecesCount}</div>
              </div>

              <div
                className="p-3 rounded-2xl text-white space-y-0.5"
                style={{ backgroundColor: '#8DA9C4' }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-white/90">
                    Canales
                  </span>
                  <Send className="w-3 h-3 text-white" />
                </div>
                <div className="text-xl font-bold font-mono">{preview.totalPublicationsCount}</div>
              </div>

              <div className="p-3 rounded-2xl bg-white dark:bg-[#1E1E26] border border-black/[0.05] dark:border-white/10 space-y-0.5">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                    Tareas
                  </span>
                  <CheckCircle2 className="w-3 h-3 text-[#8DA9C4]" />
                </div>
                <div className="text-xl font-bold font-mono text-neutral-900 dark:text-white">
                  {preview.completedTasksCount}
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-[#EEF3F8] dark:bg-[#8DA9C4]/15 border border-[#C9D8E6] dark:border-[#8DA9C4]/30 space-y-0.5">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-[#233B54] dark:text-[#C8DDF0]">
                    Empresa
                  </span>
                  <Building2 className="w-3 h-3 text-[#6B8CAE] dark:text-[#8DA9C4]" />
                </div>
                <div className="text-xl font-bold font-mono text-[#233B54] dark:text-white">
                  {preview.interventionsCount}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="px-6 py-4 border-t border-black/[0.05] dark:border-white/[0.08] bg-neutral-50/70 dark:bg-white/[0.02] flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-full bg-neutral-200/70 hover:bg-neutral-200 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-neutral-700 dark:text-neutral-200 text-xs font-semibold transition-all active:scale-95 cursor-pointer"
          >
            Cancelar
          </button>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={isGenerating}
            className="px-5 py-2.5 rounded-full bg-[#0D0E12] hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-100 text-white dark:text-[#0D0E12] text-xs font-semibold flex items-center gap-2 shadow-sm hover:shadow-md active:scale-95 transition-all cursor-pointer disabled:opacity-60"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Generando presentación PDF...</span>
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" />
                <span>Descargar PDF ({formatWeekRange(chosenMonday)})</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
