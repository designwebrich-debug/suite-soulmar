'use client';

import React, { useState } from 'react';
import { TrendingUp, TrendingDown, Globe, Scale, CalendarCheck2 } from 'lucide-react';
import type { PeriodCalculationResult, AnnualReconciliationSummary } from '@/types/finance';
import {
  formatCOP,
  formatCOPCompact,
  formatUSDFromCents,
  formatPercent,
  formatShortMonth,
} from './formatters';

export interface MonthlyTrendPoint {
  periodKey: string;
  incomeCOP: number;
  expensesCOP: number;
  baseResultCOP: number;
  maaserCOP: number;
}

interface FinanceAnalyticsSectionProps {
  calc: PeriodCalculationResult;
  previousCalc: PeriodCalculationResult | null;
  monthlySeries: MonthlyTrendPoint[];
  defaultNationalSessionCOP: number;
  annualReconciliation: AnnualReconciliationSummary;
}

export function FinanceAnalyticsSection({
  calc,
  previousCalc,
  monthlySeries,
  defaultNationalSessionCOP,
  annualReconciliation,
}: FinanceAnalyticsSectionProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [visibleSeries, setVisibleSeries] = useState({
    income: true,
    expenses: true,
    utility: true,
    maaser: true,
  });

  const breakEvenCOP = calc.G_eligibleExpensesCOP;
  const breakEvenSessions =
    defaultNationalSessionCOP > 0 ? Math.ceil(breakEvenCOP / defaultNationalSessionCOP) : 0;
  const sessionsAboveBreakEven = calc.paidSessionsCount - breakEvenSessions;

  const deltaIncome = previousCalc
    ? calc.I_collectedIncomeCOP - previousCalc.I_collectedIncomeCOP
    : 0;
  const deltaUtility = previousCalc ? calc.U_baseResultCOP - previousCalc.U_baseResultCOP : 0;

  const svgW = 760;
  const svgH = 230;
  const padL = 56;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const allValues: number[] = [0];
  for (const p of monthlySeries) {
    if (visibleSeries.income) allValues.push(p.incomeCOP);
    if (visibleSeries.expenses) allValues.push(p.expensesCOP);
    if (visibleSeries.utility) allValues.push(p.baseResultCOP);
    if (visibleSeries.maaser) allValues.push(p.maaserCOP);
  }
  const minVal = Math.min(0, ...allValues);
  const maxVal = Math.max(100_000, ...allValues);
  const span = Math.max(1, maxVal - minVal);

  const getX = (i: number) =>
    monthlySeries.length <= 1
      ? padL + plotW / 2
      : padL + (i / (monthlySeries.length - 1)) * plotW;
  const getY = (val: number) => padT + plotH - ((val - minVal) / span) * plotH;
  const zeroY = getY(0);

  const buildPath = (getter: (p: MonthlyTrendPoint) => number) => {
    if (monthlySeries.length === 0) return '';
    return monthlySeries
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(getter(p)).toFixed(1)}`)
      .join(' ');
  };

  const activePoint =
    hoveredIdx !== null && monthlySeries[hoveredIdx]
      ? monthlySeries[hoveredIdx]
      : monthlySeries[monthlySeries.length - 1] || null;

  const totalCollectedForSplit = calc.nationalIncomeCOP + calc.internationalIncomeCOP;
  const nationalPct =
    totalCollectedForSplit > 0 ? (calc.nationalIncomeCOP / totalCollectedForSplit) * 100 : 0;
  const intlPct =
    totalCollectedForSplit > 0 ? (calc.internationalIncomeCOP / totalCollectedForSplit) * 100 : 0;

  return (
    <section aria-label="Análisis financiero y evolución mensual" className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Análisis Financiero
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Evolución de 12 meses, margen operativo, punto de equilibrio y conciliación anual informativa.
          </p>
        </div>
      </div>

      <div className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#141416] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Evolución Mensual (12 meses)
            </h3>
            {activePoint && (
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                {activePoint.periodKey}: Ingresos {formatCOP(activePoint.incomeCOP)} · Gastos{' '}
                {formatCOP(activePoint.expensesCOP)} · Utilidad {formatCOP(activePoint.baseResultCOP)} ·
                Diezmo {formatCOP(activePoint.maaserCOP)}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { key: 'income', label: 'Ingresos', color: '#8DA9C4' },
                { key: 'expenses', label: 'Gastos', color: '#F59E0B' },
                { key: 'utility', label: 'Utilidad', color: '#10B981' },
                { key: 'maaser', label: 'Diezmo', color: '#D4A853' },
              ] as const
            ).map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setVisibleSeries((prev) => ({ ...prev, [s.key]: !prev[s.key] }))}
                aria-pressed={visibleSeries[s.key]}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium transition-opacity motion-reduce:transition-none ${
                  visibleSeries[s.key]
                    ? 'border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/80 text-zinc-800 dark:text-zinc-100'
                    : 'border-zinc-200/50 dark:border-zinc-800 bg-transparent text-zinc-400 opacity-50'
                }`}
              >
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="w-full min-w-0 overflow-x-auto">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full min-w-[320px] sm:min-w-[520px] h-auto"
            role="img"
            aria-label="Gráfica de evolución mensual de ingresos, gastos, utilidad y diezmo"
          >
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const val = minVal + t * span;
              const y = getY(val);
              return (
                <g key={t}>
                  <line
                    x1={padL}
                    x2={svgW - padR}
                    y1={y}
                    y2={y}
                    stroke="currentColor"
                    strokeDasharray="3 4"
                    className="text-zinc-200 dark:text-zinc-800"
                  />
                  <text
                    x={padL - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    className="fill-zinc-400 dark:fill-zinc-500 text-[10px] tabular-nums"
                  >
                    {formatCOPCompact(val)}
                  </text>
                </g>
              );
            })}

            <line
              x1={padL}
              x2={svgW - padR}
              y1={zeroY}
              y2={zeroY}
              stroke="currentColor"
              strokeWidth={1}
              className="text-zinc-300 dark:text-zinc-700"
            />

            {visibleSeries.income && (
              <path
                d={buildPath((p) => p.incomeCOP)}
                fill="none"
                stroke="#8DA9C4"
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            {visibleSeries.expenses && (
              <path
                d={buildPath((p) => p.expensesCOP)}
                fill="none"
                stroke="#F59E0B"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            {visibleSeries.utility && (
              <path
                d={buildPath((p) => p.baseResultCOP)}
                fill="none"
                stroke="#10B981"
                strokeWidth={2.25}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            {visibleSeries.maaser && (
              <path
                d={buildPath((p) => p.maaserCOP)}
                fill="none"
                stroke="#D4A853"
                strokeWidth={2}
                strokeDasharray="4 3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {monthlySeries.map((p, idx) => {
              const x = getX(idx);
              const isSelected = p.periodKey === calc.periodKey || hoveredIdx === idx;
              return (
                <g
                  key={p.periodKey}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="cursor-pointer"
                >
                  <rect
                    x={x - plotW / Math.max(1, monthlySeries.length * 2)}
                    y={padT}
                    width={plotW / Math.max(1, monthlySeries.length)}
                    height={plotH + padB}
                    fill="transparent"
                  />
                  {isSelected && (
                    <line
                      x1={x}
                      x2={x}
                      y1={padT}
                      y2={padT + plotH}
                      stroke="currentColor"
                      className="text-zinc-300 dark:text-zinc-700"
                    />
                  )}
                  {visibleSeries.income && (
                    <circle cx={x} cy={getY(p.incomeCOP)} r={isSelected ? 4 : 2.5} fill="#8DA9C4" />
                  )}
                  {visibleSeries.utility && (
                    <circle cx={x} cy={getY(p.baseResultCOP)} r={isSelected ? 4 : 2.5} fill="#10B981" />
                  )}
                  {visibleSeries.maaser && (
                    <circle cx={x} cy={getY(p.maaserCOP)} r={isSelected ? 3.5 : 2} fill="#D4A853" />
                  )}
                  <text
                    x={x}
                    y={svgH - 10}
                    textAnchor="middle"
                    className={`text-[10px] ${
                      p.periodKey === calc.periodKey
                        ? 'fill-zinc-900 dark:fill-white font-semibold'
                        : 'fill-zinc-400 dark:fill-zinc-500'
                    }`}
                  >
                    {formatShortMonth(p.periodKey)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#141416] p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Margen operativo
            </span>
            {deltaUtility >= 0 ? (
              <TrendingUp className="h-4 w-4 text-emerald-500" aria-hidden="true" />
            ) : (
              <TrendingDown className="h-4 w-4 text-red-500" aria-hidden="true" />
            )}
          </div>
          <p
            className={`text-2xl font-semibold tracking-tight tabular-nums ${
              calc.U_baseResultCOP < 0
                ? 'text-red-600 dark:text-red-400'
                : 'text-zinc-900 dark:text-white'
            }`}
          >
            {formatPercent(calc.operatingMarginPct)}
          </p>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
            {previousCalc
              ? `vs mes ant.: ${deltaUtility >= 0 ? '+' : ''}${formatCOP(deltaUtility)} utilidad`
              : 'Sin periodo anterior para comparar'}
          </p>
          {previousCalc && (
            <p className="text-[11px] text-zinc-400 dark:text-zinc-500 tabular-nums">
              Ingresos: {deltaIncome >= 0 ? '+' : ''}
              {formatCOP(deltaIncome)}
            </p>
          )}
        </div>

        <div className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#141416] p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Nacional vs Internacional
            </span>
            <Globe className="h-4 w-4 text-[#8DA9C4]" aria-hidden="true" />
          </div>
          <div className="space-y-1 text-xs tabular-nums">
            <div className="flex items-center justify-between">
              <span className="text-zinc-600 dark:text-zinc-300">Nacional (COP)</span>
              <span className="font-semibold text-zinc-900 dark:text-white">
                {formatCOP(calc.nationalIncomeCOP)} ({formatPercent(nationalPct, 0)})
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-600 dark:text-zinc-300">Internacional (USD)</span>
              <span className="font-semibold text-zinc-900 dark:text-white">
                {formatCOP(calc.internationalIncomeCOP)} ({formatPercent(intlPct, 0)})
              </span>
            </div>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800 flex">
            <div className="h-full bg-[#8DA9C4]" style={{ width: `${nationalPct}%` }} />
            <div className="h-full bg-[#D4A853]" style={{ width: `${intlPct}%` }} />
          </div>
          <p className="text-[11px] text-zinc-400 dark:text-zinc-500 tabular-nums">
            {calc.internationalIncomeUsdCents > 0
              ? `Cobrado en divisa: ${formatUSDFromCents(calc.internationalIncomeUsdCents)}`
              : 'Sin cobros en USD conciliados en el periodo'}
          </p>
        </div>

        <div className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#141416] p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Punto de equilibrio
            </span>
            <Scale className="h-4 w-4 text-zinc-400" aria-hidden="true" />
          </div>
          <p className="text-2xl font-semibold tracking-tight tabular-nums text-zinc-900 dark:text-white">
            {breakEvenSessions} {breakEvenSessions === 1 ? 'sesión' : 'sesiones'}
          </p>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
            Cubre {formatCOP(breakEvenCOP)} en gastos (ref. {formatCOP(defaultNationalSessionCOP)}/sesión)
          </p>
          <p
            className={`text-[11px] font-medium ${
              sessionsAboveBreakEven >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-amber-600 dark:text-amber-400'
            }`}
          >
            {sessionsAboveBreakEven >= 0
              ? `+${sessionsAboveBreakEven} sesión(es) sobre equilibrio`
              : `Faltan ${Math.abs(sessionsAboveBreakEven)} sesión(es) para equilibrio`}
          </p>
        </div>

        <div className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#141416] p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Conciliación anual ({annualReconciliation.year})
            </span>
            <CalendarCheck2 className="h-4 w-4 text-[#D4A853]" aria-hidden="true" />
          </div>
          <div className="space-y-1 text-xs tabular-nums">
            <div className="flex items-center justify-between">
              <span className="text-zinc-500 dark:text-zinc-400">Suma diezmos mensuales</span>
              <span className="font-semibold text-zinc-900 dark:text-white">
                {formatCOP(annualReconciliation.sumMonthlyMaaserCalculatedCOP)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-500 dark:text-zinc-400">10 % utilidad anual</span>
              <span className="font-semibold text-zinc-900 dark:text-white">
                {formatCOP(annualReconciliation.tenPercentOfAnnualConsolidatedCOP)}
              </span>
            </div>
          </div>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
            Diferencia informativa: {formatCOP(annualReconciliation.informativeDifferenceCOP)}
          </p>
          <p className="text-[10px] text-zinc-400 dark:text-zinc-500">
            Solo informativo · No compensa pérdidas ni altera cierres mensuales.
          </p>
        </div>
      </div>
    </section>
  );
}
