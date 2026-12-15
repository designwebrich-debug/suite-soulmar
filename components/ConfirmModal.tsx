'use client';

import React, { useEffect } from 'react';
import { Trash2, AlertTriangle, LogOut } from 'lucide-react';
import { useSoulmar } from '@/context/soulmar-context';

export function ConfirmModal() {
  const { confirmDialog, closeConfirmDialog } = useSoulmar();

  useEffect(() => {
    if (!confirmDialog) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeConfirmDialog();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [confirmDialog, closeConfirmDialog]);

  if (!confirmDialog) return null;

  const {
    title,
    itemName,
    description = 'Esta acción no se puede deshacer.',
    confirmLabel = 'Eliminar',
    cancelLabel = 'Cancelar',
    tone = 'danger',
    onConfirm,
  } = confirmDialog;

  const isWarning = tone === 'warning';
  const isLogout = tone === 'logout';

  const handleConfirm = () => {
    closeConfirmDialog();
    onConfirm();
  };

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      aria-describedby="confirm-modal-desc"
      className="fixed inset-0 z-[100] bg-black/45 dark:bg-black/75 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeConfirmDialog();
      }}
    >
      <div className="w-full max-w-[360px] rounded-[28px] bg-white/95 dark:bg-[#1C1C22]/95 backdrop-blur-2xl border border-black/[0.08] dark:border-white/[0.12] shadow-[0_24px_70px_rgba(0,0,0,0.22)] dark:shadow-[0_24px_80px_rgba(0,0,0,0.75)] p-6 text-center space-y-5 animate-in zoom-in-95 fade-in duration-150">
        {/* Minimalist Apple Squircle Icon */}
        <div
          className={`w-12 h-12 mx-auto rounded-2xl flex items-center justify-center border shadow-2xs ${
            isLogout
              ? 'bg-[#8DA9C4]/15 dark:bg-[#8DA9C4]/15 border-[#8DA9C4]/30 dark:border-[#8DA9C4]/25 text-[#233B54] dark:text-[#BFD3E6]'
              : isWarning
              ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-200/70 dark:border-amber-500/25 text-amber-600 dark:text-amber-400'
              : 'bg-rose-50 dark:bg-rose-500/15 border-rose-200/70 dark:border-rose-500/25 text-rose-600 dark:text-rose-400'
          }`}
        >
          {isLogout ? (
            <LogOut className="w-5 h-5 stroke-[2]" />
          ) : isWarning ? (
            <AlertTriangle className="w-5 h-5 stroke-[2]" />
          ) : (
            <Trash2 className="w-5 h-5 stroke-[2]" />
          )}
        </div>

        {/* Minimalist Typography */}
        <div className="space-y-1.5">
          <h3
            id="confirm-modal-title"
            className="text-[16px] font-bold tracking-tight text-neutral-900 dark:text-white leading-snug"
          >
            {title}
          </h3>

          {itemName && (
            <p className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 bg-neutral-100/90 dark:bg-white/[0.06] border border-black/[0.05] dark:border-white/[0.08] px-3 py-1.5 rounded-xl truncate max-w-full">
              {itemName}
            </p>
          )}

          <p
            id="confirm-modal-desc"
            className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed pt-0.5"
          >
            {description}
          </p>
        </div>

        {/* Balanced Apple Pill Action Row */}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={closeConfirmDialog}
            className="py-2.5 px-4 rounded-full bg-neutral-100 hover:bg-neutral-200/80 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-neutral-700 dark:text-neutral-200 text-xs font-semibold transition-all active:scale-95 cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            autoFocus
            onClick={handleConfirm}
            className={`py-2.5 px-4 rounded-full text-xs font-semibold shadow-sm hover:shadow-md transition-all active:scale-95 cursor-pointer ${
              isLogout
                ? 'bg-[#131314] hover:bg-neutral-800 text-white dark:bg-white dark:hover:bg-neutral-200 dark:text-[#131314]'
                : isWarning
                ? 'bg-amber-600 hover:bg-amber-700 text-white'
                : 'bg-rose-600 hover:bg-rose-700 text-white'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
