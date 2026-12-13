'use client';

import React, { useState } from 'react';
import { ArrowRight, Info } from 'lucide-react';
import type { PeriodCalculationResult } from '@/types/finance';
import { formatCOP, formatPercent } from './formatters';

interface DonutSegment {
  id: string;
  label: string;
  valueCOP: number;
  pct: number;
  color: string;
}

interface HonestDonutRingProps {
  title: string;
  denominatorLabel: string;
  denominatorValueCOP: number;
  centerPrimary: string;
  centerSecondary: string;
  segments: DonutSegment[];
  emptyMessage?: string;
}

function HonestDonutRing({
  title,
  denominatorLabel,
  denominatorValueCOP,
  centerPrimary,
  centerSecondary,
  segments,
  emptyMessage = 'Sin base positiva en este periodo',
}: HonestDonutRingProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const size = 188;
  const stroke = 20;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  const safeSegments = segments
    .filter((s) => Number.isFinite(s.pct) && s.pct > 0)
    .map((s) => ({
      ...s,
      clampedPct: Math.max(0, Math.min(100, s.pct)),
    }));

  const arcs = safeSegments.reduce<
    Array<(typeof safeSegments)[number] & { dash: number; offset: number; nextOffsetPct: number }>
  >((acc, seg) => {
    const prevOffsetPct = acc.length > 0 ? acc[acc.length - 1].nextOffsetPct : 0;
    const remaining = Math.max(0, 100 - prevOffsetPct);
    const drawnPct = Math.min(seg.clampedPct, remaining);
    const dash = (drawnPct / 100) * circumference;
    const offset = -((prevOffsetPct / 100) * circumference);
    acc.push({
      ...seg,
      dash,
      offset,
      nextOffsetPct: prevOffsetPct + drawnPct,
    });
    return acc;
  }, []);

  const hovered = arcs.find((a) => a.id === hoveredId) || null;

  return (
    <div className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#141416] p-5 sm:p-6 flex flex-col justify-between gap-5">
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{title}</h3>
          <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 dark:bg-zinc-800/80 px-2.5 py-0.5 text-[10px] font-medium text-zinc-600 dark:text-zinc-300">
            Denominador: {denominatorLabel}
          </span>
        </div>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
          Base 100 % ={' '}
          <strong className="font-medium text-zinc-700 dark:text-zinc-200">
            {formatCOP(denominatorValueCOP)}
          </strong>
        </p>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-6">
        <div className="relative shrink-0" style={{ width: size, height: size }}>
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            role="img"
            aria-label={`${title}: denominador ${denominatorLabel} (${formatCOP(denominatorValueCOP)})`}
            className="-rotate-90"
          >
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth={stroke}
              className="text-zinc-100 dark:text-zinc-800/90"
            />
            {denominatorValueCOP > 0 &&
              arcs.map((arc) => {
                const isActive = hoveredId === null || hoveredId === arc.id;
                return (
                  <circle
                    key={arc.id}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={arc.color}
                    strokeWidth={hoveredId === arc.id ? stroke + 2 : stroke}
                    strokeDasharray={`${arc.dash} ${circumference}`}
                    strokeDashoffset={arc.offset}
                    strokeLinecap="butt"
                    opacity={isActive ? 1 : 0.3}
                    className="transition-all duration-300 motion-reduce:transition-none cursor-pointer"
                    onMouseEnter={() => setHoveredId(arc.id)}
                    onMouseLeave={() => setHoveredId(null)}
                  />
                );
              })}
          </svg>

          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-5">
            <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-400 dark:text-zinc-500 truncate max-w-full">
              {hovered ? hovered.label : centerSecondary}
            </span>
            <span className="mt-0.5 text-xl font-semibold tracking-tight tabular-nums text-zinc-900 dark:text-white">
              {hovered ? formatPercent(hovered.pct) : centerPrimary}
            </span>
            {hovered && (
              <span className="mt-0.5 text-[11px] font-medium tabular-nums text-zinc-500 dark:text-zinc-400">
                {formatCOP(hovered.valueCOP)}
              </span>
            )}
          </div>
        </div>

        <div className="flex-1 w-full space-y-2.5">
          {denominatorValueCOP <= 0 || segments.length === 0 ? (
            <p className="text-xs text-zinc-500 dark:text-zinc-400">{emptyMessage}</p>
          ) : (
            segments.map((seg) => (
              <div
                key={seg.id}
                onMouseEnter={() => setHoveredId(seg.id)}
                onMouseLeave={() => setHoveredId(null)}
                className="flex items-center justify-between gap-3 rounded-xl px-2.5 py-1.5 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors motion-reduce:transition-none cursor-default"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-200 truncate">
                    {seg.label}
                  </span>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    {formatPercent(seg.pct)}
                  </span>
                  <span className="ml-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                    {formatCOP(seg.valueCOP)}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

interface FinanceDistributionSectionProps {
  calc: PeriodCalculationResult;
}

const CATEGORY_COLORS: Record<string, string> = {
  marketing: '#8DA9C4',
  operacion: '#067EFC',
  consultorio: '#14B8A6',
  formacion: '#10B981',
  impuestos: '#F59E0B',
  otros: '#6366F1',
};

const CATEGORY_NAMES: Record<string, string> = {
  marketing: 'Marketing y pauta',
  operacion: 'Operación y software',
  consultorio: 'Prestación clínica',
  formacion: 'Formación profesional',
  impuestos: 'Obligaciones tributarias',
  otros: 'Otros costos elegibles',
};

export function FinanceDistributionSection({ calc }: FinanceDistributionSectionProps) {
  const [chartTab, setChartTab] = useState<'utilidad' | 'gastos'>('utilidad');

  const isLoss = calc.U_baseResultCOP < 0;

  const expensesOverIncomeSegments: DonutSegment[] =
    calc.I_collectedIncomeCOP > 0
      ? [
          {
            id: 'gastos-elegibles',
            label: 'Gastos elegibles (G)',
            valueCOP: calc.G_eligibleExpensesCOP,
            pct: Math.min(100, calc.expensesOverIncomePct),
            color: '#F59E0B',
          },
          ...(calc.R_refundsAndChargebacksCOP > 0
            ? [
                {
                  id: 'devoluciones',
                  label: 'Devoluciones / contracargos (R)',
                  valueCOP: calc.R_refundsAndChargebacksCOP,
                  pct: Math.min(
                    100,
                    Math.round((calc.R_refundsAndChargebacksCOP / calc.I_collectedIncomeCOP) * 10000) /
                      100
                  ),
                  color: '#EF4444',
                },
              ]
            : []),
          ...(calc.U_baseResultCOP > 0
            ? [
                {
                  id: 'diezmo-sobre-ingresos',
                  label: 'Maaser Kesafim (D)',
                  valueCOP: calc.D_maaserCalculatedCOP,
                  pct:
                    Math.round((calc.D_maaserCalculatedCOP / calc.I_collectedIncomeCOP) * 10000) /
                    100,
                  color: '#D4A853',
                },
                {
                  id: 'post-diezmo-sobre-ingresos',
                  label: 'Saldo post-diezmo (A)',
                  valueCOP: calc.A_postMaaserResultCOP,
                  pct: calc.postMaaserOverIncomePct,
                  color: '#8DA9C4',
                },
              ]
            : []),
        ]
      : [];

  const activeVessels = calc.vessels.filter((v) => v.isActive && v.allocatedCOP > 0);
  const utilityBaseSegments: DonutSegment[] =
    calc.B_maaserBaseCOP > 0
      ? [
          {
            id: 'maaser-10',
            label: 'Maaser Kesafim (10 % fijo)',
            valueCOP: calc.D_maaserCalculatedCOP,
            pct: calc.maaserOverBasePct,
            color: '#D4A853',
          },
          ...activeVessels.map((v) => ({
            id: `vessel-${v.vesselId}`,
            label: `${v.name} (${v.percentage}% post-diezmo)`,
            valueCOP: v.allocatedCOP,
            pct: v.pctOfOperatingProfit,
            color: v.color || '#8DA9C4',
          })),
          ...(calc.L_freeAvailableCOP > 0
            ? [
                {
                  id: 'saldo-libre',
                  label: 'Saldo libre sin asignar (L)',
                  valueCOP: calc.L_freeAvailableCOP,
                  pct: Math.round((calc.L_freeAvailableCOP / calc.B_maaserBaseCOP) * 10000) / 100,
                  color: '#10B981',
                },
              ]
            : []),
        ]
      : [];

  const expenseCompositionSegments: DonutSegment[] = calc.expenseCategoryBreakdown.map((item) => ({
    id: `cat-${item.category}`,
    label: CATEGORY_NAMES[item.category] || item.category,
    valueCOP: item.amountCOP,
    pct: item.pctOfExpenses,
    color: CATEGORY_COLORS[item.category] || '#8DA9C4',
  }));

  const waterfallSteps = [
    {
      code: 'I',
      label: 'Ingresos cobrados',
      value: calc.I_collectedIncomeCOP,
      sub:
        calc.R_refundsAndChargebacksCOP > 0
          ? `Devoluciones: -${formatCOP(calc.R_refundsAndChargebacksCOP)}`
          : 'Solo cobros elegibles',
      tone: 'neutral',
    },
    {
      code: 'G',
      label: 'Gastos elegibles',
      value: -calc.G_eligibleExpensesCOP,
      sub: `${formatPercent(calc.expensesOverIncomePct)} de ingresos`,
      tone: 'expense',
    },
    {
      code: 'U',
      label: isLoss ? 'Pérdida del periodo' : 'Utilidad base',
      value: calc.U_baseResultCOP,
      sub: `Margen ${formatPercent(calc.operatingMarginPct)}`,
      tone: isLoss ? 'loss' : 'profit',
    },
    {
      code: 'D',
      label: 'Maaser (10 %)',
      value: -calc.D_maaserCalculatedCOP,
      sub: `${formatPercent(calc.maaserOverBasePct, 1)} de utilidad`,
      tone: 'gold',
    },
    {
      code: 'A',
      label: 'Post-diezmo',
      value: calc.A_postMaaserResultCOP,
      sub: `${formatPercent(calc.postMaaserOverBasePct, 1)} de utilidad`,
      tone: isLoss ? 'loss' : 'brand',
    },
    {
      code: 'V',
      label: 'Vasijas voluntarias',
      value: -calc.V_vesselsTotalCOP,
      sub: `${formatPercent(calc.totalVesselsPct, 1)} de post-diezmo`,
      tone: 'neutral',
    },
    {
      code: 'L',
      label: 'Saldo libre final',
      value: calc.L_freeAvailableCOP,
      sub: calc.maaser.excessCOP > 0 ? 'Excedente en revisión' : 'Disponible real',
      tone: calc.L_freeAvailableCOP < 0 ? 'loss' : 'emerald',
    },
  ];

  return (
    <section aria-label="Distribución de utilidades y gráficas financieras" className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Distribución de Utilidades
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Recorrido exacto al peso desde ingresos cobrados hasta saldo libre, sin mezclar denominadores.
          </p>
        </div>
        <div
          role="tablist"
          aria-label="Tipo de gráficas circulares"
          className="inline-flex rounded-full border border-zinc-200 dark:border-zinc-800 bg-zinc-100/80 dark:bg-zinc-900 p-1 self-start sm:self-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={chartTab === 'utilidad'}
            onClick={() => setChartTab('utilidad')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors motion-reduce:transition-none ${
              chartTab === 'utilidad'
                ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            Utilidad e Ingresos
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={chartTab === 'gastos'}
            onClick={() => setChartTab('gastos')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors motion-reduce:transition-none ${
              chartTab === 'gastos'
                ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            Estructura de Gastos
          </button>
        </div>
      </div>

      <div className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#141416] p-4 sm:p-5 overflow-hidden">
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-2.5">
          {waterfallSteps.map((step, idx) => {
            const valueColor =
              step.tone === 'loss'
                ? 'text-red-600 dark:text-red-400'
                : step.tone === 'gold'
                ? 'text-[#B28329] dark:text-[#E5C17B]'
                : step.tone === 'emerald' || step.tone === 'profit'
                ? 'text-emerald-600 dark:text-emerald-400'
                : step.tone === 'brand'
                ? 'text-[#5A7D9E] dark:text-[#8DA9C4]'
                : 'text-zinc-900 dark:text-zinc-100';

            return (
              <div
                key={step.code}
                className="relative min-w-0 rounded-2xl border border-zinc-100 dark:border-zinc-800/90 bg-zinc-50/70 dark:bg-zinc-900/50 px-3 py-3 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                    {step.code} · {step.label}
                  </span>
                  {idx < waterfallSteps.length - 1 && (
                    <ArrowRight
                      className="hidden lg:block h-3 w-3 text-zinc-300 dark:text-zinc-700 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </div>
                <p className={`mt-2 text-sm font-semibold tabular-nums ${valueColor}`}>
                  {formatCOP(step.value)}
                </p>
                <p className="mt-1 text-[10px] text-zinc-500 dark:text-zinc-400 truncate">
                  {step.sub}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {chartTab === 'utilidad' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <HonestDonutRing
            title="Distribución de la Utilidad Base"
            denominatorLabel="Utilidad base (U)"
            denominatorValueCOP={calc.B_maaserBaseCOP}
            centerPrimary={
              calc.B_maaserBaseCOP > 0 ? formatPercent(calc.postMaaserOverBasePct, 0) : '0%'
            }
            centerSecondary="Post-Diezmo"
            segments={utilityBaseSegments}
            emptyMessage={
              isLoss
                ? `Periodo en pérdida (${formatCOP(calc.U_baseResultCOP)}). Diezmo y vasijas permanecen en $0 COP.`
                : 'Sin utilidad positiva en este periodo.'
            }
          />
          <HonestDonutRing
            title="Estructura sobre Ingresos Cobrados"
            denominatorLabel="Ingresos cobrados (I)"
            denominatorValueCOP={calc.I_collectedIncomeCOP}
            centerPrimary={
              calc.I_collectedIncomeCOP > 0 ? formatPercent(calc.postMaaserOverIncomePct) : '0%'
            }
            centerSecondary="Post-Diezmo / I"
            segments={expensesOverIncomeSegments}
            emptyMessage="Registra o sincroniza pagos cobrados para ver la proporción sobre ingresos."
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <HonestDonutRing
            title="Peso de Gastos sobre Ingresos"
            denominatorLabel="Ingresos cobrados (I)"
            denominatorValueCOP={calc.I_collectedIncomeCOP}
            centerPrimary={formatPercent(calc.expensesOverIncomePct)}
            centerSecondary="Gastos / Ingresos"
            segments={
              calc.I_collectedIncomeCOP > 0 && calc.G_eligibleExpensesCOP > 0
                ? [
                    {
                      id: 'g-over-i',
                      label: 'Gastos operativos elegibles (G)',
                      valueCOP: calc.G_eligibleExpensesCOP,
                      pct: Math.min(100, calc.expensesOverIncomePct),
                      color: '#F59E0B',
                    },
                  ]
                : []
            }
            emptyMessage="No hay gastos elegibles o ingresos cobrados en este periodo."
          />
          <HonestDonutRing
            title="Composición Interna de Gastos"
            denominatorLabel="Gastos elegibles (G)"
            denominatorValueCOP={calc.G_eligibleExpensesCOP}
            centerPrimary={calc.G_eligibleExpensesCOP > 0 ? '100%' : '0%'}
            centerSecondary="Total Gastos"
            segments={expenseCompositionSegments}
            emptyMessage="Sin gastos elegibles en este periodo."
          />
        </div>
      )}

      <p className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
        <Info className="h-3.5 w-3.5 shrink-0 text-[#8DA9C4]" aria-hidden="true" />
        Cada anillo indica su denominador exacto. El arco restante gris representa la porción no consumida del 100 % de esa base.
      </p>
    </section>
  );
}
