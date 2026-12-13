'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  ArrowDownLeft,
  ArrowUpRight,
  Layers,
  Wallet,
  Globe,
  ShieldAlert,
  Check,
} from 'lucide-react';
import type { UserProfile, FinanceExpenseCategory, FinanceVasijaIcon } from '@/types/soulmar';
import type {
  FinancialIncomeRecord,
  BusinessExpenseRecord,
  DistributionVessel,
  VesselMovement,
  AgendaStatus,
  PaymentFinancialStatus,
  ExpenseClassificationCode,
  ExpensePaymentStatus,
  CurrencyCode,
} from '@/types/finance';
import { NON_DEDUCTIBLE_CLASSIFICATIONS } from '@/lib/finance-engine';
import {
  formatCOP,
  formatShortDate,
  AGENDA_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  EXPENSE_CLASSIFICATION_FULL,
  VESSEL_ICON_OPTIONS,
  VESSEL_COLOR_PALETTE,
  renderVesselIcon,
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

function ModalFrame({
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
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#8DA9C4]/15 text-[#4B6C8B] dark:text-[#9BB8D3]">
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
            className="rounded-full p-2 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[80vh] overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  );
}

// ============================================================================
// 1. MODAL REGISTRAR / EDITAR INGRESO MULTIDIVISA (COP / USD)
// ============================================================================

export function IncomeRecordModal({
  editing,
  periodKey,
  defaultDate,
  defaultNationalCOP,
  defaultInternationalUSD,
  onClose,
  onSave,
}: {
  editing: FinancialIncomeRecord | null;
  periodKey: string;
  defaultDate: string;
  defaultNationalCOP: number;
  defaultInternationalUSD: number;
  onClose: () => void;
  onSave: (
    record: Omit<FinancialIncomeRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>,
    editingId?: string
  ) => void;
}) {
  const [currency, setCurrency] = useState<CurrencyCode>(editing?.currency || 'COP');
  const [concept, setConcept] = useState(editing?.concept || 'Sesión psicología clínica virtual');
  const [internalRef, setInternalRef] = useState(
    () =>
      editing?.internalRef || `SES-${periodKey.replace('-', '')}-${String(Date.now()).slice(-4)}`
  );
  const [externalPaymentId, setExternalPaymentId] = useState(
    () => editing?.externalPaymentId || `PAY-${Date.now()}`
  );
  const [serviceDate, setServiceDate] = useState(editing?.serviceDate || defaultDate);
  const [paymentDate, setPaymentDate] = useState(editing?.paymentDate || defaultDate);
  const [agendaStatus, setAgendaStatus] = useState<AgendaStatus>(editing?.agendaStatus || 'realizada');
  const [paymentStatus, setPaymentStatus] = useState<PaymentFinancialStatus>(
    editing?.paymentStatus || 'pagada'
  );
  const [amountInput, setAmountInput] = useState(
    editing
      ? editing.currency === 'USD'
        ? (editing.grossAmountMinor / 100).toFixed(2)
        : String(editing.grossAmountMinor)
      : String(defaultNationalCOP)
  );
  const [agreedPriceInput, setAgreedPriceInput] = useState(
    editing
      ? editing.currency === 'USD'
        ? (editing.agreedPriceMinor / 100).toFixed(2)
        : String(editing.agreedPriceMinor)
      : String(defaultNationalCOP)
  );
  const [amountEntryMode, setAmountEntryMode] = useState<'gross' | 'net_received'>(
    editing?.amountEntryMode || 'gross'
  );
  const [fxRate, setFxRate] = useState(editing?.fxRate || '');
  const [fxSource, setFxSource] = useState(editing?.fxSource || 'TRM Banco de la República');
  const [fxConversionDate, setFxConversionDate] = useState(
    editing?.fxConversionDate || defaultDate
  );
  const [bankSettlementCOP, setBankSettlementCOP] = useState(
    editing?.bankSettlementCOP !== undefined ? String(editing.bankSettlementCOP) : ''
  );
  const [platformFeeCOP, setPlatformFeeCOP] = useState(String(editing?.platformFeeCOP || 0));
  const [bankFeeCOP, setBankFeeCOP] = useState(String(editing?.bankFeeCOP || 0));
  const [fxConversionFeeCOP, setFxConversionFeeCOP] = useState(
    String(editing?.fxConversionFeeCOP || 0)
  );
  const [refundAmountCOP, setRefundAmountCOP] = useState(String(editing?.refundAmountCOP || 0));
  const [chargebackAmountCOP, setChargebackAmountCOP] = useState(
    String(editing?.chargebackAmountCOP || 0)
  );
  const [paymentMethod, setPaymentMethod] = useState(editing?.paymentMethod || 'Transferencia');
  const [isAdvancePrepayment, setIsAdvancePrepayment] = useState(
    Boolean(editing?.isAdvancePrepayment)
  );

  const handleCurrencyChange = (next: CurrencyCode) => {
    setCurrency(next);
    if (!editing) {
      if (next === 'USD') {
        const usdStr = defaultInternationalUSD.toFixed(2);
        setAmountInput(usdStr);
        setAgreedPriceInput(usdStr);
      } else {
        setAmountInput(String(defaultNationalCOP));
        setAgreedPriceInput(String(defaultNationalCOP));
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const toMinor = (raw: string) => {
      const cleaned = raw.replace(',', '.').replace(/[^\d.]/g, '');
      const num = Number(cleaned) || 0;
      return currency === 'USD' ? Math.round(num * 100) : Math.round(num);
    };

    const grossMinor = paymentStatus === 'pendiente_pago' ? 0 : toMinor(amountInput);
    const agreedMinor = Math.max(grossMinor, toMinor(agreedPriceInput));
    const settledNum = bankSettlementCOP.trim()
      ? Math.round(Number(bankSettlementCOP) || 0)
      : undefined;
    const effectivePeriod = (paymentDate || serviceDate).slice(0, 7) || periodKey;

    const needsFx = currency === 'USD' && !fxRate.trim() && settledNum === undefined;

    onSave(
      {
        externalPaymentId: externalPaymentId.trim() || `PAY-${Date.now()}`,
        internalRef: internalRef.trim() || `SES-${Date.now().toString().slice(-5)}`,
        concept: concept.trim() || 'Sesión clínica virtual',
        periodKey: effectivePeriod,
        serviceDate,
        paymentDate: paymentStatus === 'pendiente_pago' ? undefined : paymentDate,
        agendaStatus,
        paymentStatus,
        agreedPriceMinor: agreedMinor,
        currency,
        grossAmountMinor: grossMinor,
        amountEntryMode,
        fxRate: currency === 'USD' && fxRate.trim() ? fxRate.trim() : undefined,
        fxSource: currency === 'USD' && fxRate.trim() ? fxSource.trim() : undefined,
        fxConversionDate: currency === 'USD' && fxRate.trim() ? fxConversionDate : undefined,
        bankSettlementCOP: settledNum,
        platformFeeCOP: Math.max(0, Math.round(Number(platformFeeCOP) || 0)),
        bankFeeCOP: Math.max(0, Math.round(Number(bankFeeCOP) || 0)),
        fxConversionFeeCOP: Math.max(0, Math.round(Number(fxConversionFeeCOP) || 0)),
        refundAmountCOP: Math.max(0, Math.round(Number(refundAmountCOP) || 0)),
        chargebackAmountCOP: Math.max(0, Math.round(Number(chargebackAmountCOP) || 0)),
        paymentMethod: paymentMethod.trim() || 'Transferencia',
        reference: internalRef.trim(),
        reconciliationStatus: needsFx ? 'pendiente_tasa' : 'conciliado',
        isAdvancePrepayment,
        source: editing?.source || 'manual',
      },
      editing?.id
    );
    onClose();
  };

  return (
    <ModalFrame
      title={editing ? 'Editar movimiento de ingreso' : 'Registrar ingreso / sesión'}
      subtitle="Separa el estado clínico del estado de pago · Sin datos clínicos sensibles"
      icon={<ArrowDownLeft className="h-5 w-5" />}
      onClose={onClose}
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex rounded-full border border-zinc-200 dark:border-zinc-800 bg-zinc-100/80 dark:bg-zinc-900 p-1">
            {(['COP', 'USD'] as const).map((curr) => (
              <button
                key={curr}
                type="button"
                onClick={() => handleCurrencyChange(curr)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                  currency === curr
                    ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                    : 'text-zinc-500'
                }`}
              >
                {curr === 'COP' ? 'Nacional · COP' : 'Internacional · USD'}
              </button>
            ))}
          </div>

          <div className="flex rounded-full border border-zinc-200 dark:border-zinc-800 bg-zinc-100/80 dark:bg-zinc-900 p-1">
            <button
              type="button"
              onClick={() => setAmountEntryMode('gross')}
              className={`rounded-full px-3 py-1 text-[11px] font-medium ${
                amountEntryMode === 'gross'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                  : 'text-zinc-500'
              }`}
            >
              Importe bruto
            </button>
            <button
              type="button"
              onClick={() => setAmountEntryMode('net_received')}
              className={`rounded-full px-3 py-1 text-[11px] font-medium ${
                amountEntryMode === 'net_received'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                  : 'text-zinc-500'
              }`}
            >
              Neto ya recibido
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="space-y-1">
            <label htmlFor="inc-concept" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Concepto (sin datos clínicos)
            </label>
            <input
              id="inc-concept"
              type="text"
              required
              value={concept}
              onChange={(e) => setConcept(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3.5 py-2 text-xs text-zinc-900 dark:text-white"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="inc-ref" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Identificador interno / Pago único
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                id="inc-ref"
                type="text"
                value={internalRef}
                onChange={(e) => setInternalRef(e.target.value)}
                placeholder="SES-..."
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs text-zinc-900 dark:text-white"
              />
              <input
                type="text"
                value={externalPaymentId}
                onChange={(e) => setExternalPaymentId(e.target.value)}
                placeholder="PAY-..."
                aria-label="ID único de pago"
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs text-zinc-900 dark:text-white"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">Estado de agenda</p>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(AGENDA_STATUS_LABELS) as AgendaStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setAgendaStatus(st)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                    agendaStatus === st
                      ? 'border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                      : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  {AGENDA_STATUS_LABELS[st]}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">Estado financiero de pago</p>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(PAYMENT_STATUS_LABELS) as PaymentFinancialStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setPaymentStatus(st)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                    paymentStatus === st
                      ? 'border-[#8DA9C4] bg-[#8DA9C4]/20 text-zinc-900 dark:text-white'
                      : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  {PAYMENT_STATUS_LABELS[st]}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="space-y-1">
            <label htmlFor="inc-agreed" className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
              Precio pactado ({currency})
            </label>
            <input
              id="inc-agreed"
              type="text"
              value={agreedPriceInput}
              onChange={(e) => setAgreedPriceInput(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs font-semibold tabular-nums text-zinc-900 dark:text-white"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="inc-amount" className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
              Cobrado ({currency})
            </label>
            <input
              id="inc-amount"
              type="text"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              disabled={paymentStatus === 'pendiente_pago'}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs font-semibold tabular-nums text-zinc-900 dark:text-white disabled:opacity-40"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="inc-sdate" className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
              Fecha sesión
            </label>
            <input
              id="inc-sdate"
              type="date"
              value={serviceDate}
              onChange={(e) => setServiceDate(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs text-zinc-900 dark:text-white"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="inc-pdate" className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
              Fecha cobro
            </label>
            <input
              id="inc-pdate"
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs text-zinc-900 dark:text-white"
            />
          </div>
        </div>

        {currency === 'USD' && (
          <div className="rounded-2xl border border-[#8DA9C4]/40 bg-[#8DA9C4]/[0.06] p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              <Globe className="h-4 w-4 text-[#8DA9C4]" />
              Conversión USD a COP (dejar vacío si está pendiente de tasa)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="space-y-1">
                <label htmlFor="inc-fx" className="text-[11px] text-zinc-600 dark:text-zinc-400">
                  Tasa COP/USD
                </label>
                <input
                  id="inc-fx"
                  type="text"
                  value={fxRate}
                  onChange={(e) => setFxRate(e.target.value)}
                  placeholder="Ej: 4125.50"
                  className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs tabular-nums text-zinc-900 dark:text-white"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="inc-fxsrc" className="text-[11px] text-zinc-600 dark:text-zinc-400">
                  Fuente de tasa
                </label>
                <input
                  id="inc-fxsrc"
                  type="text"
                  value={fxSource}
                  onChange={(e) => setFxSource(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs text-zinc-900 dark:text-white"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="inc-fxdate" className="text-[11px] text-zinc-600 dark:text-zinc-400">
                  Fecha conversión
                </label>
                <input
                  id="inc-fxdate"
                  type="date"
                  value={fxConversionDate}
                  onChange={(e) => setFxConversionDate(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs text-zinc-900 dark:text-white"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="inc-settled" className="text-[11px] text-zinc-600 dark:text-zinc-400">
                  Liquidación bancaria COP
                </label>
                <input
                  id="inc-settled"
                  type="number"
                  value={bankSettlementCOP}
                  onChange={(e) => setBankSettlementCOP(e.target.value)}
                  placeholder="Opcional"
                  className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs tabular-nums text-zinc-900 dark:text-white"
                />
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {[
            ['Com. plataforma', platformFeeCOP, setPlatformFeeCOP],
            ['Com. bancaria', bankFeeCOP, setBankFeeCOP],
            ['Com. conversión', fxConversionFeeCOP, setFxConversionFeeCOP],
            ['Devolución COP', refundAmountCOP, setRefundAmountCOP],
            ['Contracargo COP', chargebackAmountCOP, setChargebackAmountCOP],
          ].map(([lbl, val, setter]) => (
            <div key={String(lbl)} className="space-y-1">
              <label className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
                {String(lbl)}
              </label>
              <input
                type="number"
                min={0}
                value={String(val)}
                onChange={(e) =>
                  (setter as React.Dispatch<React.SetStateAction<string>>)(e.target.value)
                }
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs tabular-nums text-zinc-900 dark:text-white"
              />
            </div>
          ))}
        </div>

        {amountEntryMode === 'net_received' && (
          <p className="text-[11px] text-[#5B7B9B] dark:text-[#9BB8D3]">
            Modo Neto recibido: las comisiones ingresadas se registran como referencia informativa y
            nunca se vuelven a restar de la base del diezmo.
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={isAdvancePrepayment}
              onChange={(e) => setIsAdvancePrepayment(e.target.checked)}
              className="rounded border-zinc-300"
            />
            Anticipo de servicio futuro (separar hasta ser elegible)
          </label>
          <input
            type="text"
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            placeholder="Medio de pago (Ej: Bancolombia / Stripe)"
            className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs text-zinc-900 dark:text-white"
          />
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-zinc-200 dark:border-zinc-700 px-4 py-2 text-xs font-medium text-zinc-600 dark:text-zinc-300"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="rounded-full bg-zinc-900 dark:bg-white px-5 py-2 text-xs font-semibold text-white dark:text-zinc-950"
          >
            {editing ? 'Guardar cambios' : 'Registrar ingreso'}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

// ============================================================================
// 2. MODAL REGISTRAR / EDITAR GASTO CON CLASIFICACIÓN A–M Y USO EMPRESARIAL
// ============================================================================

function classificationToLegacyCategory(code: ExpenseClassificationCode): FinanceExpenseCategory {
  if (code === 'C') return 'marketing';
  if (code === 'G') return 'impuestos';
  if (code === 'A') return 'consultorio';
  if (code === 'B' || code === 'D' || code === 'E' || code === 'F') return 'operacion';
  return 'otros';
}

export function ExpenseRecordModal({
  editing,
  periodKey,
  defaultDate,
  profiles,
  vessels,
  currentUserId,
  onClose,
  onSave,
}: {
  editing: BusinessExpenseRecord | null;
  periodKey: string;
  defaultDate: string;
  profiles: UserProfile[];
  vessels: DistributionVessel[];
  currentUserId: string;
  onClose: () => void;
  onSave: (
    record: Omit<BusinessExpenseRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>,
    editingId?: string
  ) => void;
}) {
  const [title, setTitle] = useState(editing?.title || '');
  const [description, setDescription] = useState(editing?.description || '');
  const [classification, setClassification] = useState<ExpenseClassificationCode>(
    editing?.classification || 'D'
  );
  const [subcategory, setSubcategory] = useState(editing?.subcategory || '');
  const [currency, setCurrency] = useState<CurrencyCode>(editing?.currency || 'COP');
  const [amountInput, setAmountInput] = useState(
    editing
      ? editing.currency === 'USD'
        ? (editing.amountMinor / 100).toFixed(2)
        : String(editing.amountMinor)
      : ''
  );
  const [fxRate, setFxRate] = useState(editing?.fxRate || '');
  const [date, setDate] = useState(editing?.date || defaultDate);
  const [paidBy, setPaidBy] = useState(editing?.paidBy || currentUserId || 'mariana-caicedo');
  const [paymentMethod, setPaymentMethod] = useState(editing?.paymentMethod || 'Tarjeta Soulmar');
  const [paymentStatus, setPaymentStatus] = useState<ExpensePaymentStatus>(
    editing?.paymentStatus || 'pagado'
  );
  const [isRecurring, setIsRecurring] = useState(Boolean(editing?.isRecurring));
  const [businessUsePct, setBusinessUsePct] = useState(editing?.businessUsePct ?? 100);
  const [paidWithPersonalCard, setPaidWithPersonalCard] = useState(
    Boolean(editing?.paidWithPersonalCard)
  );
  const [isOwnerReimbursement, setIsOwnerReimbursement] = useState(
    Boolean(editing?.isOwnerReimbursement)
  );
  const [fundedByVesselId, setFundedByVesselId] = useState(editing?.fundedByVesselId || '');
  const [classificationJustification, setClassificationJustification] = useState(
    editing?.classificationJustification || ''
  );

  const isLockedNonDeductible =
    NON_DEDUCTIBLE_CLASSIFICATIONS.has(classification) || isOwnerReimbursement;

  const numericInput = Number(amountInput.replace(',', '.').replace(/[^\d.]/g, '')) || 0;
  const approxCOP =
    currency === 'USD'
      ? fxRate.trim()
        ? Math.round(numericInput * (Number(fxRate.replace(',', '.')) || 0))
        : 0
      : Math.round(numericInput);
  const previewEligibleCOP = isLockedNonDeductible
    ? 0
    : Math.round((approxCOP * businessUsePct) / 100);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || numericInput <= 0) return;

    const amountMinor = currency === 'USD' ? Math.round(numericInput * 100) : Math.round(numericInput);
    const effectivePeriod = date.slice(0, 7) || periodKey;

    onSave(
      {
        title: title.trim(),
        description: description.trim() || undefined,
        classification,
        subcategory: subcategory.trim() || undefined,
        category: classificationToLegacyCategory(classification),
        currency,
        amountMinor,
        fxRate: currency === 'USD' && fxRate.trim() ? fxRate.trim() : undefined,
        fxSource: currency === 'USD' && fxRate.trim() ? 'Registro manual' : undefined,
        fxConversionDate: currency === 'USD' && fxRate.trim() ? date : undefined,
        date,
        periodKey: effectivePeriod,
        paidBy,
        paymentMethod: paymentMethod.trim() || 'Tarjeta',
        frequency: isRecurring ? 'mensual' : 'puntual',
        isRecurring,
        recurringRuleId: isRecurring
          ? editing?.recurringRuleId || `rule-${title.trim().toLowerCase().replace(/\s+/g, '-')}`
          : undefined,
        paymentStatus,
        businessUsePct: Math.max(0, Math.min(100, Math.round(businessUsePct))),
        maaserEligible: !isLockedNonDeductible,
        classificationJustification: classificationJustification.trim() || undefined,
        paidWithPersonalCard,
        isOwnerReimbursement,
        fundedByVesselId: fundedByVesselId || undefined,
      },
      editing?.id
    );
    onClose();
  };

  return (
    <ModalFrame
      title={editing ? 'Editar gasto o movimiento' : 'Registrar gasto operativo'}
      subtitle="Clasificación contable A–M con porcentaje de uso empresarial y protección del Maaser"
      icon={<ArrowUpRight className="h-5 w-5" />}
      onClose={onClose}
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2 space-y-1">
            <label htmlFor="exp-title" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Nombre del gasto
            </label>
            <input
              id="exp-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej: CapCut, Canva Pro, Google Workspace..."
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3.5 py-2 text-xs text-zinc-900 dark:text-white"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="exp-date" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Fecha efectiva
            </label>
            <input
              id="exp-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3.5 py-2 text-xs text-zinc-900 dark:text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label htmlFor="exp-amount" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Importe ({currency})
            </label>
            <input
              id="exp-amount"
              type="text"
              required
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder={currency === 'COP' ? '59900' : '15.00'}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3.5 py-2 text-sm font-semibold tabular-nums text-zinc-900 dark:text-white"
            />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">Moneda</p>
            <div className="flex rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-100/70 dark:bg-zinc-900 p-1">
              {(['COP', 'USD'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCurrency(c)}
                  className={`flex-1 rounded-lg py-1.5 text-xs font-semibold ${
                    currency === c
                      ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                      : 'text-zinc-500'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
          {currency === 'USD' ? (
            <div className="space-y-1">
              <label htmlFor="exp-fx" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Tasa COP/USD
              </label>
              <input
                id="exp-fx"
                type="text"
                value={fxRate}
                onChange={(e) => setFxRate(e.target.value)}
                placeholder="Ej: 4100"
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs tabular-nums text-zinc-900 dark:text-white"
              />
            </div>
          ) : (
            <div className="space-y-1">
              <label htmlFor="exp-subcat" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Subcategoría
              </label>
              <input
                id="exp-subcat"
                type="text"
                value={subcategory}
                onChange={(e) => setSubcategory(e.target.value)}
                placeholder="Ej: Edición de video"
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs text-zinc-900 dark:text-white"
              />
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Clasificación inteligente (A–M)
            </p>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                isLockedNonDeductible
                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
              }`}
            >
              {isLockedNonDeductible
                ? 'No reduce base del diezmo'
                : `Reduce base en ${formatCOP(previewEligibleCOP)}`}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-40 overflow-y-auto rounded-2xl border border-zinc-200/80 dark:border-zinc-800 p-2 bg-zinc-50/60 dark:bg-zinc-900/50">
            {(Object.keys(EXPENSE_CLASSIFICATION_FULL) as ExpenseClassificationCode[]).map((code) => {
              const nonDed = NON_DEDUCTIBLE_CLASSIFICATIONS.has(code);
              const selected = classification === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => setClassification(code)}
                  className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left text-[11px] transition-colors ${
                    selected
                      ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 font-semibold'
                      : 'hover:bg-zinc-200/60 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  <span className="truncate">
                    <strong>{code}.</strong> {EXPENSE_CLASSIFICATION_FULL[code]}
                  </span>
                  {nonDed && <span className="shrink-0 text-[9px] opacity-75">No deduc.</span>}
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="exp-use-pct" className="font-medium text-zinc-700 dark:text-zinc-300">
              Porcentaje de uso empresarial
            </label>
            <span className="font-semibold tabular-nums text-zinc-900 dark:text-white">
              {businessUsePct}% · Elegible: {formatCOP(previewEligibleCOP)}
            </span>
          </div>
          <input
            id="exp-use-pct"
            type="range"
            min={0}
            max={100}
            step={5}
            value={businessUsePct}
            onChange={(e) => setBusinessUsePct(Number(e.target.value))}
            className="w-full accent-[#8DA9C4]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">Responsable del pago</p>
            <div className="grid grid-cols-2 gap-2">
              {profiles.map((p) => {
                const active = paidBy === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPaidBy(p.id)}
                    className={`flex items-center gap-2 rounded-2xl border p-2 text-left transition-colors ${
                      active
                        ? 'border-zinc-900 dark:border-white bg-zinc-900/5 dark:bg-white/10'
                        : 'border-zinc-200 dark:border-zinc-800'
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={p.avatarUrl}
                      alt={p.name}
                      className="h-7 w-7 rounded-full object-cover shrink-0"
                    />
                    <span className="text-[11px] font-medium text-zinc-800 dark:text-zinc-100 truncate">
                      {p.name}
                    </span>
                    {active && <Check className="ml-auto h-3.5 w-3.5 shrink-0 text-zinc-900 dark:text-white" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">Estado del gasto</p>
            <div className="flex gap-1.5">
              {(['pagado', 'pendiente', 'programado'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setPaymentStatus(st)}
                  className={`flex-1 rounded-xl border py-2 text-[11px] font-medium capitalize ${
                    paymentStatus === st
                      ? 'border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                      : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              placeholder="Medio de pago"
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs text-zinc-900 dark:text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <label className="flex items-center gap-2 rounded-xl border border-zinc-200/80 dark:border-zinc-800 px-3 py-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isRecurring}
              onChange={(e) => setIsRecurring(e.target.checked)}
            />
            <span className="text-zinc-700 dark:text-zinc-300">Gasto fijo mensual</span>
          </label>
          <label className="flex items-center gap-2 rounded-xl border border-zinc-200/80 dark:border-zinc-800 px-3 py-2 cursor-pointer">
            <input
              type="checkbox"
              checked={paidWithPersonalCard}
              onChange={(e) => setPaidWithPersonalCard(e.target.checked)}
            />
            <span className="text-zinc-700 dark:text-zinc-300">Pagado con tarjeta personal</span>
          </label>
          <label className="flex items-center gap-2 rounded-xl border border-zinc-200/80 dark:border-zinc-800 px-3 py-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isOwnerReimbursement}
              onChange={(e) => setIsOwnerReimbursement(e.target.checked)}
            />
            <span className="text-zinc-700 dark:text-zinc-300">Es reembolso (no duplica)</span>
          </label>
        </div>

        {vessels.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Liberar reserva desde una vasija (opcional · evita doble conteo)
            </p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setFundedByVesselId('')}
                className={`rounded-full border px-3 py-1 text-[11px] font-medium ${
                  !fundedByVesselId
                    ? 'border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                    : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                }`}
              >
                Ninguna (flujo operativo normal)
              </button>
              {vessels.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setFundedByVesselId(v.id)}
                  className={`rounded-full border px-3 py-1 text-[11px] font-medium ${
                    fundedByVesselId === v.id
                      ? 'border-[#8DA9C4] bg-[#8DA9C4]/20 text-zinc-900 dark:text-white'
                      : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  {v.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Nota o soporte opcional (Ej: Factura #1042)"
            className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3.5 py-2 text-xs text-zinc-900 dark:text-white"
          />
          <input
            type="text"
            value={classificationJustification}
            onChange={(e) => setClassificationJustification(e.target.value)}
            placeholder="Justificación de clasificación (opcional)"
            className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3.5 py-2 text-xs text-zinc-900 dark:text-white"
          />
        </div>

        {isOwnerReimbursement && (
          <div className="flex items-center gap-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 px-3.5 py-2 text-[11px] text-amber-800 dark:text-amber-200">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            Marcado como reembolso al propietario: cancela la obligación sin volver a descontar el gasto de la utilidad.
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-zinc-200 dark:border-zinc-700 px-4 py-2 text-xs font-medium text-zinc-600 dark:text-zinc-300"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="rounded-full bg-zinc-900 dark:bg-white px-5 py-2 text-xs font-semibold text-white dark:text-zinc-950"
          >
            {editing ? 'Guardar cambios' : 'Registrar gasto'}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

// ============================================================================
// 3. MODAL CREAR / EDITAR VASIJA PERSONALIZADA (0–100% SOBRE POST-DIEZMO)
// ============================================================================

export function VesselModal({
  editing,
  remainingPctAvailable,
  postMaaserBaseCOP,
  onClose,
  onSave,
}: {
  editing: DistributionVessel | null;
  remainingPctAvailable: number;
  postMaaserBaseCOP: number;
  onClose: () => void;
  onSave: (
    data: {
      name: string;
      percentage: number;
      color: string;
      icon: FinanceVasijaIcon;
      description?: string;
      isActive: boolean;
      targetAmountCOP?: number;
    },
    editingId?: string
  ) => void;
}) {
  const maxPct = editing
    ? Math.min(
        100,
        Math.round((remainingPctAvailable + (editing.isActive ? editing.percentage : 0)) * 100) /
          100
      )
    : Math.min(100, Math.round(remainingPctAvailable * 100) / 100);

  const [name, setName] = useState(editing?.name || '');
  const [percentage, setPercentage] = useState(
    String(editing?.percentage ?? Math.min(10, maxPct || 10))
  );
  const [color, setColor] = useState(editing?.color || VESSEL_COLOR_PALETTE[0]);
  const [icon, setIcon] = useState<FinanceVasijaIcon>(editing?.icon || 'piggy');
  const [description, setDescription] = useState(editing?.description || '');
  const [isActive, setIsActive] = useState(editing ? editing.isActive : true);
  const [targetAmountCOP, setTargetAmountCOP] = useState(
    editing?.targetAmountCOP ? String(editing.targetAmountCOP) : ''
  );
  const [error, setError] = useState('');

  const pctNum = Math.round((Number(percentage) || 0) * 100) / 100;
  const previewCOP = Math.round((Math.max(0, postMaaserBaseCOP) * pctNum) / 100);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Escribe un nombre para la vasija.');
      return;
    }
    if (pctNum <= 0 || pctNum > 100) {
      setError('El porcentaje debe estar entre 0.5 % y 100 % de la base post-diezmo.');
      return;
    }
    if (isActive && pctNum > maxPct + 0.001) {
      setError(`Supera el 100 % de la base post-diezmo. Máximo disponible: ${maxPct} %.`);
      return;
    }

    onSave(
      {
        name: name.trim(),
        percentage: pctNum,
        color,
        icon,
        description: description.trim() || undefined,
        isActive,
        targetAmountCOP: targetAmountCOP.trim()
          ? Math.max(0, Math.round(Number(targetAmountCOP) || 0))
          : undefined,
      },
      editing?.id
    );
    onClose();
  };

  return (
    <ModalFrame
      title={editing ? 'Editar vasija personalizada' : 'Nueva vasija personalizada'}
      subtitle="Porcentaje sobre el saldo disponible después de separar el Maaser (0 % – 100 %)"
      icon={<Layers className="h-5 w-5" />}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2 space-y-1">
            <label htmlFor="v-name" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Nombre de la vasija
            </label>
            <input
              id="v-name"
              type="text"
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              placeholder="Ej: Fondo de emergencia"
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3.5 py-2 text-xs text-zinc-900 dark:text-white"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="v-pct" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              % post-diezmo (máx {maxPct}%)
            </label>
            <input
              id="v-pct"
              type="number"
              step="0.5"
              min="0.5"
              max="100"
              required
              value={percentage}
              onChange={(e) => {
                setPercentage(e.target.value);
                setError('');
              }}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3.5 py-2 text-sm font-semibold tabular-nums text-zinc-900 dark:text-white"
            />
          </div>
        </div>

        <div className="rounded-2xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/70 dark:border-zinc-800 px-4 py-3 text-xs flex items-center justify-between tabular-nums">
          <span className="text-zinc-500 dark:text-zinc-400">
            Asignación estimada este periodo (sobre {formatCOP(postMaaserBaseCOP)})
          </span>
          <strong className="text-zinc-900 dark:text-white">{formatCOP(previewCOP)}</strong>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">Color de acento</p>
          <div className="flex flex-wrap gap-2">
            {VESSEL_COLOR_PALETTE.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-label={`Seleccionar color ${c}`}
                className={`h-7 w-7 rounded-full border-2 transition-transform ${
                  color === c ? 'scale-110 border-zinc-900 dark:border-white' : 'border-transparent'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">Icono</p>
          <div className="grid grid-cols-4 gap-2">
            {VESSEL_ICON_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setIcon(opt.id)}
                className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-[11px] font-medium ${
                  icon === opt.id
                    ? 'border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                    : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {renderVesselIcon(opt.id, 'h-3.5 w-3.5')}
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="v-goal" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Objetivo financiero COP (opcional)
            </label>
            <input
              id="v-goal"
              type="number"
              min={0}
              value={targetAmountCOP}
              onChange={(e) => setTargetAmountCOP(e.target.value)}
              placeholder="Ej: 2000000"
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3.5 py-2 text-xs tabular-nums text-zinc-900 dark:text-white"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="v-desc" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Propósito breve
            </label>
            <input
              id="v-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ej: Reserva operativa de 3 meses"
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3.5 py-2 text-xs text-zinc-900 dark:text-white"
            />
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
          />
          Vasija activa en el cálculo del periodo
        </label>

        {error && <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>}

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-zinc-200 dark:border-zinc-700 px-4 py-2 text-xs font-medium text-zinc-600 dark:text-zinc-300"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="rounded-full bg-zinc-900 dark:bg-white px-5 py-2 text-xs font-semibold text-white dark:text-zinc-950"
          >
            {editing ? 'Guardar cambios' : 'Crear vasija'}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

// ============================================================================
// 4. MODAL USO DE FONDO DE VASIJA E HISTORIAL DE MOVIMIENTOS
// ============================================================================

export function VesselUseModal({
  vessel,
  accumulatedCOP,
  movements,
  periodExpenses,
  defaultDate,
  onClose,
  onRegisterUse,
}: {
  vessel: DistributionVessel;
  accumulatedCOP: number;
  movements: VesselMovement[];
  periodExpenses: BusinessExpenseRecord[];
  defaultDate: string;
  onClose: () => void;
  onRegisterUse: (data: {
    vesselId: string;
    date: string;
    amountCOP: number;
    linkedExpenseId?: string;
    notes: string;
  }) => void;
}) {
  const [amountInput, setAmountInput] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [linkedExpenseId, setLinkedExpenseId] = useState('');
  const [notes, setNotes] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amountCOP = Math.max(0, Math.round(Number(amountInput) || 0));
    if (amountCOP <= 0 || !notes.trim()) return;
    onRegisterUse({
      vesselId: vessel.id,
      date,
      amountCOP,
      linkedExpenseId: linkedExpenseId || undefined,
      notes: notes.trim(),
    });
    setAmountInput('');
    setNotes('');
    setLinkedExpenseId('');
  };

  return (
    <ModalFrame
      title={`Fondo y movimientos · ${vessel.name}`}
      subtitle={`Acumulado disponible: ${formatCOP(accumulatedCOP)} · Liberar reserva sin duplicar gasto`}
      icon={<Wallet className="h-5 w-5" />}
      onClose={onClose}
      maxWidth="max-w-xl"
    >
      <div className="space-y-5">
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 p-4 space-y-3"
        >
          <p className="text-xs font-semibold text-zinc-900 dark:text-white">
            Registrar utilización del fondo (libera reserva interna)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="number"
              min={1}
              required
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="Importe utilizado (COP)"
              className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs tabular-nums text-zinc-900 dark:text-white"
            />
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs text-zinc-900 dark:text-white"
            />
          </div>
          <input
            type="text"
            required
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Concepto de utilización (Ej: Renovación diplomado clínico)"
            className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs text-zinc-900 dark:text-white"
          />
          {periodExpenses.length > 0 && (
            <div className="space-y-1">
              <p className="text-[11px] text-zinc-500">Vincular a gasto real existente (opcional):</p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setLinkedExpenseId('')}
                  className={`rounded-full border px-2.5 py-1 text-[10px] ${
                    !linkedExpenseId
                      ? 'border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                      : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  Sin vínculo
                </button>
                {periodExpenses.slice(0, 6).map((exp) => (
                  <button
                    key={exp.id}
                    type="button"
                    onClick={() => {
                      setLinkedExpenseId(exp.id);
                      if (!notes) setNotes(`Uso para: ${exp.title}`);
                    }}
                    className={`rounded-full border px-2.5 py-1 text-[10px] ${
                      linkedExpenseId === exp.id
                        ? 'border-[#8DA9C4] bg-[#8DA9C4]/20 text-zinc-900 dark:text-white'
                        : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                    }`}
                  >
                    {exp.title}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-full bg-zinc-900 dark:bg-white px-4 py-1.5 text-xs font-semibold text-white dark:text-zinc-950"
            >
              Registrar utilización
            </button>
          </div>
        </form>

        <div className="space-y-2">
          <h4 className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
            Movimientos históricos ({movements.length})
          </h4>
          {movements.length === 0 ? (
            <p className="text-xs text-zinc-500 py-4 text-center">
              Sin utilizaciones registradas en esta vasija.
            </p>
          ) : (
            <div className="space-y-2">
              {movements.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between rounded-xl border border-zinc-200/70 dark:border-zinc-800 px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-medium text-zinc-900 dark:text-zinc-100">{m.notes}</p>
                    <p className="text-[11px] text-zinc-500">
                      {formatShortDate(m.date)} ·{' '}
                      {m.type === 'consumo_vinculado' ? 'Reserva liberada' : 'Ajuste manual'}
                    </p>
                  </div>
                  <span className="font-semibold tabular-nums text-zinc-900 dark:text-white">
                    {m.type === 'consumo_vinculado' ? '-' : '+'}
                    {formatCOP(m.amountCOP)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </ModalFrame>
  );
}
