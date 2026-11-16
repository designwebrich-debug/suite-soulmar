'use client';

import React, { useState } from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { getWeekMonday, isDateInWeek, formatWeekRange } from '@/lib/date-utils';
import { CheckCircle2, Circle, X, AlertCircle, ArrowRight, BarChart2 } from 'lucide-react';

interface SingleRingProps {
  percent: number;
  color: string;
  size?: number;
  strokeWidth?: number;
}

function SingleProgressRing({
  percent,
  color,
  size = 88,
  strokeWidth = 8,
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
          opacity="0.2"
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
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <span className="text-base font-bold text-black font-mono">
          {percent}%
        </span>
      </div>
    </div>
  );
}

function ComparativeDualRing({
  richPercent,
  marianaPercent,
  size = 96,
}: {
  richPercent: number;
  marianaPercent: number;
  size?: number;
}) {
  const strokeWidth = 7;
  const outerRadius = 40; // Rich (Lima)
  const innerRadius = 28; // Mariana (Lavanda)

  const outerCircumference = 2 * Math.PI * outerRadius;
  const outerOffset = outerCircumference - (richPercent / 100) * outerCircumference;

  const innerCircumference = 2 * Math.PI * innerRadius;
  const innerOffset = innerCircumference - (marianaPercent / 100) * innerCircumference;

  const globalAvg = Math.round((richPercent + marianaPercent) / 2);

  return (
    <div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
        {/* Outer Ring Background (Lima #C1FF38) */}
        <circle
          cx="50"
          cy="50"
          r={outerRadius}
          fill="none"
          stroke="#C1FF38"
          strokeWidth={strokeWidth}
          opacity="0.25"
        />
        {/* Outer Ring Arc (Lima - Rich Moshe) */}
        <circle
          cx="50"
          cy="50"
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
          cx="50"
          cy="50"
          r={innerRadius}
          fill="none"
          stroke="#A78BF7"
          strokeWidth={strokeWidth}
          opacity="0.25"
        />
        {/* Inner Ring Arc (Lavanda - Dra. Mariana) */}
        <circle
          cx="50"
          cy="50"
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

      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
        <span className="text-[9px] uppercase font-bold tracking-wider text-neutral-400">
          Global
        </span>
        <span className="text-sm font-bold text-black font-mono leading-none">
          {globalAvg}%
        </span>
      </div>
    </div>
  );
}

