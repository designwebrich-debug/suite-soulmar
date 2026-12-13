'use client';

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Download,
  FileText,
  FileSpreadsheet,
  Plus,
  Search,
  Edit3,
  Trash2,
  ArrowDownLeft,
  ArrowUpRight,
  HandCoins,
  Layers,
  Repeat,
  Sparkles,
  Wallet,
  Globe,
  AlertCircle,
  CheckCircle2,
  Power,
  X,
  Lock,
  Calculator,
} from 'lucide-react';
import { useSoulmar } from '@/context/soulmar-context';
import { getBogotaDateString } from '@/lib/date-utils';
import type { SoulmarAnalyticsPayload } from '@/lib/analytics-types';
import type {
  FinancialIncomeRecord,
  BusinessExpenseRecord,
  DistributionVessel,
  MaaserDeliveryRecord,
  MaaserRecipientType,
  MaaserExcessDecision,
  PeriodStatus,
} from '@/types/finance';
import {
  calculatePeriodFinances,
  calculateAnnualReconciliation,
  buildAnalyticsSyncedIncomes,
  generateRecurringExpensesIdempotent,
  createImmutablePeriodSnapshot,
  OPTIONAL_VESSEL_TEMPLATES,
  FINANCE_POLICY_VERSION,
} from '@/lib/finance-engine';
import {
  exportFinanceCSV,
  exportMaaserCSV,
  generateFinanceReportPDF,
  generateMaaserReportPDF,
} from '@/lib/finance-export';
import { MaaserKesafimHero } from './finance/MaaserKesafimHero';
import { FinanceDistributionSection } from './finance/FinanceDonutCharts';
import { FinanceAnalyticsSection, MonthlyTrendPoint } from './finance/FinanceAnalyticsSection';
import {
  MaaserDeliveryModal,
  MaaserHistoryModal,
  MaaserCalculationModal,
  PeriodCloseModal,
} from './finance/MaaserModals';
import {
  IncomeRecordModal,
  ExpenseRecordModal,
  VesselModal,
  VesselUseModal,
} from './finance/LedgerModals';
import {
  formatCOP,
  formatUSDFromCents,
  formatPercent,
  formatMonthLabel,
  formatShortDate,
  renderVesselIcon,
  AGENDA_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  PERIOD_STATUS_LABELS,
  EXPENSE_CLASSIFICATION_SHORT,
} from './finance/formatters';

type LedgerTab =
  | 'todos'
  | 'ingresos'
  | 'gastos'
  | 'comisiones'
  | 'devoluciones'
  | 'diezmos'
  | 'vasijas'
  | 'distribuciones';

const LEDGER_TABS: Array<{ id: LedgerTab; label: string }> = [
  { id: 'todos', label: 'Todos' },
  { id: 'ingresos', label: 'Ingresos' },
  { id: 'gastos', label: 'Gastos' },
  { id: 'comisiones', label: 'Comisiones' },
  { id: 'devoluciones', label: 'Devoluciones' },
  { id: 'diezmos', label: 'Diezmos' },
  { id: 'vasijas', label: 'Vasijas' },
  { id: 'distribuciones', label: 'Distribuciones' },
];

