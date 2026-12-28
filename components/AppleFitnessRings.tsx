'use client';

import React, { useState } from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { WeeklyTask } from '@/types/soulmar';
import { getWeekMonday, isDateInWeek, formatWeekRange, getBogotaDateString } from '@/lib/date-utils';
import { CheckCircle2, Circle, X, AlertCircle, ArrowRight, BarChart2, Lock, Trash2 } from 'lucide-react';

interface SingleRingProps {
  percent: number;
  color: string;
  size?: number;
  strokeWidth?: number;
}

function SingleProgressRing({
  percent,
  color,
  size = 136,
  strokeWidth = 13,
}: SingleRingProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percent / 100) * circumference;

  return (
    <div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg className="w-full h-full -rotate-90" viewBox={`0 0 ${size} ${size}`}>
        {/* Background Track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          opacity="0.22"
        />
        {/* Progress Arc */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          className="transition-all duration-700 ease-out"
        />
      </svg>
      {/* Centered Percentage with refined weight */}
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <span className="text-2xl font-bold text-neutral-900 font-mono tracking-tight leading-none">
          {percent}%
        </span>
      </div>
    </div>
  );
}

function ComparativeDualRing({
  richPercent,
  marianaPercent,
  size = 236,
}: {
  richPercent: number;
  marianaPercent: number;
  size?: number;
}) {
  const strokeWidth = 18;
  const outerRadius = 100; // Rich (Lima)
  const innerRadius = 75; // Mariana (Lavanda)

  const outerCircumference = 2 * Math.PI * outerRadius;
  const outerOffset = outerCircumference - (richPercent / 100) * outerCircumference;

  const innerCircumference = 2 * Math.PI * innerRadius;
  const innerOffset = innerCircumference - (marianaPercent / 100) * innerCircumference;

  const globalAvg = Math.round((richPercent + marianaPercent) / 2);

  return (
    <div className="relative flex items-center justify-center shrink-0 my-auto" style={{ width: size, height: size }}>
      <svg className="w-full h-full -rotate-90" viewBox="0 0 240 240">
        {/* Outer Ring Background (Lima #C1FF38) */}
        <circle
          cx="120"
          cy="120"
          r={outerRadius}
          fill="none"
          stroke="#C1FF38"
          strokeWidth={strokeWidth}
          opacity="0.24"
        />
        {/* Outer Ring Arc (Lima - Rich Moshé) */}
        <circle
          cx="120"
          cy="120"
          r={outerRadius}
          fill="none"
          stroke="#C1FF38"
          strokeWidth={strokeWidth}
          strokeDasharray={outerCircumference}
          strokeDashoffset={outerOffset}
          strokeLinecap="round"
          className="transition-all duration-700 ease-out"
        />

        {/* Inner Ring Background (Lavanda #A78BF7) */}
        <circle
          cx="120"
          cy="120"
          r={innerRadius}
          fill="none"
          stroke="#A78BF7"
          strokeWidth={strokeWidth}
          opacity="0.24"
        />
        {/* Inner Ring Arc (Lavanda - Dra. Mariana) */}
        <circle
          cx="120"
          cy="120"
          r={innerRadius}
          fill="none"
          stroke="#A78BF7"
          strokeWidth={strokeWidth}
          strokeDasharray={innerCircumference}
          strokeDashoffset={innerOffset}
          strokeLinecap="round"
          className="transition-all duration-700 ease-out"
        />
      </svg>

      {/* Centered Global Percentage with refined size, bold not negrilla tosca */}
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
        <span className="text-[10px] uppercase font-semibold tracking-widest text-neutral-400">
          Global
        </span>
        <span className="text-2xl sm:text-3xl font-bold text-neutral-900 font-mono tracking-tight leading-none mt-1">
          {globalAvg}%
        </span>
      </div>
    </div>
  );
}