export function AppleFitnessRings() {
  const { profiles, tasks, toggleTaskStatus, openFicha } = useSoulmar();
  const currentMonday = getWeekMonday();
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);

  // Compute profile 1: Rich Moshe (Color LIMA #C1FF38)
  const richProfile = profiles.find((p) => p.id === 'rich-moshe') || profiles[0];
  const richTasks = tasks.filter((t) => {
    if (t.assigneeId !== richProfile.id) return false;
    if (t.status === 'cancelada') return false;
    const inCurrentWeek = isDateInWeek(t.dueDate, currentMonday);
    const isRolledOver = t.isRolledOverToCurrentWeek && t.status !== 'completada';
    return inCurrentWeek || isRolledOver;
  });
  const richTotal = richTasks.length;
  const richCompleted = richTasks.filter((t) => t.status === 'completada').length;
  const richPercent = richTotal > 0 ? Math.round((richCompleted / richTotal) * 100) : 0;

  // Compute profile 2: Dra. Mariana Caicedo (Color LAVANDA #A78BF7)
  const marianaProfile = profiles.find((p) => p.id === 'mariana-caicedo') || profiles[1];
  const marianaTasks = tasks.filter((t) => {
    if (t.assigneeId !== marianaProfile.id) return false;
    if (t.status === 'cancelada') return false;
    const inCurrentWeek = isDateInWeek(t.dueDate, currentMonday);
    const isRolledOver = t.isRolledOverToCurrentWeek && t.status !== 'completada';
    return inCurrentWeek || isRolledOver;
  });
  const marianaTotal = marianaTasks.length;
  const marianaCompleted = marianaTasks.filter((t) => t.status === 'completada').length;
  const marianaPercent = marianaTotal > 0 ? Math.round((marianaCompleted / marianaTotal) * 100) : 0;

  // Active modal data
  const isRichSelected = selectedProfileId === richProfile.id;
  const activeModalData = selectedProfileId
    ? {
        profile: isRichSelected ? richProfile : marianaProfile,
        color: isRichSelected ? '#C1FF38' : '#A78BF7',
        colorBadge: isRichSelected ? 'bg-[#C1FF38] text-[#131314]' : 'bg-[#A78BF7] text-white',
        tasks: isRichSelected ? richTasks : marianaTasks,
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
          className="card-perla p-5 flex flex-col justify-between hover:scale-[1.01] active:scale-[0.99] transition-all cursor-pointer relative overflow-hidden group shadow-2xs hover:shadow-xs"
        >
          {/* Subtle top accent line in Lima */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-[#C1FF38]" />

          <div>
            {/* Header with Avatar and Badge */}
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <img
                  src={richProfile.avatarUrl}
                  alt={richProfile.name}
                  className="w-10 h-10 rounded-full object-cover border border-black/10 bg-white shadow-2xs"
                />
                <div>
                  <h4 className="font-bold text-sm text-black group-hover:underline">
                    {richProfile.name}
                  </h4>
                  <span className="text-[11px] text-neutral-500 font-medium">
                    {richProfile.roleTitle}
                  </span>
                </div>
              </div>

              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#C1FF38] text-[#131314] shadow-2xs">
                Lima
              </span>
            </div>

            {/* Circle & Metrics */}
            <div className="flex items-center gap-4 py-2">
              <SingleProgressRing percent={richPercent} color="#C1FF38" />
              <div>
                <div className="text-xl font-bold font-mono text-black">
                  {richCompleted} <span className="text-xs font-normal text-neutral-500">de {richTotal}</span>
                </div>
                <div className="text-xs text-neutral-600 font-medium mt-0.5">
                  {richTotal === 0 ? 'Sin tareas asignadas' : `${richPercent}% completado`}
                </div>
                <div className="text-[11px] text-neutral-400 mt-1">
                  {richTotal - richCompleted === 0 ? '¡Anillo cerrado! 🎉' : `${richTotal - richCompleted} pendiente(s)`}
                </div>
              </div>
            </div>
          </div>

          <div className="pt-3 mt-3 border-t border-black/5 flex items-center justify-between text-xs font-semibold text-neutral-700 group-hover:text-black">
            <span>Auditar tareas</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </div>

        {/* CARD 2 (CENTER): COMPARATIVA DE PROGRESO */}
        <div className="card-perla p-5 flex flex-col justify-between relative overflow-hidden bg-white/90 border border-neutral-200/80 shadow-xs">
          {/* Dual gradient accent line (Lima to Lavanda) */}
          <div
            className="absolute top-0 left-0 right-0 h-1"
            style={{
              background: 'linear-gradient(90deg, #C1FF38 0%, #A78BF7 100%)',
            }}
          />

          <div>
            {/* Header */}
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-black/5">
              <div className="flex items-center gap-1.5">
                <BarChart2 className="w-4 h-4 text-black" />
                <span className="text-xs font-bold uppercase tracking-wider text-black">
                  Comparativa Semanal
                </span>
              </div>
              <span className="text-[10px] font-mono text-neutral-400">
                {formatWeekRange(currentMonday)}
              </span>
            </div>

            {/* Central Dual Ring */}
            <div className="flex flex-col items-center justify-center py-2">
              <ComparativeDualRing
                richPercent={richPercent}
                marianaPercent={marianaPercent}
              />
            </div>

            {/* Comparative Breakdown */}
            <div className="space-y-1.5 mt-2">
              {/* Rich (Lima) */}
              <div className="flex items-center justify-between text-xs px-2.5 py-1 rounded-lg bg-neutral-50 border border-neutral-100">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#C1FF38] border border-black/20" />
                  <span className="font-semibold text-neutral-800">Rich Moshe</span>
                </div>
                <span className="font-mono font-bold text-black">{richPercent}% ({richCompleted}/{richTotal})</span>
              </div>

              {/* Mariana (Lavanda) */}
              <div className="flex items-center justify-between text-xs px-2.5 py-1 rounded-lg bg-neutral-50 border border-neutral-100">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#A78BF7] border border-black/20" />
                  <span className="font-semibold text-neutral-800">Dra. Mariana</span>
                </div>
                <span className="font-mono font-bold text-black">{marianaPercent}% ({marianaCompleted}/{marianaTotal})</span>
              </div>
            </div>
          </div>

          <div className="text-[11px] text-neutral-400 text-center pt-3 border-t border-black/5">
            Total equipo: <strong className="text-black font-mono">{richCompleted + marianaCompleted}</strong> de <strong className="text-black font-mono">{richTotal + marianaTotal}</strong> tareas cerradas
          </div>
        </div>

        {/* CARD 3: DRA. MARIANA CAICEDO (Color LAVANDA #A78BF7) */}
        <div
          onClick={() => setSelectedProfileId(marianaProfile.id)}
          className="card-perla p-5 flex flex-col justify-between hover:scale-[1.01] active:scale-[0.99] transition-all cursor-pointer relative overflow-hidden group shadow-2xs hover:shadow-xs"
        >
          {/* Subtle top accent line in Lavanda */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-[#A78BF7]" />

          <div>
            {/* Header with Avatar and Badge */}
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <img
                  src={marianaProfile.avatarUrl}
                  alt={marianaProfile.name}
                  className="w-10 h-10 rounded-full object-cover border border-black/10 bg-white shadow-2xs"
                />
                <div>
                  <h4 className="font-bold text-sm text-black group-hover:underline">
                    {marianaProfile.name}
                  </h4>
                  <span className="text-[11px] text-neutral-500 font-medium">
                    {marianaProfile.roleTitle}
                  </span>
                </div>
              </div>

              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#A78BF7] text-white shadow-2xs">
                Lavanda
              </span>
            </div>

            {/* Circle & Metrics */}
            <div className="flex items-center gap-4 py-2">
              <SingleProgressRing percent={marianaPercent} color="#A78BF7" />
              <div>
                <div className="text-xl font-bold font-mono text-black">
                  {marianaCompleted} <span className="text-xs font-normal text-neutral-500">de {marianaTotal}</span>
                </div>
                <div className="text-xs text-neutral-600 font-medium mt-0.5">
                  {marianaTotal === 0 ? 'Sin tareas asignadas' : `${marianaPercent}% completado`}
                </div>
                <div className="text-[11px] text-neutral-400 mt-1">
                  {marianaTotal - marianaCompleted === 0 ? '¡Anillo cerrado! 🎉' : `${marianaTotal - marianaCompleted} pendiente(s)`}
                </div>
              </div>
            </div>
          </div>

          <div className="pt-3 mt-3 border-t border-black/5 flex items-center justify-between text-xs font-semibold text-neutral-700 group-hover:text-black">
            <span>Auditar tareas</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </div>
      </div>

      {/* Task Details Modal when clicking on any card */}
      {activeModalData && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-100">
              <div className="flex items-center gap-3">
                <span
                  className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/20"
                  style={{ backgroundColor: activeModalData.color }}
                />
                <div>
                  <h3 className="font-semibold text-base text-black">
                    Tareas de {activeModalData.profile.name}
                  </h3>
                  <p className="text-xs text-neutral-500">
                    {activeModalData.profile.roleTitle} · {activeModalData.completed} de {activeModalData.total} completadas ({activeModalData.percent}%)
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedProfileId(null)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 hover:text-black hover:bg-neutral-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-4 max-h-[60vh] overflow-y-auto space-y-2">
              {activeModalData.tasks.length === 0 ? (
                <div className="text-center py-8 text-neutral-400 text-sm">
                  <AlertCircle className="w-8 h-8 mx-auto mb-2 text-neutral-300" />
                  Sin tareas asignadas en esta semana operativa.
                </div>
              ) : (
                activeModalData.tasks.map((task) => {
                  const isDone = task.status === 'completada';
                  return (
                    <div
                      key={task.id}
                      className={`flex items-start justify-between gap-3 p-3.5 rounded-2xl border transition-colors ${
                        isDone ? 'bg-neutral-50 border-neutral-100' : 'bg-white border-neutral-200'
                      }`}
                    >
                      <button
                        onClick={() => toggleTaskStatus(task.id)}
                        className="flex items-start gap-3 text-left flex-1 cursor-pointer group"
                      >
                        {isDone ? (
                          <CheckCircle2 className="w-5 h-5 text-black shrink-0 mt-0.5" />
                        ) : (
                          <Circle className="w-5 h-5 text-neutral-400 group-hover:text-black shrink-0 mt-0.5 transition-colors" />
                        )}
                        <div>
                          <div className={`text-sm font-medium ${isDone ? 'line-through text-neutral-400' : 'text-black'}`}>
                            {task.title}
                          </div>
                          <div className="text-xs text-neutral-500 mt-0.5">
                            Vence: {task.dueDate} {task.fichaId && `· Ficha: #${task.fichaId}`}
                          </div>
                        </div>
                      </button>

                      {task.fichaId && (
                        <button
                          onClick={() => {
                            setSelectedProfileId(null);
                            if (task.fichaId) openFicha(task.fichaId);
                          }}
                          className="text-xs font-semibold text-neutral-700 hover:text-black underline shrink-0 mt-1 cursor-pointer"
                        >
                          Ver ficha
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-3 border-t border-neutral-100 flex justify-end">
              <button
                onClick={() => setSelectedProfileId(null)}
                className="btn-primary text-xs py-2 px-5 cursor-pointer"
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
