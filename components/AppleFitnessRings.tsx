'use client';

import React, { useState } from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { getWeekMonday, isDateInWeek, formatWeekRange } from '@/lib/date-utils';
import { CheckCircle2, Circle, X, AlertCircle } from 'lucide-react';

interface RingData {
  profileId: string;
  name: string;
  roleTitle: string;
  color: string;
  radius: number;
  strokeWidth: number;
  completed: number;
  total: number;
  percent: number;
  tasks: Array<any>;
}

export function AppleFitnessRings() {
  const { profiles, tasks, toggleTaskStatus, openFicha } = useSoulmar();
  const currentMonday = getWeekMonday();
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);

  // Calculate weekly compliance per profile:
  // - tasks assigned with due date between Mon-Sun in America/Bogota
  // - uncompleted tasks rolled over from prior weeks
  // - cancelled tasks excluded
  const rings: RingData[] = profiles.map((p, idx) => {
    const profileTasks = tasks.filter((t) => {
      if (t.assigneeId !== p.id) return false;
      if (t.status === 'cancelada') return false;
      const inCurrentWeek = isDateInWeek(t.dueDate, currentMonday);
      const isRolledOver = t.isRolledOverToCurrentWeek && t.status !== 'completada';
      return inCurrentWeek || isRolledOver;
    });

    const total = profileTasks.length;
    const completed = profileTasks.filter((t) => t.status === 'completada').length;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

    // Outer ring for Rich (#131314 / Dark graphite or Azul Niebla #8DA9C3), inner ring for Mariana (#A78BF7 or #C9CAA4)
    const color = idx === 0 ? '#131314' : '#8DA9C3';
    const radius = idx === 0 ? 38 : 26;

    return {
      profileId: p.id,
      name: p.name,
      roleTitle: p.roleTitle,
      color,
      radius,
      strokeWidth: 9,
      completed,
      total,
      percent,
      tasks: profileTasks,
    };
  });

  const activeModalData = rings.find((r) => r.profileId === selectedProfileId);

  return (
    <div className="card-perla p-5 flex flex-col md:flex-row items-center justify-between gap-6">
      {/* Visual Rings SVG */}
      <div className="flex items-center gap-6">
        <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100" role="img" aria-label="Anillos de cumplimiento semanal">
            {rings.map((ring) => {
              const circumference = 2 * Math.PI * ring.radius;
              const strokeDashoffset = circumference - (ring.percent / 100) * circumference;

              return (
                <g key={ring.profileId}>
                  {/* Background Track */}
                  <circle
                    cx="50"
                    cy="50"
                    r={ring.radius}
                    fill="none"
                    stroke={ring.color}
                    strokeWidth={ring.strokeWidth}
                    opacity="0.15"
                  />
                  {/* Progress Arc */}
                  <circle
                    cx="50"
                    cy="50"
                    r={ring.radius}
                    fill="none"
                    stroke={ring.color}
                    strokeWidth={ring.strokeWidth}
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="round"
                    className="transition-all duration-700 ease-out"
                  />
                </g>
              );
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
            <span className="text-[10px] uppercase font-bold tracking-wider text-neutral-500">Semana</span>
            <span className="text-xs font-semibold text-black">
              {Math.round(rings.reduce((acc, r) => acc + (r.total > 0 ? r.percent : 0), 0) / (rings.filter(r => r.total > 0).length || 1))}%
            </span>
          </div>
        </div>

        {/* Legend / Metrics Cards */}
        <div className="flex flex-col gap-2.5">
          <div className="text-xs font-medium text-neutral-500 uppercase tracking-wider">
            Cumplimiento semanal ({formatWeekRange(currentMonday)})
          </div>
          <div className="flex flex-wrap gap-3">
            {rings.map((ring) => (
              <button
                key={ring.profileId}
                onClick={() => setSelectedProfileId(ring.profileId)}
                className="text-left px-3.5 py-2 rounded-xl bg-white/80 hover:bg-white border border-black/5 shadow-xs transition-all active:scale-98 group cursor-pointer"
                title="Pulsar para ver tareas asignadas"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: ring.color }}
                  />
                  <span className="text-xs font-semibold text-black group-hover:underline">
                    {ring.name}
                  </span>
                </div>
                <div className="text-xs text-neutral-600 mt-0.5">
                  {ring.total === 0 ? (
                    <span className="italic text-neutral-400">Sin tareas esta semana</span>
                  ) : (
                    <span className="font-medium text-black">
                      {ring.completed} de {ring.total} ({ring.percent}%)
                    </span>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Helpful Hint */}
      <div className="hidden lg:block text-right pr-2">
        <p className="text-xs text-neutral-500 max-w-[200px]">
          Pulsa sobre cualquier perfil para auditar sus tareas y cerrar el anillo semanal.
        </p>
      </div>

      {/* Task Details Modal when clicking ring */}
      {activeModalData && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-100">
              <div className="flex items-center gap-2.5">
                <span
                  className="w-3.5 h-3.5 rounded-full"
                  style={{ backgroundColor: activeModalData.color }}
                />
                <div>
                  <h3 className="font-semibold text-base text-black">
                    Tareas de {activeModalData.name}
                  </h3>
                  <p className="text-xs text-neutral-500">
                    {activeModalData.roleTitle} · {activeModalData.completed} de {activeModalData.total} completadas ({activeModalData.percent}%)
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
                      className={`flex items-start justify-between gap-3 p-3 rounded-xl border transition-colors ${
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
                            Vence: {task.dueDate} {task.fichaId && `· Ficha: ${task.fichaId}`}
                          </div>
                        </div>
                      </button>

                      {task.fichaId && (
                        <button
                          onClick={() => {
                            setSelectedProfileId(null);
                            openFicha(task.fichaId);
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
                className="btn-primary text-xs py-2 px-4 cursor-pointer"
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
