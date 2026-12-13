'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  HandCoins,
  History,
  Calculator,
  Lock,
  Unlock,
  RotateCcw,
  Download,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Info,
} from 'lucide-react';
import type {
  PeriodCalculationResult,
  MaaserDeliveryRecord,
  MaaserRecipientType,
  MaaserExcessDecision,
  DistributionVessel,
  PeriodStatus,
  AnnualReconciliationSummary,
} from '@/types/finance';
import { compareLegacyVsMaaserPolicy } from '@/lib/finance-engine';
import {
  formatCOP,
  formatMonthLabel,
  formatShortDate,
  formatPercent,
  MAASER_STATUS_LABELS,
  PERIOD_STATUS_LABELS,
} from './formatters';

function useEscapeClose(onClose: () => void) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);
}

function ModalShell({
  title,
  subtitle,
  icon,
  onClose,
  maxWidth = 'max-w-xl',
  children,
}: {
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  onClose: () => void;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  useEscapeClose(onClose);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/55 backdrop-blur-md p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidth} my-auto rounded-[28px] border border-zinc-200/90 dark:border-zinc-800 bg-white/95 dark:bg-[#151518]/95 backdrop-blur-xl shadow-2xl overflow-hidden`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-zinc-200/80 dark:border-zinc-800 px-6 py-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-zinc-900 text-[#E5C17B] dark:bg-zinc-800">
              {icon}
            </div>
            <div>
              <h3 className="text-base font-semibold text-zinc-900 dark:text-white">{title}</h3>
              {subtitle && (
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{subtitle}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="rounded-full p-2 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[78vh] overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  );
}

const RECIPIENT_TYPES: Array<{ value: MaaserRecipientType; label: string }> = [
  { value: 'comunidad_fe', label: 'Comunidad / Congregación' },
  { value: 'organizacion_benefica', label: 'Organización benéfica' },
  { value: 'familia_necesitada', label: 'Familia / persona necesitada' },
  { value: 'educacion_beca', label: 'Educación / beca' },
  { value: 'salud_apoyo', label: 'Apoyo en salud' },
  { value: 'otro', label: 'Otro destino' },
];

const DELIVERY_METHODS: Array<{ value: string; label: string }> = [
  { value: 'Transferencia bancaria', label: 'Transferencia' },
  { value: 'Nequi / Daviplata', label: 'Nequi / Daviplata' },
  { value: 'Efectivo', label: 'Efectivo' },
  { value: 'Tarjeta', label: 'Tarjeta' },
  { value: 'Otro', label: 'Otro' },
];

export function MaaserDeliveryModal({
  calc,
  defaultDate,
  onClose,
  onSubmit,
}: {
  calc: PeriodCalculationResult;
  defaultDate: string;
  onClose: () => void;
  onSubmit: (data: {
    periodKey: string;
    deliveryDate: string;
    amountCOP: number;
    currency: 'COP' | 'USD';
    recipientName?: string;
    recipientType: MaaserRecipientType;
    deliveryMethod: string;
    reference?: string;
    receiptRef?: string;
    notes?: string;
    isAdditionalOffering: boolean;
  }) => void;
}) {
  const { maaser } = calc;
  const suggested = maaser.pendingCOP > 0 ? maaser.pendingCOP : maaser.calculatedCOP;
  const [amountInput, setAmountInput] = useState(suggested > 0 ? String(suggested) : '');
  const [deliveryDate, setDeliveryDate] = useState(defaultDate);
  const [recipientName, setRecipientName] = useState('');
  const [recipientType, setRecipientType] = useState<MaaserRecipientType>('comunidad_fe');
  const [deliveryMethod, setDeliveryMethod] = useState('Transferencia bancaria');
  const [reference, setReference] = useState('');
  const [receiptRef, setReceiptRef] = useState('');
  const [notes, setNotes] = useState('');
  const [isAdditionalOffering, setIsAdditionalOffering] = useState(false);
  const [error, setError] = useState('');

  const parsedAmount = Math.max(0, Math.round(Number(amountInput.replace(/[^\d]/g, '')) || 0));
  const projectedPending = isAdditionalOffering
    ? maaser.pendingCOP
    : Math.max(0, maaser.pendingCOP - parsedAmount);
  const projectedExcess = isAdditionalOffering
    ? maaser.excessCOP
    : Math.max(0, maaser.deliveredCOP + parsedAmount - maaser.calculatedCOP);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedAmount <= 0) {
      setError('Ingresa un importe mayor a $0 COP.');
      return;
    }
    onSubmit({
      periodKey: calc.periodKey,
      deliveryDate,
      amountCOP: parsedAmount,
      currency: 'COP',
      recipientName: recipientName.trim() || undefined,
      recipientType,
      deliveryMethod,
      reference: reference.trim() || undefined,
      receiptRef: receiptRef.trim() || undefined,
      notes: notes.trim() || undefined,
      isAdditionalOffering,
    });
    onClose();
  };

  return (
    <ModalShell
      title="Registrar entrega · Maaser Kesafim"
      subtitle={`Periodo ${formatMonthLabel(calc.periodKey)} · Pendiente actual: ${formatCOP(maaser.pendingCOP)}`}
      icon={<HandCoins className="h-5 w-5" />}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-3 gap-2.5 rounded-2xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/70 dark:border-zinc-800 p-3.5 text-center tabular-nums">
          <div>
            <p className="text-[10px] font-medium text-zinc-500">Calculado</p>
            <p className="text-sm font-semibold text-zinc-900 dark:text-white">
              {formatCOP(maaser.calculatedCOP)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-medium text-zinc-500">Entregado</p>
            <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
              {formatCOP(maaser.deliveredCOP)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-medium text-zinc-500">Pendiente</p>
            <p className="text-sm font-semibold text-[#B28329] dark:text-[#E5C17B]">
              {formatCOP(maaser.pendingCOP)}
            </p>
          </div>
        </div>

        <div className="flex rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900 p-1">
          <button
            type="button"
            onClick={() => setIsAdditionalOffering(false)}
            className={`flex-1 rounded-xl py-2 text-xs font-medium transition-colors ${
              !isAdditionalOffering
                ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            Entrega de Diezmo (10 %)
          </button>
          <button
            type="button"
            onClick={() => setIsAdditionalOffering(true)}
            className={`flex-1 rounded-xl py-2 text-xs font-medium transition-colors ${
              isAdditionalOffering
                ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            Ofrenda voluntaria adicional
          </button>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="maaser-deliv-amount" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Importe entregado (COP)
            </label>
            {maaser.pendingCOP > 0 && !isAdditionalOffering && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAmountInput(String(Math.round(maaser.pendingCOP / 2)))}
                  className="rounded-full border border-zinc-200 dark:border-zinc-700 px-2.5 py-0.5 text-[10px] font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  50 % parcial
                </button>
                <button
                  type="button"
                  onClick={() => setAmountInput(String(maaser.pendingCOP))}
                  className="rounded-full border border-[#D4A853]/40 bg-[#D4A853]/10 px-2.5 py-0.5 text-[10px] font-medium text-[#9A6F1C] dark:text-[#E5C17B]"
                >
                  Total pendiente
                </button>
              </div>
            )}
          </div>
          <input
            id="maaser-deliv-amount"
            type="number"
            min={1}
            required
            value={amountInput}
            onChange={(e) => {
              setAmountInput(e.target.value);
              setError('');
            }}
            placeholder="Ej: 15710"
            className="w-full rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-4 py-3 text-lg font-semibold tabular-nums text-zinc-900 dark:text-white focus:border-[#8DA9C4] focus:outline-none"
          />
          {!isAdditionalOffering && parsedAmount > 0 && (
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
              Tras esta entrega: pendiente{' '}
              <strong className="text-zinc-800 dark:text-zinc-200">{formatCOP(projectedPending)}</strong>
              {projectedExcess > 0 ? ` · excedente ${formatCOP(projectedExcess)}` : ''}. El saldo
              libre del periodo ({formatCOP(calc.L_freeAvailableCOP)}) no se vuelve a descontar.
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="maaser-deliv-date" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Fecha de entrega
            </label>
            <input
              id="maaser-deliv-date"
              type="date"
              required
              value={deliveryDate}
              onChange={(e) => setDeliveryDate(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3.5 py-2.5 text-xs text-zinc-900 dark:text-white focus:border-[#8DA9C4] focus:outline-none"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="maaser-deliv-recipient" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Destinatario (opcional)
            </label>
            <input
              id="maaser-deliv-recipient"
              type="text"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="Ej: Fundación / Comunidad"
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3.5 py-2.5 text-xs text-zinc-900 dark:text-white focus:border-[#8DA9C4] focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">Tipo de destinatario</p>
          <div className="flex flex-wrap gap-1.5">
            {RECIPIENT_TYPES.map((rt) => (
              <button
                key={rt.value}
                type="button"
                onClick={() => setRecipientType(rt.value)}
                className={`rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors ${
                  recipientType === rt.value
                    ? 'border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                    : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                {rt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">Medio de entrega</p>
          <div className="flex flex-wrap gap-1.5">
            {DELIVERY_METHODS.map((dm) => (
              <button
                key={dm.value}
                type="button"
                onClick={() => setDeliveryMethod(dm.value)}
                className={`rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors ${
                  deliveryMethod === dm.value
                    ? 'border-[#8DA9C4] bg-[#8DA9C4]/15 text-zinc-900 dark:text-white'
                    : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                {dm.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="maaser-deliv-ref" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Referencia de transacción
            </label>
            <input
              id="maaser-deliv-ref"
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="Ej: TRF-2026-0842"
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3.5 py-2.5 text-xs text-zinc-900 dark:text-white focus:border-[#8DA9C4] focus:outline-none"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="maaser-deliv-receipt" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Comprobante / soporte (opcional)
            </label>
            <input
              id="maaser-deliv-receipt"
              type="text"
              value={receiptRef}
              onChange={(e) => setReceiptRef(e.target.value)}
              placeholder="Referencia o código de archivo privado"
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3.5 py-2.5 text-xs text-zinc-900 dark:text-white focus:border-[#8DA9C4] focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="maaser-deliv-notes" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Observaciones (opcional)
          </label>
          <textarea
            id="maaser-deliv-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Nota breve para auditoría..."
            className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3.5 py-2 text-xs text-zinc-900 dark:text-white focus:border-[#8DA9C4] focus:outline-none"
          />
        </div>

        {error && <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-zinc-200 dark:border-zinc-700 px-4 py-2 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="rounded-full bg-zinc-900 dark:bg-[#D4A853] px-5 py-2 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90 transition-opacity"
          >
            {isAdditionalOffering ? 'Registrar ofrenda' : 'Guardar entrega'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function MaaserHistoryModal({
  calc,
  deliveries,
  annualReconciliation,
  onClose,
  onReverseDelivery,
  onExportPDF,
  onExportCSV,
}: {
  calc: PeriodCalculationResult;
  deliveries: MaaserDeliveryRecord[];
  annualReconciliation: AnnualReconciliationSummary;
  onClose: () => void;
  onReverseDelivery: (deliveryId: string, reason: string) => void;
  onExportPDF: () => void;
  onExportCSV: () => void;
}) {
  const [reversingId, setReversingId] = useState<string | null>(null);
  const [reverseReason, setReverseReason] = useState('');

  const reversedTargetIds = new Set(
    deliveries.filter((d) => d.isReversal && d.reversesDeliveryId).map((d) => d.reversesDeliveryId!)
  );

  const handleConfirmReverse = (id: string) => {
    if (!reverseReason.trim()) return;
    onReverseDelivery(id, reverseReason.trim());
    setReversingId(null);
    setReverseReason('');
  };

  return (
    <ModalShell
      title="Historial trazable · Maaser Kesafim"
      subtitle={`${formatMonthLabel(calc.periodKey)} · Las correcciones se registran mediante reversiones inmutables`}
      icon={<History className="h-5 w-5" />}
      onClose={onClose}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 p-4">
          <div className="space-y-0.5 text-xs tabular-nums">
            <p className="text-zinc-500 dark:text-zinc-400">
              Estado:{' '}
              <strong className="text-zinc-900 dark:text-white">
                {MAASER_STATUS_LABELS[calc.maaser.status]}
              </strong>
            </p>
            <p className="text-zinc-500 dark:text-zinc-400">
              Entregado periodo:{' '}
              <strong className="text-emerald-600 dark:text-emerald-400">
                {formatCOP(calc.maaser.deliveredCOP)}
              </strong>
              {' · '}Anual ({annualReconciliation.year}):{' '}
              <strong className="text-zinc-900 dark:text-white">
                {formatCOP(annualReconciliation.sumMonthlyMaaserDeliveredCOP)}
              </strong>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onExportPDF}
              className="inline-flex items-center gap-1.5 rounded-full bg-zinc-900 dark:bg-white px-3.5 py-1.5 text-[11px] font-semibold text-white dark:text-zinc-950 hover:opacity-90"
            >
              <Download className="h-3.5 w-3.5" />
              PDF Maaser
            </button>
            <button
              type="button"
              onClick={onExportCSV}
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 dark:border-zinc-700 px-3.5 py-1.5 text-[11px] font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              CSV
            </button>
          </div>
        </div>

        {deliveries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-200 dark:border-zinc-800 py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
            Aún no hay entregas registradas en {formatMonthLabel(calc.periodKey)}.
          </div>
        ) : (
          <div className="space-y-3">
            {deliveries.map((d) => {
              const alreadyReversed = reversedTargetIds.has(d.id);
              const isReversingThis = reversingId === d.id;
              return (
                <div
                  key={d.id}
                  className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                            d.isReversal
                              ? 'bg-red-500/10 text-red-600 dark:text-red-400'
                              : d.isAdditionalOffering
                              ? 'bg-[#8DA9C4]/20 text-[#496987] dark:text-[#A9C3DC]'
                              : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          {d.isReversal
                            ? 'Reversión trazable'
                            : d.isAdditionalOffering
                            ? 'Ofrenda adicional'
                            : 'Entrega de Diezmo'}
                        </span>
                        <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          {formatShortDate(d.deliveryDate)} · {d.deliveryMethod}
                        </span>
                        {alreadyReversed && (
                          <span className="rounded-full bg-zinc-200 dark:bg-zinc-800 px-2 py-0.5 text-[10px] text-zinc-600 dark:text-zinc-400">
                            Reversada
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                        {d.recipientName || 'Destinatario reservado'}
                        {d.reference ? ` · Ref. ${d.reference}` : ''}
                      </p>
                      {d.notes && (
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{d.notes}</p>
                      )}
                    </div>

                    <div className="text-right shrink-0 space-y-1.5">
                      <p
                        className={`text-sm font-semibold tabular-nums ${
                          d.isReversal
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-zinc-900 dark:text-white'
                        }`}
                      >
                        {formatCOP(d.isReversal ? -Math.abs(d.amountCOP) : d.amountCOP)}
                      </p>
                      {!d.isReversal && !alreadyReversed && calc.periodStatus !== 'cerrado' && (
                        <button
                          type="button"
                          onClick={() => setReversingId(isReversingThis ? null : d.id)}
                          className="inline-flex items-center gap-1 text-[10px] font-medium text-zinc-500 hover:text-red-600 dark:hover:text-red-400"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Reversar
                        </button>
                      )}
                    </div>
                  </div>

                  {isReversingThis && (
                    <div className="pt-2 border-t border-zinc-200/70 dark:border-zinc-800 flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={reverseReason}
                        onChange={(e) => setReverseReason(e.target.value)}
                        placeholder="Escribe el motivo obligatorio de la reversión..."
                        className="flex-1 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 px-3 py-1.5 text-xs text-zinc-900 dark:text-white focus:border-red-400 focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={!reverseReason.trim()}
                        onClick={() => handleConfirmReverse(d.id)}
                        className="rounded-xl bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-40"
                      >
                        Confirmar reversión
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </ModalShell>
  );
}

export function MaaserCalculationModal({
  calc,
  vessels,
  onClose,
  onDecideExcess,
}: {
  calc: PeriodCalculationResult;
  vessels: DistributionVessel[];
  onClose: () => void;
  onDecideExcess: (decision: MaaserExcessDecision) => void;
}) {
  const comparison = compareLegacyVsMaaserPolicy(calc.U_baseResultCOP, vessels);

  return (
    <ModalShell
      title="Fórmula exacta y auditoría de cálculo"
      subtitle={`Política ${calc.policyVersion} · Aritmética exacta entera BigInt (ROUND_HALF_UP)`}
      icon={<Calculator className="h-5 w-5" />}
      onClose={onClose}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-6">
        <div className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 overflow-hidden">
          <div className="bg-zinc-50 dark:bg-zinc-900/70 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
            Secuencia obligatoria Opción B
          </div>
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80 text-xs tabular-nums">
            {[
              ['1. Ingresos cobrados elegibles (I)', formatCOP(calc.I_collectedIncomeCOP), 'Solo pagos efectivamente cobrados'],
              ['2. Devoluciones y contracargos (R)', formatCOP(-calc.R_refundsAndChargebacksCOP), 'Descontados de I'],
              ['3. Costos y gastos elegibles (G)', formatCOP(-calc.G_eligibleExpensesCOP), `Incluye comisiones deducibles · ${formatPercent(calc.expensesOverIncomePct)} de I`],
              ['4. Utilidad base del periodo (U = I - R - G)', formatCOP(calc.U_baseResultCOP), `Base positiva B = MAX(0, U) = ${formatCOP(calc.B_maaserBaseCOP)}`],
              ['5. Maaser Kesafim 10 % (D = ROUND_HALF_UP(B × 0,10))', formatCOP(calc.D_maaserCalculatedCOP), 'Protegido e independiente de vasijas'],
              ['6. Saldo posterior al diezmo (A = U - D)', formatCOP(calc.A_postMaaserResultCOP), `Base para vasijas = MAX(0, A) = ${formatCOP(calc.BASE_VASIJAS_COP)}`],
              ['7. Vasijas voluntarias (V)', formatCOP(calc.V_vesselsTotalCOP), `${formatPercent(calc.totalVesselsPct, 1)} de A (método de mayores restos)`],
              ['8. Disponible final libre (L)', formatCOP(calc.L_freeAvailableCOP), 'Suma D + V + L reconcilia exactamente con U'],
            ].map(([label, val, note], idx) => (
              <div
                key={idx}
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-1 px-4 py-3 ${
                  idx === 3 || idx === 4 || idx === 7
                    ? 'bg-zinc-50/60 dark:bg-zinc-900/40 font-semibold'
                    : ''
                }`}
              >
                <div>
                  <p className="text-zinc-900 dark:text-zinc-100">{label}</p>
                  <p className="text-[11px] font-normal text-zinc-500 dark:text-zinc-400">{note}</p>
                </div>
                <span className="text-sm font-semibold text-zinc-900 dark:text-white shrink-0">
                  {val}
                </span>
              </div>
            ))}
          </div>
        </div>

        {calc.maaser.excessCOP > 0 && (
          <div className="rounded-2xl border border-amber-400/40 bg-amber-50/70 dark:bg-amber-950/20 p-4 space-y-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <p className="font-semibold text-amber-900 dark:text-amber-200">
                  Excedente entregado detectado: {formatCOP(calc.maaser.excessCOP)}
                </p>
                <p className="text-amber-800/90 dark:text-amber-300/80">
                  El sistema nunca recupera automáticamente una donación ni la compensa en meses
                  futuros sin tu decisión explícita. Tampoco suma este monto como efectivo libre.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onDecideExcess('reconocer_ofrenda_adicional')}
                className="rounded-full bg-zinc-900 dark:bg-white px-3.5 py-1.5 text-[11px] font-semibold text-white dark:text-zinc-950"
              >
                Conservar como ofrenda generosa del periodo
              </button>
              <button
                type="button"
                onClick={() => onDecideExcess('en_revision')}
                className="rounded-full border border-amber-500/40 px-3.5 py-1.5 text-[11px] font-medium text-amber-900 dark:text-amber-200"
              >
                Mantener en revisión
              </button>
            </div>
          </div>
        )}

        {comparison.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <Info className="h-4 w-4 text-[#8DA9C4]" />
              <h4 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                Comparativa de vasijas: Política anterior vs Opción B (Post-Diezmo)
              </h4>
            </div>
            <div className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 overflow-x-auto">
              <table className="w-full text-left text-xs tabular-nums">
                <thead className="bg-zinc-50 dark:bg-zinc-900/70 text-[10px] uppercase tracking-wider text-zinc-500">
                  <tr>
                    <th className="px-4 py-2.5">Vasija</th>
                    <th className="px-4 py-2.5 text-right">%</th>
                    <th className="px-4 py-2.5 text-right">Anterior (sobre U)</th>
                    <th className="px-4 py-2.5 text-right">Opción B (sobre A)</th>
                    <th className="px-4 py-2.5 text-right">Diferencia</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {comparison.map((row) => (
                    <tr key={row.vesselId}>
                      <td className="px-4 py-2.5 font-medium text-zinc-800 dark:text-zinc-200">
                        {row.name}
                      </td>
                      <td className="px-4 py-2.5 text-right text-zinc-500">{row.percentage}%</td>
                      <td className="px-4 py-2.5 text-right text-zinc-500">
                        {formatCOP(row.legacyAmountCOP)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold text-zinc-900 dark:text-white">
                        {formatCOP(row.newOptionBAmountCOP)}
                      </td>
                      <td className="px-4 py-2.5 text-right text-zinc-500">
                        {formatCOP(row.differenceCOP)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
          Aviso de gestión: este cálculo corresponde exclusivamente a contabilidad gerencial interna
          y al compromiso Maaser Kesafim de Soulmar; no constituye una liquidación automática del
          impuesto de renta ni reemplaza la contabilidad fiscal estatutaria colombiana.
        </p>
      </div>
    </ModalShell>
  );
}

export function PeriodCloseModal({
  calc,
  onClose,
  onSetStatus,
  onClosePeriodImmutable,
  onReopenPeriod,
}: {
  calc: PeriodCalculationResult;
  onClose: () => void;
  onSetStatus: (status: PeriodStatus) => void;
  onClosePeriodImmutable: (notes: string) => void;
  onReopenPeriod: (reason: string) => void;
}) {
  const [closeNotes, setCloseNotes] = useState('');
  const [reopenReason, setReopenReason] = useState('');
  const [showReopenBox, setShowReopenBox] = useState(false);

  const isClosed = calc.periodStatus === 'cerrado';

  return (
    <ModalShell
      title={isClosed ? 'Periodo cerrado · Instantánea inmutable' : 'Revisión y cierre del periodo'}
      subtitle={`${formatMonthLabel(calc.periodKey)} · Estado actual: ${PERIOD_STATUS_LABELS[calc.periodStatus]}`}
      icon={isClosed ? <Lock className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
      onClose={onClose}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-5">
        <div className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Lista de verificación previa al cierre
          </h4>
          <div className="space-y-2">
            {calc.closeChecklist.items.map((item) => {
              const isOk = item.severity === 'ok';
              return (
                <div
                  key={item.id}
                  className={`flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 ${
                    isOk
                      ? 'border-emerald-200/70 bg-emerald-50/40 dark:border-emerald-900/50 dark:bg-emerald-950/20'
                      : 'border-amber-200/80 bg-amber-50/60 dark:border-amber-900/50 dark:bg-amber-950/20'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {isOk ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        {item.label}
                      </p>
                      <p className="text-[11px] text-zinc-600 dark:text-zinc-400">{item.detail}</p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                      isOk
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-500/20 text-amber-800 dark:text-amber-200'
                    }`}
                  >
                    {item.count}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 p-4 text-xs tabular-nums">
          <div>
            <p className="text-[10px] text-zinc-500">Utilidad base (U)</p>
            <p className="font-semibold text-zinc-900 dark:text-white">
              {formatCOP(calc.U_baseResultCOP)}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-zinc-500">Diezmo (D)</p>
            <p className="font-semibold text-[#B28329] dark:text-[#E5C17B]">
              {formatCOP(calc.D_maaserCalculatedCOP)}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-zinc-500">Entregado</p>
            <p className="font-semibold text-emerald-600 dark:text-emerald-400">
              {formatCOP(calc.maaser.deliveredCOP)}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-zinc-500">Saldo libre (L)</p>
            <p className="font-semibold text-zinc-900 dark:text-white">
              {formatCOP(calc.L_freeAvailableCOP)}
            </p>
          </div>
        </div>

        {!isClosed ? (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="period-close-notes" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Notas de cierre (se registran en la auditoría del periodo)
              </label>
              <textarea
                id="period-close-notes"
                rows={2}
                value={closeNotes}
                onChange={(e) => setCloseNotes(e.target.value)}
                placeholder="Ej: Conciliación bancaria verificada, soportes archivados."
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3.5 py-2 text-xs text-zinc-900 dark:text-white focus:border-[#8DA9C4] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <div className="flex items-center gap-2">
                {calc.periodStatus === 'abierto' ? (
                  <button
                    type="button"
                    onClick={() => {
                      onSetStatus('en_revision');
                      onClose();
                    }}
                    className="rounded-full border border-zinc-200 dark:border-zinc-700 px-4 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    Marcar en revisión
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onSetStatus('abierto');
                      onClose();
                    }}
                    className="rounded-full border border-zinc-200 dark:border-zinc-700 px-4 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    Volver a abierto
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  onClosePeriodImmutable(closeNotes.trim());
                  onClose();
                }}
                className="inline-flex items-center gap-2 rounded-full bg-zinc-900 dark:bg-[#D4A853] px-5 py-2.5 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90"
              >
                <Lock className="h-3.5 w-3.5" />
                Cerrar periodo y congelar instantánea
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50 p-4 text-xs text-zinc-600 dark:text-zinc-300">
              Este periodo está protegido por una instantánea inmutable. Cambiar precios de
              sesiones, tasas o porcentajes de vasijas en el futuro nunca modificará este cierre.
            </div>

            {!showReopenBox ? (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowReopenBox(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-500/10 px-4 py-2 text-xs font-medium text-amber-800 dark:text-amber-300"
                >
                  <Unlock className="h-3.5 w-3.5" />
                  Solicitar reapertura autorizada
                </button>
              </div>
            ) : (
              <div className="space-y-2.5 rounded-2xl border border-amber-400/40 p-4">
                <label htmlFor="reopen-reason" className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
                  Motivo obligatorio de reapertura (queda en auditoría)
                </label>
                <input
                  id="reopen-reason"
                  type="text"
                  value={reopenReason}
                  onChange={(e) => setReopenReason(e.target.value)}
                  placeholder="Ej: Ajuste por factura bancaria tardía verificada"
                  className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3.5 py-2 text-xs text-zinc-900 dark:text-white"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowReopenBox(false)}
                    className="rounded-full border border-zinc-200 dark:border-zinc-700 px-3.5 py-1.5 text-xs"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={!reopenReason.trim()}
                    onClick={() => {
                      onReopenPeriod(reopenReason.trim());
                      onClose();
                    }}
                    className="rounded-full bg-amber-600 px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-40"
                  >
                    Reabrir periodo
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </ModalShell>
  );
}
