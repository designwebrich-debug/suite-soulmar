'use client';

import React, { useState } from 'react';
import {
  ShieldCheck,
  HandCoins,
  History,
  Calculator,
  Lock,
  Landmark,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileCheck2,
  X,
} from 'lucide-react';
import type { PeriodCalculationResult, AnnualReconciliationSummary } from '@/types/finance';
import {
  formatCOP,
  formatMonthLabel,
  formatPercent,
  MAASER_STATUS_LABELS,
  PERIOD_STATUS_LABELS,
} from './formatters';

interface MaaserKesafimHeroProps {
  calc: PeriodCalculationResult;
  annualReconciliation: AnnualReconciliationSummary;
  rolling12MonthsMaaserCOP: number;
  rolling12MonthsDeliveredCOP: number;
  onOpenDeliver: () => void;
  onOpenHistory: () => void;
  onOpenCalculation: () => void;
  onOpenPeriodClose: () => void;
  onUpdateAccountSeparation: (amountCOP: number, accountLabel: string) => void;
}

export function MaaserKesafimHero({
  calc,
  annualReconciliation,
  rolling12MonthsMaaserCOP,
  rolling12MonthsDeliveredCOP,
  onOpenDeliver,
  onOpenHistory,
  onOpenCalculation,
  onOpenPeriodClose,
  onUpdateAccountSeparation,
}: MaaserKesafimHeroProps) {
  const { maaser } = calc;
  const [showSeparationForm, setShowSeparationForm] = useState(false);
  const [sepAmountInput, setSepAmountInput] = useState(
    String(maaser.separatedInAccountCOP || maaser.pendingCOP || maaser.calculatedCOP)
  );
  const [sepAccountLabel, setSepAccountLabel] = useState('Bolsillo Maaser · Cuenta Soulmar');

  const progressPct = Math.round(maaser.deliveryProgressPct);

  const statusBadgeStyle = (() => {
    switch (maaser.status) {
      case 'entregado':
        return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
      case 'parcialmente_entregado':
        return 'bg-[#D4A853]/15 text-[#E8C57B] border-[#D4A853]/35';
      case 'en_revision':
      case 'entregado_en_exceso':
        return 'bg-amber-500/15 text-amber-300 border-amber-500/35';
      default:
        return 'bg-white/10 text-[#E8C57B] border-[#D4A853]/30';
    }
  })();

  const handleSaveSeparation = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Math.max(0, Math.round(Number(sepAmountInput.replace(/[^\d]/g, '')) || 0));
    onUpdateAccountSeparation(numeric, sepAccountLabel.trim() || 'Cuenta Maaser');
    setShowSeparationForm(false);
  };

  return (
    <section
      aria-label="Módulo Maaser Kesafim — Diezmo protegido del 10%"
      className="relative overflow-hidden rounded-[28px] border border-[#2C2C32] bg-gradient-to-br from-[#131316] via-[#17171B] to-[#1D1D24] text-white shadow-[0_24px_60px_-24px_rgba(0,0,0,0.45)]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 -right-24 h-72 w-72 rounded-full bg-[#D4A853]/[0.07] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -left-24 h-72 w-72 rounded-full bg-[#8DA9C4]/[0.06] blur-3xl"
      />

      <div className="relative p-6 sm:p-8 lg:p-9 space-y-7">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
          <div className="min-w-0 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4A853]/30 bg-[#D4A853]/10 px-3 py-1 text-[11px] font-medium tracking-wide text-[#E5C17B]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Entidad protegida · 10 % fijo
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium ${statusBadgeStyle}`}
              >
                {maaser.status === 'entregado' ? (
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : maaser.requiresExcessReview ? (
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {maaser.calculatedCOP === 0 && maaser.deliveredCOP === 0
                  ? 'Sin obligación'
                  : MAASER_STATUS_LABELS[maaser.status]}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.05] px-3 py-1 text-[11px] font-medium text-zinc-300">
                <FileCheck2 className="h-3.5 w-3.5 text-[#8DA9C4]" aria-hidden="true" />
                Periodo {PERIOD_STATUS_LABELS[calc.periodStatus]}
              </span>
            </div>

            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                Maaser Kesafim
              </h2>
              <span
                dir="rtl"
                lang="he"
                className="text-lg sm:text-xl font-normal tracking-normal text-[#D4A853]/85 select-text"
              >
                מַעְשַׂר כְּסָפִים
              </span>
            </div>

            <p className="text-sm text-zinc-400">
              Diezmo · 10 % de la utilidad base de {formatMonthLabel(calc.periodKey)} — independiente
              de las vasijas voluntarias.
            </p>
            <p className="text-xs italic text-zinc-500">
              &ldquo;Honra a Hashem con tus bienes.&rdquo; · Proverbios 3:9
            </p>
          </div>

          <div className="xl:text-right space-y-1.5 xl:min-w-[240px] shrink-0">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#D4A853]/80">
              Diezmo calculado del periodo
            </p>
            <p className="text-3xl sm:text-4xl lg:text-[42px] font-semibold tracking-tight tabular-nums text-white leading-none">
              {formatCOP(calc.D_maaserCalculatedCOP)}
            </p>
            <p className="text-xs text-zinc-400 tabular-nums">
              Base elegible (B):{' '}
              <span className="text-zinc-200 font-medium">{formatCOP(calc.B_maaserBaseCOP)}</span>
              {' · '}
              <span className="text-[#E5C17B]">{formatPercent(calc.maaserOverBasePct, 1)}</span>
            </p>
          </div>
        </div>

        {(maaser.requiresExcessReview || calc.isProvisional) && (
          <div className="rounded-2xl border border-amber-400/25 bg-amber-400/[0.08] px-4 py-3 text-xs text-amber-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-0.5">
                {maaser.requiresExcessReview && (
                  <p>
                    <strong className="font-semibold text-amber-100">
                      Excedente entregado en revisión ({formatCOP(maaser.excessCOP)}):
                    </strong>{' '}
                    se registró un ajuste posterior a una entrega histórica. El excedente se conserva
                    intacto y nunca se descuenta ni se recupera automáticamente.
                  </p>
                )}
                {calc.isProvisional && (
                  <p>
                    <strong className="font-semibold text-amber-100">Cálculo provisional:</strong>{' '}
                    existen {calc.pendingFxMovementsCount} movimiento(s) en USD sin tasa de cambio
                    conciliada.
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenCalculation}
              className="shrink-0 rounded-full border border-amber-300/35 bg-amber-300/15 px-3 py-1.5 text-[11px] font-medium text-amber-100 hover:bg-amber-300/25 transition-colors motion-reduce:transition-none"
            >
              Revisar detalle
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-3.5">
            <p className="text-[11px] font-medium text-zinc-400">Base de cálculo</p>
            <p className="mt-1 text-base font-semibold tabular-nums text-white">
              {formatCOP(maaser.basePositiveCOP)}
            </p>
            <p className="mt-0.5 text-[10px] text-zinc-500">Utilidad positiva (B)</p>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-3.5">
            <p className="text-[11px] font-medium text-zinc-400">Reservado</p>
            <p className="mt-1 text-base font-semibold tabular-nums text-white">
              {formatCOP(maaser.reservedCOP)}
            </p>
            <p className="mt-0.5 text-[10px] text-zinc-500">Reserva lógica interna</p>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-3.5">
            <div className="flex items-center justify-between gap-1">
              <p className="text-[11px] font-medium text-zinc-400">Separado en cuenta</p>
              <button
                type="button"
                onClick={() => {
                  setSepAmountInput(
                    String(maaser.separatedInAccountCOP || maaser.pendingCOP || maaser.calculatedCOP)
                  );
                  setShowSeparationForm((v) => !v);
                }}
                className="text-[10px] font-medium text-[#E5C17B] hover:underline"
                title="Confirmar importe trasladado a cuenta o bolsillo independiente"
              >
                Confirmar
              </button>
            </div>
            <p className="mt-1 text-base font-semibold tabular-nums text-white">
              {formatCOP(maaser.separatedInAccountCOP)}
            </p>
            <p className="mt-0.5 text-[10px] text-zinc-500">Confirmación manual</p>
          </div>

          <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.06] px-4 py-3.5">
            <p className="text-[11px] font-medium text-emerald-300/90">Entregado</p>
            <p className="mt-1 text-base font-semibold tabular-nums text-emerald-200">
              {formatCOP(maaser.deliveredCOP)}
            </p>
            <p className="mt-0.5 text-[10px] text-emerald-300/60">Entregas netas registradas</p>
          </div>

          <div className="rounded-2xl border border-[#D4A853]/25 bg-[#D4A853]/[0.07] px-4 py-3.5">
            <p className="text-[11px] font-medium text-[#E5C17B]">
              {maaser.excessCOP > 0 ? 'Excedente' : 'Pendiente'}
            </p>
            <p className="mt-1 text-base font-semibold tabular-nums text-[#F5DC9F]">
              {maaser.excessCOP > 0 ? formatCOP(maaser.excessCOP) : formatCOP(maaser.pendingCOP)}
            </p>
            <p className="mt-0.5 text-[10px] text-[#D4A853]/70">
              {maaser.excessCOP > 0 ? 'Conservado en revisión' : 'Por entregar del periodo'}
            </p>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-3.5">
            <p className="text-[11px] font-medium text-zinc-400">Acumulado anual</p>
            <p className="mt-1 text-base font-semibold tabular-nums text-white">
              {formatCOP(annualReconciliation.sumMonthlyMaaserCalculatedCOP)}
            </p>
            <p className="mt-0.5 text-[10px] text-zinc-500 tabular-nums">
              12M: {formatCOP(rolling12MonthsMaaserCOP)}
            </p>
          </div>
        </div>

        {showSeparationForm && (
          <form
            onSubmit={handleSaveSeparation}
            className="rounded-2xl border border-[#D4A853]/30 bg-white/[0.04] p-4 flex flex-col md:flex-row md:items-end gap-3"
          >
            <div className="flex-1 space-y-1">
              <label
                htmlFor="maaser-sep-amount"
                className="text-[11px] font-medium text-zinc-300 flex items-center gap-1.5"
              >
                <Landmark className="h-3.5 w-3.5 text-[#D4A853]" aria-hidden="true" />
                Importe trasladado físicamente a cuenta/bolsillo Maaser (COP)
              </label>
              <input
                id="maaser-sep-amount"
                type="number"
                min={0}
                value={sepAmountInput}
                onChange={(e) => setSepAmountInput(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-[#D4A853] focus:outline-none"
              />
            </div>
            <div className="flex-1 space-y-1">
              <label htmlFor="maaser-sep-label" className="text-[11px] font-medium text-zinc-300">
                Cuenta o bolsillo de destino (registro informativo)
              </label>
              <input
                id="maaser-sep-label"
                type="text"
                value={sepAccountLabel}
                onChange={(e) => setSepAccountLabel(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-[#D4A853] focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="rounded-xl bg-[#D4A853] px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-[#E2BA68] transition-colors motion-reduce:transition-none"
              >
                Confirmar separación
              </button>
              <button
                type="button"
                onClick={() => setShowSeparationForm(false)}
                aria-label="Cerrar confirmación de separación"
                className="rounded-xl border border-white/15 p-2 text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </form>
        )}

        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between pt-2 border-t border-white/[0.08]">
          <div className="flex-1 max-w-md space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-400">Progreso de entrega del periodo</span>
              <span className="font-medium tabular-nums text-zinc-200">
                {progressPct}% · {formatCOP(maaser.deliveredCOP)} de {formatCOP(maaser.calculatedCOP)}
              </span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={progressPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Progreso de entrega del Maaser Kesafim"
              className="h-2 w-full overflow-hidden rounded-full bg-white/10"
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#C69740] to-[#E9C982] transition-all duration-500 motion-reduce:transition-none"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="text-[11px] text-zinc-500">
              Reservado, separado y entregado representan estados del mismo dinero; nunca se restan
              de forma acumulativa. 12M entregados: {formatCOP(rolling12MonthsDeliveredCOP)}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenDeliver}
              className="inline-flex items-center gap-2 rounded-full bg-[#D4A853] px-5 py-2.5 text-xs font-semibold text-zinc-950 shadow-sm hover:bg-[#E2BA68] transition-colors motion-reduce:transition-none"
            >
              <HandCoins className="h-4 w-4" aria-hidden="true" />
              Registrar entrega
            </button>
            <button
              type="button"
              onClick={onOpenHistory}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 py-2.5 text-xs font-medium text-zinc-100 hover:bg-white/[0.12] transition-colors motion-reduce:transition-none"
            >
              <History className="h-3.5 w-3.5 text-zinc-300" aria-hidden="true" />
              Ver historial
            </button>
            <button
              type="button"
              onClick={onOpenCalculation}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 py-2.5 text-xs font-medium text-zinc-100 hover:bg-white/[0.12] transition-colors motion-reduce:transition-none"
            >
              <Calculator className="h-3.5 w-3.5 text-zinc-300" aria-hidden="true" />
              Consultar cálculo
            </button>
            <button
              type="button"
              onClick={onOpenPeriodClose}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 py-2.5 text-xs font-medium text-zinc-100 hover:bg-white/[0.12] transition-colors motion-reduce:transition-none"
            >
              <Lock className="h-3.5 w-3.5 text-[#8DA9C4]" aria-hidden="true" />
              {calc.periodStatus === 'cerrado' ? 'Ver cierre' : 'Cerrar periodo'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
