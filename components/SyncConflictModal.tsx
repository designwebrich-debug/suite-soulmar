'use client';

import React, { useEffect, useState } from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { AlertTriangle, Cloud, GitMerge, Laptop, Loader2, ShieldAlert } from 'lucide-react';

export function SyncConflictModal() {
  const { syncConflict, resolveSyncConflict } = useSoulmar();
  const [resolvingMode, setResolvingMode] = useState<'merge' | 'server' | 'local' | null>(null);

  useEffect(() => {
    if (!syncConflict) {
      setResolvingMode(null);
    }
  }, [syncConflict]);

  if (!syncConflict) return null;

  const handleChoose = async (mode: 'merge' | 'server' | 'local') => {
    if (resolvingMode) return;
    setResolvingMode(mode);
    try {
      await resolveSyncConflict(mode);
    } finally {
      setResolvingMode(null);
    }
  };

  const serverCount = {
    fichas: syncConflict.serverPayload?.fichas?.length ?? 0,
    tasks: syncConflict.serverPayload?.tasks?.length ?? 0,
    expenses: syncConflict.serverPayload?.financeExpenses?.length ?? 0,
    vasijas: syncConflict.serverPayload?.financeVasijas?.length ?? 0,
  };

  const localCount = {
    fichas: syncConflict.localPayload.fichas.length,
    tasks: syncConflict.localPayload.tasks.length,
    expenses: syncConflict.localPayload.financeExpenses?.length ?? 0,
    vasijas: syncConflict.localPayload.financeVasijas?.length ?? 0,
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sync-conflict-title"
      className="fixed inset-0 z-[95] bg-black/55 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div className="bg-white/95 dark:bg-[#16161B]/95 backdrop-blur-2xl border border-black/10 dark:border-white/15 rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#FFC876]/25 border border-[#FFC876]/50 flex items-center justify-center text-[#131314] dark:text-[#FFC876] shrink-0">
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              <ShieldAlert className="w-3.5 h-3.5 text-[#8DA9C3]" aria-hidden="true" />
              <span>Conflicto de sincronización (HTTP 409)</span>
            </span>
            <h2
              id="sync-conflict-title"
              className="text-lg font-bold text-[#131314] dark:text-white mt-0.5"
            >
              Se detectaron cambios simultáneos en la nube
            </h2>
            <p className="text-xs text-neutral-600 dark:text-neutral-300 mt-1 leading-relaxed">
              Otro navegador o miembro del equipo guardó la revisión{' '}
              <strong className="text-[#131314] dark:text-white">#{syncConflict.serverRevision}</strong>{' '}
              mientras editabas sobre la revisión{' '}
              <strong className="text-[#131314] dark:text-white">#{syncConflict.baseRevision}</strong>.
              Elige cómo resolverlo sin perder información.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-white/[0.04] border border-neutral-200/80 dark:border-white/10 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#131314] dark:text-white">
              <Cloud className="w-3.5 h-3.5 text-[#8DA9C3]" aria-hidden="true" />
              <span>Nube (rev. #{syncConflict.serverRevision})</span>
            </div>
            <dl className="text-xs text-neutral-600 dark:text-neutral-300 space-y-1">
              <div className="flex justify-between">
                <dt>Fichas</dt>
                <dd className="font-semibold">{serverCount.fichas}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Tareas</dt>
                <dd className="font-semibold">{serverCount.tasks}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Gastos / Vasijas</dt>
                <dd className="font-semibold">
                  {serverCount.expenses} / {serverCount.vasijas}
                </dd>
              </div>
            </dl>
          </div>

          <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-white/[0.04] border border-neutral-200/80 dark:border-white/10 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#131314] dark:text-white">
              <Laptop className="w-3.5 h-3.5 text-[#A78BF7]" aria-hidden="true" />
              <span>Este dispositivo</span>
            </div>
            <dl className="text-xs text-neutral-600 dark:text-neutral-300 space-y-1">
              <div className="flex justify-between">
                <dt>Fichas</dt>
                <dd className="font-semibold">{localCount.fichas}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Tareas</dt>
                <dd className="font-semibold">{localCount.tasks}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Gastos / Vasijas</dt>
                <dd className="font-semibold">
                  {localCount.expenses} / {localCount.vasijas}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            disabled={resolvingMode !== null}
            onClick={() => handleChoose('merge')}
            className="w-full py-3 px-4 rounded-full bg-[#131314] dark:bg-white text-white dark:text-[#131314] text-xs font-semibold flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-50 transition-all cursor-pointer"
          >
            {resolvingMode === 'merge' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <GitMerge className="w-4 h-4" />
            )}
            <span>Combinar ambos cambios (Recomendado)</span>
          </button>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={resolvingMode !== null}
              onClick={() => handleChoose('server')}
              className="py-2.5 px-4 rounded-full border border-neutral-300 dark:border-white/15 bg-white dark:bg-white/[0.05] text-xs font-semibold text-[#131314] dark:text-white hover:border-[#131314] dark:hover:border-white/40 disabled:opacity-50 transition-all cursor-pointer flex items-center justify-center gap-1.5"
            >
              {resolvingMode === 'server' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Cloud className="w-3.5 h-3.5 text-[#8DA9C3]" />
              )}
              <span>Usar versión nube</span>
            </button>

            <button
              type="button"
              disabled={resolvingMode !== null}
              onClick={() => handleChoose('local')}
              className="py-2.5 px-4 rounded-full border border-neutral-300 dark:border-white/15 bg-white dark:bg-white/[0.05] text-xs font-semibold text-[#131314] dark:text-white hover:border-[#131314] dark:hover:border-white/40 disabled:opacity-50 transition-all cursor-pointer flex items-center justify-center gap-1.5"
            >
              {resolvingMode === 'local' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Laptop className="w-3.5 h-3.5 text-[#A78BF7]" />
              )}
              <span>Forzar mi versión</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