export function AppleFitnessRings() {
  const { currentUser, showToast, profiles, tasks, toggleTaskStatus, openFicha, deleteTask, requestConfirm } = useSoulmar();
  const currentMonday = getWeekMonday();
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);

  // Scope tasks for Apple Fitness Rings
  const isTaskInRingScope = (t: WeeklyTask, profileId: string) => {
    if (t.assigneeId !== profileId) return false;
    if (t.status === 'cancelada') return false;
    const inCurrentWeek = isDateInWeek(t.dueDate, currentMonday);
    const wasCompletedThisWeek = Boolean(
      t.completedAt && isDateInWeek(getBogotaDateString(new Date(t.completedAt)), currentMonday)
    );
    const isRolledOver = Boolean(t.isRolledOverToCurrentWeek);
    const isFichaTask = Boolean(t.fichaId);
    return inCurrentWeek || wasCompletedThisWeek || isRolledOver || isFichaTask;
  };

  // Compute profile 1: Rich Moshé (Color LIMA #C1FF38)
  const richProfile = profiles.find((p) => p.id === 'rich-moshe') || profiles[0];
  const richTasks = tasks.filter((t) => isTaskInRingScope(t, richProfile.id));
  const richTotal = richTasks.length;
  const richCompleted = richTasks.filter((t) => t.status === 'completada').length;
  const richPercent = richTotal > 0 ? Math.round((richCompleted / richTotal) * 100) : 0;

  // Compute profile 2: Dra. Mariana Caicedo (Color LAVANDA #A78BF7)
  const marianaProfile = profiles.find((p) => p.id === 'mariana-caicedo') || profiles[1];
  const marianaTasks = tasks.filter((t) => isTaskInRingScope(t, marianaProfile.id));
  const marianaTotal = marianaTasks.length;
  const marianaCompleted = marianaTasks.filter((t) => t.status === 'completada').length;
  const marianaPercent = marianaTotal > 0 ? Math.round((marianaCompleted / marianaTotal) * 100) : 0;

  const todayBogota = getBogotaDateString();
  const sortTasksByProximity = (taskList: typeof tasks) => {
    return [...taskList].sort((a, b) => {
      if (a.status !== b.status) {
        return a.status === 'completada' ? 1 : -1;
      }
      const timeA = new Date(a.dueDate + 'T00:00:00').getTime();
      const timeB = new Date(b.dueDate + 'T00:00:00').getTime();
      const todayTime = new Date(todayBogota + 'T00:00:00').getTime();
      const diffA = Math.round((timeA - todayTime) / 86400000);
      const diffB = Math.round((timeB - todayTime) / 86400000);

      const rankA = diffA === 0 ? 0 : diffA > 0 ? 1 : 2;
      const rankB = diffB === 0 ? 0 : diffB > 0 ? 1 : 2;

      if (rankA !== rankB) return rankA - rankB;
      if (rankA === 1) return diffA - diffB;
      if (rankA === 2) return diffB - diffA;
      return a.title.localeCompare(b.title);
    });
  };

  // Active modal data
  const isRichSelected = selectedProfileId === richProfile.id;
  const activeModalData = selectedProfileId
    ? {
        profile: isRichSelected ? richProfile : marianaProfile,
        color: isRichSelected ? '#C1FF38' : '#A78BF7',
        colorBadge: isRichSelected ? 'bg-[#C1FF38] text-[#131314]' : 'bg-[#A78BF7] text-white',
        tasks: sortTasksByProximity(isRichSelected ? richTasks : marianaTasks),
        completed: isRichSelected ? richCompleted : marianaCompleted,
        total: isRichSelected ? richTotal : marianaTotal,
        percent: isRichSelected ? richPercent : marianaPercent,
      }
    : null;

  return (
    <div className="space-y-2">
      {/* Three Columns Grid: Card Rich (Lima) | Card Comparativa (Dual Ring) | Card Dra. Mariana (Lavanda) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
        {/* CARD 1: RICH MOSHÉ (Color LIMA #C1FF38) */}
        <div
          onClick={() => setSelectedProfileId(richProfile.id)}
          className="card-perla bg-white p-6 flex flex-col justify-between hover:scale-[1.01] active:scale-[0.99] transition-all cursor-pointer relative overflow-hidden group shadow-2xs hover:shadow-xs"
        >
          <div>
            {/* Header: Foto a la izquierda, nombre y rol al lado, todo el grupo 100% centrado a la caja (h-14 para alineación horizontal perfecta) */}
            <div className="h-14 flex items-center justify-center gap-3.5">
              <img
                src={richProfile.avatarUrl}
                alt={richProfile.name}
                className="w-12 h-12 rounded-full object-contain p-1 border border-black/10 bg-white shadow-2xs shrink-0"
              />
              <div className="text-left flex flex-col justify-center">
                <h4 className="font-bold text-[15px] text-black group-hover:underline leading-tight">
                  {richProfile.name}
                </h4>
                <span className="text-xs text-neutral-400 font-medium block mt-1">
                  {richProfile.roleTitle}
                </span>
              </div>
            </div>

            {/* Circle & Metrics - Centrado */}
            <div className="flex flex-col items-center justify-center my-4 text-center">
              <SingleProgressRing percent={richPercent} color="#C1FF38" size={136} strokeWidth={13} />
              <div className="mt-3.5 space-y-0.5">
                <div className="text-xl font-bold font-mono text-black">
                  {richCompleted} <span className="text-xs font-normal text-neutral-400">de {richTotal}</span>
                </div>
                <div className="text-xs text-neutral-600 font-medium">
                  {richTotal === 0 ? 'Sin tareas asignadas' : `${richPercent}% completado`}
                </div>
                <div className="text-[11px] text-neutral-400 pt-0.5">
                  {richTotal - richCompleted === 0 ? '¡Anillo cerrado! 🎉' : `${richTotal - richCompleted} pendiente(s)`}
                </div>
              </div>
            </div>
          </div>

          {/* Botón Auditar tareas sutil en verde lima sin línea separadora */}
          <div className="flex justify-center pt-2">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setSelectedProfileId(richProfile.id);
              }}
              className="px-5 py-2 rounded-full text-xs font-semibold bg-[#C1FF38] text-[#131314] hover:brightness-105 active:scale-95 transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer"
            >
              <span>Auditar tareas</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#131314]" />
            </button>
          </div>
        </div>

        {/* CARD 2 (CENTER): COMPARATIVA DE PROGRESO */}
        <div className="card-perla bg-white p-6 flex flex-col justify-between relative overflow-hidden border border-neutral-200/80 shadow-xs">
          {/* Header 100% centrado con fecha alineada y centrada abajo (h-14 para alineación horizontal perfecta) */}
          <div className="h-14 flex flex-col items-center justify-center text-center">
            <div className="flex items-center justify-center gap-1.5 leading-tight">
              <BarChart2 className="w-4 h-4 text-black shrink-0" />
              <span className="font-bold text-[14px] uppercase tracking-wider text-black">
                Comparativa Semanal
              </span>
            </div>
            <span className="text-xs font-mono text-neutral-400 block mt-1">
              {formatWeekRange(currentMonday)}
            </span>
          </div>

          {/* Círculo Dual agrandado con trazo dinámico y mayor presencia visual */}
          <div className="flex-1 flex flex-col items-center justify-center my-3 text-center">
            <ComparativeDualRing
              richPercent={richPercent}
              marianaPercent={marianaPercent}
              size={236}
            />
          </div>

          {/* Footer: Resumen sin línea separadora */}
          <div className="text-xs text-neutral-600 font-medium text-center flex items-center justify-center gap-1.5 pt-2">
            <span>Total equipo:</span>
            <strong className="text-black font-mono text-sm">{richCompleted + marianaCompleted}</strong>
            <span>de</span>
            <strong className="text-black font-mono text-sm">{richTotal + marianaTotal}</strong>
            <span>tareas cerradas</span>
          </div>
        </div>

        {/* CARD 3: DRA. MARIANA (Color LAVANDA #A78BF7) */}
        <div
          onClick={() => setSelectedProfileId(marianaProfile.id)}
          className="card-perla bg-white p-6 flex flex-col justify-between hover:scale-[1.01] active:scale-[0.99] transition-all cursor-pointer relative overflow-hidden group shadow-2xs hover:shadow-xs"
        >
          <div>
            {/* Header: Foto a la izquierda, nombre y rol al lado, todo el grupo 100% centrado a la caja (h-14 para alineación horizontal perfecta) */}
            <div className="h-14 flex items-center justify-center gap-3.5">
              <img
                src={marianaProfile.avatarUrl}
                alt="Dra. Mariana"
                className="w-12 h-12 rounded-full object-cover border border-black/10 bg-white shadow-2xs shrink-0"
              />
              <div className="text-left flex flex-col justify-center">
                <h4 className="font-bold text-[15px] text-black group-hover:underline leading-tight">
                  Dra. Mariana
                </h4>
                <span className="text-xs text-neutral-400 font-medium block mt-1">
                  {marianaProfile.roleTitle}
                </span>
              </div>
            </div>

            {/* Circle & Metrics - Centrado */}
            <div className="flex flex-col items-center justify-center my-4 text-center">
              <SingleProgressRing percent={marianaPercent} color="#A78BF7" size={136} strokeWidth={13} />
              <div className="mt-3.5 space-y-0.5">
                <div className="text-xl font-bold font-mono text-black">
                  {marianaCompleted} <span className="text-xs font-normal text-neutral-400">de {marianaTotal}</span>
                </div>
                <div className="text-xs text-neutral-600 font-medium">
                  {marianaTotal === 0 ? 'Sin tareas asignadas' : `${marianaPercent}% completado`}
                </div>
                <div className="text-[11px] text-neutral-400 pt-0.5">
                  {marianaTotal - marianaCompleted === 0 ? '¡Anillo cerrado! 🎉' : `${marianaTotal - marianaCompleted} pendiente(s)`}
                </div>
              </div>
            </div>
          </div>

          {/* Botón Auditar tareas sutil en lavanda sin línea separadora */}
          <div className="flex justify-center pt-2">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setSelectedProfileId(marianaProfile.id);
              }}
              className="px-5 py-2 rounded-full text-xs font-semibold bg-[#A78BF7] text-white hover:brightness-105 active:scale-95 transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer"
            >
              <span>Auditar tareas</span>
              <ArrowRight className="w-3.5 h-3.5 text-white" />
            </button>
          </div>
        </div>
      </div>

      {/* Task Details Modal when clicking on any card */}
      {activeModalData && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/45 dark:bg-black/75 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedProfileId(null);
          }}
        >
          <div className="bg-white/95 dark:bg-[#1C1C22]/95 backdrop-blur-2xl rounded-[28px] max-w-lg w-full p-6 border border-black/[0.08] dark:border-white/[0.12] shadow-[0_28px_80px_rgba(0,0,0,0.28)] dark:shadow-[0_28px_80px_rgba(0,0,0,0.8)] animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-100 dark:border-white/10">
              <div className="flex items-center gap-3">
                <span
                  className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/15 dark:border-white/20"
                  style={{ backgroundColor: activeModalData.color }}
                />
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-base text-[#131314] dark:text-white">
                      Tareas de {activeModalData.profile.id === 'mariana-caicedo' ? 'Dra. Mariana' : activeModalData.profile.name}
                    </h3>
                    {currentUser?.id !== activeModalData.profile.id && (
                      <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30">
                        Solo lectura
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    {activeModalData.profile.roleTitle} · {activeModalData.completed} de {activeModalData.total} completadas ({activeModalData.percent}%)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProfileId(null)}
                aria-label="Cerrar ventana"
                className="w-8 h-8 rounded-full flex items-center justify-center bg-[#F5F5F7] dark:bg-white/10 text-neutral-500 dark:text-neutral-300 hover:text-black dark:hover:text-white hover:bg-neutral-200/70 dark:hover:bg-white/15 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="py-4 max-h-[60vh] overflow-y-auto space-y-2 pr-1">
              {activeModalData.tasks.length === 0 ? (
                <div className="text-center py-8 text-neutral-400 dark:text-neutral-500 text-sm">
                  <AlertCircle className="w-8 h-8 mx-auto mb-2 text-neutral-300 dark:text-neutral-600" />
                  Sin tareas asignadas en esta semana operativa.
                </div>
              ) : (
                activeModalData.tasks.map((task) => {
                  const isDone = task.status === 'completada';
                  const isMine = currentUser?.id === task.assigneeId;

                  return (
                    <div
                      key={task.id}
                      className={`flex items-start justify-between gap-3 p-3.5 rounded-2xl border transition-colors ${
                        isDone
                          ? 'bg-[#F5F5F7]/90 dark:bg-white/[0.04] border-neutral-200/80 dark:border-white/[0.08]'
                          : 'bg-white dark:bg-white/[0.08] border-neutral-200 dark:border-white/[0.14]'
                      }`}
                    >
                      <div className="flex items-start gap-3 text-left flex-1 min-w-0">
                        <button
                          type="button"
                          onClick={() => {
                            if (!isMine) {
                              showToast(`Esta tarea le corresponde a ${activeModalData.profile.name}. Solo su perfil puede marcarla.`);
                              return;
                            }
                            toggleTaskStatus(task.id);
                          }}
                          disabled={!isMine}
                          className={`mt-0.5 shrink-0 ${isMine ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'}`}
                          title={isMine ? (isDone ? 'Marcar como pendiente' : 'Marcar como completada') : `Modo solo lectura: tarea de ${activeModalData.profile.name}`}
                        >
                          {isDone ? (
                            <CheckCircle2
                              className={`w-5 h-5 shrink-0 ${
                                isRichSelected
                                  ? 'text-[#131314] dark:text-[#C1FF38]'
                                  : 'text-[#7C3AED] dark:text-[#A78BF7]'
                              }`}
                            />
                          ) : isMine ? (
                            <Circle className="w-5 h-5 text-neutral-400 dark:text-neutral-500 hover:text-black dark:hover:text-white shrink-0 transition-colors" />
                          ) : (
                            <Lock className="w-4 h-4 text-neutral-400 dark:text-neutral-500 shrink-0 mt-0.5" />
                          )}
                        </button>

                        <div className="min-w-0 flex-1">
                          <div
                            onClick={() => {
                              if (!isMine) {
                                showToast(`Esta tarea le corresponde a ${activeModalData.profile.name}. Solo su perfil puede marcarla.`);
                                return;
                              }
                              toggleTaskStatus(task.id);
                            }}
                            className={`text-sm font-medium truncate ${
                              isDone
                                ? 'line-through text-neutral-500 dark:text-neutral-400'
                                : isMine
                                ? 'text-[#131314] dark:text-white cursor-pointer'
                                : 'text-neutral-700 dark:text-neutral-200 cursor-default'
                            }`}
                          >
                            {task.title}
                          </div>
                          <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 break-words">
                            Vence: {task.dueDate} {task.fichaId && `· Ficha: #${task.fichaId}`} {!isMine && '· (Solo lectura)'}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 mt-1">
                        {task.fichaId && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedProfileId(null);
                              if (task.fichaId) openFicha(task.fichaId);
                            }}
                            className="text-xs font-semibold text-neutral-700 hover:text-black dark:text-neutral-200 dark:hover:text-white underline underline-offset-2 cursor-pointer"
                          >
                            Ver ficha
                          </button>
                        )}
                        {isMine && (
                          <button
                            type="button"
                            onClick={() => {
                              requestConfirm({
                                title: '¿Eliminar tarea?',
                                itemName: task.title,
                                description: 'Esta tarea se eliminará permanentemente.',
                                confirmLabel: 'Eliminar',
                                onConfirm: () => deleteTask(task.id),
                              });
                            }}
                            className="p-1.5 rounded-full text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors cursor-pointer"
                            title="Eliminar tarea definitivamente"
                          >
                            <Trash2 className="w-3.5 h-3.5 stroke-[1.8]" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-3.5 border-t border-neutral-100 dark:border-white/10 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedProfileId(null)}
                className="px-5 py-2 rounded-full text-xs font-semibold bg-[#131314] hover:bg-[#262629] text-white dark:bg-white dark:hover:bg-neutral-200 dark:text-[#131314] transition-all active:scale-95 cursor-pointer shadow-xs"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
