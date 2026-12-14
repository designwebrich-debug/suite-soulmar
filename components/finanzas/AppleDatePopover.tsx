'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar as CalendarIcon, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { getBogotaDateString } from '@/lib/date-utils';
import { MONTH_NAMES_ES, WEEKDAYS_SHORT_ES } from './constants';
import { formatShortDate } from './utils';

export function AppleDatePopover({
  value,
  onChange,
}: {
  value: string;
  onChange: (ymd: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const parsedParts = useMemo(() => {
    const parts = (value || getBogotaDateString()).split('-').map(Number);
    return {
      year: parts[0] || 2026,
      month: (parts[1] || 1) - 1,
      day: parts[2] || 1,
    };
  }, [value]);

  const [viewYear, setViewYear] = useState(parsedParts.year);
  const [viewMonth, setViewMonth] = useState(parsedParts.month);
  const partsSyncKey = `${parsedParts.year}-${parsedParts.month}`;
  const [prevPartsSyncKey, setPrevPartsSyncKey] = useState(partsSyncKey);
  if (partsSyncKey !== prevPartsSyncKey) {
    setPrevPartsSyncKey(partsSyncKey);
    setViewYear(parsedParts.year);
    setViewMonth(parsedParts.month);
  }

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isOpen]);

  const calendarDays = useMemo(() => {
    const firstDay = new Date(Date.UTC(viewYear, viewMonth, 1));
    const startWeekday = (firstDay.getUTCDay() + 6) % 7;
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
    const cells: Array<{ ymd: string; day: number } | null> = [];
    for (let i = 0; i < startWeekday; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const ymd = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ ymd, day: d });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const todayYmd = getBogotaDateString();
  const yesterdayYmd = useMemo(() => {
    const [y, m, d] = todayYmd.split('-').map(Number);
    const prev = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) - 1, 12, 0, 0));
    return `${prev.getUTCFullYear()}-${String(prev.getUTCMonth() + 1).padStart(2, '0')}-${String(prev.getUTCDate()).padStart(2, '0')}`;
  }, [todayYmd]);

  const shiftMonth = (delta: number) => {
    const next = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
    setViewYear(next.getUTCFullYear());
    setViewMonth(next.getUTCMonth());
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-[#F5F5F7] dark:bg-[#14141A] hover:bg-[#ECECEF] dark:hover:bg-white/[0.08] border border-[#DFDEDE] dark:border-white/12 text-xs font-semibold text-[#131314] dark:text-white transition-all cursor-pointer"
      >
        <span className="inline-flex items-center gap-2 truncate">
          <CalendarIcon className="w-3.5 h-3.5 text-[#8DA9C3] shrink-0" aria-hidden="true" />
          <span>{formatShortDate(value)}</span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-neutral-400 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div className="absolute right-0 bottom-full mb-2 z-[70] w-[276px] rounded-[24px] p-3.5 bg-white/95 dark:bg-[#1C1C22]/95 backdrop-blur-2xl border border-[#DFDEDE] dark:border-white/15 shadow-[0_24px_60px_rgba(19,19,20,0.22)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.75)] animate-in fade-in-0 zoom-in-95 duration-150 space-y-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onChange(todayYmd);
                setIsOpen(false);
              }}
              className={`flex-1 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                value === todayYmd
                  ? 'bg-[#131314] text-white dark:bg-[#FFFFFF] dark:text-[#131314]'
                  : 'bg-[#F5F5F7] dark:bg-white/[0.06] text-[#131314] dark:text-neutral-200 hover:bg-[#DFDEDE]/60 dark:hover:bg-white/12'
              }`}
            >
              Hoy
            </button>
            <button
              type="button"
              onClick={() => {
                onChange(yesterdayYmd);
                setIsOpen(false);
              }}
              className={`flex-1 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                value === yesterdayYmd
                  ? 'bg-[#131314] text-white dark:bg-[#FFFFFF] dark:text-[#131314]'
                  : 'bg-[#F5F5F7] dark:bg-white/[0.06] text-[#131314] dark:text-neutral-200 hover:bg-[#DFDEDE]/60 dark:hover:bg-white/12'
              }`}
            >
              Ayer
            </button>
          </div>

          <div className="flex items-center justify-between px-1">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-[#F5F5F7] dark:hover:bg-white/10 text-[#131314] dark:text-white cursor-pointer"
              aria-label="Mes anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-bold text-[#131314] dark:text-white font-title">
              {MONTH_NAMES_ES[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-[#F5F5F7] dark:hover:bg-white/10 text-[#131314] dark:text-white cursor-pointer"
              aria-label="Mes siguiente"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS_SHORT_ES.map((w) => (
              <span key={w} className="text-xs font-semibold text-neutral-500 py-0.5">
                {w}
              </span>
            ))}
            {calendarDays.map((cell, idx) => {
              if (!cell) return <span key={`empty-${idx}`} />;
              const isSelected = cell.ymd === value;
              const isToday = cell.ymd === todayYmd;
              return (
                <button
                  key={cell.ymd}
                  type="button"
                  onClick={() => {
                    onChange(cell.ymd);
                    setIsOpen(false);
                  }}
                  className={`h-8 rounded-xl text-xs font-semibold tabular-nums transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#131314] text-white dark:bg-[#FFFFFF] dark:text-[#131314] shadow-xs'
                      : isToday
                      ? 'bg-[#8DA9C3]/22 text-[#131314] dark:text-white ring-1 ring-[#8DA9C3]/60'
                      : 'text-[#131314] dark:text-neutral-200 hover:bg-[#F5F5F7] dark:hover:bg-white/10'
                  }`}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