function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function FinanzasView() {
  const {
    currentUser,
    profiles,
    financeState,
    mutateFinanceState,
    showToast,
    requestConfirm,
  } = useSoulmar();

  const bogotaToday = useMemo(() => getBogotaDateString(), []);
  const [selectedMonth, setSelectedMonth] = useState<string>(() => bogotaToday.slice(0, 7));

  const [isSyncingAnalytics, setIsSyncingAnalytics] = useState(false);
  const [analyticsSyncedAt, setAnalyticsSyncedAt] = useState<string | null>(null);
  const hasAutoSyncedRef = useRef(false);

  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [fabMenuOpen, setFabMenuOpen] = useState(false);
  const [showTemplatesDrawer, setShowTemplatesDrawer] = useState(false);

  const [ledgerTab, setLedgerTab] = useState<LedgerTab>('todos');
  const [ledgerSearch, setLedgerSearch] = useState('');

  const [isMaaserDeliverOpen, setIsMaaserDeliverOpen] = useState(false);
  const [isMaaserHistoryOpen, setIsMaaserHistoryOpen] = useState(false);
  const [isMaaserCalcOpen, setIsMaaserCalcOpen] = useState(false);
  const [isPeriodCloseOpen, setIsPeriodCloseOpen] = useState(false);

  const [incomeModalOpen, setIncomeModalOpen] = useState(false);
  const [editingIncome, setEditingIncome] = useState<FinancialIncomeRecord | null>(null);

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<BusinessExpenseRecord | null>(null);

  const [vesselModalOpen, setVesselModalOpen] = useState(false);
  const [editingVessel, setEditingVessel] = useState<DistributionVessel | null>(null);

  const [activeVesselForUse, setActiveVesselForUse] = useState<DistributionVessel | null>(null);

  const exportMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const syncWithAnalytics = useCallback(
    async (silent = false) => {
      setIsSyncingAnalytics(true);
      try {
        const res = await fetch('/api/analytics', { cache: 'no-store' });
        if (!res.ok) throw new Error('No fue posible consultar Analytics');
        const json = (await res.json()) as SoulmarAnalyticsPayload;
        if (!json?.ok) return;

        mutateFinanceState(
          (prev) => {
            const mergedIncomes = buildAnalyticsSyncedIncomes(json, prev.incomes, prev.policy);
            if (mergedIncomes.length === prev.incomes.length) return prev;
            return {
              ...prev,
              incomes: mergedIncomes,
            };
          },
          {
            action: 'sync_analytics_incomes',
            entityType: 'income',
            entityId: selectedMonth,
            reason: 'Sincronización idempotente con agenda soulmar.org',
          }
        );
        setAnalyticsSyncedAt(
          new Date().toLocaleTimeString('es-CO', {
            timeZone: 'America/Bogota',
            hour: '2-digit',
            minute: '2-digit',
          })
        );
        if (!silent) showToast('Ingresos sincronizados con Analytics (sin duplicados)');
      } catch {
        if (!silent) showToast('No se pudo actualizar desde Analytics en este momento');
      } finally {
        setIsSyncingAnalytics(false);
      }
    },
    [mutateFinanceState, selectedMonth, showToast]
  );

  useEffect(() => {
    if (!hasAutoSyncedRef.current) {
      hasAutoSyncedRef.current = true;
      void syncWithAnalytics(true);
    }
  }, [syncWithAnalytics]);

  // ============================================================================
  // CÁLCULO CENTRALIZADO (ÚNICA FUENTE DE VERDAD: lib/finance-engine.ts)
  // ============================================================================

  const computePeriod = useCallback(
    (periodKey: string) =>
      calculatePeriodFinances({
        periodKey,
        policy: financeState.policy,
        incomes: financeState.incomes,
        expenses: financeState.expenses,
        maaserDeliveries: financeState.maaserDeliveries,
        maaserSeparation: financeState.maaserSeparations[periodKey],
        vessels: financeState.vessels,
        vesselMovements: financeState.vesselMovements,
        periodRecord: financeState.periods[periodKey],
      }),
    [financeState]
  );

  const calc = useMemo(() => computePeriod(selectedMonth), [computePeriod, selectedMonth]);
  const prevMonthKey = useMemo(() => shiftMonthKey(selectedMonth, -1), [selectedMonth]);
  const previousCalc = useMemo(() => computePeriod(prevMonthKey), [computePeriod, prevMonthKey]);

  const last12MonthsCalcs = useMemo(() => {
    const arr = [];
    for (let i = 11; i >= 0; i--) {
      arr.push(computePeriod(shiftMonthKey(selectedMonth, -i)));
    }
    return arr;
  }, [computePeriod, selectedMonth]);

  const monthlySeries: MonthlyTrendPoint[] = useMemo(
    () =>
      last12MonthsCalcs.map((c) => ({
        periodKey: c.periodKey,
        incomeCOP: c.I_collectedIncomeCOP,
        expensesCOP: c.G_eligibleExpensesCOP,
        baseResultCOP: c.U_baseResultCOP,
        maaserCOP: c.D_maaserCalculatedCOP,
      })),
    [last12MonthsCalcs]
  );

  const rolling12MonthsMaaserCOP = useMemo(
    () => last12MonthsCalcs.reduce((acc, c) => acc + c.D_maaserCalculatedCOP, 0),
    [last12MonthsCalcs]
  );

  const rolling12MonthsDeliveredCOP = useMemo(
    () => last12MonthsCalcs.reduce((acc, c) => acc + c.maaser.deliveredCOP, 0),
    [last12MonthsCalcs]
  );

  const selectedYearNum = Number(selectedMonth.slice(0, 4)) || 2026;
  const annualReconciliation = useMemo(() => {
    const yearCalcs = [];
    for (let m = 1; m <= 12; m++) {
      yearCalcs.push(computePeriod(`${selectedYearNum}-${String(m).padStart(2, '0')}`));
    }
    return calculateAnnualReconciliation(selectedYearNum, yearCalcs);
  }, [computePeriod, selectedYearNum]);

  const periodIncomes = useMemo(
    () =>
      financeState.incomes
        .filter(
          (i) =>
            i.periodKey === selectedMonth ||
            (i.paymentDate || i.serviceDate).startsWith(selectedMonth)
        )
        .sort((a, b) =>
          (b.paymentDate || b.serviceDate).localeCompare(a.paymentDate || a.serviceDate)
        ),
    [financeState.incomes, selectedMonth]
  );

  const periodExpenses = useMemo(
    () =>
      financeState.expenses
        .filter((e) => e.periodKey === selectedMonth || e.date.startsWith(selectedMonth))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [financeState.expenses, selectedMonth]
  );

  const periodDeliveries = useMemo(
    () =>
      financeState.maaserDeliveries
        .filter((d) => d.periodKey === selectedMonth)
        .sort((a, b) => b.deliveryDate.localeCompare(a.deliveryDate)),
    [financeState.maaserDeliveries, selectedMonth]
  );

  const periodVesselMovements = useMemo(
    () =>
      financeState.vesselMovements
        .filter((m) => m.periodKey === selectedMonth || m.date.startsWith(selectedMonth))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [financeState.vesselMovements, selectedMonth]
  );

  const vesselAccumulatedMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of last12MonthsCalcs) {
      for (const va of c.vessels) {
        map.set(va.vesselId, (map.get(va.vesselId) || 0) + va.allocatedCOP);
      }
    }
    for (const m of financeState.vesselMovements) {
      const cur = map.get(m.vesselId) || 0;
      if (m.type === 'consumo_vinculado') map.set(m.vesselId, Math.max(0, cur - m.amountCOP));
      else map.set(m.vesselId, cur + m.amountCOP);
    }
    return map;
  }, [last12MonthsCalcs, financeState.vesselMovements]);

  const activeVesselsPctUsed = useMemo(
    () => financeState.vessels.filter((v) => v.isActive).reduce((sum, v) => sum + v.percentage, 0),
    [financeState.vessels]
  );
  const remainingVesselPct = Math.max(0, Math.round((100 - activeVesselsPctUsed) * 100) / 100);
  const isPeriodClosed = calc.periodStatus === 'cerrado';

  // ============================================================================
  // ACCIONES Y MUTACIONES AUDITADAS
  // ============================================================================

  const handleSaveIncome = useCallback(
    (
      data: Omit<FinancialIncomeRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>,
      editingId?: string
    ) => {
      const now = new Date().toISOString();
      if (editingId) {
        mutateFinanceState(
          (prev) => ({
            ...prev,
            incomes: prev.incomes.map((inc) =>
              inc.id === editingId ? { ...inc, ...data, updatedAt: now } : inc
            ),
          }),
          {
            action: 'update_income',
            entityType: 'income',
            entityId: editingId,
            newValue: data,
          }
        );
        showToast('Ingreso actualizado');
      } else {
        const newId = `inc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const record: FinancialIncomeRecord = {
          ...data,
          id: newId,
          createdBy: currentUser?.id || 'mariana-caicedo',
          createdAt: now,
          updatedAt: now,
        };
        mutateFinanceState(
          (prev) => ({
            ...prev,
            incomes: [record, ...prev.incomes],
          }),
          {
            action: 'create_income',
            entityType: 'income',
            entityId: newId,
            newValue: record,
          }
        );
        showToast('Ingreso registrado en el motor financiero');
      }
    },
    [currentUser, mutateFinanceState, showToast]
  );

  const handleDeleteIncome = useCallback(
    (inc: FinancialIncomeRecord) => {
      if (isPeriodClosed) {
        showToast('Periodo cerrado: reabre el periodo con motivo para modificar movimientos');
        return;
      }
      requestConfirm({
        title: '¿Eliminar este ingreso?',
        description: `Se eliminará "${inc.concept}" (${inc.internalRef}) y el motor recalculará utilidad y Maaser.`,
        confirmLabel: 'Eliminar ingreso',
        tone: 'danger',
        onConfirm: () => {
          mutateFinanceState(
            (prev) => ({
              ...prev,
              incomes: prev.incomes.filter((i) => i.id !== inc.id),
            }),
            {
              action: 'delete_income',
              entityType: 'income',
              entityId: inc.id,
              previousValue: inc,
            }
          );
          showToast('Ingreso eliminado');
        },
      });
    },
    [isPeriodClosed, mutateFinanceState, requestConfirm, showToast]
  );

  const handleSaveExpense = useCallback(
    (
      data: Omit<BusinessExpenseRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>,
      editingId?: string
    ) => {
      const now = new Date().toISOString();
      if (editingId) {
        mutateFinanceState(
          (prev) => ({
            ...prev,
            expenses: prev.expenses.map((exp) =>
              exp.id === editingId ? { ...exp, ...data, updatedAt: now } : exp
            ),
          }),
          {
            action: 'update_expense',
            entityType: 'expense',
            entityId: editingId,
            newValue: data,
          }
        );
        showToast('Gasto actualizado');
      } else {
        const newId = `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const record: BusinessExpenseRecord = {
          ...data,
          id: newId,
          createdBy: currentUser?.id || 'mariana-caicedo',
          createdAt: now,
          updatedAt: now,
        };
        mutateFinanceState(
          (prev) => ({
            ...prev,
            expenses: [record, ...prev.expenses],
          }),
          {
            action: 'create_expense',
            entityType: 'expense',
            entityId: newId,
            newValue: record,
          }
        );
        showToast(`Gasto "${record.title}" registrado`);
      }
    },
    [currentUser, mutateFinanceState, showToast]
  );

  const handleDeleteExpense = useCallback(
    (exp: BusinessExpenseRecord) => {
      if (isPeriodClosed) {
        showToast('Periodo cerrado: reabre el periodo con motivo para modificar gastos');
        return;
      }
      requestConfirm({
        title: '¿Eliminar este gasto?',
        description: `Se eliminará "${exp.title}" del libro financiero de ${formatMonthLabel(selectedMonth)}.`,
        confirmLabel: 'Eliminar gasto',
        tone: 'danger',
        onConfirm: () => {
          mutateFinanceState(
            (prev) => ({
              ...prev,
              expenses: prev.expenses.filter((e) => e.id !== exp.id),
            }),
            {
              action: 'delete_expense',
              entityType: 'expense',
              entityId: exp.id,
              previousValue: exp,
            }
          );
          showToast('Gasto eliminado');
        },
      });
    },
    [isPeriodClosed, mutateFinanceState, requestConfirm, selectedMonth, showToast]
  );

  const handleReplicateRecurring = useCallback(() => {
    if (isPeriodClosed) {
      showToast('No se pueden replicar gastos en un periodo cerrado');
      return;
    }
    const { created, combined } = generateRecurringExpensesIdempotent(
      financeState.expenses,
      selectedMonth,
      currentUser?.id || 'mariana-caicedo'
    );
    if (created.length === 0) {
      showToast('Todos los gastos fijos ya están generados para este mes (sin duplicados)');
      return;
    }
    mutateFinanceState(
      (prev) => ({ ...prev, expenses: combined }),
      {
        action: 'generate_recurring_expenses',
        entityType: 'expense',
        entityId: selectedMonth,
        reason: `Replicación idempotente de ${created.length} gasto(s) fijo(s)`,
      }
    );
    showToast(`${created.length} gasto(s) fijo(s) replicado(s) para ${formatMonthLabel(selectedMonth)}`);
  }, [currentUser, financeState.expenses, isPeriodClosed, mutateFinanceState, selectedMonth, showToast]);

  const handleRegisterMaaserDelivery = useCallback(
    (data: {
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
    }) => {
      const now = new Date().toISOString();
      const id = `mdel-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const rec: MaaserDeliveryRecord = {
        id,
        periodKey: data.periodKey,
        deliveryDate: data.deliveryDate,
        amountCOP: data.amountCOP,
        currency: data.currency,
        recipientName: data.recipientName,
        recipientType: data.recipientType,
        deliveryMethod: data.deliveryMethod,
        reference: data.reference,
        receiptRef: data.receiptRef,
        notes: data.notes,
        isAdditionalOffering: data.isAdditionalOffering,
        isReversal: false,
        createdBy: currentUser?.id || 'mariana-caicedo',
        createdAt: now,
      };
      mutateFinanceState(
        (prev) => ({
          ...prev,
          maaserDeliveries: [rec, ...prev.maaserDeliveries],
        }),
        {
          action: data.isAdditionalOffering ? 'create_additional_offering' : 'create_maaser_delivery',
          entityType: 'maaser_delivery',
          entityId: id,
          newValue: rec,
        }
      );
      showToast(
        data.isAdditionalOffering
          ? `Ofrenda adicional de ${formatCOP(data.amountCOP)} registrada`
          : `Entrega de Maaser por ${formatCOP(data.amountCOP)} registrada`
      );
    },
    [currentUser, mutateFinanceState, showToast]
  );

  const handleReverseMaaserDelivery = useCallback(
    (deliveryId: string, reason: string) => {
      const original = financeState.maaserDeliveries.find((d) => d.id === deliveryId);
      if (!original) return;
      const now = new Date().toISOString();
      const revId = `mrev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const reversal: MaaserDeliveryRecord = {
        id: revId,
        periodKey: original.periodKey,
        deliveryDate: bogotaToday,
        amountCOP: Math.abs(original.amountCOP),
        currency: original.currency,
        recipientName: original.recipientName,
        recipientType: original.recipientType,
        deliveryMethod: original.deliveryMethod,
        reference: original.reference,
        notes: `Reversión trazable: ${reason}`,
        isAdditionalOffering: original.isAdditionalOffering,
        isReversal: true,
        reversesDeliveryId: original.id,
        createdBy: currentUser?.id || 'mariana-caicedo',
        createdAt: now,
      };
      mutateFinanceState(
        (prev) => ({
          ...prev,
          maaserDeliveries: [reversal, ...prev.maaserDeliveries],
        }),
        {
          action: 'reverse_maaser_delivery',
          entityType: 'maaser_delivery',
          entityId: revId,
          reason,
          previousValue: original,
          newValue: reversal,
        }
      );
      showToast('Reversión trazable registrada (historial preservado)');
    },
    [bogotaToday, currentUser, financeState.maaserDeliveries, mutateFinanceState, showToast]
  );

  const handleUpdateAccountSeparation = useCallback(
    (amountCOP: number, accountLabel: string) => {
      const now = new Date().toISOString();
      mutateFinanceState(
        (prev) => ({
          ...prev,
          maaserSeparations: {
            ...prev.maaserSeparations,
            [selectedMonth]: {
              periodKey: selectedMonth,
              separatedAmountCOP: amountCOP,
              accountLabel,
              separatedAt: now,
              confirmedBy: currentUser?.id || 'mariana-caicedo',
            },
          },
        }),
        {
          action: 'confirm_maaser_account_separation',
          entityType: 'maaser_separation',
          entityId: selectedMonth,
          newValue: { amountCOP, accountLabel },
        }
      );
      showToast(`Separación en cuenta confirmada: ${formatCOP(amountCOP)}`);
    },
    [currentUser, mutateFinanceState, selectedMonth, showToast]
  );

  const handleSetPeriodStatus = useCallback(
    (status: PeriodStatus) => {
      mutateFinanceState(
        (prev) => ({
          ...prev,
          periods: {
            ...prev.periods,
            [selectedMonth]: {
              ...(prev.periods[selectedMonth] || { periodKey: selectedMonth }),
              status,
            },
          },
        }),
        {
          action: 'change_period_status',
          entityType: 'period',
          entityId: selectedMonth,
          newValue: { status },
        }
      );
      showToast(`Periodo actualizado a ${PERIOD_STATUS_LABELS[status]}`);
    },
    [mutateFinanceState, selectedMonth, showToast]
  );

  const handleClosePeriodImmutable = useCallback(
    (notes: string) => {
      const snapshot = createImmutablePeriodSnapshot(calc, currentUser?.id || 'mariana-caicedo', {
        incomes: periodIncomes.length,
        expenses: periodExpenses.length,
        deliveries: periodDeliveries.length,
        vessels: financeState.vessels.length,
      });
      mutateFinanceState(
        (prev) => ({
          ...prev,
          periods: {
            ...prev.periods,
            [selectedMonth]: {
              ...(prev.periods[selectedMonth] || { periodKey: selectedMonth }),
              status: 'cerrado',
              closedAt: snapshot.closedAt,
              closedBy: snapshot.closedBy,
              snapshot,
            },
          },
        }),
        {
          action: 'close_period_immutable',
          entityType: 'period',
          entityId: selectedMonth,
          reason: notes || 'Cierre de periodo con instantánea inmutable',
          newValue: { closedAt: snapshot.closedAt, maaser: calc.D_maaserCalculatedCOP },
        }
      );
      showToast(`Periodo ${formatMonthLabel(selectedMonth)} cerrado con instantánea inmutable`);
    },
    [
      calc,
      currentUser,
      financeState.vessels.length,
      mutateFinanceState,
      periodDeliveries.length,
      periodExpenses.length,
      periodIncomes.length,
      selectedMonth,
      showToast,
    ]
  );

  const handleReopenPeriod = useCallback(
    (reason: string) => {
      const now = new Date().toISOString();
      mutateFinanceState(
        (prev) => ({
          ...prev,
          periods: {
            ...prev.periods,
            [selectedMonth]: {
              ...(prev.periods[selectedMonth] || { periodKey: selectedMonth }),
              status: 'en_revision',
              reopenedAt: now,
              reopenedBy: currentUser?.id || 'mariana-caicedo',
              reopenReason: reason,
              snapshot: undefined,
            },
          },
        }),
        {
          action: 'reopen_period',
          entityType: 'period',
          entityId: selectedMonth,
          reason,
        }
      );
      showToast('Periodo reabierto en revisión (motivo guardado en auditoría)');
    },
    [currentUser, mutateFinanceState, selectedMonth, showToast]
  );

  const handleDecideExcess = useCallback(
    (decision: MaaserExcessDecision) => {
      mutateFinanceState(
        (prev) => ({
          ...prev,
          periods: {
            ...prev.periods,
            [selectedMonth]: {
              ...(prev.periods[selectedMonth] || { periodKey: selectedMonth, status: 'abierto' }),
              excessDecision: decision,
            },
          },
        }),
        {
          action: 'maaser_excess_decision',
          entityType: 'maaser_delivery',
          entityId: selectedMonth,
          reason:
            decision === 'reconocer_ofrenda_adicional'
              ? 'Usuario conserva excedente como ofrenda voluntaria del periodo'
              : 'Usuario mantiene excedente en revisión',
          newValue: { excessDecision: decision },
        }
      );
      showToast(
        decision === 'reconocer_ofrenda_adicional'
          ? 'Decisión documentada: excedente conservado como ofrenda'
          : 'Excedente mantenido en revisión'
      );
    },
    [mutateFinanceState, selectedMonth, showToast]
  );

  const handleSaveVessel = useCallback(
    (
      data: {
        name: string;
        percentage: number;
        color: string;
        icon: DistributionVessel['icon'];
        description?: string;
        isActive: boolean;
        targetAmountCOP?: number;
      },
      editingId?: string
    ) => {
      const now = new Date().toISOString();
      if (editingId) {
        mutateFinanceState(
          (prev) => ({
            ...prev,
            vessels: prev.vessels.map((v) =>
              v.id === editingId ? { ...v, ...data, updatedAt: now } : v
            ),
          }),
          {
            action: 'update_vessel',
            entityType: 'vessel',
            entityId: editingId,
            newValue: data,
          }
        );
        showToast(`Vasija "${data.name}" actualizada`);
      } else {
        const id = `vessel-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const created: DistributionVessel = {
          id,
          ...data,
          createdBy: currentUser?.id || 'mariana-caicedo',
          createdAt: now,
          updatedAt: now,
        };
        mutateFinanceState(
          (prev) => ({
            ...prev,
            vessels: [...prev.vessels, created],
          }),
          {
            action: 'create_vessel',
            entityType: 'vessel',
            entityId: id,
            newValue: created,
          }
        );
        showToast(`Vasija "${data.name}" creada (${data.percentage} % post-diezmo)`);
      }
    },
    [currentUser, mutateFinanceState, showToast]
  );

  const handleToggleVesselActive = useCallback(
    (vessel: DistributionVessel) => {
      if (!vessel.isActive && activeVesselsPctUsed + vessel.percentage > 100.001) {
        showToast(
          `Activar "${vessel.name}" (${vessel.percentage} %) supera el 100 % de la base post-diezmo`
        );
        return;
      }
      mutateFinanceState(
        (prev) => ({
          ...prev,
          vessels: prev.vessels.map((v) =>
            v.id === vessel.id
              ? { ...v, isActive: !v.isActive, updatedAt: new Date().toISOString() }
              : v
          ),
        }),
        {
          action: 'toggle_vessel_active',
          entityType: 'vessel',
          entityId: vessel.id,
          newValue: { isActive: !vessel.isActive },
        }
      );
      showToast(
        vessel.isActive ? `Vasija "${vessel.name}" pausada` : `Vasija "${vessel.name}" activada`
      );
    },
    [activeVesselsPctUsed, mutateFinanceState, showToast]
  );

  const handleDeleteVessel = useCallback(
    (vessel: DistributionVessel) => {
      requestConfirm({
        title: `¿Eliminar vasija "${vessel.name}"?`,
        description:
          'El Maaser Kesafim del 10 % permanecerá intacto. El porcentaje de esta vasija regresará al saldo libre.',
        confirmLabel: 'Eliminar vasija',
        tone: 'danger',
        onConfirm: () => {
          mutateFinanceState(
            (prev) => ({
              ...prev,
              vessels: prev.vessels.filter((v) => v.id !== vessel.id),
            }),
            {
              action: 'delete_vessel',
              entityType: 'vessel',
              entityId: vessel.id,
              previousValue: vessel,
            }
          );
          showToast(`Vasija "${vessel.name}" eliminada`);
        },
      });
    },
    [mutateFinanceState, requestConfirm, showToast]
  );

  const handleActivateTemplate = useCallback(
    (tpl: (typeof OPTIONAL_VESSEL_TEMPLATES)[number]) => {
      const exists = financeState.vessels.some(
        (v) => v.name.toLowerCase() === tpl.name.toLowerCase()
      );
      if (exists) {
        showToast(`La vasija "${tpl.name}" ya existe en tu lista`);
        return;
      }
      if (activeVesselsPctUsed + tpl.percentage > 100.001) {
        showToast(
          `Disponible en base post-diezmo: ${remainingVesselPct} %. Ajusta el porcentaje antes de activar "${tpl.name}" (${tpl.percentage} %).`
        );
        return;
      }
      const now = new Date().toISOString();
      const id = `vessel-${tpl.templateId}-${Date.now()}`;
      const created: DistributionVessel = {
        id,
        name: tpl.name,
        percentage: tpl.percentage,
        color: tpl.color,
        icon: tpl.icon,
        description: tpl.description,
        isActive: true,
        createdBy: currentUser?.id || 'mariana-caicedo',
        createdAt: now,
        updatedAt: now,
      };
      mutateFinanceState(
        (prev) => ({ ...prev, vessels: [...prev.vessels, created] }),
        {
          action: 'activate_vessel_template',
          entityType: 'vessel',
          entityId: id,
          newValue: created,
        }
      );
      showToast(`Plantilla "${tpl.name}" activada (${tpl.percentage} %)`);
    },
    [
      activeVesselsPctUsed,
      currentUser,
      financeState.vessels,
      mutateFinanceState,
      remainingVesselPct,
      showToast,
    ]
  );

  const handleRegisterVesselUse = useCallback(
    (data: {
      vesselId: string;
      date: string;
      amountCOP: number;
      linkedExpenseId?: string;
      notes: string;
    }) => {
      const now = new Date().toISOString();
      const id = `vmov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      mutateFinanceState(
        (prev) => ({
          ...prev,
          vesselMovements: [
            {
              id,
              vesselId: data.vesselId,
              periodKey: data.date.slice(0, 7) || selectedMonth,
              date: data.date,
              type: 'consumo_vinculado',
              amountCOP: data.amountCOP,
              linkedExpenseId: data.linkedExpenseId,
              notes: data.notes,
              createdBy: currentUser?.id || 'mariana-caicedo',
              createdAt: now,
            },
            ...prev.vesselMovements,
          ],
        }),
        {
          action: 'register_vessel_use',
          entityType: 'vessel_movement',
          entityId: id,
          newValue: data,
        }
      );
      showToast('Utilización de vasija registrada (reserva liberada)');
    },
    [currentUser, mutateFinanceState, selectedMonth, showToast]
  );

  // ============================================================================
  // CONSTRUCCIÓN DEL LIBRO FINANCIERO UNIFICADO (SECCIÓN 5 — 8 PESTAÑAS)
  // ============================================================================

  interface UnifiedLedgerRow {
    id: string;
    date: string;
    tab: Exclude<LedgerTab, 'todos'>;
    title: string;
    subtitle: string;
    badges: Array<{ label: string; tone?: 'neutral' | 'gold' | 'green' | 'red' | 'blue' }>;
    amountText: string;
    amountTone: 'positive' | 'negative' | 'neutral' | 'gold';
    payerProfile?: (typeof profiles)[number];
    rawIncome?: FinancialIncomeRecord;
    rawExpense?: BusinessExpenseRecord;
  }

  const unifiedLedger = useMemo<UnifiedLedgerRow[]>(() => {
    const rows: UnifiedLedgerRow[] = [];

    for (const inc of periodIncomes) {
      const totalFees = inc.platformFeeCOP + inc.bankFeeCOP + inc.fxConversionFeeCOP;
      const totalRefunds = inc.refundAmountCOP + inc.chargebackAmountCOP;
      const origLabel =
        inc.currency === 'USD'
          ? `${formatUSDFromCents(inc.grossAmountMinor)}${inc.fxRate ? ` · Tasa ${inc.fxRate}` : ' · Tasa pendiente'}`
          : formatCOP(inc.grossAmountMinor);

      rows.push({
        id: `row-inc-${inc.id}`,
        date: inc.paymentDate || inc.serviceDate,
        tab: 'ingresos',
        title: inc.concept,
        subtitle: `${inc.internalRef} · ${inc.paymentMethod || 'Cobro'}${inc.source === 'analytics_sync' ? ' · Sync Analytics' : ''}`,
        badges: [
          { label: AGENDA_STATUS_LABELS[inc.agendaStatus], tone: 'neutral' },
          {
            label: PAYMENT_STATUS_LABELS[inc.paymentStatus],
            tone:
              inc.paymentStatus === 'pagada'
                ? 'green'
                : inc.paymentStatus === 'pendiente_pago'
                ? 'gold'
                : 'blue',
          },
          ...(inc.currency === 'USD'
            ? [
                {
                  label:
                    inc.reconciliationStatus === 'pendiente_tasa'
                      ? 'USD sin tasa'
                      : 'USD conciliado',
                  tone: (inc.reconciliationStatus === 'pendiente_tasa' ? 'red' : 'blue') as
                    | 'red'
                    | 'blue',
                },
              ]
            : []),
        ],
        amountText: `+${origLabel}`,
        amountTone: inc.paymentStatus === 'pendiente_pago' ? 'neutral' : 'positive',
        rawIncome: inc,
      });

      if (totalFees > 0) {
        rows.push({
          id: `row-fee-${inc.id}`,
          date: inc.paymentDate || inc.serviceDate,
          tab: 'comisiones',
          title: `Comisiones · ${inc.internalRef}`,
          subtitle:
            inc.amountEntryMode === 'net_received'
              ? 'Informativa (ya incluida en el neto recibido)'
              : 'Deducible de la base del periodo',
          badges: [
            {
              label: inc.amountEntryMode === 'net_received' ? 'Ya descontada' : 'Deducible',
              tone: inc.amountEntryMode === 'net_received' ? 'neutral' : 'gold',
            },
          ],
          amountText: `-${formatCOP(totalFees)}`,
          amountTone: 'negative',
        });
      }

      if (totalRefunds > 0) {
        rows.push({
          id: `row-ref-${inc.id}`,
          date: inc.paymentDate || inc.serviceDate,
          tab: 'devoluciones',
          title: `Devolución / contracargo · ${inc.internalRef}`,
          subtitle: inc.concept,
          badges: [{ label: PAYMENT_STATUS_LABELS[inc.paymentStatus], tone: 'red' }],
          amountText: `-${formatCOP(totalRefunds)}`,
          amountTone: 'negative',
        });
      }
    }

    for (const exp of periodExpenses) {
      const payer = profiles.find((p) => p.id === exp.paidBy);
      const isDistribution = exp.classification === 'J';
      const origLabel =
        exp.currency === 'USD'
          ? `${formatUSDFromCents(exp.amountMinor)}${exp.fxRate ? ` · Tasa ${exp.fxRate}` : ' · Tasa pendiente'}`
          : formatCOP(exp.amountMinor);

      rows.push({
        id: `row-exp-${exp.id}`,
        date: exp.date,
        tab: isDistribution ? 'distribuciones' : 'gastos',
        title: exp.title,
        subtitle: `${EXPENSE_CLASSIFICATION_SHORT[exp.classification]}${exp.description ? ` · ${exp.description}` : ''}`,
        badges: [
          { label: exp.classification, tone: 'neutral' },
          ...(exp.businessUsePct < 100
            ? [{ label: `Uso ${exp.businessUsePct}%`, tone: 'blue' as const }]
            : []),
          ...(exp.isRecurring ? [{ label: 'Fijo', tone: 'blue' as const }] : []),
          ...(exp.paymentStatus !== 'pagado'
            ? [{ label: exp.paymentStatus, tone: 'gold' as const }]
            : []),
          ...(!exp.maaserEligible || exp.isOwnerReimbursement
            ? [
                {
                  label: exp.isOwnerReimbursement ? 'Reembolso' : 'No deducible',
                  tone: 'neutral' as const,
                },
              ]
            : []),
        ],
        amountText: `-${origLabel}`,
        amountTone: 'negative',
        payerProfile: payer,
        rawExpense: exp,
      });
    }

    for (const deliv of periodDeliveries) {
      rows.push({
        id: `row-mdel-${deliv.id}`,
        date: deliv.deliveryDate,
        tab: 'diezmos',
        title: deliv.isReversal
          ? `Reversión Maaser · ${deliv.recipientName || 'Ajuste'}`
          : deliv.isAdditionalOffering
          ? `Ofrenda adicional · ${deliv.recipientName || 'Destinatario reservado'}`
          : `Entrega Maaser · ${deliv.recipientName || 'Destinatario reservado'}`,
        subtitle: `${deliv.deliveryMethod}${deliv.reference ? ` · Ref. ${deliv.reference}` : ''}`,
        badges: [
          {
            label: deliv.isReversal
              ? 'Reversión'
              : deliv.isAdditionalOffering
              ? 'Ofrenda'
              : 'Maaser 10%',
            tone: deliv.isReversal ? 'red' : 'gold',
          },
        ],
        amountText: formatCOP(deliv.isReversal ? -Math.abs(deliv.amountCOP) : deliv.amountCOP),
        amountTone: deliv.isReversal ? 'negative' : 'gold',
      });
    }

    for (const vm of periodVesselMovements) {
      const vObj = financeState.vessels.find((v) => v.id === vm.vesselId);
      rows.push({
        id: `row-vmov-${vm.id}`,
        date: vm.date,
        tab: 'vasijas',
        title: `${vObj?.name || 'Vasija'} · ${vm.notes}`,
        subtitle: 'Reserva interna liberada (sin doble conteo)',
        badges: [{ label: 'Vasija', tone: 'blue' }],
        amountText: `${vm.type === 'consumo_vinculado' ? '-' : '+'}${formatCOP(vm.amountCOP)}`,
        amountTone: 'neutral',
      });
    }

    for (const va of calc.vessels) {
      if (va.isActive && va.allocatedCOP > 0) {
        rows.push({
          id: `row-valloc-${va.vesselId}`,
          date: `${selectedMonth}-01`,
          tab: 'vasijas',
          title: `Reserva asignada · ${va.name}`,
          subtitle: `${va.percentage} % sobre base post-diezmo (${formatCOP(calc.BASE_VASIJAS_COP)})`,
          badges: [{ label: 'Reserva interna', tone: 'blue' }],
          amountText: formatCOP(va.allocatedCOP),
          amountTone: 'neutral',
        });
      }
    }

    return rows.sort((a, b) => b.date.localeCompare(a.date));
  }, [
    calc.BASE_VASIJAS_COP,
    calc.vessels,
    financeState.vessels,
    periodDeliveries,
    periodExpenses,
    periodIncomes,
    periodVesselMovements,
    profiles,
    selectedMonth,
  ]);

  const filteredLedger = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    return unifiedLedger.filter((row) => {
      if (ledgerTab !== 'todos' && row.tab !== ledgerTab) return false;
      if (!q) return true;
      return (
        row.title.toLowerCase().includes(q) ||
        row.subtitle.toLowerCase().includes(q) ||
        row.badges.some((b) => b.label.toLowerCase().includes(q))
      );
    });
  }, [ledgerSearch, ledgerTab, unifiedLedger]);

  const handleExportFullPDF = async () => {
    setExportMenuOpen(false);
    await generateFinanceReportPDF({
      calc,
      periodLabel: formatMonthLabel(selectedMonth),
      incomes: periodIncomes,
      expenses: periodExpenses,
      deliveries: periodDeliveries,
      annualReconciliation,
    });
    showToast('Informe Financiero PDF descargado');
  };

  const handleExportMaaserPDF = async () => {
    setExportMenuOpen(false);
    await generateMaaserReportPDF({
      calc,
      periodLabel: formatMonthLabel(selectedMonth),
      deliveries: periodDeliveries,
      annualReconciliation,
    });
    showToast('Informe Maaser Kesafim PDF descargado');
  };

  const handleExportFullCSV = () => {
    setExportMenuOpen(false);
    exportFinanceCSV({
      calc,
      periodLabel: formatMonthLabel(selectedMonth),
      incomes: periodIncomes,
      expenses: periodExpenses,
      deliveries: periodDeliveries,
      annualReconciliation,
    });
    showToast('Excel / CSV Financiero exportado');
  };

  const handleExportMaaserCSV = () => {
    setExportMenuOpen(false);
    exportMaaserCSV({
      calc,
      periodLabel: formatMonthLabel(selectedMonth),
      deliveries: periodDeliveries,
      annualReconciliation,
    });
    showToast('CSV Maaser Kesafim exportado');
  };

  const isLoss = calc.U_baseResultCOP < 0;

  return (
    <div className="mx-auto w-full min-w-0 max-w-[1380px] space-y-8 pb-36 md:pb-28">
      {/* ENCABEZADO Y NAVEGACIÓN DE PERIODO */}
      <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-zinc-900 dark:text-white">
              Finanzas
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1 text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
              {isPeriodClosed ? (
                <Lock className="h-3 w-3 text-[#8DA9C4]" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-3 w-3 text-emerald-500" aria-hidden="true" />
              )}
              {PERIOD_STATUS_LABELS[calc.periodStatus]}
            </span>
            <span className="hidden sm:inline-flex rounded-full bg-[#8DA9C4]/15 px-2.5 py-0.5 text-[10px] font-semibold text-[#4B6C8B] dark:text-[#9BB8D3]">
              {FINANCE_POLICY_VERSION}
            </span>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Contabilidad de gestión interna COP/USD y Maaser Kesafim · America/Bogota
            {analyticsSyncedAt ? ` · Analytics ${analyticsSyncedAt}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center rounded-full border border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-[#141416] p-1 shadow-xs">
            <button
              type="button"
              onClick={() => setSelectedMonth((m) => shiftMonthKey(m, -1))}
              aria-label="Mes anterior"
              className="rounded-full p-2 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[144px] text-center text-xs font-semibold text-zinc-900 dark:text-zinc-100 px-2">
              {formatMonthLabel(selectedMonth)}
            </span>
            <button
              type="button"
              onClick={() => setSelectedMonth((m) => shiftMonthKey(m, 1))}
              aria-label="Mes siguiente"
              className="rounded-full p-2 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => void syncWithAnalytics(false)}
            disabled={isSyncingAnalytics}
            className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-[#141416] px-4 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800/80 transition-colors disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-[#8DA9C4] ${isSyncingAnalytics ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Sincronizar
          </button>

          <div className="relative" ref={exportMenuRef}>
            <button
              type="button"
              onClick={() => setExportMenuOpen((v) => !v)}
              aria-expanded={exportMenuOpen}
              aria-haspopup="menu"
              className="inline-flex items-center gap-1.5 rounded-full bg-zinc-900 dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90 transition-opacity"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Exportar
            </button>

            {exportMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-64 z-50 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 bg-white/95 dark:bg-[#18181C]/95 backdrop-blur-xl p-1.5 shadow-xl"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void handleExportFullPDF()}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-medium text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <FileText className="h-4 w-4 text-[#8DA9C4]" />
                  <div>
                    <p>Informe Financiero (PDF)</p>
                    <p className="text-[10px] text-zinc-500">Resumen completo del periodo</p>
                  </div>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void handleExportMaaserPDF()}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-medium text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <HandCoins className="h-4 w-4 text-[#D4A853]" />
                  <div>
                    <p>Informe Maaser Kesafim (PDF)</p>
                    <p className="text-[10px] text-zinc-500">Reporte exclusivo de diezmo</p>
                  </div>
                </button>
                <div className="my-1 border-t border-zinc-200/70 dark:border-zinc-800" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleExportFullCSV}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  Excel / CSV Completo
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleExportMaaserCSV}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <FileSpreadsheet className="h-4 w-4 text-[#D4A853]" />
                  CSV Exclusivo Maaser
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* SECCIÓN 1 — RESUMEN FINANCIERO (4 TARJETAS PRINCIPALES) */}
      <section aria-label="Resumen financiero del periodo" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <article className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#141416] p-5 sm:p-6 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Ingresos cobrados (I)
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-2xl bg-[#8DA9C4]/15 text-[#4B6C8B] dark:text-[#9BB8D3]">
              <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <div>
            <p className="text-2xl sm:text-[26px] font-semibold tracking-tight tabular-nums text-zinc-900 dark:text-white">
              {formatCOP(calc.I_collectedIncomeCOP)}
            </p>
            <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
              {calc.paidSessionsCount}{' '}
              {calc.paidSessionsCount === 1 ? 'sesión pagada' : 'sesiones pagadas'} · Nac{' '}
              {formatCOP(calc.nationalIncomeCOP)}
              {calc.internationalIncomeCOP > 0
                ? ` · Int ${formatCOP(calc.internationalIncomeCOP)}`
                : ''}
            </p>
          </div>
          {(calc.accountsReceivableCOP > 0 || calc.pendingFxMovementsCount > 0) && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {calc.accountsReceivableCOP > 0 && (
                <span className="rounded-full bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300 tabular-nums">
                  Por cobrar: {formatCOP(calc.accountsReceivableCOP)}
                </span>
              )}
              {calc.pendingFxMovementsCount > 0 && (
                <span className="rounded-full bg-red-500/10 px-2.5 py-0.5 text-[10px] font-medium text-red-600 dark:text-red-400">
                  {calc.pendingFxMovementsCount} USD sin tasa
                </span>
              )}
            </div>
          )}
        </article>

        <article className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#141416] p-5 sm:p-6 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Gastos operativos elegibles (G)
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <div>
            <p className="text-2xl sm:text-[26px] font-semibold tracking-tight tabular-nums text-zinc-900 dark:text-white">
              {formatCOP(calc.G_eligibleExpensesCOP)}
            </p>
            <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
              {formatPercent(calc.expensesOverIncomePct)} sobre ingresos cobrados
              {calc.commissionsIncludedCOP > 0
                ? ` · Comisiones ${formatCOP(calc.commissionsIncludedCOP)}`
                : ''}
            </p>
          </div>
          {calc.nonEligibleOutflowsCOP > 0 && (
            <p className="text-[10px] text-zinc-400 dark:text-zinc-500 tabular-nums">
              Salidas no deducibles excluidas: {formatCOP(calc.nonEligibleOutflowsCOP)}
            </p>
          )}
        </article>

        <article className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#141416] p-5 sm:p-6 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              {isLoss ? 'Pérdida base del periodo (U)' : 'Utilidad base (U)'}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                isLoss
                  ? 'bg-red-500/10 text-red-600 dark:text-red-400'
                  : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
              }`}
            >
              Margen {formatPercent(calc.operatingMarginPct)}
            </span>
          </div>
          <div>
            <p
              className={`text-2xl sm:text-[26px] font-semibold tracking-tight tabular-nums ${
                isLoss
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {formatCOP(calc.U_baseResultCOP)}
            </p>
            <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
              Fórmula: I − R − G · Base Maaser: {formatCOP(calc.B_maaserBaseCOP)}
            </p>
          </div>
        </article>

        <article className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#141416] p-5 sm:p-6 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Disponible después del diezmo (A)
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200">
              <Wallet className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <div>
            <p
              className={`text-2xl sm:text-[26px] font-semibold tracking-tight tabular-nums ${
                calc.A_postMaaserResultCOP < 0
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-zinc-900 dark:text-white'
              }`}
            >
              {formatCOP(calc.A_postMaaserResultCOP)}
            </p>
            <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
              Vasijas: {formatCOP(calc.V_vesselsTotalCOP)} ·{' '}
              <strong className="font-semibold text-zinc-800 dark:text-zinc-200">
                Libre: {formatCOP(calc.L_freeAvailableCOP)}
              </strong>
            </p>
          </div>
        </article>
      </section>

      {/* SECCIÓN 2 — MÓDULO PROTAGONISTA MAASER KESAFIM */}
      <MaaserKesafimHero
        calc={calc}
        annualReconciliation={annualReconciliation}
        rolling12MonthsMaaserCOP={rolling12MonthsMaaserCOP}
        rolling12MonthsDeliveredCOP={rolling12MonthsDeliveredCOP}
        onOpenDeliver={() => setIsMaaserDeliverOpen(true)}
        onOpenHistory={() => setIsMaaserHistoryOpen(true)}
        onOpenCalculation={() => setIsMaaserCalcOpen(true)}
        onOpenPeriodClose={() => setIsPeriodCloseOpen(true)}
        onUpdateAccountSeparation={handleUpdateAccountSeparation}
      />

      {/* SECCIÓN 3 — DISTRIBUCIÓN DE UTILIDADES Y GRÁFICAS HONESTAS */}
      <FinanceDistributionSection calc={calc} />

      {/* SECCIÓN 4 — VASIJAS PERSONALIZADAS (POST-DIEZMO) */}
      <section aria-label="Vasijas personalizadas" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
              Vasijas Personalizadas
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Cada porcentaje se calcula sobre el saldo disponible después de separar el diezmo. Base
              exacta utilizada:{' '}
              <strong className="font-semibold text-zinc-800 dark:text-zinc-100 tabular-nums">
                {formatCOP(calc.BASE_VASIJAS_COP)}
              </strong>{' '}
              · Asignado: {formatPercent(calc.totalVesselsPct, 1)} (libre{' '}
              {formatPercent(remainingVesselPct, 1)}).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsMaaserCalcOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#141416] px-3.5 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800"
            >
              <Calculator className="h-3.5 w-3.5 text-[#8DA9C4]" aria-hidden="true" />
              Comparar política
            </button>
            <button
              type="button"
              onClick={() => setShowTemplatesDrawer((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#141416] px-3.5 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#D4A853]" aria-hidden="true" />
              Plantillas opcionales
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingVessel(null);
                setVesselModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-zinc-900 dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Nueva vasija
            </button>
          </div>
        </div>

        {showTemplatesDrawer && (
          <div className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-900/60 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-semibold text-zinc-900 dark:text-white">
                  Plantillas recomendadas (desactivadas por defecto)
                </h3>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Activa solo las que necesites; el 10 % del Maaser nunca entra en este límite del 100 %.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTemplatesDrawer(false)}
                aria-label="Cerrar plantillas"
                className="rounded-full p-1.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {OPTIONAL_VESSEL_TEMPLATES.map((tpl) => {
                const alreadyAdded = financeState.vessels.some(
                  (v) => v.name.toLowerCase() === tpl.name.toLowerCase()
                );
                return (
                  <div
                    key={tpl.templateId}
                    className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#141416] p-3.5 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span
                          className="flex h-7 w-7 items-center justify-center rounded-xl text-white"
                          style={{ backgroundColor: tpl.color }}
                        >
                          {renderVesselIcon(tpl.icon, 'h-3.5 w-3.5')}
                        </span>
                        <span className="text-xs font-semibold tabular-nums text-zinc-900 dark:text-white">
                          {tpl.percentage} %
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        {tpl.name}
                      </p>
                      <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                        {tpl.description}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={alreadyAdded}
                      onClick={() => handleActivateTemplate(tpl)}
                      className="w-full rounded-full border border-zinc-200 dark:border-zinc-700 py-1.5 text-[11px] font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-900 hover:text-white dark:hover:bg-white dark:hover:text-zinc-950 transition-colors disabled:opacity-40"
                    >
                      {alreadyAdded ? 'Ya agregada' : 'Activar plantilla'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {financeState.vessels.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-zinc-300/80 dark:border-zinc-800 bg-white/60 dark:bg-[#141416]/60 p-8 text-center space-y-2">
            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              No hay vasijas personalizadas activas
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              El 100 % del saldo posterior al diezmo ({formatCOP(calc.BASE_VASIJAS_COP)}) permanece como saldo libre disponible.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {financeState.vessels.map((v) => {
              const alloc = calc.vessels.find((a) => a.vesselId === v.id);
              const periodAmount = alloc?.allocatedCOP || 0;
              const accumulated = vesselAccumulatedMap.get(v.id) || 0;
              const goalPct =
                v.targetAmountCOP && v.targetAmountCOP > 0
                  ? Math.min(100, Math.round((accumulated / v.targetAmountCOP) * 100))
                  : null;

              return (
                <article
                  key={v.id}
                  className={`rounded-3xl border bg-white dark:bg-[#141416] p-5 flex flex-col justify-between gap-4 transition-opacity ${
                    v.isActive
                      ? 'border-zinc-200/80 dark:border-zinc-800'
                      : 'border-zinc-200/50 dark:border-zinc-800/50 opacity-60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-white shadow-xs"
                        style={{ backgroundColor: v.color || '#8DA9C4' }}
                      >
                        {renderVesselIcon(v.icon, 'h-4 w-4')}
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-zinc-900 dark:text-white truncate">
                          {v.name}
                        </h3>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                          {v.description || (v.isActive ? 'Reserva interna activa' : 'Pausada')}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full border border-zinc-200 dark:border-zinc-700 px-2.5 py-1 text-xs font-semibold tabular-nums text-zinc-900 dark:text-white">
                      {v.percentage} %
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                      Asignado en {formatMonthLabel(selectedMonth)}
                    </p>
                    <p className="text-2xl font-semibold tracking-tight tabular-nums text-zinc-900 dark:text-white">
                      {formatCOP(periodAmount)}
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                      Acumulado neto 12M:{' '}
                      <strong className="text-zinc-700 dark:text-zinc-200">
                        {formatCOP(accumulated)}
                      </strong>
                    </p>

                    {goalPct !== null && v.targetAmountCOP && (
                      <div className="pt-1.5 space-y-1">
                        <div className="flex justify-between text-[10px] text-zinc-500 tabular-nums">
                          <span>Meta: {formatCOP(v.targetAmountCOP)}</span>
                          <span>{goalPct}%</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${goalPct}%`, backgroundColor: v.color || '#8DA9C4' }}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800/80">
                    <button
                      type="button"
                      onClick={() => setActiveVesselForUse(v)}
                      className="rounded-full border border-zinc-200 dark:border-zinc-700 px-3 py-1 text-[11px] font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    >
                      Usar / historial
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleToggleVesselActive(v)}
                        aria-label={v.isActive ? `Desactivar ${v.name}` : `Activar ${v.name}`}
                        title={v.isActive ? 'Pausar vasija' : 'Activar vasija'}
                        className="rounded-full p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-white"
                      >
                        <Power className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingVessel(v);
                          setVesselModalOpen(true);
                        }}
                        aria-label={`Editar ${v.name}`}
                        className="rounded-full p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-white"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteVessel(v)}
                        aria-label={`Eliminar ${v.name}`}
                        className="rounded-full p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* SECCIÓN 5 — LIBRO FINANCIERO UNIFICADO (8 PESTAÑAS) */}
      <section
        aria-label="Libro financiero unificado"
        className="rounded-[28px] border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#141416] p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-white">
              Libro Financiero · {formatMonthLabel(selectedMonth)}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Registro unificado y trazable de ingresos, gastos, comisiones, devoluciones, diezmos y vasijas.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleReplicateRecurring}
              disabled={isPeriodClosed}
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 dark:border-zinc-700 px-3.5 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-40"
            >
              <Repeat className="h-3.5 w-3.5 text-[#8DA9C4]" aria-hidden="true" />
              Replicar fijos
            </button>
            <button
              type="button"
              disabled={isPeriodClosed}
              onClick={() => {
                setEditingIncome(null);
                setIncomeModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 dark:border-zinc-700 px-3.5 py-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Ingreso
            </button>
            <button
              type="button"
              disabled={isPeriodClosed}
              onClick={() => {
                setEditingExpense(null);
                setExpenseModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-zinc-900 dark:bg-white px-4 py-1.5 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90 disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Registrar gasto
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div
            role="tablist"
            aria-label="Filtros del libro financiero"
            className="flex items-center gap-1 overflow-x-auto pb-1"
          >
            {LEDGER_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={ledgerTab === t.id}
                onClick={() => setLedgerTab(t.id)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  ledgerTab === t.id
                    ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="relative w-full xl:w-72">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={ledgerSearch}
              onChange={(e) => setLedgerSearch(e.target.value)}
              placeholder="Buscar movimiento, ref. o categoría..."
              className="w-full rounded-full border border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-900 pl-9 pr-4 py-2 text-xs text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:border-[#8DA9C4] focus:outline-none"
            />
          </div>
        </div>

        {filteredLedger.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-200 dark:border-zinc-800 py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
            No hay movimientos en esta categoría para {formatMonthLabel(selectedMonth)}.
          </div>
        ) : (
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
            {filteredLedger.map((row) => (
              <div
                key={row.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 px-2 hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40 rounded-2xl transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                      row.tab === 'ingresos'
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                        : row.tab === 'diezmos'
                        ? 'bg-[#D4A853]/15 text-[#B28329] dark:text-[#E5C17B]'
                        : row.tab === 'vasijas'
                        ? 'bg-[#8DA9C4]/15 text-[#4B6C8B] dark:text-[#9BB8D3]'
                        : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
                    }`}
                  >
                    {row.tab === 'ingresos' ? (
                      <ArrowDownLeft className="h-4 w-4" />
                    ) : row.tab === 'diezmos' ? (
                      <HandCoins className="h-4 w-4" />
                    ) : row.tab === 'vasijas' ? (
                      <Layers className="h-4 w-4" />
                    ) : row.tab === 'devoluciones' ? (
                      <AlertCircle className="h-4 w-4 text-red-500" />
                    ) : (
                      <ArrowUpRight className="h-4 w-4" />
                    )}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-xs sm:text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                        {row.title}
                      </p>
                      {row.badges.map((b, idx) => (
                        <span
                          key={idx}
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                            b.tone === 'green'
                              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                              : b.tone === 'red'
                              ? 'bg-red-500/10 text-red-600 dark:text-red-400'
                              : b.tone === 'gold'
                              ? 'bg-[#D4A853]/15 text-[#9A6F1C] dark:text-[#E5C17B]'
                              : b.tone === 'blue'
                              ? 'bg-[#8DA9C4]/15 text-[#4B6C8B] dark:text-[#9BB8D3]'
                              : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                          }`}
                        >
                          {b.label}
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                      <span>{formatShortDate(row.date)}</span>
                      {row.payerProfile && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={row.payerProfile.avatarUrl}
                          alt={row.payerProfile.name}
                          title={row.payerProfile.name}
                          className="h-5 w-5 rounded-full object-cover ring-1 ring-zinc-200 dark:ring-zinc-700"
                        />
                      )}
                      <span className="truncate">{row.subtitle}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pl-11 sm:pl-0">
                  <span
                    className={`text-sm font-semibold tabular-nums ${
                      row.amountTone === 'positive'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : row.amountTone === 'gold'
                        ? 'text-[#B28329] dark:text-[#E5C17B]'
                        : row.amountTone === 'negative'
                        ? 'text-zinc-900 dark:text-zinc-100'
                        : 'text-zinc-600 dark:text-zinc-300'
                    }`}
                  >
                    {row.amountText}
                  </span>

                  {(row.rawIncome || row.rawExpense) && !isPeriodClosed && (
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        aria-label="Editar movimiento"
                        onClick={() => {
                          if (row.rawIncome) {
                            setEditingIncome(row.rawIncome);
                            setIncomeModalOpen(true);
                          } else if (row.rawExpense) {
                            setEditingExpense(row.rawExpense);
                            setExpenseModalOpen(true);
                          }
                        }}
                        className="rounded-full p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-white"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Eliminar movimiento"
                        onClick={() => {
                          if (row.rawIncome) handleDeleteIncome(row.rawIncome);
                          else if (row.rawExpense) handleDeleteExpense(row.rawExpense);
                        }}
                        className="rounded-full p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* SECCIÓN 6 — ANÁLISIS FINANCIERO */}
      <FinanceAnalyticsSection
        calc={calc}
        previousCalc={previousCalc}
        monthlySeries={monthlySeries}
        defaultNationalSessionCOP={financeState.policy.defaultNationalSessionPriceCOP}
        annualReconciliation={annualReconciliation}
      />

      {/* BOTÓN FLOTANTE CRISTAL LÍQUIDO (SIN SUPERPOSICIÓN EN MÓVIL NI ESCRITORIO) */}
      <div className="fixed bottom-24 right-4 md:bottom-6 md:right-6 z-40 flex flex-col items-end gap-2">
        {fabMenuOpen && (
          <div className="mb-1 flex flex-col items-end gap-2">
            {[
              {
                label: 'Registrar ingreso COP / USD',
                icon: <Globe className="h-3.5 w-3.5 text-[#8DA9C4]" />,
                action: () => {
                  setEditingIncome(null);
                  setIncomeModalOpen(true);
                },
              },
              {
                label: 'Registrar gasto operativo',
                icon: <ArrowUpRight className="h-3.5 w-3.5 text-amber-500" />,
                action: () => {
                  setEditingExpense(null);
                  setExpenseModalOpen(true);
                },
              },
              {
                label: 'Registrar entrega Maaser',
                icon: <HandCoins className="h-3.5 w-3.5 text-[#D4A853]" />,
                action: () => setIsMaaserDeliverOpen(true),
              },
              {
                label: 'Nueva vasija personalizada',
                icon: <Layers className="h-3.5 w-3.5 text-emerald-500" />,
                action: () => {
                  setEditingVessel(null);
                  setVesselModalOpen(true);
                },
              },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  setFabMenuOpen(false);
                  item.action();
                }}
                className="inline-flex items-center gap-2 rounded-full border border-white/40 dark:border-white/15 bg-white/85 dark:bg-[#1B1B20]/90 backdrop-blur-xl px-4 py-2 text-xs font-medium text-zinc-900 dark:text-white shadow-lg hover:scale-[1.02] transition-transform motion-reduce:transition-none"
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => setFabMenuOpen((v) => !v)}
          aria-label={fabMenuOpen ? 'Cerrar acciones rápidas' : 'Abrir acciones rápidas de finanzas'}
          aria-expanded={fabMenuOpen}
          className="group relative flex h-13 w-13 items-center justify-center rounded-full border border-white/60 dark:border-white/20 bg-white/55 dark:bg-white/12 text-zinc-900 dark:text-white backdrop-blur-2xl shadow-[0_12px_32px_-8px_rgba(0,0,0,0.28),inset_0_1px_1px_rgba(255,255,255,0.85)] hover:bg-white/75 dark:hover:bg-white/20 transition-all motion-reduce:transition-none"
        >
          <Plus
            className={`h-5 w-5 transition-transform duration-200 motion-reduce:transition-none ${
              fabMenuOpen ? 'rotate-45' : ''
            }`}
          />
        </button>
      </div>

      {/* MODALES */}
      {isMaaserDeliverOpen && (
        <MaaserDeliveryModal
          calc={calc}
          defaultDate={bogotaToday}
          onClose={() => setIsMaaserDeliverOpen(false)}
          onSubmit={handleRegisterMaaserDelivery}
        />
      )}

      {isMaaserHistoryOpen && (
        <MaaserHistoryModal
          calc={calc}
          deliveries={periodDeliveries}
          annualReconciliation={annualReconciliation}
          onClose={() => setIsMaaserHistoryOpen(false)}
          onReverseDelivery={handleReverseMaaserDelivery}
          onExportPDF={() => void handleExportMaaserPDF()}
          onExportCSV={handleExportMaaserCSV}
        />
      )}

      {isMaaserCalcOpen && (
        <MaaserCalculationModal
          calc={calc}
          vessels={financeState.vessels}
          onClose={() => setIsMaaserCalcOpen(false)}
          onDecideExcess={(decision) => {
            handleDecideExcess(decision);
            setIsMaaserCalcOpen(false);
          }}
        />
      )}

      {isPeriodCloseOpen && (
        <PeriodCloseModal
          calc={calc}
          onClose={() => setIsPeriodCloseOpen(false)}
          onSetStatus={handleSetPeriodStatus}
          onClosePeriodImmutable={handleClosePeriodImmutable}
          onReopenPeriod={handleReopenPeriod}
        />
      )}

      {incomeModalOpen && (
        <IncomeRecordModal
          editing={editingIncome}
          periodKey={selectedMonth}
          defaultDate={bogotaToday}
          defaultNationalCOP={financeState.policy.defaultNationalSessionPriceCOP}
          defaultInternationalUSD={financeState.policy.defaultInternationalSessionPriceUSD}
          onClose={() => {
            setIncomeModalOpen(false);
            setEditingIncome(null);
          }}
          onSave={handleSaveIncome}
        />
      )}

      {expenseModalOpen && (
        <ExpenseRecordModal
          editing={editingExpense}
          periodKey={selectedMonth}
          defaultDate={bogotaToday}
          profiles={profiles}
          vessels={financeState.vessels}
          currentUserId={currentUser?.id || 'mariana-caicedo'}
          onClose={() => {
            setExpenseModalOpen(false);
            setEditingExpense(null);
          }}
          onSave={handleSaveExpense}
        />
      )}

      {vesselModalOpen && (
        <VesselModal
          editing={editingVessel}
          remainingPctAvailable={remainingVesselPct}
          postMaaserBaseCOP={calc.BASE_VASIJAS_COP}
          onClose={() => {
            setVesselModalOpen(false);
            setEditingVessel(null);
          }}
          onSave={handleSaveVessel}
        />
      )}

      {activeVesselForUse && (
        <VesselUseModal
          vessel={activeVesselForUse}
          accumulatedCOP={vesselAccumulatedMap.get(activeVesselForUse.id) || 0}
          movements={financeState.vesselMovements.filter(
            (m) => m.vesselId === activeVesselForUse.id
          )}
          periodExpenses={periodExpenses}
          defaultDate={bogotaToday}
          onClose={() => setActiveVesselForUse(null)}
          onRegisterUse={handleRegisterVesselUse}
        />
      )}
    </div>
  );
}
