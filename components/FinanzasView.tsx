'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { getBogotaDateString } from '@/lib/date-utils';
import type { SoulmarAnalyticsPayload } from '@/lib/analytics-types';
import type {
  FinanceExpense,
  FinanceExpenseCategory,
  FinanceVasija,
  FinanceVasijaIcon,
} from '@/types/soulmar';
import {
  Wallet,
  Plus,
  Minus,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Check,
  CheckCircle2,
  Pencil,
  Trash2,
  Receipt,
  Download,
  RefreshCw,
  TrendingUp,
  PiggyBank,
  Shield,
  Sparkles,
  Briefcase,
  Heart,
  GraduationCap,
  Plane,
  Home,
  Landmark,
  X,
  Repeat,
  AlertCircle,
  Lock,
  Palette,
  Search,
  Calendar as CalendarIcon,
  SlidersHorizontal,
  Tag,
  Target,
  Clock,
  ArrowDownToLine,
  FileSpreadsheet,
  FileText,
  Loader2,
  Presentation,
  Ban,
  CalendarRange,
  ImagePlus,
  Upload,
} from 'lucide-react';
import {
  downloadSoulmarFinanceExcel,
  type FinanceExcelExportInput,
} from '@/lib/finance-excel-exporter';
import { generateFinanceReportPDF } from '@/lib/finance-pdf-generator';

import {
  TITHE_PERCENT,
  SOULMAR_PALETTE,
  VASIJA_PRIMARY_COLORS,
  VASIJA_SECONDARY_COLORS,
  ALL_SOULMAR_SWATCHES,
  VASIJA_ICON_LIST,
  VASIJA_PRESETS,
  EXPENSE_CATEGORIES,
  APP_EXPENSE_LOGOS,
  MONTH_NAMES_ES,
  GOAL_DURATION_PRESETS,
  GOAL_AMOUNT_PRESETS,
} from './finanzas/constants';
import {
  formatCOP,
  formatThousands,
  formatShortDate,
  addMonthsYmd,
  diffDaysYmd,
  renderVasijaIcon,
  isLightHex,
  formatGoalDuration,
  buildRoundedDonutArcPath,
} from './finanzas/utils';
import { VasijaProgressRing } from './finanzas/VasijaProgressRing';
import { AppleDatePopover } from './finanzas/AppleDatePopover';

export function FinanzasView() {
  const {
    financeVasijas,
    financeExpenses,
    financeTitheStatus,
    addFinanceVasija,
    updateFinanceVasija,
    deleteFinanceVasija,
    addVasijaDeposit,
    deleteVasijaDeposit,
    addFinanceExpense,
    updateFinanceExpense,
    deleteFinanceExpense,
    toggleFinanceTithePaid,
    requestConfirm,
    showToast,
    profiles,
    currentUser,
  } = useSoulmar();

  // Live Analytics Feed (misma fuente SSE en milisegundos que la pestaña Analytics)
  const [analytics, setAnalytics] = useState<SoulmarAnalyticsPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [streamConnected, setStreamConnected] = useState<boolean>(false);
  const [liveFlash, setLiveFlash] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [activeMonthIndex, setActiveMonthIndex] = useState<number>(0);

  // Apple Glassmorphic Popovers (cero <select> nativos)
  const [openPopover, setOpenPopover] = useState<
    null | 'month' | 'export' | 'expenseCategory' | 'modalCategory'
  >(null);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [hoveredAllocationId, setHoveredAllocationId] = useState<string | null>(null);
  const [hoveredExpenseCategoryId, setHoveredExpenseCategoryId] = useState<string | null>(null);

  // Filtros del Libro de Gastos
  const [expenseCategoryFilter, setExpenseCategoryFilter] = useState<
    FinanceExpenseCategory | 'all'
  >('all');
  const [expenseTypeFilter, setExpenseTypeFilter] = useState<
    'all' | 'recurring' | 'oneoff' | 'cancelled'
  >('all');
  const [expenseSearch, setExpenseSearch] = useState('');

  // Vasija Modal State
  const [isVasijaModalOpen, setIsVasijaModalOpen] = useState(false);
  const [editingVasija, setEditingVasija] = useState<FinanceVasija | null>(null);
  const [vName, setVName] = useState('');
  const [vPercentage, setVPercentage] = useState<number>(15);
  const [vColor, setVColor] = useState<string>(SOULMAR_PALETTE.azulNiebla);
  const [vIcon, setVIcon] = useState<FinanceVasijaIcon>('piggy');
  const [vDescription, setVDescription] = useState('');
  const [vGoalEnabled, setVGoalEnabled] = useState(false);
  const [vGoalAmount, setVGoalAmount] = useState('1000000');
  const [vGoalMonths, setVGoalMonths] = useState<number>(6);
  const [vError, setVError] = useState<string | null>(null);

  // Vasija Deposit / Caja de Ahorro Modal State
  const [depositModalVasijaId, setDepositModalVasijaId] = useState<string | null>(null);
  const [depositAmountInput, setDepositAmountInput] = useState('');
  const [depositNoteInput, setDepositNoteInput] = useState('');
  const [depositError, setDepositError] = useState<string | null>(null);

  // Expense Modal State
  const [detailExpenseId, setDetailExpenseId] = useState<string | null>(null);
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<FinanceExpense | null>(null);
  const [eTitle, setETitle] = useState('');
  const [eAmount, setEAmount] = useState('');
  const [eCategory, setECategory] = useState<FinanceExpenseCategory>('operacion');
  const [eDate, setEDate] = useState(getBogotaDateString());
  const [eNotes, setENotes] = useState('');
  const [eRecurring, setERecurring] = useState(false);
  const [eIsSubscription, setEIsSubscription] = useState(false);
  const [eSubStartDate, setESubStartDate] = useState(getBogotaDateString());
  const [eSubEndDate, setESubEndDate] = useState(() => addMonthsYmd(getBogotaDateString(), 1));
  const [eAppLogoUrl, setEAppLogoUrl] = useState('');
  const [isLogoPickerOpen, setIsLogoPickerOpen] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [eMembershipCancelled, setEMembershipCancelled] = useState(false);
  const [ePaidBy, setEPaidBy] = useState<string>(currentUser?.id || 'rich-moshe');
  const [eError, setEError] = useState<string | null>(null);

  const logoInputRef = useRef<HTMLInputElement>(null);

  const revisionRef = useRef<number>(0);
  const flashTimerRef = useRef<number | null>(null);
  const monthPopoverRef = useRef<HTMLDivElement>(null);
  const exportPopoverRef = useRef<HTMLDivElement>(null);
  const expenseFilterRef = useRef<HTMLDivElement>(null);
  const modalCatRef = useRef<HTMLDivElement>(null);

  const triggerLiveFlash = useCallback(() => {
    setLiveFlash(true);
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => setLiveFlash(false), 1800);
  }, []);

  const fetchAnalytics = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      try {
        const res = await fetch('/api/analytics', { method: 'GET', cache: 'no-store' });
        const json = await res.json();
        if (!res.ok || !json?.ok) {
          setError(json?.error || 'No fue posible sincronizar ingresos con Analytics.');
        } else {
          const payload = json as SoulmarAnalyticsPayload;
          setAnalytics(payload);
          if (typeof payload.revision === 'number' && payload.revision > revisionRef.current) {
            revisionRef.current = payload.revision;
          }
          setError(null);
          if (isManual) triggerLiveFlash();
        }
      } catch {
        setError('Error de red al sincronizar con Analytics.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [triggerLiveFlash]
  );

  // Conexión en tiempo real (SSE) con Analytics
  useEffect(() => {
    let active = true;
    let eventSource: EventSource | null = null;
    let reconnectTimer: number | null = null;

    const closeStream = () => {
      if (reconnectTimer) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (eventSource) {
        eventSource.close();
        eventSource = null;
      }
      setStreamConnected(false);
    };

    const connectStream = () => {
      if (!active || document.visibilityState !== 'visible') return;
      closeStream();

      const es = new EventSource(`/api/analytics/stream?since=${revisionRef.current}`);
      eventSource = es;

      es.onopen = () => {
        if (active) setStreamConnected(true);
      };

      es.addEventListener('analytics', (evt) => {
        if (!active) return;
        try {
          const payload = JSON.parse((evt as MessageEvent).data) as SoulmarAnalyticsPayload;
          if (payload && payload.ok) {
            if (typeof payload.revision === 'number') {
              revisionRef.current = Math.max(revisionRef.current, payload.revision);
            }
            setAnalytics(payload);
            setError(null);
            setLoading(false);
            triggerLiveFlash();
          }
        } catch {
          // Ignore malformed event
        }
      });

      es.onerror = () => {
        es.close();
        if (eventSource === es) eventSource = null;
        if (active && document.visibilityState === 'visible') {
          reconnectTimer = window.setTimeout(connectStream, 350);
        }
      };
    };

    void Promise.resolve().then(() => {
      if (!active) return;
      return fetchAnalytics(false).then(() => {
        if (active) connectStream();
      });
    });

    const fallbackPoll = window.setInterval(() => {
      if (document.visibilityState === 'visible') fetchAnalytics(false);
    }, 30_000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchAnalytics(false).then(() => {
          if (active) connectStream();
        });
      } else {
        closeStream();
      }
    };

    const handleFocus = () => fetchAnalytics(false);

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);

    return () => {
      active = false;
      closeStream();
      window.clearInterval(fallbackPoll);
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
    };
  }, [fetchAnalytics, triggerLiveFlash]);

  // Cerrar popovers al hacer clic fuera y modales con Escape
  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        openPopover === 'month' &&
        monthPopoverRef.current &&
        !monthPopoverRef.current.contains(target)
      ) {
        setOpenPopover(null);
      }
      if (
        openPopover === 'export' &&
        exportPopoverRef.current &&
        !exportPopoverRef.current.contains(target)
      ) {
        setOpenPopover(null);
      }
      if (
        openPopover === 'expenseCategory' &&
        expenseFilterRef.current &&
        !expenseFilterRef.current.contains(target)
      ) {
        setOpenPopover(null);
      }
      if (
        openPopover === 'modalCategory' &&
        modalCatRef.current &&
        !modalCatRef.current.contains(target)
      ) {
        setOpenPopover(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenPopover(null);
        setIsVasijaModalOpen(false);
        setIsExpenseModalOpen(false);
        setDetailExpenseId(null);
      }
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [openPopover]);

  // Lista de 12 meses desde Analytics (con fallback seguro)
  const monthlyList = useMemo(() => {
    if (analytics?.revenue?.monthlyData && analytics.revenue.monthlyData.length > 0) {
      return analytics.revenue.monthlyData;
    }
    const today = getBogotaDateString();
    const [y, m] = today.split('-').map(Number);
    const d = new Date(Date.UTC(y, (m || 1) - 1, 1, 12, 0, 0));
    const rawLabel = new Intl.DateTimeFormat('es-ES', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(d);
    return [
      {
        label: rawLabel.charAt(0).toUpperCase() + rawLabel.slice(1),
        shortLabel: rawLabel.slice(0, 3).toUpperCase(),
        monthKey: `${y}-${String(m || 1).padStart(2, '0')}`,
        revenue: 0,
        count: 0,
      },
    ];
  }, [analytics]);

  const safeMonthIndex = Math.min(activeMonthIndex, Math.max(0, monthlyList.length - 1));
  const activeMonth = monthlyList[safeMonthIndex];
  const activeMonthKey = activeMonth.monthKey;

  // ============================================================================
  // MOTOR CONTABLE INTELIGENTE (Balanceado al peso exacto COP)
  // ============================================================================
  const detailExpense = useMemo(
    () => (detailExpenseId ? financeExpenses.find((e) => e.id === detailExpenseId) || null : null),
    [financeExpenses, detailExpenseId]
  );

  const monthExpenses = useMemo(() => {
    return financeExpenses
      .filter((e) => e.date.startsWith(activeMonthKey))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [financeExpenses, activeMonthKey]);

  const cancelledMonthExpensesCount = useMemo(
    () => monthExpenses.filter((e) => Boolean(e.membershipCancelled)).length,
    [monthExpenses]
  );

  const filteredMonthExpenses = useMemo(() => {
    const q = expenseSearch.trim().toLowerCase();
    return monthExpenses.filter((e) => {
      if (expenseCategoryFilter !== 'all' && e.category !== expenseCategoryFilter) return false;
      if (expenseTypeFilter === 'all' && e.membershipCancelled) return false;
      if (expenseTypeFilter === 'recurring' && (!e.isRecurring || e.membershipCancelled)) return false;
      if (expenseTypeFilter === 'oneoff' && (e.isRecurring || e.membershipCancelled)) return false;
      if (expenseTypeFilter === 'cancelled' && !e.membershipCancelled) return false;
      if (q) {
        const payerName =
          profiles.find((p) => p.id === (e.paidBy || e.createdBy))?.name || '';
        const statusText = e.membershipCancelled ? 'membresia cancelada servicio cancelado' : '';
        const hay = `${e.title} ${e.notes || ''} ${payerName} ${statusText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [monthExpenses, expenseCategoryFilter, expenseTypeFilter, expenseSearch, profiles]);

  const grossIncome = activeMonth.revenue;
  const sessionsCount = activeMonth.count;
  const sessionPrice = analytics?.revenue?.sessionPrice || 120000;
  const totalExpenses = useMemo(
    () => monthExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0),
    [monthExpenses]
  );

  const rawNetIncome = grossIncome - totalExpenses;
  const netIncome = Math.max(0, rawNetIncome);
  const netMarginPct = grossIncome > 0 ? Math.round((rawNetIncome / grossIncome) * 100) : 0;
  const expenseRatioPct = grossIncome > 0 ? Math.round((totalExpenses / grossIncome) * 100) : 0;

  // Diezmo automático 10% sobre ganancia neta mensual
  const titheAmount = Math.round(netIncome * (TITHE_PERCENT / 100));
  const isTithePaid = Boolean(financeTitheStatus[activeMonthKey]?.paid);

  const customVasijasTotalPct = useMemo(
    () => Math.round(financeVasijas.reduce((sum, v) => sum + v.percentage, 0) * 10) / 10,
    [financeVasijas]
  );
  const totalAllocatedPct = Math.round((TITHE_PERCENT + customVasijasTotalPct) * 10) / 10;
  const unallocatedPct = Math.max(0, Math.round((100 - totalAllocatedPct) * 10) / 10);

  const monthlyNetByKey = useMemo(() => {
    const map: Record<string, number> = {};
    monthlyList.forEach((m) => {
      const mExp = financeExpenses
        .filter((e) => e.date.startsWith(m.monthKey))
        .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
      map[m.monthKey] = Math.max(0, m.revenue - mExp);
    });
    return map;
  }, [monthlyList, financeExpenses]);

  const tithe12MTotal = useMemo(() => {
    return Object.values(monthlyNetByKey).reduce(
      (sum, net) => sum + Math.round(net * (TITHE_PERCENT / 100)),
      0
    );
  }, [monthlyNetByKey]);

  const vasijasComputed = useMemo(() => {
    return financeVasijas.map((v) => {
      const monthAmount = Math.round(netIncome * (v.percentage / 100));
      const total12M = Object.values(monthlyNetByKey).reduce(
        (sum, net) => sum + Math.round(net * (v.percentage / 100)),
        0
      );
      const deposits = Array.isArray(v.deposits) ? v.deposits : [];
      const savedTotal = deposits.reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
      const depositedThisMonth = deposits
        .filter((d) => d.monthKey === activeMonthKey)
        .reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
      const hasGoal = Boolean(v.goalAmount && v.goalAmount > 0);
      const goalAmount = hasGoal ? Math.round(v.goalAmount!) : 0;
      const goalMonths = hasGoal ? Math.max(1, Math.round(v.goalMonths || 6)) : 0;
      const goalProgressPct =
        hasGoal && goalAmount > 0
          ? Math.min(100, Math.round((savedTotal / goalAmount) * 100))
          : v.percentage;
      const remainingToGoal = hasGoal ? Math.max(0, goalAmount - savedTotal) : 0;
      const monthlySuggestedCOP =
        hasGoal && goalMonths > 0 ? Math.ceil(goalAmount / goalMonths) : 0;
      const goalCompleted = hasGoal && savedTotal >= goalAmount;
      return {
        ...v,
        monthAmount,
        total12M,
        deposits,
        savedTotal,
        depositedThisMonth,
        hasDepositedThisMonth: depositedThisMonth > 0,
        hasGoal,
        goalAmount,
        goalMonths,
        goalProgressPct,
        remainingToGoal,
        monthlySuggestedCOP,
        goalCompleted,
      };
    });
  }, [financeVasijas, netIncome, monthlyNetByKey, activeMonthKey]);

  const customVasijasTotalCOP = useMemo(
    () => vasijasComputed.reduce((sum, v) => sum + v.monthAmount, 0),
    [vasijasComputed]
  );

  // Flujo contable 100% unificado al peso exacto COP:
  // Ingresos − Gastos = Base operativa (rawNetIncome)
  // Base operativa − (Diezmo + Vasijas) = Valor neto real disponible (finalNetAvailable)
  const totalVasijasAllocatedCOP = titheAmount + customVasijasTotalCOP;
  const totalOutflowsAndVasijas = totalExpenses + totalVasijasAllocatedCOP;
  const finalNetAvailable = rawNetIncome - totalVasijasAllocatedCOP;
  const finalNetMarginPct =
    grossIncome > 0 ? Math.round((finalNetAvailable / grossIncome) * 100) : 0;
  const totalOutflowsRatioPct =
    grossIncome > 0 ? Math.round((totalOutflowsAndVasijas / grossIncome) * 100) : 0;
  const unallocatedAmount = Math.max(0, finalNetAvailable);

  const pendingRecurringTemplates = useMemo(() => {
    const existingKeys = new Set(
      monthExpenses.map((e) => `${e.title.toLowerCase()}|${e.category}`)
    );
    const cancelledKeys = new Set(
      financeExpenses
        .filter((e) => Boolean(e.membershipCancelled))
        .map((e) => `${e.title.toLowerCase()}|${e.category}`)
    );
    const seen = new Set<string>();
    const list: FinanceExpense[] = [];
    for (const exp of financeExpenses) {
      if (!exp.isRecurring || exp.membershipCancelled || exp.date.startsWith(activeMonthKey)) continue;
      const key = `${exp.title.toLowerCase()}|${exp.category}`;
      if (!existingKeys.has(key) && !cancelledKeys.has(key) && !seen.has(key)) {
        seen.add(key);
        list.push(exp);
      }
    }
    return list;
  }, [financeExpenses, monthExpenses, activeMonthKey]);

  const expenseCategoryBreakdown = useMemo(() => {
    if (totalExpenses <= 0) return [];
    const totals: Record<string, number> = {};
    monthExpenses.forEach((e) => {
      totals[e.category] = (totals[e.category] || 0) + e.amount;
    });
    return EXPENSE_CATEGORIES.filter((c) => (totals[c.id] || 0) > 0)
      .map((c) => ({
        ...c,
        amount: totals[c.id] || 0,
        pct: Math.round(((totals[c.id] || 0) / totalExpenses) * 100),
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [monthExpenses, totalExpenses]);

  const maxAvailableForModal = useMemo(() => {
    const usedByOthers = financeVasijas
      .filter((v) => v.id !== editingVasija?.id)
      .reduce((sum, v) => sum + v.percentage, 0);
    return Math.max(0, Math.round((90 - usedByOthers) * 10) / 10);
  }, [financeVasijas, editingVasija]);

  const activeCategoryMeta =
    expenseCategoryFilter !== 'all'
      ? EXPENSE_CATEGORIES.find((c) => c.id === expenseCategoryFilter) || null
      : null;

  const modalCategoryMeta =
    EXPENSE_CATEGORIES.find((c) => c.id === eCategory) || EXPENSE_CATEGORIES[0];

  // Handlers de Modales
  const openCreateVasija = (preset?: (typeof VASIJA_PRESETS)[number]) => {
    setEditingVasija(null);
    const used = financeVasijas.reduce((sum, v) => sum + v.percentage, 0);
    const avail = Math.max(0, Math.round((90 - used) * 10) / 10);
    if (preset) {
      setVName(preset.name);
      setVPercentage(Math.max(1, Math.min(preset.percentage, avail || 5)));
      setVColor(preset.color);
      setVIcon(preset.icon);
      setVDescription(preset.description);
    } else {
      setVName('');
      setVPercentage(Math.min(15, avail > 0 ? avail : 10));
      setVColor(ALL_SOULMAR_SWATCHES[financeVasijas.length % ALL_SOULMAR_SWATCHES.length].hex);
      setVIcon(VASIJA_ICON_LIST[financeVasijas.length % VASIJA_ICON_LIST.length].id);
      setVDescription('');
    }
    setVGoalEnabled(false);
    setVGoalAmount('1000000');
    setVGoalMonths(6);
    setVError(null);
    setIsVasijaModalOpen(true);
  };

  const openEditVasija = (v: FinanceVasija) => {
    setEditingVasija(v);
    setVName(v.name);
    setVPercentage(v.percentage);
    setVColor(v.color);
    setVIcon(v.icon);
    setVDescription(v.description || '');
    const hasExistingGoal = Boolean(v.goalAmount && v.goalAmount > 0);
    setVGoalEnabled(hasExistingGoal);
    setVGoalAmount(hasExistingGoal ? String(v.goalAmount) : '1000000');
    setVGoalMonths(v.goalMonths || 6);
    setVError(null);
    setIsVasijaModalOpen(true);
  };

  const openDepositModal = (v: (typeof vasijasComputed)[number]) => {
    setDepositModalVasijaId(v.id);
    setDepositAmountInput(v.monthAmount > 0 ? String(v.monthAmount) : '');
    setDepositNoteInput(
      v.monthAmount > 0 ? `Aporte ${v.percentage}% · ${activeMonth.label}` : ''
    );
    setDepositError(null);
  };

  const handleQuickDepositMonth = (v: (typeof vasijasComputed)[number]) => {
    if (v.monthAmount <= 0) {
      openDepositModal(v);
      return;
    }
    addVasijaDeposit(v.id, {
      monthKey: activeMonthKey,
      amount: v.monthAmount,
      note: `Aporte ${v.percentage}% · ${activeMonth.label}`,
    });
  };

  const handleSaveCustomDeposit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!depositModalVasijaId) return;
    const numeric = parseInt(depositAmountInput.replace(/\D/g, ''), 10);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setDepositError('Ingresa un valor mayor a $0 COP.');
      return;
    }
    addVasijaDeposit(depositModalVasijaId, {
      monthKey: activeMonthKey,
      amount: numeric,
      note: depositNoteInput.trim() || `Abono manual · ${activeMonth.label}`,
    });
    setDepositModalVasijaId(null);
  };

  const adjustModalPercent = (next: number) => {
    const clamped = Math.max(0.5, Math.min(Math.max(0.5, maxAvailableForModal), Math.round(next * 2) / 2));
    setVPercentage(clamped);
  };

  const handleSaveVasija = (e: React.FormEvent) => {
    e.preventDefault();
    setVError(null);
    const parsedGoal = vGoalEnabled ? parseInt(vGoalAmount.replace(/\D/g, ''), 10) : 0;
    if (vGoalEnabled && (!Number.isFinite(parsedGoal) || parsedGoal <= 0)) {
      setVError('Ingresa un monto objetivo mayor a $0 COP para tu meta.');
      return;
    }
    const cleanMonths = Math.max(1, Math.min(120, Math.round(Number(vGoalMonths) || 6)));
    const goalPayload = vGoalEnabled
      ? {
          goalAmount: parsedGoal,
          goalMonths: cleanMonths,
          goalStartMonth: editingVasija?.goalStartMonth || activeMonthKey,
        }
      : {
          goalAmount: undefined,
          goalMonths: undefined,
          goalStartMonth: undefined,
        };

    const result = editingVasija
      ? updateFinanceVasija(editingVasija.id, {
          name: vName,
          percentage: vPercentage,
          color: vColor,
          icon: vIcon,
          description: vDescription,
          ...goalPayload,
        })
      : addFinanceVasija({
          name: vName,
          percentage: vPercentage,
          color: vColor,
          icon: vIcon,
          description: vDescription,
          ...goalPayload,
        });

    if (!result.success) {
      setVError(result.error || 'Verifica los datos de la vasija.');
      return;
    }
    setIsVasijaModalOpen(false);
  };

  const handleDeleteVasija = (v: FinanceVasija) => {
    requestConfirm({
      title: 'Eliminar vasija',
      itemName: v.name,
      description: `Se liberará el ${v.percentage}% asignado para redistribuirlo en otras vasijas o dejarlo en saldo libre.`,
      confirmLabel: 'Eliminar vasija',
      cancelLabel: 'Cancelar',
      tone: 'danger',
      onConfirm: () => deleteFinanceVasija(v.id),
    });
  };

  const openCreateExpense = () => {
    setEditingExpense(null);
    setETitle('');
    setEAmount('');
    setECategory('operacion');
    const today = getBogotaDateString();
    const initialDate = today.startsWith(activeMonthKey) ? today : `${activeMonthKey}-01`;
    setEDate(initialDate);
    setENotes('');
    setERecurring(false);
    setEIsSubscription(false);
    setESubStartDate(initialDate);
    setESubEndDate(addMonthsYmd(initialDate, 1));
    setEAppLogoUrl('');
    setIsLogoPickerOpen(false);
    setEMembershipCancelled(false);
    setEPaidBy(currentUser?.id || profiles[0]?.id || 'rich-moshe');
    setEError(null);
    setOpenPopover(null);
    setIsExpenseModalOpen(true);
  };

  const openEditExpense = (exp: FinanceExpense) => {
    setEditingExpense(exp);
    setETitle(exp.title);
    setEAmount(String(exp.amount));
    setECategory(exp.category);
    setEDate(exp.date);
    setENotes(exp.notes || '');
    setERecurring(Boolean(exp.isRecurring));
    const hasSub = Boolean(
      exp.isSubscription || exp.subscriptionStartDate || exp.subscriptionEndDate
    );
    const baseStart = exp.subscriptionStartDate || exp.date;
    setEIsSubscription(hasSub);
    setESubStartDate(baseStart);
    setESubEndDate(exp.subscriptionEndDate || addMonthsYmd(baseStart, 1));
    setEAppLogoUrl(exp.appLogoUrl || '');
    setIsLogoPickerOpen(false);
    setEMembershipCancelled(Boolean(exp.membershipCancelled));
    setEPaidBy(exp.paidBy || exp.createdBy || currentUser?.id || 'rich-moshe');
    setEError(null);
    setOpenPopover(null);
    setIsExpenseModalOpen(true);
  };

  const handleUploadCustomLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setEError('Selecciona una imagen válida (PNG, JPG o WebP).');
      return;
    }
    setUploadingLogo(true);
    setEError(null);
    try {
      const objectUrl = URL.createObjectURL(file);
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          try {
            const size = 256;
            const canvas = document.createElement('canvas');
            canvas.width = size;
            canvas.height = size;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              reject(new Error('No se pudo procesar la imagen'));
              return;
            }
            const side = Math.min(img.width, img.height);
            const sx = (img.width - side) / 2;
            const sy = (img.height - side) / 2;
            ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
            resolve(canvas.toDataURL('image/png'));
          } catch (err) {
            reject(err);
          } finally {
            URL.revokeObjectURL(objectUrl);
          }
        };
        img.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('No se pudo leer la imagen'));
        };
        img.src = objectUrl;
      });

      const res = await fetch('/api/media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.url) {
          setEAppLogoUrl(json.url);
          setIsLogoPickerOpen(false);
          return;
        }
      }
      setEAppLogoUrl(dataUrl);
      setIsLogoPickerOpen(false);
    } catch {
      setEError('No se pudo cargar la foto. Intenta con otra imagen.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSaveExpense = (e: React.FormEvent) => {
    e.preventDefault();
    setEError(null);
    const cleanTitle = eTitle.trim();
    const numericAmount = parseInt(eAmount.replace(/\D/g, ''), 10);
    if (!cleanTitle) {
      setEError('Escribe el concepto del gasto.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setEError('Ingresa un valor mayor a $0 COP.');
      return;
    }
    if (eIsSubscription && eSubStartDate && eSubEndDate && eSubEndDate < eSubStartDate) {
      setEError('La fecha de vencimiento no puede ser anterior al inicio de la suscripción.');
      return;
    }
    if (editingExpense) {
      updateFinanceExpense(editingExpense.id, {
        title: cleanTitle,
        amount: numericAmount,
        category: eCategory,
        date: eDate,
        notes: eNotes,
        isRecurring: eMembershipCancelled ? false : eRecurring,
        isSubscription: eIsSubscription,
        subscriptionStartDate: eIsSubscription ? eSubStartDate : undefined,
        subscriptionEndDate: eIsSubscription ? eSubEndDate : undefined,
        appLogoUrl: eAppLogoUrl || undefined,
        membershipCancelled: eMembershipCancelled,
        paidBy: ePaidBy,
      });
    } else {
      addFinanceExpense({
        title: cleanTitle,
        amount: numericAmount,
        category: eCategory,
        date: eDate,
        notes: eNotes,
        isRecurring: eMembershipCancelled ? false : eRecurring,
        isSubscription: eIsSubscription,
        subscriptionStartDate: eIsSubscription ? eSubStartDate : undefined,
        subscriptionEndDate: eIsSubscription ? eSubEndDate : undefined,
        appLogoUrl: eAppLogoUrl || undefined,
        membershipCancelled: eMembershipCancelled,
        paidBy: ePaidBy,
      });
    }
    setIsExpenseModalOpen(false);
  };

  const handleToggleMembershipCancelled = (exp: FinanceExpense) => {
    if (exp.membershipCancelled) {
      updateFinanceExpense(exp.id, { membershipCancelled: false });
      return;
    }
    requestConfirm({
      title: '¿Marcar membresía como cancelada?',
      itemName: exp.title,
      description:
        'Este servicio quedará identificado en rojo como cancelado y no volverá a replicarse automáticamente en meses futuros.',
      confirmLabel: 'Cancelar membresía',
      cancelLabel: 'Mantener activa',
      tone: 'danger',
      onConfirm: () => {
        updateFinanceExpense(exp.id, {
          membershipCancelled: true,
          isRecurring: false,
        });
      },
    });
  };

  const handleDeleteExpense = (exp: FinanceExpense) => {
    requestConfirm({
      title: 'Eliminar gasto',
      itemName: exp.title,
      description: `Se retirarán ${formatCOP(exp.amount)} de ${activeMonth.label} y se recalcularán automáticamente el Diezmo y tus Vasijas.`,
      confirmLabel: 'Eliminar gasto',
      cancelLabel: 'Cancelar',
      tone: 'danger',
      onConfirm: () => {
        deleteFinanceExpense(exp.id);
        if (detailExpenseId === exp.id) setDetailExpenseId(null);
      },
    });
  };

  const handleApplyRecurringExpenses = () => {
    const today = getBogotaDateString();
    const defaultDate = today.startsWith(activeMonthKey) ? today : `${activeMonthKey}-01`;
    pendingRecurringTemplates.forEach((tpl) => {
      addFinanceExpense({
        title: tpl.title,
        amount: tpl.amount,
        category: tpl.category,
        date: defaultDate,
        notes: tpl.notes,
        isRecurring: true,
        isSubscription: Boolean(tpl.isSubscription),
        subscriptionStartDate: tpl.isSubscription ? defaultDate : undefined,
        subscriptionEndDate: tpl.isSubscription ? addMonthsYmd(defaultDate, 1) : undefined,
        appLogoUrl: tpl.appLogoUrl,
        paidBy: tpl.paidBy || tpl.createdBy,
      });
    });
    showToast(
      `${pendingRecurringTemplates.length} ${
        pendingRecurringTemplates.length === 1 ? 'gasto fijo aplicado' : 'gastos fijos aplicados'
      }`
    );
  };

  const buildExportPayload = (): FinanceExcelExportInput => {
    const monthlySeries = monthlyList.map((m) => {
      const mExpenses = financeExpenses
        .filter((e) => e.date.startsWith(m.monthKey))
        .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
      const mRawNet = m.revenue - mExpenses;
      const mBase = Math.max(0, mRawNet);
      const mTithe = Math.round(mBase * (TITHE_PERCENT / 100));
      const mCustomVasijas = financeVasijas.reduce(
        (sum, v) => sum + Math.round(mBase * (v.percentage / 100)),
        0
      );
      return {
        monthKey: m.monthKey,
        label: m.label,
        shortLabel: m.shortLabel || m.label.slice(0, 3).toUpperCase(),
        revenue: m.revenue,
        expenses: mExpenses,
        netAvailable: mRawNet - mTithe - mCustomVasijas,
      };
    });

    return {
      monthKey: activeMonthKey,
      monthLabel: activeMonth.label,
      sessionsCount,
      sessionPrice,
      grossIncome,
      totalExpenses,
      rawNetIncome,
      netMarginPct,
      expenseRatioPct,
      titheAmount,
      tithe12MTotal,
      isTithePaid,
      totalAllocatedPct,
      unallocatedPct,
      totalVasijasAllocatedCOP,
      finalNetAvailable,
      finalNetMarginPct,
      unallocatedAmount,
      vasijas: vasijasComputed.map((v) => ({
        id: v.id,
        name: v.name,
        percentage: v.percentage,
        monthAmount: v.monthAmount,
        total12M: v.total12M,
        color: v.color,
        description: v.description,
        hasGoal: v.hasGoal,
        goalAmount: v.goalAmount,
        savedTotal: v.savedTotal,
        goalProgressPct: v.goalProgressPct,
        goalCompleted: v.goalCompleted,
      })),
      expenses: monthExpenses.map((exp) => {
        const catMeta =
          EXPENSE_CATEGORIES.find((c) => c.id === exp.category) || EXPENSE_CATEGORIES[5];
        const payerName =
          profiles.find((p) => p.id === (exp.paidBy || exp.createdBy))?.name || 'Sin asignar';
        return {
          ...exp,
          categoryLabel: catMeta.label,
          categoryColor: catMeta.dot,
          payerName,
        };
      }),
      monthlySeries,
      profiles: profiles.map((p) => ({ id: p.id, name: p.name })),
    };
  };

  const handleExportPDF = async () => {
    if (exportingExcel) return;
    setExportingExcel(true);
    setOpenPopover(null);
    try {
      await generateFinanceReportPDF(buildExportPayload());
      showToast(`Informe PDF de ${activeMonth.label} descargado`);
    } catch {
      showToast('No se pudo generar el PDF financiero. Intenta nuevamente.');
    } finally {
      setExportingExcel(false);
    }
  };

  const handleExportExcel = async () => {
    if (exportingExcel) return;
    setExportingExcel(true);
    setOpenPopover(null);
    try {
      await downloadSoulmarFinanceExcel(buildExportPayload());
      showToast(`Informe Excel / Sheets de ${activeMonth.label} descargado`);
    } catch {
      showToast('No se pudo generar el archivo Excel. Intenta nuevamente.');
    } finally {
      setExportingExcel(false);
    }
  };

  const handleExportCSV = () => {
    setOpenPopover(null);
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const rows: string[] = [
      ['ESTADO FINANCIERO SOULMAR', activeMonth.label].map(esc).join(','),
      '',
      ['RESUMEN GENERAL', 'VALOR (COP)', 'DETALLE'].map(esc).join(','),
      ['Ingresos brutos confirmados', grossIncome, `${sessionsCount} sesiones x ${formatCOP(sessionPrice)}`].map(esc).join(','),
      ['Gastos operativos del mes', totalExpenses, `${monthExpenses.length} movimientos (${expenseRatioPct}% de ingresos)`].map(esc).join(','),
      ['Utilidad operativa (Ingresos - Gastos)', rawNetIncome, `Base de cálculo para Diezmo y Vasijas (${netMarginPct}%)`].map(esc).join(','),
      ['Total apartado en Diezmo y Vasijas', totalVasijasAllocatedCOP, `${totalAllocatedPct}% de la utilidad operativa`].map(esc).join(','),
      ['Valor neto real disponible (Ingresos - Gastos - Vasijas)', finalNetAvailable, `${finalNetMarginPct}% neto libre final`].map(esc).join(','),
      '',
      ['DISTRIBUCIÓN EN VASIJAS', 'PORCENTAJE', 'ASIGNACIÓN MENSUAL (COP)', 'ACUMULADO 12M (COP)', 'ESTADO'].map(esc).join(','),
      ['Diezmo (Automático)', '10%', titheAmount, tithe12MTotal, isTithePaid ? 'Entregado' : 'Pendiente'].map(esc).join(','),
      ...vasijasComputed.map((v) =>
        [v.name, `${v.percentage}%`, v.monthAmount, v.total12M, v.description || 'Activa']
          .map(esc)
          .join(',')
      ),
      ['Saldo libre sin asignar', `${unallocatedPct}%`, unallocatedAmount, '', 'Disponible'].map(esc).join(','),
      '',
      ['LIBRO DE GASTOS DEL MES', 'FECHA', 'CATEGORÍA', 'RESPONSABLE DE PAGO', 'VALOR (COP)', 'NOTAS'].map(esc).join(','),
      ...monthExpenses.map((exp) => {
        const cat = EXPENSE_CATEGORIES.find((c) => c.id === exp.category)?.label || exp.category;
        const payer = profiles.find((p) => p.id === (exp.paidBy || exp.createdBy))?.name || '';
        return [exp.title, exp.date, cat, payer, exp.amount, exp.notes || ''].map(esc).join(',');
      }),
    ];

    const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `soulmar-finanzas-${activeMonthKey}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Estado contable de ${activeMonth.label} exportado`);
  };

  // Resumen interactivo de la barra de distribución al pasar cursor
  const hoveredSummary = useMemo(() => {
    if (!hoveredAllocationId) return null;
    if (hoveredAllocationId === 'tithe') {
      return {
        name: 'Diezmo automático',
        pct: TITHE_PERCENT,
        amount: titheAmount,
        color: SOULMAR_PALETTE.lavanda,
      };
    }
    if (hoveredAllocationId === 'free') {
      return {
        name: 'Valor neto libre',
        pct: unallocatedPct,
        amount: unallocatedAmount,
        color: SOULMAR_PALETTE.perla,
      };
    }
    const found = vasijasComputed.find((v) => v.id === hoveredAllocationId);
    if (!found) return null;
    return {
      name: found.name,
      pct: found.percentage,
      amount: found.monthAmount,
      color: found.color,
    };
  }, [hoveredAllocationId, titheAmount, unallocatedPct, unallocatedAmount, vasijasComputed]);

  const previewAmountCOP = Math.round(netIncome * ((vPercentage || 0) / 100));
  const previewIsLight = isLightHex(vColor);
  const previewGoalAmountNum = vGoalEnabled ? parseInt(vGoalAmount.replace(/\D/g, ''), 10) || 0 : 0;
  const previewGoalMonthsSafe = Math.max(1, Math.min(120, Math.round(Number(vGoalMonths) || 6)));
  const previewMonthlySuggested =
    vGoalEnabled && previewGoalAmountNum > 0
      ? Math.ceil(previewGoalAmountNum / previewGoalMonthsSafe)
      : 0;
  const editingSavedTotal = editingVasija
    ? (editingVasija.deposits || []).reduce((s, d) => s + (Number(d.amount) || 0), 0)
    : 0;
  const previewRingPct =
    vGoalEnabled && previewGoalAmountNum > 0
      ? Math.min(100, Math.round((editingSavedTotal / previewGoalAmountNum) * 100))
      : Number.isFinite(vPercentage)
      ? vPercentage
      : 0;
  const activeDepositVasija = depositModalVasijaId
    ? vasijasComputed.find((v) => v.id === depositModalVasijaId) || null
    : null;

  return (
    <>
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* ======================================================================
          1. CABECERA EJECUTIVA — APPLE SILICON VALLEY COMMAND BAR
          ====================================================================== */}
      <header className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 pb-4 border-b border-[#DFDEDE]/80 dark:border-white/10">
        <div>
          <div className="flex items-center flex-wrap gap-2.5">
            <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-[#131314] dark:text-white font-title">
              Finanzas
            </h1>
            <span
              role="status"
              aria-live="polite"
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold transition-all duration-300 ${
                error
                  ? 'bg-[#FFC876]/30 text-[#131314] dark:text-[#FFC876] border border-[#FFC876]/50'
                  : liveFlash
                  ? 'bg-[#C1FF38] text-[#131314] scale-[1.03] shadow-xs'
                  : 'bg-[#8DA9C3]/16 text-[#131314] dark:text-[#C5D8EB] border border-[#8DA9C3]/30'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  error
                    ? 'bg-[#FFC876]'
                    : liveFlash
                    ? 'bg-[#131314]'
                    : streamConnected
                    ? 'bg-[#067EFC] animate-pulse'
                    : 'bg-[#8DA9C3]'
                }`}
                aria-hidden="true"
              />
              <span>
                {error
                  ? 'Reconectando...'
                  : liveFlash
                  ? 'Ingresos actualizados'
                  : 'En vivo desde Analytics'}
              </span>
            </span>
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 font-body">
            Diezmo automático del 10%, Vasijas personalizadas y contabilidad inteligente sobre sesiones confirmadas
          </p>
        </div>

        {/* Barra de Controles Unificada Apple */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Selector de Mes Apple Pill + Glassmorphic Popover */}
          <div ref={monthPopoverRef} className="relative">
            <div className="inline-flex items-center p-1 rounded-full bg-white dark:bg-[#181820] border border-[#DFDEDE] dark:border-white/12 shadow-[0_2px_10px_rgba(19,19,20,0.05)]">
              <button
                type="button"
                onClick={() => setActiveMonthIndex((i) => Math.min(monthlyList.length - 1, i + 1))}
                disabled={safeMonthIndex >= monthlyList.length - 1}
                className={`w-7 h-7 rounded-full flex items-center justify-center transition-all text-[#131314] dark:text-white ${
                  safeMonthIndex >= monthlyList.length - 1
                    ? 'opacity-30 cursor-not-allowed'
                    : 'hover:bg-[#F5F5F7] dark:hover:bg-white/10 active:scale-95 cursor-pointer'
                }`}
                title="Mes anterior"
                aria-label="Mes anterior"
              >
                <ChevronLeft className="w-3.5 h-3.5 stroke-[2.2]" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === 'month' ? null : 'month')}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold text-[#131314] dark:text-white hover:bg-[#F5F5F7] dark:hover:bg-white/[0.07] transition-colors cursor-pointer min-w-[138px]"
                aria-expanded={openPopover === 'month'}
                aria-haspopup="listbox"
              >
                <span>{activeMonth.label}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-neutral-400 transition-transform duration-200 ${
                    openPopover === 'month' ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                onClick={() => setActiveMonthIndex((i) => Math.max(0, i - 1))}
                disabled={safeMonthIndex <= 0}
                className={`w-7 h-7 rounded-full flex items-center justify-center transition-all text-[#131314] dark:text-white ${
                  safeMonthIndex <= 0
                    ? 'opacity-30 cursor-not-allowed'
                    : 'hover:bg-[#F5F5F7] dark:hover:bg-white/10 active:scale-95 cursor-pointer'
                }`}
                title="Mes siguiente"
                aria-label="Mes siguiente"
              >
                <ChevronRight className="w-3.5 h-3.5 stroke-[2.2]" aria-hidden="true" />
              </button>
            </div>

            {/* Popover Glassmorphic de los 12 Meses */}
            {openPopover === 'month' && (
              <div
                role="listbox"
                aria-label="Seleccionar mes contable"
                className="absolute left-0 lg:right-0 lg:left-auto top-full mt-2 z-50 w-72 rounded-[24px] p-2 bg-white/95 dark:bg-[#1A1A22]/95 backdrop-blur-2xl border border-[#DFDEDE] dark:border-white/15 shadow-[0_24px_60px_rgba(19,19,20,0.16)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.7)] animate-in fade-in-0 zoom-in-95 duration-150"
              >
                <div className="px-3 py-1.5 flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                    Periodo contable (12M)
                  </span>
                  {safeMonthIndex > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveMonthIndex(0);
                        setOpenPopover(null);
                      }}
                      className="text-[10px] font-bold text-[#067EFC] hover:underline cursor-pointer"
                    >
                      Ir al actual
                    </button>
                  )}
                </div>
                <div className="max-h-64 overflow-y-auto space-y-0.5 pr-0.5">
                  {monthlyList.map((m, idx) => {
                    const selected = idx === safeMonthIndex;
                    return (
                      <button
                        key={m.monthKey}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => {
                          setActiveMonthIndex(idx);
                          setOpenPopover(null);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-2xl text-xs transition-all cursor-pointer ${
                          selected
                            ? 'bg-[#131314] text-white dark:bg-[#FFFFFF] dark:text-[#131314] font-semibold'
                            : 'text-[#131314] dark:text-neutral-200 hover:bg-[#F5F5F7] dark:hover:bg-white/[0.07]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="truncate">{m.label}</span>
                          {idx === 0 && (
                            <span
                              className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold ${
                                selected
                                  ? 'bg-[#C1FF38] text-[#131314]'
                                  : 'bg-[#8DA9C3]/20 text-[#131314] dark:text-[#BFD5EA]'
                              }`}
                            >
                              Actual
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`text-[11px] tabular-nums ${
                              selected ? 'opacity-90' : 'text-neutral-500 dark:text-neutral-400'
                            }`}
                          >
                            {formatCOP(m.revenue)}
                          </span>
                          {selected && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Botones secundarios táctiles unificados */}
          <div ref={exportPopoverRef} className="relative">
            <div className="inline-flex items-center p-1 rounded-full bg-white dark:bg-[#181820] border border-[#DFDEDE] dark:border-white/12 shadow-[0_2px_10px_rgba(19,19,20,0.04)] gap-0.5">
              <button
                type="button"
                onClick={() => fetchAnalytics(true)}
                disabled={refreshing}
                className="w-7 h-7 rounded-full flex items-center justify-center text-[#131314] dark:text-neutral-200 hover:bg-[#F5F5F7] dark:hover:bg-white/10 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                title="Sincronizar ingresos ahora"
                aria-label="Sincronizar ingresos"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#067EFC]' : ''}`}
                  aria-hidden="true"
                />
              </button>
              <span className="w-px h-4 bg-[#DFDEDE] dark:bg-white/10" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === 'export' ? null : 'export')}
                disabled={exportingExcel}
                aria-expanded={openPopover === 'export'}
                aria-haspopup="menu"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold text-[#131314] dark:text-neutral-200 hover:bg-[#F5F5F7] dark:hover:bg-white/10 active:scale-95 transition-all cursor-pointer disabled:opacity-60"
                title="Exportar reporte financiero de Soulmar"
              >
                {exportingExcel ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#067EFC]" aria-hidden="true" />
                ) : (
                  <Download className="w-3.5 h-3.5 text-[#8DA9C3]" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">
                  {exportingExcel ? 'Generando...' : 'Exportar'}
                </span>
                <ChevronDown
                  className={`w-3 h-3 text-neutral-400 transition-transform duration-200 ${
                    openPopover === 'export' ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
            </div>

            {openPopover === 'export' && (
              <div
                role="menu"
                aria-label="Opciones de exportación financiera"
                className="absolute right-0 top-full mt-2 z-50 w-80 rounded-[24px] p-2 bg-white/95 dark:bg-[#1A1A22]/95 backdrop-blur-2xl border border-[#DFDEDE] dark:border-white/15 shadow-[0_24px_60px_rgba(19,19,20,0.18)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.72)] animate-in fade-in-0 zoom-in-95 duration-150 space-y-1.5"
              >
                <div className="px-2.5 pt-1.5 pb-1.5 space-y-2 border-b border-[#DFDEDE]/70 dark:border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                      Mes del informe
                    </span>
                    {safeMonthIndex > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveMonthIndex(0)}
                        className="text-[10px] font-bold text-[#067EFC] hover:underline cursor-pointer"
                      >
                        Mes actual
                      </button>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-1.5 px-1.5 py-1 rounded-full bg-[#F5F5F7] dark:bg-white/[0.06] border border-[#DFDEDE]/80 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() =>
                        setActiveMonthIndex((i) => Math.min(monthlyList.length - 1, i + 1))
                      }
                      disabled={safeMonthIndex >= monthlyList.length - 1}
                      className="w-6 h-6 rounded-full flex items-center justify-center text-[#131314] dark:text-white hover:bg-white dark:hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      title="Mes anterior"
                      aria-label="Cambiar al mes anterior"
                    >
                      <ChevronLeft className="w-3.5 h-3.5 stroke-[2.2]" aria-hidden="true" />
                    </button>
                    <span className="text-xs font-bold text-[#131314] dark:text-white truncate">
                      {activeMonth.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveMonthIndex((i) => Math.max(0, i - 1))}
                      disabled={safeMonthIndex <= 0}
                      className="w-6 h-6 rounded-full flex items-center justify-center text-[#131314] dark:text-white hover:bg-white dark:hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      title="Mes siguiente"
                      aria-label="Cambiar al mes siguiente"
                    >
                      <ChevronRight className="w-3.5 h-3.5 stroke-[2.2]" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Opción 1: Informe Ejecutivo PDF (Apple Keynote Bento) */}
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleExportPDF}
                  className="w-full flex items-start gap-3 p-3 rounded-2xl bg-[#131314] hover:bg-[#232327] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-left transition-all active:scale-[0.98] cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-xl bg-[#C1FF38] text-[#131314] flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                    <Presentation className="w-4 h-4 stroke-[2.2]" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white font-title">
                        Informe Ejecutivo PDF
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#C1FF38] text-[#131314] shrink-0">
                        .PDF
                      </span>
                    </div>
                    <p className="text-[11px] text-white/70 mt-0.5 leading-snug">
                      3 páginas Apple Keynote: crecimiento mes a mes, anillo, P&G, Vasijas y conclusión escrita.
                    </p>
                  </div>
                </button>

                {/* Opción 2: Dashboard Excel / Google Sheets (.xlsx) */}
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleExportExcel}
                  className="w-full flex items-start gap-3 p-3 rounded-2xl bg-[#F5F5F7] hover:bg-[#ECEEF2] dark:bg-white/[0.05] dark:hover:bg-white/[0.1] text-left transition-all active:scale-[0.98] cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-xl bg-[#067EFC] text-white flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                    <FileSpreadsheet className="w-4 h-4 stroke-[2.2]" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#131314] dark:text-white font-title">
                        Excel / Google Sheets
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#067EFC] text-white shrink-0">
                        .XLSX
                      </span>
                    </div>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 leading-snug">
                      3 hojas con fondos blancos, gráfica de crecimiento HD, fórmulas en vivo y conclusión.
                    </p>
                  </div>
                </button>

                {/* Opción 3: CSV plano */}
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleExportCSV}
                  className="w-full flex items-center gap-3 p-2.5 rounded-2xl hover:bg-[#F5F5F7] dark:hover:bg-white/[0.06] text-left transition-colors cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.08] text-neutral-500 dark:text-neutral-300 flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#131314] dark:text-white">
                        Datos planos (CSV)
                      </span>
                      <span className="text-[10px] font-semibold text-neutral-400">.CSV</span>
                    </div>
                    <p className="text-[10.5px] text-neutral-500 dark:text-neutral-400 truncate">
                      Solo texto separado por comas
                    </p>
                  </div>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Banner de reconexión */}
      {error && (
        <div
          role="alert"
          className="card-perla bg-white dark:bg-[#16161B] p-4 border-[#FFC876]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-[#FFC876]/25 flex items-center justify-center text-[#131314] dark:text-[#FFC876] shrink-0">
              <AlertCircle className="w-4 h-4" aria-hidden="true" />
            </div>
            <p className="text-xs font-medium text-[#131314] dark:text-neutral-200">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => fetchAnalytics(true)}
            className="px-4 py-1.5 rounded-full text-xs font-semibold bg-[#131314] text-white dark:bg-[#FFFFFF] dark:text-[#131314] cursor-pointer shrink-0 active:scale-95 transition-all"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* ======================================================================
          2. 4 KPIs EJECUTIVOS — PALETA 100% OFICIAL SOULMAR (3 CARRILES ALINEADOS)
          ====================================================================== */}
      <section
        aria-label="Resumen financiero mensual"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
      >
        {/* KPI 1: Ingresos Confirmados (Azul Eléctrico #067EFC) */}
        <article className="card-perla bg-white dark:bg-[#16161B] p-5 grid grid-rows-[36px_auto_24px] gap-3.5 h-full">
          <div className="h-9 flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-[#067EFC] shrink-0" aria-hidden="true" />
              <h2 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 truncate leading-none">
                Ingresos confirmados
              </h2>
            </div>
            <div className="w-9 h-9 rounded-2xl bg-[#067EFC]/10 border border-[#067EFC]/20 flex items-center justify-center text-[#067EFC] shrink-0">
              <TrendingUp className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>

          <div className="flex items-center">
            <p className="text-[22px] sm:text-[24px] xl:text-[25px] font-bold text-[#131314] dark:text-white font-title tabular-nums tracking-tight leading-none whitespace-nowrap">
              {loading && !analytics ? '—' : formatCOP(grossIncome)}
            </p>
          </div>

          <div className="h-6 flex items-center min-w-0">
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 font-medium truncate leading-none">
              {sessionsCount} {sessionsCount === 1 ? 'sesión' : 'sesiones'} · {formatCOP(sessionPrice)} c/u
            </p>
          </div>
        </article>

        {/* KPI 2: Gastos Operativos (Ámbar #FFC876) */}
        <article className="card-perla bg-white dark:bg-[#16161B] p-5 grid grid-rows-[36px_auto_24px] gap-3.5 h-full">
          <div className="h-9 flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-[#FFC876] shrink-0" aria-hidden="true" />
              <h2 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 truncate leading-none">
                Gastos operativos
              </h2>
            </div>
            <button
              type="button"
              onClick={openCreateExpense}
              className="h-8 inline-flex items-center gap-1 px-3 rounded-full bg-[#FFC876]/30 hover:bg-[#FFC876]/55 text-[#131314] dark:bg-[#FFC876]/20 dark:hover:bg-[#FFC876]/30 dark:text-[#FFC876] text-[11px] font-semibold leading-none transition-all active:scale-95 cursor-pointer shrink-0"
              title="Registrar nuevo gasto"
            >
              <Plus className="w-3 h-3 stroke-[2.5]" aria-hidden="true" />
              <span>Gasto</span>
            </button>
          </div>

          <div className="flex items-center">
            <p className="text-[22px] sm:text-[24px] xl:text-[25px] font-bold text-[#131314] dark:text-white font-title tabular-nums tracking-tight leading-none whitespace-nowrap">
              {formatCOP(totalExpenses)}
            </p>
          </div>

          <div className="h-6 flex items-center min-w-0">
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 font-medium truncate leading-none">
              {monthExpenses.length}{' '}
              {monthExpenses.length === 1 ? 'movimiento' : 'movimientos'}
              {grossIncome > 0 ? ` · ${expenseRatioPct}% de ingresos` : ''}
            </p>
          </div>
        </article>

        {/* KPI 3: Diezmo y Vasijas Apartadas (Lavanda #A78BF7) */}
        <article className="card-perla bg-white dark:bg-[#16161B] p-5 grid grid-rows-[36px_auto_24px] gap-3.5 h-full">
          <div className="h-9 flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-[#A78BF7] shrink-0" aria-hidden="true" />
              <h2 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 truncate leading-none">
                Diezmo y Vasijas
              </h2>
            </div>
            <span className="h-8 inline-flex items-center px-3 rounded-full text-[11px] font-bold bg-[#A78BF7]/20 text-[#131314] dark:text-[#D5C6FF] tabular-nums leading-none shrink-0">
              {totalAllocatedPct}% apartado
            </span>
          </div>

          <div className="flex items-center">
            <p className="text-[22px] sm:text-[24px] xl:text-[25px] font-bold text-[#131314] dark:text-white font-title tabular-nums tracking-tight leading-none whitespace-nowrap">
              {formatCOP(totalVasijasAllocatedCOP)}
            </p>
          </div>

          <div className="h-6 flex items-center justify-between gap-2 min-w-0">
            <button
              type="button"
              onClick={() => toggleFinanceTithePaid(activeMonthKey)}
              className={`h-6 inline-flex items-center gap-1 px-2.5 rounded-full text-[10px] font-bold leading-none transition-all active:scale-95 cursor-pointer shrink-0 ${
                isTithePaid
                  ? 'bg-[#C1FF38] text-[#131314]'
                  : 'bg-[#FFC876]/40 hover:bg-[#FFC876]/70 text-[#131314] dark:bg-[#FFC876]/25 dark:text-[#FFC876]'
              }`}
              title={`Diezmo 10% (${formatCOP(titheAmount)}) · Clic para marcar como entregado o pendiente`}
            >
              {isTithePaid ? (
                <>
                  <CheckCircle2 className="w-3 h-3 stroke-[2.5]" aria-hidden="true" />
                  <span>Diezmo OK</span>
                </>
              ) : (
                <span>Diezmo: {formatCOP(titheAmount)}</span>
              )}
            </button>
            <span className="text-[10px] text-neutral-400 tabular-nums font-medium whitespace-nowrap truncate leading-none">
              Vasijas: {formatCOP(customVasijasTotalCOP)}
            </span>
          </div>
        </article>

        {/* KPI 4: Valor Neto Real Disponible (Ingresos − Gastos − Diezmo y Vasijas) */}
        <article className="card-perla bg-white dark:bg-[#16161B] p-5 grid grid-rows-[36px_auto_24px] gap-3.5 h-full">
          <div className="h-9 flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  finalNetAvailable < 0
                    ? 'bg-[#DC2626] dark:bg-[#FF453A]'
                    : finalNetAvailable > 0
                    ? 'bg-[#16A34A] dark:bg-[#30D158]'
                    : 'bg-neutral-400'
                }`}
                aria-hidden="true"
              />
              <h2 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 truncate leading-none">
                Valor neto real
              </h2>
            </div>
            <div
              className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 border ${
                finalNetAvailable < 0
                  ? 'bg-red-500/12 border-red-500/25 text-[#DC2626] dark:text-[#FF453A]'
                  : finalNetAvailable > 0
                  ? 'bg-emerald-500/12 border-emerald-500/25 text-[#16A34A] dark:text-[#30D158]'
                  : 'bg-[#C1FF38]/35 dark:bg-[#C1FF38]/16 border-[#C1FF38]/70 dark:border-[#C1FF38]/30 text-[#131314] dark:text-[#C1FF38]'
              }`}
            >
              <Wallet className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>

          <div className="flex items-center">
            <p
              className={`text-[22px] sm:text-[24px] xl:text-[25px] font-bold font-title tabular-nums tracking-tight leading-none whitespace-nowrap ${
                finalNetAvailable < 0
                  ? 'text-[#DC2626] dark:text-[#FF453A]'
                  : finalNetAvailable > 0
                  ? 'text-[#16A34A] dark:text-[#30D158]'
                  : 'text-[#131314] dark:text-white'
              }`}
            >
              {finalNetAvailable < 0
                ? `-${formatCOP(Math.abs(finalNetAvailable))}`
                : finalNetAvailable > 0
                ? `+${formatCOP(finalNetAvailable)}`
                : '$0 COP'}
            </p>
          </div>

          <div className="h-6 flex items-center justify-between gap-2 min-w-0">
            <span
              className={`h-6 inline-flex items-center px-2.5 rounded-full text-[10px] font-bold tabular-nums leading-none whitespace-nowrap ${
                finalNetAvailable < 0
                  ? 'bg-red-500/12 text-[#DC2626] dark:bg-[#FF453A]/15 dark:text-[#FF453A]'
                  : finalNetAvailable > 0
                  ? 'bg-emerald-500/12 text-[#16A34A] dark:bg-[#30D158]/15 dark:text-[#30D158]'
                  : 'bg-neutral-200/70 text-neutral-600 dark:bg-white/10 dark:text-neutral-300'
              }`}
            >
              {finalNetAvailable < 0
                ? 'En déficit'
                : finalNetAvailable > 0
                ? `${finalNetMarginPct}% neto libre`
                : 'Equilibrio'}
            </span>
            <span className="text-[10px] text-neutral-400 tabular-nums font-medium whitespace-nowrap truncate leading-none">
              Tras gastos + vasijas
            </span>
          </div>
        </article>
      </section>

      {/* ======================================================================
          3. DISTRIBUCIÓN COMPARATIVA 50/50 — ANILLO FLOTANTE IZQUIERDO + TARJETA DERECHA
          ====================================================================== */}
      <section aria-label="Distribución de Ganancia Neta">
        {(() => {
          const ringSize = 400;
          const center = ringSize / 2;
          const outerR = 180;
          const innerR = 140;
          const cornerRadius = 7.5;

          type RingSlice = {
            id: string;
            name: string;
            pct: number;
            amount: number;
            color: string;
            icon?: FinanceVasijaIcon;
            editable?: (typeof vasijasComputed)[number];
          };

          const allocatedSlices: RingSlice[] = [
            {
              id: 'tithe',
              name: 'Diezmo',
              pct: TITHE_PERCENT,
              amount: titheAmount,
              color: SOULMAR_PALETTE.lavanda,
              icon: 'sparkles',
            },
            ...vasijasComputed.map((v) => ({
              id: v.id,
              name: v.name,
              pct: v.percentage,
              amount: v.monthAmount,
              color: v.color,
              icon: v.icon,
              editable: v,
            })),
          ];

          const allSegmentsCount = allocatedSlices.length + (unallocatedPct > 0 ? 1 : 0);
          const gapDeg = allSegmentsCount > 1 ? 1.8 : 0;

          let currentDeg = 0;
          const ringArcs = allocatedSlices.map((slice) => {
            const sweepDeg = (slice.pct / 100) * 360;
            const startDeg = currentDeg + gapDeg / 2;
            const endDeg = currentDeg + sweepDeg - gapDeg / 2;
            currentDeg += sweepDeg;
            return {
              ...slice,
              startDeg,
              endDeg: Math.max(startDeg + 0.6, endDeg),
            };
          });

          const freeSweepDeg = (unallocatedPct / 100) * 360;
          const freeStartDeg = currentDeg + gapDeg / 2;
          const freeEndDeg = Math.max(freeStartDeg + 0.6, currentDeg + freeSweepDeg - gapDeg / 2);

          return (
            <div className="grid grid-cols-1 lg:grid-cols-2 items-center gap-6 lg:gap-8">
              {/* MITAD IZQUIERDA (50% EXACTO): Sin caja de fondo, círculo 25% más grande flotando limpio */}
              <div className="flex items-center justify-center w-full py-2">
                <div
                  className="relative flex items-center justify-center select-none w-full max-w-[400px] aspect-square"
                  onMouseLeave={() => setHoveredAllocationId(null)}
                >
                  <svg
                    className="w-full h-full overflow-visible"
                    viewBox={`0 0 ${ringSize} ${ringSize}`}
                    role="img"
                    aria-label={`Distribución circular de la ganancia neta: ${totalAllocatedPct}% distribuido y ${unallocatedPct}% libre`}
                  >
                    {/* Segmento de Saldo libre con esquinas suavemente redondeadas */}
                    {unallocatedPct > 0 && freeSweepDeg > 0.5 && (
                      <path
                        d={buildRoundedDonutArcPath(
                          center,
                          center,
                          innerR,
                          hoveredAllocationId === 'free' ? outerR + 5 : outerR,
                          freeStartDeg,
                          freeEndDeg,
                          cornerRadius
                        )}
                        className="fill-[#E4E4E8] dark:fill-white/[0.1] transition-all duration-300 ease-out cursor-pointer"
                        opacity={
                          hoveredAllocationId === 'free'
                            ? 1
                            : hoveredAllocationId !== null
                            ? 0.45
                            : 0.92
                        }
                        onMouseEnter={() => setHoveredAllocationId('free')}
                        onClick={() => openCreateVasija()}
                      />
                    )}

                    {/* Segmentos de colores (Diezmo + Vasijas) con esquinas suavemente redondeadas */}
                    {ringArcs.map((arc) => {
                      const isHovered = hoveredAllocationId === arc.id;
                      const isDimmed = hoveredAllocationId !== null && !isHovered;
                      return (
                        <path
                          key={arc.id}
                          d={buildRoundedDonutArcPath(
                            center,
                            center,
                            innerR,
                            isHovered ? outerR + 5.5 : outerR,
                            arc.startDeg,
                            arc.endDeg,
                            cornerRadius
                          )}
                          fill={arc.color}
                          opacity={isDimmed ? 0.3 : 1}
                          onMouseEnter={() => setHoveredAllocationId(arc.id)}
                          onClick={() => {
                            if (arc.editable) openEditVasija(arc.editable);
                          }}
                          className={`transition-all duration-300 ease-out ${
                            arc.editable ? 'cursor-pointer' : 'cursor-default'
                          }`}
                        />
                      );
                    })}
                  </svg>

                  {/* Centro dinámico del anillo */}
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-12">
                    <span className="text-xs uppercase font-bold tracking-[0.16em] text-neutral-400 dark:text-neutral-500 truncate max-w-[210px]">
                      {hoveredSummary ? hoveredSummary.name : 'Apartado en Vasijas'}
                    </span>
                    <span className="text-5xl sm:text-[54px] font-bold text-[#131314] dark:text-white font-title tabular-nums tracking-tight leading-none mt-2">
                      {hoveredSummary ? `${hoveredSummary.pct}%` : `${totalAllocatedPct}%`}
                    </span>
                    <span className="text-xs sm:text-sm font-medium text-neutral-400 dark:text-neutral-500 tabular-nums mt-2.5">
                      {hoveredSummary
                        ? formatCOP(hoveredSummary.amount)
                        : formatCOP(totalVasijasAllocatedCOP)}
                    </span>
                  </div>
                </div>
              </div>

              {/* MITAD DERECHA (50% EXACTO): Única caja de fondo (.card-perla) con la información */}
              <div className="card-perla bg-white dark:bg-[#16161B] p-6 sm:p-8 w-full flex flex-col justify-center min-w-0">
                {/* Encabezado alineado con los extremos izquierdo y derecho */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#DFDEDE]/70 dark:border-white/10">
                  <div className="min-w-0">
                    <h2 className="text-base sm:text-lg font-bold text-[#131314] dark:text-white font-title tracking-tight">
                      Distribución de Utilidad Operativa
                    </h2>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 tabular-nums">
                      Ingresos ({formatCOP(grossIncome)}) − Gastos ({formatCOP(totalExpenses)}) · {activeMonth.label}
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#F5F5F7] dark:bg-white/[0.06] border border-[#DFDEDE]/60 dark:border-white/10 text-xs tabular-nums shrink-0">
                    <span className="text-neutral-400 font-medium">Base operativa</span>
                    <span className="font-bold text-[#131314] dark:text-white">
                      {formatCOP(netIncome)}
                    </span>
                  </div>
                </div>

                {/* Filas en rejilla compacta 100% alineadas */}
                <div
                  className="pt-3 space-y-1"
                  onMouseLeave={() => setHoveredAllocationId(null)}
                >
                  {allocatedSlices.map((slice) => {
                    const isHovered = hoveredAllocationId === slice.id;
                    const isEditable = Boolean(slice.editable);
                    const lightIcon = isLightHex(slice.color);
                    return (
                      <div
                        key={slice.id}
                        role={isEditable ? 'button' : undefined}
                        tabIndex={isEditable ? 0 : undefined}
                        onMouseEnter={() => setHoveredAllocationId(slice.id)}
                        onClick={() => {
                          if (slice.editable) openEditVasija(slice.editable);
                        }}
                        onKeyDown={(e) => {
                          if (isEditable && (e.key === 'Enter' || e.key === ' ')) {
                            e.preventDefault();
                            if (slice.editable) openEditVasija(slice.editable);
                          }
                        }}
                        className={`grid grid-cols-[minmax(0,1fr)_52px_104px] items-center gap-2 px-3 -mx-3 py-2.5 rounded-2xl transition-all ${
                          isEditable ? 'cursor-pointer' : 'cursor-default'
                        } ${
                          isHovered
                            ? 'bg-[#F5F5F7] dark:bg-white/[0.08]'
                            : 'hover:bg-[#F5F5F7]/70 dark:hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0 shadow-2xs"
                            style={{
                              backgroundColor: slice.color,
                              color: lightIcon ? SOULMAR_PALETTE.grafito : '#FFFFFF',
                            }}
                            aria-hidden="true"
                          >
                            {slice.id === 'tithe' ? (
                              <Sparkles className="w-3.5 h-3.5" />
                            ) : (
                              renderVasijaIcon(slice.icon || 'piggy', 'w-3.5 h-3.5')
                            )}
                          </span>
                          <span className="text-xs sm:text-sm font-semibold text-[#131314] dark:text-white truncate">
                            {slice.name}
                          </span>
                          {slice.id === 'tithe' && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#A78BF7]/16 text-[#131314] dark:text-[#D5C6FF] shrink-0">
                              Automático
                            </span>
                          )}
                        </div>

                        <span className="text-xs sm:text-sm font-bold text-[#131314] dark:text-white tabular-nums text-right">
                          {slice.pct}%
                        </span>

                        <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400 tabular-nums text-right">
                          {formatCOP(slice.amount)}
                        </span>
                      </div>
                    );
                  })}

                  {unallocatedPct > 0 && (
                    <>
                      <div className="my-2 border-t border-[#DFDEDE]/60 dark:border-white/10" />
                      <button
                        type="button"
                        onMouseEnter={() => setHoveredAllocationId('free')}
                        onClick={() => openCreateVasija()}
                        className={`w-[calc(100%+1.5rem)] grid grid-cols-[minmax(0,1fr)_52px_104px] items-center gap-2 px-3 -mx-3 py-2.5 rounded-2xl transition-all cursor-pointer text-left ${
                          hoveredAllocationId === 'free'
                            ? 'bg-[#C9CAA4]/22 dark:bg-[#C9CAA4]/12'
                            : 'hover:bg-[#C9CAA4]/14 dark:hover:bg-[#C9CAA4]/8'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0 bg-[#C9CAA4]/45 dark:bg-[#C9CAA4]/20 text-[#131314] dark:text-[#E5E6C9]"
                            aria-hidden="true"
                          >
                            <Wallet className="w-3.5 h-3.5" />
                          </span>
                          <span className="text-xs sm:text-sm font-semibold text-neutral-600 dark:text-neutral-300 truncate">
                            Valor neto libre (sin asignar)
                          </span>
                        </div>

                        <span className="text-xs sm:text-sm font-bold text-[#131314] dark:text-white tabular-nums text-right">
                          {unallocatedPct}%
                        </span>

                        <span className="text-xs font-bold text-[#16A34A] dark:text-[#30D158] tabular-nums text-right">
                          {formatCOP(unallocatedAmount)}
                        </span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })()}
      </section>

      {/* ======================================================================
          4. VASIJAS DE DISTRIBUCIÓN — ESTILO APPLE WALLET / MERCURY BANK
          ====================================================================== */}
      <section aria-label="Mis Vasijas" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#131314] dark:text-white font-title">
              Vasijas de Distribución
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
              Cada porcentaje se calcula sobre tu base operativa ({formatCOP(netIncome)}) de {activeMonth.label}.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F5F5F7] dark:bg-white/[0.06] border border-[#DFDEDE]/80 dark:border-white/10 text-xs tabular-nums w-fit">
            <span className="text-neutral-500 dark:text-neutral-400">Neto libre</span>
            <strong className="text-[#16A34A] dark:text-[#30D158] font-bold">{unallocatedPct}%</strong>
            <span className="text-neutral-500 dark:text-neutral-400 font-semibold">({formatCOP(unallocatedAmount)})</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {/* VASIJA MAESTRA: DIEZMO (Apple Card Grafito #131314 + Lavanda #A78BF7 + Lima #C1FF38) */}
          <article className="rounded-[28px] bg-[#131314] dark:bg-[#191922] text-white p-6 flex flex-col justify-between gap-5 relative overflow-hidden border border-white/10 shadow-[0_14px_40px_rgba(19,19,20,0.16)] dark:shadow-[0_14px_40px_rgba(0,0,0,0.55)]">
            {/* Halo ambiental sutil Lavanda + Azul Niebla */}
            <div
              className="pointer-events-none absolute -top-20 -right-16 w-56 h-56 rounded-full opacity-25 blur-3xl"
              style={{
                background: `radial-gradient(circle, ${SOULMAR_PALETTE.lavanda} 0%, ${SOULMAR_PALETTE.azulNiebla} 55%, transparent 75%)`,
              }}
              aria-hidden="true"
            />

            <div className="relative flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-white/10 border border-white/15 text-[#A78BF7] flex items-center justify-center shrink-0 backdrop-blur-md">
                  <Sparkles className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-base font-bold text-white font-title truncate">Diezmo</h3>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 text-[9px] font-semibold text-white/80">
                      <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                      Fijo
                    </span>
                  </div>
                  <p className="text-[11px] text-white/60 mt-0.5 truncate">
                    Separación automática mensual
                  </p>
                </div>
              </div>

              <VasijaProgressRing
                percentage={TITHE_PERCENT}
                color={SOULMAR_PALETTE.lavanda}
                trackClass="stroke-white/15"
                textClass="text-white"
              />
            </div>

            <div className="relative space-y-1">
              <span className="text-[11px] text-white/55 block font-medium">
                Apartado en {activeMonth.label}
              </span>
              <p className="text-3xl font-bold text-white font-title tabular-nums tracking-tight">
                {formatCOP(titheAmount)}
              </p>
            </div>

            <div className="relative pt-3.5 border-t border-white/10 flex items-center justify-between gap-2">
              <span className="text-[11px] text-white/60 tabular-nums">
                12 meses:{' '}
                <strong className="text-white font-semibold">{formatCOP(tithe12MTotal)}</strong>
              </span>
              <button
                type="button"
                onClick={() => toggleFinanceTithePaid(activeMonthKey)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-bold transition-all active:scale-95 cursor-pointer ${
                  isTithePaid
                    ? 'bg-[#C1FF38] text-[#131314] shadow-[0_4px_14px_rgba(193,255,56,0.3)]'
                    : 'bg-[#FFC876] hover:bg-[#FFD494] text-[#131314]'
                }`}
              >
                {isTithePaid ? (
                  <>
                    <Check className="w-3.5 h-3.5 stroke-[2.6]" aria-hidden="true" />
                    <span>Entregado</span>
                  </>
                ) : (
                  <span>Marcar entregado</span>
                )}
              </button>
            </div>
          </article>

          {/* VASIJAS PERSONALIZADAS — Superficie Apple Perla + Anillo SVG de Progreso Real + Meta Inteligente */}
          {vasijasComputed.map((v) => {
            const light = isLightHex(v.color);
            const ringColor = v.goalCompleted
              ? '#16A34A'
              : v.color === SOULMAR_PALETTE.perla
              ? SOULMAR_PALETTE.azulNiebla
              : v.color;

            return (
              <article
                key={v.id}
                className="card-perla bg-white dark:bg-[#16161B] rounded-[28px] p-6 flex flex-col justify-between gap-5 relative overflow-hidden group transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_36px_rgba(19,19,20,0.08)] dark:hover:shadow-[0_14px_36px_rgba(0,0,0,0.45)]"
              >
                {/* Halo orgánico ambiental con el color de la vasija */}
                <div
                  className="pointer-events-none absolute -top-20 -right-16 w-48 h-48 rounded-full opacity-[0.16] dark:opacity-[0.14] blur-3xl transition-opacity group-hover:opacity-[0.24]"
                  style={{ backgroundColor: v.color }}
                  aria-hidden="true"
                />

                <div className="relative flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-2xs"
                      style={{
                        backgroundColor: v.color,
                        color: light ? SOULMAR_PALETTE.grafito : '#FFFFFF',
                      }}
                    >
                      {renderVasijaIcon(v.icon, 'w-5 h-5')}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="text-base font-bold text-[#131314] dark:text-white font-title truncate">
                          {v.name}
                        </h3>
                        {v.hasGoal && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#F5F5F7] dark:bg-white/10 text-[10px] font-bold text-neutral-600 dark:text-neutral-300 tabular-nums shrink-0">
                            {v.percentage}%/mes
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate mt-0.5">
                        {v.hasGoal
                          ? `Meta ${formatGoalDuration(v.goalMonths)}${v.description ? ` · ${v.description}` : ''}`
                          : v.description || 'Vasija personalizada'}
                      </p>
                    </div>
                  </div>

                  {/* Círculo de progreso: si tiene meta muestra % real ahorrado (0–100%), si no su % mensual */}
                  <VasijaProgressRing
                    percentage={v.hasGoal ? v.goalProgressPct : v.percentage}
                    color={ringColor}
                    ariaLabel={
                      v.hasGoal
                        ? `${v.goalProgressPct}% de la meta de ${formatCOP(v.goalAmount)} ahorrado`
                        : `${v.percentage}% mensual asignado`
                    }
                  />
                </div>

                {v.hasGoal ? (
                  <div className="relative space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-neutral-400 dark:text-neutral-500 font-medium">
                        {v.goalCompleted ? 'Meta alcanzada' : 'Ahorrado en esta caja'}
                      </span>
                      <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 tabular-nums">
                        Meta: {formatCOP(v.goalAmount)}
                      </span>
                    </div>
                    <p
                      className={`text-3xl font-bold font-title tabular-nums tracking-tight ${
                        v.goalCompleted
                          ? 'text-[#16A34A] dark:text-[#30D158]'
                          : 'text-[#131314] dark:text-white'
                      }`}
                    >
                      {formatCOP(v.savedTotal)}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                      <span>
                        {v.goalCompleted
                          ? '100% completado'
                          : `Faltan ${formatCOP(v.remainingToGoal)}`}
                      </span>
                      <span>
                        {activeMonth.label} ({v.percentage}%):{' '}
                        <strong className="text-[#131314] dark:text-white font-semibold">
                          {formatCOP(v.monthAmount)}
                        </strong>
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="relative space-y-1">
                    <span className="text-[11px] text-neutral-400 dark:text-neutral-500 block font-medium">
                      Asignado en {activeMonth.label}
                    </span>
                    <p className="text-3xl font-bold text-[#131314] dark:text-white font-title tabular-nums tracking-tight">
                      {formatCOP(v.monthAmount)}
                    </p>
                    {v.savedTotal > 0 && (
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                        En caja: <strong className="text-[#131314] dark:text-white">{formatCOP(v.savedTotal)}</strong>
                      </p>
                    )}
                  </div>
                )}

                <div className="relative pt-3.5 border-t border-[#DFDEDE]/60 dark:border-white/10 flex items-center justify-between gap-2 flex-wrap">
                  {v.hasGoal ? (
                    <div className="flex items-center gap-1.5">
                      {!v.hasDepositedThisMonth && v.monthAmount > 0 ? (
                        <button
                          type="button"
                          onClick={() => handleQuickDepositMonth(v)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold bg-[#131314] text-white hover:bg-[#262629] dark:bg-[#FFFFFF] dark:text-[#131314] dark:hover:bg-[#EAEAEA] transition-all active:scale-95 cursor-pointer shadow-xs"
                          title={`Agregar ${formatCOP(v.monthAmount)} (${v.percentage}% de ${activeMonth.label}) a "${v.name}"`}
                        >
                          <ArrowDownToLine className="w-3 h-3 stroke-[2.5]" aria-hidden="true" />
                          <span>Agregar mes</span>
                        </button>
                      ) : v.hasDepositedThisMonth ? (
                        <button
                          type="button"
                          onClick={() => openDepositModal(v)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-bold bg-[#C1FF38] text-[#131314] hover:brightness-95 transition-all active:scale-95 cursor-pointer"
                          title="Ver historial o agregar otro abono"
                        >
                          <Check className="w-3 h-3 stroke-[2.6]" aria-hidden="true" />
                          <span>Mes abonado</span>
                        </button>
                      ) : null}

                      <button
                        type="button"
                        onClick={() => openDepositModal(v)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-semibold text-[#131314] dark:text-neutral-200 bg-[#F5F5F7] hover:bg-[#DFDEDE]/70 dark:bg-white/[0.07] dark:hover:bg-white/[0.14] transition-all active:scale-95 cursor-pointer"
                        title="Registrar abono o ver historial de caja"
                      >
                        <Plus className="w-3 h-3 stroke-[2.5]" aria-hidden="true" />
                        <span>Abono</span>
                      </button>
                    </div>
                  ) : (
                    <span className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                      12 meses:{' '}
                      <strong className="text-[#131314] dark:text-white font-semibold">
                        {formatCOP(v.total12M)}
                      </strong>
                    </span>
                  )}

                  <div className="flex items-center gap-1 ml-auto">
                    <button
                      type="button"
                      onClick={() => openEditVasija(v)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-semibold text-[#131314] dark:text-neutral-200 bg-[#F5F5F7] hover:bg-[#DFDEDE]/70 dark:bg-white/[0.07] dark:hover:bg-white/[0.14] transition-all active:scale-95 cursor-pointer"
                      aria-label={`Editar vasija ${v.name}`}
                    >
                      <Pencil className="w-3 h-3" aria-hidden="true" />
                      <span>Editar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteVasija(v)}
                      className="w-7 h-7 rounded-full flex items-center justify-center text-neutral-400 hover:text-[#131314] dark:hover:text-white hover:bg-[#FFC876]/40 dark:hover:bg-[#FFC876]/20 transition-all active:scale-95 cursor-pointer"
                      title={`Eliminar ${v.name}`}
                      aria-label={`Eliminar vasija ${v.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* ======================================================================
          5. LIBRO DE GASTOS Y CONTABILIDAD — ESPEJO 50/50 ESTILO DISTRIBUCIÓN
          Izquierda: Información + Buscador/Filtros + Movimientos
          Derecha: Anillo circular redondeado (igual a Distribución de Ganancia Neta)
          Abajo: 3 Cards ejecutivas (Ingresos | Pérdidas/Ganancias | Gastos)
          ====================================================================== */}
      <section aria-label="Libro de Gastos y Contabilidad" className="space-y-6">
        {(() => {
          const ringSize = 400;
          const center = ringSize / 2;
          const outerR = 180;
          const innerR = 140;
          const cornerRadius = 7.5;

          const activeExpenseSlices = expenseCategoryBreakdown;
          const gapDeg = activeExpenseSlices.length > 1 ? 1.8 : 0;

          const expenseRingArcs = activeExpenseSlices.reduce<
            Array<(typeof activeExpenseSlices)[number] & { exactPct: number; startDeg: number; endDeg: number; nextDeg: number }>
          >((acc, cat) => {
            const prevDeg = acc.length > 0 ? acc[acc.length - 1].nextDeg : 0;
            const exactPct = totalExpenses > 0 ? (cat.amount / totalExpenses) * 100 : 0;
            const sweepDeg = (exactPct / 100) * 360;
            const startDeg = prevDeg + gapDeg / 2;
            const endDeg = prevDeg + sweepDeg - gapDeg / 2;
            acc.push({
              ...cat,
              exactPct,
              startDeg,
              endDeg: Math.max(startDeg + 0.6, endDeg),
              nextDeg: prevDeg + sweepDeg,
            });
            return acc;
          }, []);

          const hoveredExpenseCat = hoveredExpenseCategoryId
            ? expenseRingArcs.find((c) => c.id === hoveredExpenseCategoryId) || null
            : null;

          const isProfit = finalNetAvailable > 0;
          const isLoss = finalNetAvailable < 0;

          return (
            <>
              {/* BLOQUE 50/50: INFORMACIÓN A LA IZQUIERDA · GRÁFICA DE ANILLO A LA DERECHA */}
              <div className="grid grid-cols-1 lg:grid-cols-2 items-center gap-6 lg:gap-8">
                {/* MITAD IZQUIERDA (50%): Caja única .card-perla con información, filtros y movimientos */}
                <div className="card-perla bg-white dark:bg-[#16161B] p-6 sm:p-7 space-y-5 w-full min-w-0">
                  <div className="flex flex-wrap items-start sm:items-center justify-between gap-3 pb-4 border-b border-[#DFDEDE]/60 dark:border-white/10">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-xl bg-[#8DA9C3]/20 flex items-center justify-center text-[#131314] dark:text-[#8DA9C3] shrink-0">
                          <Receipt className="w-3.5 h-3.5" aria-hidden="true" />
                        </div>
                        <h2 className="text-sm sm:text-base font-bold text-[#131314] dark:text-white font-title truncate">
                          Libro de Gastos y Contabilidad · {activeMonth.label}
                        </h2>
                      </div>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                        Cada egreso actualiza al instante tu utilidad neta, el Diezmo (10%) y todas tus Vasijas.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {pendingRecurringTemplates.length > 0 && (
                        <button
                          type="button"
                          onClick={handleApplyRecurringExpenses}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#C9CAA4]/30 hover:bg-[#C9CAA4]/50 dark:bg-[#C9CAA4]/15 dark:hover:bg-[#C9CAA4]/25 text-[#131314] dark:text-[#E5E6C9] transition-all active:scale-95 cursor-pointer"
                        >
                          <Repeat className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Aplicar fijos ({pendingRecurringTemplates.length})</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={openCreateExpense}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-[#131314] text-white hover:bg-[#262629] dark:bg-[#FFFFFF] dark:text-[#131314] dark:hover:bg-[#EAEAEA] active:scale-95 transition-all cursor-pointer shadow-xs"
                      >
                        <Plus className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                        <span>Registrar gasto</span>
                      </button>
                    </div>
                  </div>

                  {/* Barra de Búsqueda + Popover Categoría + Control Segmentado Apple */}
                  <div
                    ref={expenseFilterRef}
                    className="relative z-20 flex flex-col gap-2.5 p-2.5 rounded-[22px] bg-[#F5F5F7] dark:bg-white/[0.04] border border-[#DFDEDE]/70 dark:border-white/10"
                  >
                    {/* Buscador Apple Pill */}
                    <div className="relative w-full">
                      <Search
                        className="w-3.5 h-3.5 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type="text"
                        value={expenseSearch}
                        onChange={(e) => setExpenseSearch(e.target.value)}
                        placeholder="Buscar movimiento o soporte..."
                        className="w-full pl-9 pr-8 py-1.5 rounded-full bg-white dark:bg-[#181820] border border-[#DFDEDE]/80 dark:border-white/10 text-xs text-[#131314] dark:text-white placeholder:text-neutral-400 outline-none focus:ring-2 focus:ring-[#8DA9C3]/40 font-medium"
                      />
                      {expenseSearch && (
                        <button
                          type="button"
                          onClick={() => setExpenseSearch('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full flex items-center justify-center text-neutral-400 hover:text-[#131314] dark:hover:text-white cursor-pointer"
                          aria-label="Limpiar búsqueda"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {/* Popover Glassmorphic de Categoría */}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() =>
                            setOpenPopover(openPopover === 'expenseCategory' ? null : 'expenseCategory')
                          }
                          className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all active:scale-95 cursor-pointer ${
                            activeCategoryMeta
                              ? 'bg-[#131314] text-white dark:bg-[#FFFFFF] dark:text-[#131314]'
                              : 'bg-[#FFFFFF] dark:bg-[#181820] text-[#131314] dark:text-neutral-200 border border-[#DFDEDE]/80 dark:border-white/10 hover:bg-neutral-50 dark:hover:bg-white/[0.1]'
                          }`}
                        >
                          {activeCategoryMeta ? (
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: activeCategoryMeta.dot }}
                            />
                          ) : (
                            <SlidersHorizontal className="w-3.5 h-3.5 text-[#8DA9C3]" aria-hidden="true" />
                          )}
                          <span>{activeCategoryMeta ? activeCategoryMeta.label : 'Todas las categorías'}</span>
                          <ChevronDown
                            className={`w-3.5 h-3.5 opacity-60 transition-transform duration-200 ${
                              openPopover === 'expenseCategory' ? 'rotate-180' : ''
                            }`}
                            aria-hidden="true"
                          />
                        </button>

                        {openPopover === 'expenseCategory' && (
                          <div className="absolute left-0 top-full mt-2 z-50 w-64 rounded-[22px] p-1.5 bg-white/95 dark:bg-[#1A1A22]/95 backdrop-blur-2xl border border-[#DFDEDE] dark:border-white/15 shadow-[0_24px_60px_rgba(19,19,20,0.16)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.7)] animate-in fade-in-0 zoom-in-95 duration-150">
                            <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                              Categoría contable
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setExpenseCategoryFilter('all');
                                setOpenPopover(null);
                              }}
                              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-colors cursor-pointer ${
                                expenseCategoryFilter === 'all'
                                  ? 'bg-[#F5F5F7] dark:bg-white/10 text-[#131314] dark:text-white font-semibold'
                                  : 'text-neutral-600 dark:text-neutral-300 hover:bg-[#F5F5F7]/70 dark:hover:bg-white/[0.06]'
                              }`}
                            >
                              <span>Todas las categorías</span>
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-black/5 dark:bg-white/10 tabular-nums">
                                  {monthExpenses.length}
                                </span>
                                {expenseCategoryFilter === 'all' && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                              </div>
                            </button>
                            <div className="my-1 border-t border-[#DFDEDE]/60 dark:border-white/10" />
                            {EXPENSE_CATEGORIES.map((cat) => {
                              const count = monthExpenses.filter((e) => e.category === cat.id).length;
                              const selected = expenseCategoryFilter === cat.id;
                              return (
                                <button
                                  key={cat.id}
                                  type="button"
                                  onClick={() => {
                                    setExpenseCategoryFilter(cat.id);
                                    setOpenPopover(null);
                                  }}
                                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-colors cursor-pointer ${
                                    selected
                                      ? 'bg-[#F5F5F7] dark:bg-white/10 text-[#131314] dark:text-white font-semibold'
                                      : 'text-neutral-600 dark:text-neutral-300 hover:bg-[#F5F5F7]/70 dark:hover:bg-white/[0.06]'
                                  }`}
                                >
                                  <span className="inline-flex items-center gap-2.5 truncate">
                                    <span
                                      className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-black/10"
                                      style={{ backgroundColor: cat.dot }}
                                    />
                                    <span className="truncate">{cat.label}</span>
                                  </span>
                                  <div className="flex items-center gap-2 shrink-0">
                                    <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-black/5 dark:bg-white/10 tabular-nums">
                                      {count}
                                    </span>
                                    {selected && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Control Segmentado Apple: Todos | Fijos | Puntuales | Canceladas */}
                      <div
                        role="tablist"
                        aria-label="Tipo de gasto"
                        className="inline-flex items-center p-0.5 rounded-full bg-white dark:bg-[#181820] border border-[#DFDEDE]/80 dark:border-white/10"
                      >
                        {(
                          [
                            { id: 'all', label: 'Todos' },
                            { id: 'recurring', label: 'Fijos' },
                            { id: 'oneoff', label: 'Puntuales' },
                            ...(cancelledMonthExpensesCount > 0 || expenseTypeFilter === 'cancelled'
                              ? [{ id: 'cancelled', label: 'Canceladas' } as const]
                              : []),
                          ] as const
                        ).map((tab) => {
                          const active = expenseTypeFilter === tab.id;
                          const isCancelledTab = tab.id === 'cancelled';
                          return (
                            <button
                              key={tab.id}
                              type="button"
                              role="tab"
                              aria-selected={active}
                              onClick={() => setExpenseTypeFilter(tab.id)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                                active
                                  ? isCancelledTab
                                    ? 'bg-rose-600 text-white shadow-2xs'
                                    : 'bg-[#131314] text-white dark:bg-[#FFFFFF] dark:text-[#131314] shadow-2xs'
                                  : isCancelledTab
                                  ? 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10'
                                  : 'text-neutral-500 hover:text-[#131314] dark:text-neutral-400 dark:hover:text-white'
                              }`}
                            >
                              {isCancelledTab && !active && (
                                <span className="w-1.5 h-1.5 rounded-full bg-rose-500" aria-hidden="true" />
                              )}
                              <span>{tab.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Lista de Movimientos (hover sincronizado con el anillo de la derecha) */}
                  {filteredMonthExpenses.length === 0 ? (
                    <div className="py-10 text-center space-y-2.5">
                      <div className="w-12 h-12 rounded-2xl bg-[#C9CAA4]/25 dark:bg-[#C9CAA4]/12 flex items-center justify-center mx-auto text-[#131314] dark:text-[#C9CAA4]">
                        <Receipt className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <p className="text-sm font-bold text-[#131314] dark:text-white font-title">
                        {monthExpenses.length === 0
                          ? `Sin gastos registrados en ${activeMonth.label}`
                          : expenseTypeFilter === 'all' &&
                            !expenseSearch.trim() &&
                            expenseCategoryFilter === 'all' &&
                            cancelledMonthExpensesCount > 0
                          ? `Sin gastos activos en ${activeMonth.label}`
                          : 'Ningún gasto coincide con el filtro'}
                      </p>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-md mx-auto">
                        {monthExpenses.length === 0
                          ? 'Mientras no haya egresos, el 100% de tus ingresos confirmados entra como ganancia neta para el Diezmo y tus Vasijas.'
                          : expenseTypeFilter === 'all' &&
                            !expenseSearch.trim() &&
                            expenseCategoryFilter === 'all' &&
                            cancelledMonthExpensesCount > 0
                          ? `Tienes ${cancelledMonthExpensesCount} ${
                              cancelledMonthExpensesCount === 1
                                ? 'membresía cancelada'
                                : 'membresías canceladas'
                            } en la pestaña Canceladas.`
                          : 'Prueba limpiando la búsqueda o cambiando la categoría seleccionada.'}
                      </p>
                      {expenseTypeFilter === 'all' &&
                        !expenseSearch.trim() &&
                        expenseCategoryFilter === 'all' &&
                        cancelledMonthExpensesCount > 0 && (
                          <button
                            type="button"
                            onClick={() => setExpenseTypeFilter('cancelled')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-200/80 dark:border-rose-500/30 hover:bg-rose-100 dark:hover:bg-rose-500/25 transition-all cursor-pointer active:scale-95"
                          >
                            <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Ver canceladas ({cancelledMonthExpensesCount})</span>
                          </button>
                        )}
                    </div>
                  ) : (
                    <div
                      className="divide-y divide-[#DFDEDE]/60 dark:divide-white/10 max-h-[380px] overflow-y-auto overflow-x-hidden pr-1"
                      onMouseLeave={() => setHoveredExpenseCategoryId(null)}
                    >
                      {filteredMonthExpenses.map((exp) => {
                        const catMeta =
                          EXPENSE_CATEGORIES.find((c) => c.id === exp.category) || EXPENSE_CATEGORIES[5];
                        const payer = profiles.find((p) => p.id === (exp.paidBy || exp.createdBy));
                        const isCatHighlighted = hoveredExpenseCategoryId === exp.category;
                        const isCancelled = Boolean(exp.membershipCancelled);
                        return (
                          <div
                            key={exp.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => setDetailExpenseId(exp.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setDetailExpenseId(exp.id);
                              }
                            }}
                            onMouseEnter={() => setHoveredExpenseCategoryId(exp.category)}
                            title="Ver detalle del gasto"
                            className={`py-3 flex items-center justify-between gap-3 px-3 rounded-2xl transition-colors cursor-pointer ${
                              isCancelled
                                ? 'bg-rose-50/70 hover:bg-rose-50 dark:bg-rose-500/[0.08] dark:hover:bg-rose-500/[0.12] border border-rose-200/75 dark:border-rose-500/25 my-1'
                                : isCatHighlighted
                                ? 'bg-[#F5F5F7] dark:bg-white/[0.06]'
                                : 'hover:bg-[#F5F5F7]/70 dark:hover:bg-white/[0.04]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {exp.appLogoUrl ? (
                                <img
                                  src={exp.appLogoUrl}
                                  alt={exp.title}
                                  className={`w-7 h-7 rounded-[9px] object-cover shrink-0 bg-white border shadow-2xs ${
                                    isCancelled
                                      ? 'border-rose-300 dark:border-rose-500/40 ring-2 ring-rose-500/20 grayscale-[35%] opacity-85'
                                      : 'border-black/[0.08] dark:border-white/15'
                                  }`}
                                />
                              ) : (
                                <span
                                  className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                    isCancelled
                                      ? 'bg-rose-500 ring-2 ring-rose-500/25'
                                      : 'ring-1 ring-black/10'
                                  }`}
                                  style={isCancelled ? undefined : { backgroundColor: catMeta.dot }}
                                  aria-hidden="true"
                                />
                              )}
                              <span
                                className={`text-xs sm:text-sm font-semibold truncate ${
                                  isCancelled
                                    ? 'text-rose-900 dark:text-rose-200 line-through decoration-rose-400/80'
                                    : 'text-[#131314] dark:text-white'
                                }`}
                              >
                                {exp.title}
                              </span>
                              {payer && (
                                <img
                                  src={payer.avatarUrl}
                                  alt={payer.name}
                                  title={`Responsable del pago: ${payer.name}`}
                                  className={`w-5 h-5 rounded-full border border-black/10 dark:border-white/15 shrink-0 bg-white ${
                                    payer.id === 'rich-moshe' ? 'object-contain p-0.5' : 'object-cover'
                                  }`}
                                />
                              )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className={`text-xs sm:text-sm font-bold font-title tabular-nums ${
                                  isCancelled
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'text-[#131314] dark:text-white'
                                }`}
                              >
                                -{formatCOP(exp.amount)}
                              </span>
                              <div className="flex items-center gap-0.5">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleToggleMembershipCancelled(exp);
                                  }}
                                  className={`w-7 h-7 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                                    isCancelled
                                      ? 'text-rose-600 dark:text-rose-400 bg-rose-500/12 hover:bg-rose-500/20'
                                      : 'text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15'
                                  }`}
                                  title={
                                    isCancelled
                                      ? 'Membresía cancelada · Clic para reactivar'
                                      : 'Marcar como membresía cancelada'
                                  }
                                  aria-label={
                                    isCancelled
                                      ? `Reactivar membresía ${exp.title}`
                                      : `Marcar ${exp.title} como membresía cancelada`
                                  }
                                >
                                  <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openEditExpense(exp);
                                  }}
                                  className="w-7 h-7 rounded-full flex items-center justify-center text-neutral-400 hover:text-[#131314] dark:hover:text-white hover:bg-[#F5F5F7] dark:hover:bg-white/10 transition-all cursor-pointer"
                                  aria-label={`Editar gasto ${exp.title}`}
                                >
                                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeleteExpense(exp);
                                  }}
                                  className="w-7 h-7 rounded-full flex items-center justify-center text-neutral-400 hover:text-[#131314] dark:hover:text-white hover:bg-[#FFC876]/40 dark:hover:bg-[#FFC876]/20 transition-all cursor-pointer"
                                  aria-label={`Eliminar gasto ${exp.title}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* MITAD DERECHA (50%): Gráfica de Anillo Libre sin caja (idéntica a Distribución de Ganancia Neta) */}
                <div className="flex flex-col items-center justify-center w-full py-2 gap-4">
                  <div
                    className="relative flex items-center justify-center select-none w-full max-w-[400px] aspect-square"
                    onMouseLeave={() => setHoveredExpenseCategoryId(null)}
                  >
                    <svg
                      className="w-full h-full overflow-visible"
                      viewBox={`0 0 ${ringSize} ${ringSize}`}
                      role="img"
                      aria-label={`Distribución circular de gastos del mes: ${formatCOP(totalExpenses)} en ${expenseRingArcs.length} categorías`}
                    >
                      {expenseRingArcs.length === 0 ? (
                        <circle
                          cx={center}
                          cy={center}
                          r={(outerR + innerR) / 2}
                          fill="none"
                          strokeWidth={outerR - innerR}
                          className="stroke-[#E4E4E8] dark:stroke-white/[0.1]"
                        />
                      ) : expenseRingArcs.length === 1 ? (
                        <circle
                          cx={center}
                          cy={center}
                          r={(outerR + innerR) / 2}
                          fill="none"
                          stroke={expenseRingArcs[0].dot}
                          strokeWidth={
                            hoveredExpenseCategoryId === expenseRingArcs[0].id
                              ? outerR - innerR + 5.5
                              : outerR - innerR
                          }
                          className="transition-all duration-300 ease-out cursor-pointer"
                          onMouseEnter={() => setHoveredExpenseCategoryId(expenseRingArcs[0].id)}
                          onClick={() =>
                            setExpenseCategoryFilter(
                              expenseCategoryFilter === expenseRingArcs[0].id ? 'all' : expenseRingArcs[0].id
                            )
                          }
                        />
                      ) : (
                        expenseRingArcs.map((arc) => {
                          const isHovered = hoveredExpenseCategoryId === arc.id;
                          const isFiltered = expenseCategoryFilter === arc.id;
                          const isDimmed =
                            (hoveredExpenseCategoryId !== null && !isHovered) ||
                            (hoveredExpenseCategoryId === null &&
                              expenseCategoryFilter !== 'all' &&
                              !isFiltered);
                          return (
                            <path
                              key={arc.id}
                              d={buildRoundedDonutArcPath(
                                center,
                                center,
                                innerR,
                                isHovered || isFiltered ? outerR + 5.5 : outerR,
                                arc.startDeg,
                                arc.endDeg,
                                cornerRadius
                              )}
                              fill={arc.dot}
                              opacity={isDimmed ? 0.3 : 1}
                              onMouseEnter={() => setHoveredExpenseCategoryId(arc.id)}
                              onClick={() =>
                                setExpenseCategoryFilter(
                                  expenseCategoryFilter === arc.id ? 'all' : arc.id
                                )
                              }
                              className="transition-all duration-300 ease-out cursor-pointer"
                            />
                          );
                        })
                      )}
                    </svg>

                    {/* Centro dinámico del anillo */}
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-12">
                      <span className="text-xs uppercase font-bold tracking-[0.16em] text-neutral-400 dark:text-neutral-500 truncate max-w-[220px]">
                        {hoveredExpenseCat
                          ? hoveredExpenseCat.label
                          : totalExpenses > 0
                          ? 'Gastos del mes'
                          : 'Sin gastos'}
                      </span>
                      <span className="text-5xl sm:text-[54px] font-bold text-[#131314] dark:text-white font-title tabular-nums tracking-tight leading-none mt-2">
                        {hoveredExpenseCat
                          ? `${hoveredExpenseCat.pct}%`
                          : totalExpenses > 0
                          ? `${grossIncome > 0 ? expenseRatioPct : 100}%`
                          : '0%'}
                      </span>
                      <span className="text-xs sm:text-sm font-medium text-neutral-400 dark:text-neutral-500 tabular-nums mt-2.5">
                        {hoveredExpenseCat
                          ? formatCOP(hoveredExpenseCat.amount)
                          : totalExpenses > 0
                          ? `-${formatCOP(totalExpenses)}`
                          : '$0 COP'}
                      </span>
                    </div>
                  </div>

                  {/* Leyenda compacta interactiva debajo del anillo */}
                  {expenseRingArcs.length > 0 && (
                    <div
                      className="flex flex-wrap items-center justify-center gap-2 max-w-[420px]"
                      onMouseLeave={() => setHoveredExpenseCategoryId(null)}
                    >
                      {expenseRingArcs.map((cat) => {
                        const isSelected = expenseCategoryFilter === cat.id;
                        const isHovered = hoveredExpenseCategoryId === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onMouseEnter={() => setHoveredExpenseCategoryId(cat.id)}
                            onClick={() =>
                              setExpenseCategoryFilter(isSelected ? 'all' : cat.id)
                            }
                            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[11px] font-semibold transition-all cursor-pointer border ${
                              isSelected || isHovered
                                ? 'bg-[#131314] text-white border-[#131314] dark:bg-white dark:text-[#131314] dark:border-white shadow-xs'
                                : 'bg-white/80 dark:bg-white/[0.05] text-[#131314] dark:text-neutral-200 border-[#DFDEDE]/80 dark:border-white/10 hover:bg-[#F5F5F7] dark:hover:bg-white/[0.09]'
                            }`}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: cat.dot }}
                              aria-hidden="true"
                            />
                            <span className="truncate max-w-[140px]">{cat.label}</span>
                            <span className="opacity-75 tabular-nums">{cat.pct}%</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* ==================================================================
                  CARDS INFERIORES DE BALANCE: INGRESOS (IZQ) · PÉRDIDAS/GANANCIAS (CENTRO) · GASTOS (DER)
                  ================================================================== */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* 1. IZQUIERDA: INGRESOS */}
                <div className="card-perla bg-white dark:bg-[#16161B] p-5 sm:p-6 flex flex-col justify-between gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-[#067EFC]" aria-hidden="true" />
                      Ingresos
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#067EFC]/12 text-[#067EFC] dark:bg-[#067EFC]/20 dark:text-[#7BB8FF] tabular-nums">
                      {sessionsCount} {sessionsCount === 1 ? 'sesión' : 'sesiones'}
                    </span>
                  </div>
                  <div className="text-2xl sm:text-[28px] font-bold text-[#131314] dark:text-white font-title tabular-nums tracking-tight leading-none">
                    {formatCOP(grossIncome)}
                  </div>
                  <p className="text-[11px] text-neutral-400 dark:text-neutral-500">
                    Ingresos confirmados · {activeMonth.label}
                  </p>
                </div>

                {/* 2. CENTRO: ESTADO FINANCIERO (GANANCIAS EN VERDE / PÉRDIDAS EN ROJO) */}
                <div
                  className={`card-perla bg-white dark:bg-[#16161B] p-5 sm:p-6 flex flex-col justify-between gap-3 border transition-colors ${
                    isLoss
                      ? 'border-red-500/25 dark:border-[#FF453A]/30'
                      : isProfit
                      ? 'border-emerald-500/25 dark:border-[#30D158]/30'
                      : 'border-[#DFDEDE]/70 dark:border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          isLoss
                            ? 'bg-[#DC2626] dark:bg-[#FF453A]'
                            : isProfit
                            ? 'bg-[#16A34A] dark:bg-[#30D158]'
                            : 'bg-neutral-400'
                        }`}
                        aria-hidden="true"
                      />
                      {isLoss ? 'Pérdidas' : isProfit ? 'Ganancias' : 'Balance neto'}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        isLoss
                          ? 'bg-red-500/12 text-[#DC2626] dark:bg-[#FF453A]/15 dark:text-[#FF453A]'
                          : isProfit
                          ? 'bg-emerald-500/12 text-[#16A34A] dark:bg-[#30D158]/15 dark:text-[#30D158]'
                          : 'bg-neutral-200/70 text-neutral-600 dark:bg-white/10 dark:text-neutral-300'
                      }`}
                    >
                      {isLoss ? 'En déficit' : isProfit ? 'En ganancia' : 'Equilibrio'}
                    </span>
                  </div>
                  <div
                    className={`text-2xl sm:text-[28px] font-bold font-title tabular-nums tracking-tight leading-none ${
                      isLoss
                        ? 'text-[#DC2626] dark:text-[#FF453A]'
                        : isProfit
                        ? 'text-[#16A34A] dark:text-[#30D158]'
                        : 'text-[#131314] dark:text-white'
                    }`}
                  >
                    {isLoss
                      ? `-${formatCOP(Math.abs(finalNetAvailable))}`
                      : isProfit
                      ? `+${formatCOP(finalNetAvailable)}`
                      : '$0 COP'}
                  </div>
                  <p className="text-[11px] text-neutral-400 dark:text-neutral-500 tabular-nums">
                    {isLoss
                      ? `Los gastos superan los ingresos (${finalNetMarginPct}%)`
                      : isProfit
                      ? `Neto real tras gastos y vasijas (${finalNetMarginPct}%)`
                      : 'Ingresos, gastos y vasijas en equilibrio exacto'}
                  </p>
                </div>

                {/* 3. DERECHA: GASTOS + VASIJAS (TOTAL SALIDAS Y APARTADOS) */}
                <div className="card-perla bg-white dark:bg-[#16161B] p-5 sm:p-6 flex flex-col justify-between gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-[#FFC876]" aria-hidden="true" />
                      Gastos + Vasijas
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#FFC876]/22 text-[#131314] dark:bg-[#FFC876]/15 dark:text-[#FFC876] tabular-nums">
                      {grossIncome > 0 ? `${totalOutflowsRatioPct}% de ingresos` : `${monthExpenses.length} mov.`}
                    </span>
                  </div>
                  <div className="text-2xl sm:text-[28px] font-bold text-[#131314] dark:text-white font-title tabular-nums tracking-tight leading-none">
                    {totalOutflowsAndVasijas > 0 ? `-${formatCOP(totalOutflowsAndVasijas)}` : '$0 COP'}
                  </div>
                  <p className="text-[11px] text-neutral-400 dark:text-neutral-500 tabular-nums">
                    Gastos {formatCOP(totalExpenses)} · Vasijas {formatCOP(totalVasijasAllocatedCOP)}
                  </p>
                </div>
              </div>
            </>
          );
        })()}
      </section>
    </div>

      {/* ======================================================================
          MODAL 1: CREAR / EDITAR VASIJA (Apple Sheet + Vista Previa en Vivo)
          ====================================================================== */}
      {isVasijaModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="vasija-modal-title"
          className="fixed inset-0 m-0 z-[80] flex items-center justify-center p-4 bg-[#131314]/55 dark:bg-black/75 backdrop-blur-md animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsVasijaModalOpen(false);
          }}
        >
          <div className="w-full max-w-lg bg-white/95 dark:bg-[#1C1C22]/95 backdrop-blur-2xl rounded-[30px] border border-[#DFDEDE] dark:border-white/15 shadow-[0_32px_80px_rgba(19,19,20,0.28)] overflow-hidden max-h-[92vh] flex flex-col animate-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="px-6 py-4 border-b border-[#DFDEDE]/60 dark:border-white/10 flex items-center justify-between">
              <div>
                <h3
                  id="vasija-modal-title"
                  className="text-base font-bold text-[#131314] dark:text-white font-title"
                >
                  {editingVasija ? 'Editar Vasija' : 'Nueva Vasija'}
                </h3>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Disponible para asignar: {maxAvailableForModal}% de la ganancia neta
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsVasijaModalOpen(false)}
                className="w-8 h-8 rounded-full bg-[#F5F5F7] dark:bg-white/10 flex items-center justify-center text-neutral-500 hover:text-[#131314] dark:hover:text-white transition-colors cursor-pointer"
                aria-label="Cerrar modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveVasija} className="p-6 space-y-5 overflow-y-auto">
              {/* Vista previa en vivo de la tarjeta real */}
              <div className="rounded-[24px] p-4 bg-[#F5F5F7] dark:bg-[#14141A] border border-[#DFDEDE]/80 dark:border-white/10 flex items-center justify-between gap-3 relative overflow-hidden">
                <div
                  className="pointer-events-none absolute -top-12 -right-10 w-36 h-36 rounded-full opacity-25 blur-2xl"
                  style={{ backgroundColor: vColor }}
                  aria-hidden="true"
                />
                <div className="relative flex items-center gap-3 min-w-0">
                  <div
                    className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-xs transition-colors"
                    style={{
                      backgroundColor: vColor,
                      color: previewIsLight ? SOULMAR_PALETTE.grafito : '#FFFFFF',
                    }}
                  >
                    {renderVasijaIcon(vIcon, 'w-5 h-5')}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#131314] dark:text-white font-title truncate">
                      {vName.trim() || 'Nombre de tu Vasija'}
                    </div>
                    <div className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                      {vGoalEnabled && previewGoalAmountNum > 0 ? (
                        <>
                          Meta:{' '}
                          <strong className="text-[#131314] dark:text-white">
                            {formatCOP(previewGoalAmountNum)}
                          </strong>{' '}
                          en {formatGoalDuration(previewGoalMonthsSafe)}
                        </>
                      ) : (
                        <>
                          {activeMonth.label}:{' '}
                          <strong className="text-[#131314] dark:text-white">
                            {formatCOP(previewAmountCOP)}
                          </strong>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <VasijaProgressRing
                  percentage={previewRingPct}
                  color={vColor === SOULMAR_PALETTE.perla ? SOULMAR_PALETTE.azulNiebla : vColor}
                  size={48}
                />
              </div>

              {/* Plantillas rápidas (solo al crear) */}
              {!editingVasija && (
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                    Plantillas rápidas
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {VASIJA_PRESETS.map((preset) => (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() => {
                          setVName(preset.name);
                          setVPercentage(
                            Math.max(1, Math.min(preset.percentage, maxAvailableForModal || 5))
                          );
                          setVColor(preset.color);
                          setVIcon(preset.icon);
                          setVDescription(preset.description);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-[#F5F5F7] hover:bg-[#131314] hover:text-white dark:bg-white/[0.08] dark:hover:bg-white/[0.18] text-[#131314] dark:text-neutral-100 dark:hover:text-white border border-transparent dark:border-white/10 dark:hover:border-white/25 transition-all cursor-pointer"
                      >
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: preset.color }}
                        />
                        {preset.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Nombre y Propósito */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="vasija-name"
                    className="text-xs font-semibold text-[#131314] dark:text-neutral-200 block mb-1.5"
                  >
                    Nombre
                  </label>
                  <input
                    id="vasija-name"
                    type="text"
                    required
                    value={vName}
                    onChange={(e) => setVName(e.target.value)}
                    placeholder="Ej: Ahorro, Impuestos..."
                    className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] dark:bg-[#14141A] border border-[#DFDEDE] dark:border-white/12 text-xs font-semibold text-[#131314] dark:text-white outline-none focus:ring-2 focus:ring-[#8DA9C3]/50"
                  />
                </div>
                <div>
                  <label
                    htmlFor="vasija-desc"
                    className="text-xs font-semibold text-[#131314] dark:text-neutral-200 block mb-1.5"
                  >
                    Propósito (opcional)
                  </label>
                  <input
                    id="vasija-desc"
                    type="text"
                    value={vDescription}
                    onChange={(e) => setVDescription(e.target.value)}
                    placeholder="Ej: Fondo de tranquilidad"
                    className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] dark:bg-[#14141A] border border-[#DFDEDE] dark:border-white/12 text-xs text-[#131314] dark:text-white outline-none focus:ring-2 focus:ring-[#8DA9C3]/50"
                  />
                </div>
              </div>

              {/* Porcentaje táctil Apple (Píldoras rápidas + Stepper −/+ + Barra visual) */}
              <div className="p-4 rounded-[22px] bg-[#F5F5F7] dark:bg-white/[0.04] border border-[#DFDEDE]/70 dark:border-white/10 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <label
                    htmlFor="vasija-pct"
                    className="text-xs font-semibold text-[#131314] dark:text-neutral-200"
                  >
                    Porcentaje mensual
                  </label>

                  {/* Stepper táctil − [ 15% ] + */}
                  <div className="inline-flex items-center p-0.5 rounded-full bg-white dark:bg-[#16161B] border border-[#DFDEDE] dark:border-white/15">
                    <button
                      type="button"
                      onClick={() => adjustModalPercent((vPercentage || 0) - 5)}
                      className="w-7 h-7 rounded-full flex items-center justify-center text-[#131314] dark:text-white hover:bg-[#F5F5F7] dark:hover:bg-white/10 active:scale-95 cursor-pointer"
                      aria-label="Disminuir 5%"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <div className="flex items-center px-1">
                      <input
                        id="vasija-pct"
                        type="number"
                        min={0.5}
                        max={Math.max(0.5, maxAvailableForModal)}
                        step={0.5}
                        value={vPercentage}
                        onChange={(e) => setVPercentage(Number(e.target.value))}
                        className="w-12 text-center text-sm font-bold tabular-nums bg-transparent text-[#131314] dark:text-white outline-none"
                      />
                      <span className="text-xs font-bold text-neutral-400 pr-1">%</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => adjustModalPercent((vPercentage || 0) + 5)}
                      className="w-7 h-7 rounded-full flex items-center justify-center text-[#131314] dark:text-white hover:bg-[#F5F5F7] dark:hover:bg-white/10 active:scale-95 cursor-pointer"
                      aria-label="Aumentar 5%"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Píldoras rápidas de porcentaje */}
                <div className="flex flex-wrap gap-1.5">
                  {[5, 10, 15, 20, 25, 30].map((pct) => {
                    const disabled = pct > maxAvailableForModal;
                    const active = vPercentage === pct;
                    return (
                      <button
                        key={pct}
                        type="button"
                        disabled={disabled}
                        onClick={() => setVPercentage(pct)}
                        className={`px-3 py-1 rounded-full text-[11px] font-bold tabular-nums transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                          active
                            ? 'bg-[#131314] text-white dark:bg-[#FFFFFF] dark:text-[#131314]'
                            : 'bg-white dark:bg-white/[0.08] text-[#131314] dark:text-neutral-200 border border-[#DFDEDE]/80 dark:border-white/10 hover:bg-[#DFDEDE]/40'
                        }`}
                      >
                        {pct}%
                      </button>
                    );
                  })}
                  {maxAvailableForModal > 0 && (
                    <button
                      type="button"
                      onClick={() => setVPercentage(maxAvailableForModal)}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold tabular-nums transition-all cursor-pointer ${
                        vPercentage === maxAvailableForModal
                          ? 'bg-[#C1FF38] text-[#131314]'
                          : 'bg-[#8DA9C3]/20 text-[#131314] dark:text-[#C5D8EB] hover:bg-[#8DA9C3]/35'
                      }`}
                    >
                      Todo ({maxAvailableForModal}%)
                    </button>
                  )}
                </div>

                {/* Barra visual proporcional */}
                <div className="h-2 w-full rounded-full bg-[#DFDEDE]/80 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, ((vPercentage || 0) / Math.max(1, maxAvailableForModal)) * 100)}%`,
                      backgroundColor:
                        vColor === SOULMAR_PALETTE.perla ? SOULMAR_PALETTE.azulNiebla : vColor,
                    }}
                  />
                </div>
              </div>

              {/* Meta Inteligente de Ahorro y Plazo (Estilo Apple Wallet) */}
              <div className="p-4 rounded-[22px] bg-[#F5F5F7] dark:bg-white/[0.04] border border-[#DFDEDE]/70 dark:border-white/10 space-y-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 rounded-xl bg-[#8DA9C3]/20 flex items-center justify-center text-[#131314] dark:text-[#8DA9C3] shrink-0">
                      <Target className="w-3.5 h-3.5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-semibold text-[#131314] dark:text-neutral-100 block">
                        Programar meta de ahorro
                      </span>
                      <span className="text-[10px] text-neutral-500 dark:text-neutral-400 block truncate">
                        El círculo de la card mostrará tu % real hacia el 100%
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={vGoalEnabled}
                    onClick={() => setVGoalEnabled((prev) => !prev)}
                    className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 cursor-pointer ${
                      vGoalEnabled ? 'bg-[#16A34A] dark:bg-[#30D158]' : 'bg-[#D1D1D6] dark:bg-white/20'
                    }`}
                    aria-label="Activar meta de ahorro programada"
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                        vGoalEnabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {vGoalEnabled && (
                  <div className="space-y-3.5 pt-1 border-t border-[#DFDEDE]/60 dark:border-white/10">
                    {/* Monto objetivo COP */}
                    <div className="space-y-2">
                      <label
                        htmlFor="vasija-goal-amount"
                        className="text-[11px] font-semibold text-[#131314] dark:text-neutral-200 block"
                      >
                        ¿Cuánto quieres alcanzar? (COP)
                      </label>
                      <div className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white dark:bg-[#14141A] border border-[#DFDEDE] dark:border-white/12 focus-within:ring-2 focus-within:ring-[#8DA9C3]/50">
                        <span className="text-sm font-bold text-neutral-400">$</span>
                        <input
                          id="vasija-goal-amount"
                          type="text"
                          inputMode="numeric"
                          value={
                            previewGoalAmountNum > 0
                              ? previewGoalAmountNum.toLocaleString('es-CO')
                              : vGoalAmount
                          }
                          onChange={(e) => setVGoalAmount(e.target.value.replace(/\D/g, ''))}
                          placeholder="1.000.000"
                          className="w-full bg-transparent text-sm font-bold tabular-nums text-[#131314] dark:text-white outline-none"
                        />
                        <span className="text-[10px] font-bold text-neutral-400">COP</span>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {GOAL_AMOUNT_PRESETS.map((preset) => {
                          const active = previewGoalAmountNum === preset.amount;
                          return (
                            <button
                              key={preset.amount}
                              type="button"
                              onClick={() => setVGoalAmount(String(preset.amount))}
                              className={`px-2.5 py-1 rounded-full text-[11px] font-bold tabular-nums transition-all cursor-pointer ${
                                active
                                  ? 'bg-[#131314] text-white dark:bg-[#FFFFFF] dark:text-[#131314]'
                                  : 'bg-white dark:bg-white/[0.08] text-[#131314] dark:text-neutral-200 border border-[#DFDEDE]/80 dark:border-white/10 hover:bg-[#DFDEDE]/40'
                              }`}
                            >
                              {preset.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Plazo en meses */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[#131314] dark:text-neutral-200 flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-neutral-400" aria-hidden="true" />
                          ¿En cuánto tiempo?
                        </span>
                        <div className="inline-flex items-center p-0.5 rounded-full bg-white dark:bg-[#16161B] border border-[#DFDEDE] dark:border-white/15">
                          <button
                            type="button"
                            onClick={() => setVGoalMonths((m) => Math.max(1, m - 1))}
                            className="w-6 h-6 rounded-full flex items-center justify-center text-[#131314] dark:text-white hover:bg-[#F5F5F7] dark:hover:bg-white/10 cursor-pointer"
                            aria-label="Restar 1 mes"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="px-2.5 text-[11px] font-bold tabular-nums text-[#131314] dark:text-white">
                            {formatGoalDuration(previewGoalMonthsSafe)}
                          </span>
                          <button
                            type="button"
                            onClick={() => setVGoalMonths((m) => Math.min(120, m + 1))}
                            className="w-6 h-6 rounded-full flex items-center justify-center text-[#131314] dark:text-white hover:bg-[#F5F5F7] dark:hover:bg-white/10 cursor-pointer"
                            aria-label="Sumar 1 mes"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {GOAL_DURATION_PRESETS.map((preset) => {
                          const active = previewGoalMonthsSafe === preset.months;
                          return (
                            <button
                              key={preset.months}
                              type="button"
                              onClick={() => setVGoalMonths(preset.months)}
                              className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                                active
                                  ? 'bg-[#131314] text-white dark:bg-[#FFFFFF] dark:text-[#131314]'
                                  : 'bg-white dark:bg-white/[0.08] text-[#131314] dark:text-neutral-200 border border-[#DFDEDE]/80 dark:border-white/10 hover:bg-[#DFDEDE]/40'
                              }`}
                            >
                              {preset.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Resumen inteligente de ritmo mensual */}
                    {previewGoalAmountNum > 0 && (
                      <div className="rounded-2xl bg-white/80 dark:bg-[#14141A]/90 border border-[#DFDEDE]/70 dark:border-white/10 px-3.5 py-2.5 text-[11px] space-y-1 tabular-nums">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-neutral-500 dark:text-neutral-400">
                            Ritmo sugerido ({formatGoalDuration(previewGoalMonthsSafe)})
                          </span>
                          <strong className="text-[#131314] dark:text-white font-bold">
                            {formatCOP(previewMonthlySuggested)}/mes
                          </strong>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[10px] text-neutral-400">
                          <span>Tu {vPercentage}% en {activeMonth.label} aporta</span>
                          <span className="font-semibold text-neutral-600 dark:text-neutral-300">
                            {formatCOP(previewAmountCOP)}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Paleta 100% Oficial Soulmar (Primarios + Secundarios + Libre) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#131314] dark:text-neutral-200">
                    Paleta oficial Soulmar
                  </span>
                  <span className="text-[11px] font-medium text-neutral-400">
                    {ALL_SOULMAR_SWATCHES.find((s) => s.hex.toLowerCase() === vColor.toLowerCase())
                      ?.label || vColor.toUpperCase()}
                  </span>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 w-20 shrink-0">
                      Primarios
                    </span>
                    {VASIJA_PRIMARY_COLORS.map((c) => {
                      const selected = vColor.toLowerCase() === c.hex.toLowerCase();
                      return (
                        <button
                          key={c.hex}
                          type="button"
                          onClick={() => setVColor(c.hex)}
                          title={`${c.label} · ${c.role}`}
                          aria-label={`Color primario ${c.label}`}
                          className={`w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer border ${
                            selected
                              ? 'scale-110 ring-2 ring-offset-2 ring-[#131314] dark:ring-white dark:ring-offset-[#1C1C22] border-black/15'
                              : 'border-black/10 dark:border-white/15 hover:scale-105'
                          }`}
                          style={{ backgroundColor: c.hex }}
                        >
                          {selected && (
                            <Check
                              className={`w-3.5 h-3.5 stroke-[2.8] ${
                                isLightHex(c.hex) ? 'text-[#131314]' : 'text-white'
                              }`}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 w-20 shrink-0">
                      Secundarios
                    </span>
                    {VASIJA_SECONDARY_COLORS.map((c) => {
                      const selected = vColor.toLowerCase() === c.hex.toLowerCase();
                      return (
                        <button
                          key={c.hex}
                          type="button"
                          onClick={() => setVColor(c.hex)}
                          title={`${c.label} · ${c.role}`}
                          aria-label={`Color secundario ${c.label}`}
                          className={`w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer border ${
                            selected
                              ? 'scale-110 ring-2 ring-offset-2 ring-[#131314] dark:ring-white dark:ring-offset-[#1C1C22] border-black/15'
                              : 'border-black/10 dark:border-white/15 hover:scale-105'
                          }`}
                          style={{ backgroundColor: c.hex }}
                        >
                          {selected && (
                            <Check
                              className={`w-3.5 h-3.5 stroke-[2.8] ${
                                isLightHex(c.hex) ? 'text-[#131314]' : 'text-white'
                              }`}
                            />
                          )}
                        </button>
                      );
                    })}

                    {/* Color libre extra */}
                    <label
                      className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full bg-[#F5F5F7] dark:bg-white/10 border border-[#DFDEDE] dark:border-white/20 text-[10px] font-semibold text-neutral-600 dark:text-neutral-300 cursor-pointer hover:bg-[#ECECEF] dark:hover:bg-white/15 relative overflow-hidden"
                      title="Elegir otro tono personalizado"
                    >
                      <Palette className="w-3.5 h-3.5 pointer-events-none" />
                      <span>Libre</span>
                      <input
                        type="color"
                        value={vColor}
                        onChange={(e) => setVColor(e.target.value)}
                        className="opacity-0 absolute inset-0 cursor-pointer"
                        aria-label="Elegir color personalizado libre"
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* Selector de Ícono */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-[#131314] dark:text-neutral-200 block">
                  Ícono
                </span>
                <div className="grid grid-cols-5 gap-2">
                  {VASIJA_ICON_LIST.map(({ id, label, Icon }) => {
                    const active = vIcon === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setVIcon(id)}
                        className={`p-2.5 rounded-2xl flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition-all active:scale-95 cursor-pointer border ${
                          active
                            ? 'bg-[#131314] text-white border-[#131314] dark:bg-[#FFFFFF] dark:text-[#131314] dark:border-white shadow-xs'
                            : 'bg-[#F5F5F7] dark:bg-white/[0.04] text-neutral-600 dark:text-neutral-300 border-transparent hover:bg-[#ECECEF] dark:hover:bg-white/[0.09]'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span className="truncate max-w-full">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {vError && (
                <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  {vError}
                </p>
              )}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsVasijaModalOpen(false)}
                  className="px-4 py-2.5 rounded-full text-xs font-semibold bg-[#F5F5F7] hover:bg-[#ECECEF] dark:bg-white/10 dark:hover:bg-white/15 text-[#131314] dark:text-white transition-all cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-full text-xs font-semibold bg-[#131314] hover:bg-[#262629] text-white dark:bg-[#FFFFFF] dark:text-[#131314] dark:hover:bg-[#EAEAEA] shadow-sm active:scale-95 transition-all cursor-pointer"
                >
                  {editingVasija ? 'Guardar cambios' : 'Crear Vasija'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================================
          MODAL 1B: CAJA DE AHORRO Y ABONOS DE LA VASIJA (Progreso en tiempo real)
          ====================================================================== */}
      {activeDepositVasija && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="vasija-deposit-title"
          className="fixed inset-0 m-0 z-[80] flex items-center justify-center p-4 bg-[#131314]/55 dark:bg-black/75 backdrop-blur-md animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDepositModalVasijaId(null);
          }}
        >
          <div className="w-full max-w-md bg-white/95 dark:bg-[#1C1C22]/95 backdrop-blur-2xl rounded-[30px] border border-[#DFDEDE] dark:border-white/15 shadow-[0_32px_80px_rgba(19,19,20,0.28)] overflow-hidden max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-150">
            <div className="px-6 py-4 border-b border-[#DFDEDE]/60 dark:border-white/10 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3
                  id="vasija-deposit-title"
                  className="text-base font-bold text-[#131314] dark:text-white font-title truncate"
                >
                  Caja de {activeDepositVasija.name}
                </h3>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                  {activeDepositVasija.hasGoal
                    ? `${formatCOP(activeDepositVasija.savedTotal)} de ${formatCOP(activeDepositVasija.goalAmount)} · ${activeDepositVasija.goalProgressPct}%`
                    : `Total en caja: ${formatCOP(activeDepositVasija.savedTotal)}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDepositModalVasijaId(null)}
                className="w-8 h-8 rounded-full bg-[#F5F5F7] dark:bg-white/10 flex items-center justify-center text-neutral-500 hover:text-[#131314] dark:hover:text-white transition-colors cursor-pointer shrink-0"
                aria-label="Cerrar modal de abonos"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 overflow-y-auto">
              {/* Estado visual del progreso hacia la meta */}
              {activeDepositVasija.hasGoal && (
                <div className="rounded-[22px] p-4 bg-[#F5F5F7] dark:bg-[#14141A] border border-[#DFDEDE]/80 dark:border-white/10 flex items-center justify-between gap-4">
                  <div className="space-y-1 min-w-0 tabular-nums">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                      Progreso de tu meta ({formatGoalDuration(activeDepositVasija.goalMonths)})
                    </span>
                    <p className="text-xl font-bold text-[#131314] dark:text-white font-title">
                      {formatCOP(activeDepositVasija.savedTotal)}
                    </p>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      {activeDepositVasija.goalCompleted
                        ? '¡Meta alcanzada al 100%!'
                        : `Te faltan ${formatCOP(activeDepositVasija.remainingToGoal)} para el 100%`}
                    </p>
                  </div>
                  <VasijaProgressRing
                    percentage={activeDepositVasija.goalProgressPct}
                    color={
                      activeDepositVasija.goalCompleted
                        ? '#16A34A'
                        : activeDepositVasija.color === SOULMAR_PALETTE.perla
                        ? SOULMAR_PALETTE.azulNiebla
                        : activeDepositVasija.color
                    }
                    size={58}
                  />
                </div>
              )}

              {/* Formulario de nuevo abono */}
              <form onSubmit={handleSaveCustomDeposit} className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="deposit-amount-input"
                    className="text-xs font-semibold text-[#131314] dark:text-neutral-200"
                  >
                    Agregar ahorro a esta caja (COP)
                  </label>
                  {activeDepositVasija.monthAmount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setDepositAmountInput(String(activeDepositVasija.monthAmount));
                        setDepositNoteInput(
                          `Aporte ${activeDepositVasija.percentage}% · ${activeMonth.label}`
                        );
                        setDepositError(null);
                      }}
                      className="text-[10px] font-bold text-[#067EFC] dark:text-[#8DA9C3] hover:underline cursor-pointer tabular-nums"
                    >
                      Usar {activeDepositVasija.percentage}% del mes ({formatCOP(activeDepositVasija.monthAmount)})
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-[#F5F5F7] dark:bg-[#14141A] border border-[#DFDEDE] dark:border-white/12 focus-within:ring-2 focus-within:ring-[#8DA9C3]/50">
                  <span className="text-lg font-bold text-neutral-400">$</span>
                  <input
                    id="deposit-amount-input"
                    type="text"
                    inputMode="numeric"
                    value={
                      depositAmountInput
                        ? (parseInt(depositAmountInput.replace(/\D/g, ''), 10) || 0).toLocaleString(
                            'es-CO'
                          )
                        : ''
                    }
                    onChange={(e) => {
                      setDepositAmountInput(e.target.value.replace(/\D/g, ''));
                      setDepositError(null);
                    }}
                    placeholder="500.000"
                    className="w-full bg-transparent text-lg font-bold tabular-nums text-[#131314] dark:text-white outline-none"
                  />
                  <span className="text-xs font-bold text-neutral-400">COP</span>
                </div>

                <input
                  type="text"
                  value={depositNoteInput}
                  onChange={(e) => setDepositNoteInput(e.target.value)}
                  placeholder="Nota opcional (Ej: Aporte mensual o extra)"
                  className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] dark:bg-[#14141A] border border-[#DFDEDE] dark:border-white/12 text-xs text-[#131314] dark:text-white outline-none focus:ring-2 focus:ring-[#8DA9C3]/50"
                />

                {depositError && (
                  <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                    {depositError}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-full text-xs font-bold bg-[#131314] hover:bg-[#262629] text-white dark:bg-[#FFFFFF] dark:text-[#131314] dark:hover:bg-[#EAEAEA] shadow-sm active:scale-[0.98] transition-all cursor-pointer"
                >
                  Agregar a {activeDepositVasija.name}
                </button>
              </form>

              {/* Historial de abonos en esta vasija */}
              <div className="space-y-2 pt-2 border-t border-[#DFDEDE]/60 dark:border-white/10">
                <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 block">
                  Historial de aportes ({activeDepositVasija.deposits.length})
                </span>
                {activeDepositVasija.deposits.length === 0 ? (
                  <p className="text-xs text-neutral-400 py-3 text-center">
                    Aún no has agregado abonos a esta caja.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                    {activeDepositVasija.deposits.map((dep) => (
                      <div
                        key={dep.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-[#F5F5F7]/80 dark:bg-white/[0.04] border border-[#DFDEDE]/50 dark:border-white/8"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#131314] dark:text-white truncate">
                            {dep.note || 'Aporte a vasija'}
                          </p>
                          <p className="text-[10px] text-neutral-400 tabular-nums">
                            {formatShortDate(dep.date)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs font-bold text-[#16A34A] dark:text-[#30D158] tabular-nums">
                            +{formatCOP(dep.amount)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              requestConfirm({
                                title: 'Retirar abono',
                                itemName: `${formatCOP(dep.amount)} de ${activeDepositVasija.name}`,
                                description:
                                  'Se descontará este abono del ahorro acumulado y se recalculará el % de progreso de tu meta.',
                                confirmLabel: 'Retirar abono',
                                cancelLabel: 'Cancelar',
                                tone: 'danger',
                                onConfirm: () =>
                                  deleteVasijaDeposit(activeDepositVasija.id, dep.id),
                              })
                            }
                            aria-label="Eliminar abono"
                            className="w-6 h-6 rounded-full flex items-center justify-center text-neutral-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================
          MODAL 2: REGISTRAR / EDITAR GASTO (Apple Pay Amount + Apple Date Picker)
          ====================================================================== */}
      {isExpenseModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="expense-modal-title"
          className="fixed inset-0 m-0 z-[80] flex items-start sm:items-center justify-center p-4 py-6 overflow-y-auto bg-[#131314]/55 dark:bg-black/75 backdrop-blur-md animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsExpenseModalOpen(false);
          }}
        >
          <div className="my-auto w-full max-w-lg bg-white/95 dark:bg-[#1C1C22]/95 backdrop-blur-2xl rounded-[30px] border border-[#DFDEDE] dark:border-white/15 shadow-[0_32px_80px_rgba(19,19,20,0.28)] overflow-visible flex flex-col animate-in zoom-in-95 duration-150">
            <div className="px-6 py-4 border-b border-[#DFDEDE]/60 dark:border-white/10 flex items-center justify-between">
              <div>
                <h3
                  id="expense-modal-title"
                  className="text-base font-bold text-[#131314] dark:text-white font-title"
                >
                  {editingExpense ? 'Editar gasto' : 'Registrar gasto'}
                </h3>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Recalcula tu ganancia neta, Diezmo y Vasijas al instante
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsExpenseModalOpen(false)}
                className="w-8 h-8 rounded-full bg-[#F5F5F7] dark:bg-white/10 flex items-center justify-center text-neutral-500 hover:text-[#131314] dark:hover:text-white cursor-pointer"
                aria-label="Cerrar modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveExpense} className="p-6 space-y-4 overflow-y-visible">
              {/* Entrada de Monto Hero estilo Apple Pay */}
              <div className="p-4 rounded-[22px] bg-[#F5F5F7] dark:bg-[#14141A] border border-[#DFDEDE]/80 dark:border-white/10 text-center space-y-1">
                <label
                  htmlFor="exp-amount"
                  className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 block"
                >
                  Valor del gasto (COP)
                </label>
                <div className="flex items-center justify-center gap-1">
                  <span className="text-2xl font-bold text-neutral-400 font-title">$</span>
                  <input
                    id="exp-amount"
                    type="text"
                    inputMode="numeric"
                    required
                    value={formatThousands(eAmount)}
                    onChange={(e) => setEAmount(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="50.000"
                    className="w-44 text-center text-3xl font-bold tabular-nums bg-transparent text-[#131314] dark:text-white font-title outline-none placeholder:text-neutral-300 dark:placeholder:text-neutral-600"
                  />
                  <span className="text-xs font-bold text-neutral-400">COP</span>
                </div>
              </div>

              {/* Concepto + Selector minimalista de Logo de App / Foto */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="exp-title"
                    className="text-xs font-semibold text-[#131314] dark:text-neutral-200 block"
                  >
                    Concepto
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsLogoPickerOpen((open) => !open)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5E7E9C] dark:text-[#8DA9C4] hover:text-[#131314] dark:hover:text-white transition-colors cursor-pointer"
                  >
                    <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {isLogoPickerOpen
                        ? 'Ocultar logos'
                        : eAppLogoUrl
                        ? 'Cambiar logo'
                        : 'Logo de app'}
                    </span>
                  </button>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsLogoPickerOpen((open) => !open)}
                    title={eAppLogoUrl ? 'Cambiar logo o foto del gasto' : 'Elegir logo oficial de app o subir foto'}
                    aria-label="Elegir logo o foto del gasto"
                    className={`w-10 h-10 rounded-2xl shrink-0 flex items-center justify-center overflow-hidden border transition-all cursor-pointer active:scale-95 ${
                      eAppLogoUrl
                        ? 'bg-white border-black/10 dark:border-white/20 shadow-2xs'
                        : isLogoPickerOpen
                        ? 'bg-[#8DA9C3]/15 border-[#8DA9C3] text-[#233B54] dark:text-[#C5D8EB]'
                        : 'bg-[#F5F5F7] dark:bg-[#14141A] border-[#DFDEDE] dark:border-white/12 text-neutral-400 hover:text-[#131314] dark:hover:text-white hover:border-[#8DA9C3]/60'
                    }`}
                  >
                    {eAppLogoUrl ? (
                      <img
                        src={eAppLogoUrl}
                        alt={eTitle || 'Logo del gasto'}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ImagePlus className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                  <input
                    id="exp-title"
                    type="text"
                    required
                    value={eTitle}
                    onChange={(e) => setETitle(e.target.value)}
                    placeholder="Ej: Claude, CapCut, Canva Pro..."
                    className="flex-1 min-w-0 px-4 py-2.5 rounded-2xl bg-[#F5F5F7] dark:bg-[#14141A] border border-[#DFDEDE] dark:border-white/12 text-xs font-semibold text-[#131314] dark:text-white outline-none focus:ring-2 focus:ring-[#8DA9C3]/50"
                  />
                </div>

                {isLogoPickerOpen && (
                  <div className="p-3 rounded-2xl bg-[#F5F5F7] dark:bg-white/[0.04] border border-[#DFDEDE]/80 dark:border-white/10 space-y-2.5 animate-in fade-in duration-150">
                    <div className="flex items-center justify-between gap-2 px-0.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                        Logos oficiales o foto personalizada
                      </span>
                      {eAppLogoUrl && (
                        <button
                          type="button"
                          onClick={() => setEAppLogoUrl('')}
                          className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                        >
                          Quitar logo
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-5 gap-2">
                      {APP_EXPENSE_LOGOS.map((app) => {
                        const selected = eAppLogoUrl === app.url;
                        return (
                          <button
                            key={app.id}
                            type="button"
                            onClick={() => {
                              setEAppLogoUrl(app.url);
                              if (!eTitle.trim()) setETitle(app.name);
                              setIsLogoPickerOpen(false);
                            }}
                            className={`group flex flex-col items-center gap-1 p-1.5 rounded-xl border transition-all cursor-pointer active:scale-95 ${
                              selected
                                ? 'bg-white dark:bg-white/12 border-[#131314] dark:border-white shadow-xs'
                                : 'bg-white/70 dark:bg-white/[0.03] border-transparent hover:bg-white dark:hover:bg-white/[0.08] hover:border-black/10 dark:hover:border-white/15'
                            }`}
                            title={`Usar logo oficial de ${app.name}`}
                          >
                            <img
                              src={app.url}
                              alt={app.name}
                              className="w-8 h-8 rounded-[10px] object-cover bg-white border border-black/[0.08] dark:border-white/15 shadow-2xs"
                            />
                            <span className="text-[10px] font-medium text-[#131314] dark:text-neutral-200 truncate w-full text-center leading-tight">
                              {app.name}
                            </span>
                          </button>
                        );
                      })}

                      <button
                        type="button"
                        disabled={uploadingLogo}
                        onClick={() => logoInputRef.current?.click()}
                        className="flex flex-col items-center justify-center gap-1 p-1.5 rounded-xl border border-dashed border-neutral-300 dark:border-white/20 bg-white/60 dark:bg-white/[0.02] hover:bg-white dark:hover:bg-white/[0.08] hover:border-[#8DA9C3] transition-all cursor-pointer active:scale-95 disabled:opacity-50"
                        title="Subir foto o logo desde tu dispositivo"
                      >
                        <span className="w-8 h-8 rounded-[10px] bg-black/[0.04] dark:bg-white/[0.06] flex items-center justify-center text-neutral-500 dark:text-neutral-300">
                          {uploadingLogo ? (
                            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                          ) : (
                            <Upload className="w-4 h-4" aria-hidden="true" />
                          )}
                        </span>
                        <span className="text-[10px] font-semibold text-neutral-600 dark:text-neutral-300 truncate w-full text-center leading-tight">
                          {uploadingLogo ? 'Subiendo' : 'Subir foto'}
                        </span>
                      </button>
                    </div>

                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                      onChange={handleUploadCustomLogo}
                      className="hidden"
                    />
                  </div>
                )}
              </div>

              {/* Categoría (Apple Popover) + Fecha (Apple Date Picker) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div ref={modalCatRef} className="relative">
                  <span className="text-xs font-semibold text-[#131314] dark:text-neutral-200 block mb-1.5">
                    Categoría
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenPopover(openPopover === 'modalCategory' ? null : 'modalCategory')
                    }
                    className="w-full flex items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-[#F5F5F7] dark:bg-[#14141A] hover:bg-[#ECECEF] dark:hover:bg-white/[0.08] border border-[#DFDEDE] dark:border-white/12 text-xs font-semibold text-[#131314] dark:text-white transition-all cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2 truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: modalCategoryMeta.dot }}
                      />
                      <span className="truncate">{modalCategoryMeta.label}</span>
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-neutral-400 shrink-0 transition-transform duration-200 ${
                        openPopover === 'modalCategory' ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {openPopover === 'modalCategory' && (
                    <div className="absolute left-0 bottom-full mb-2 z-[70] w-60 rounded-[22px] p-1.5 bg-white/95 dark:bg-[#1C1C22]/95 backdrop-blur-2xl border border-[#DFDEDE] dark:border-white/15 shadow-[0_24px_60px_rgba(19,19,20,0.22)] animate-in fade-in-0 zoom-in-95 duration-150">
                      <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-400 flex items-center gap-1.5">
                        <Tag className="w-3 h-3" />
                        Categoría
                      </div>
                      {EXPENSE_CATEGORIES.map((cat) => {
                        const active = eCategory === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => {
                              setECategory(cat.id);
                              setOpenPopover(null);
                            }}
                            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#131314] text-white dark:bg-[#FFFFFF] dark:text-[#131314] font-semibold'
                                : 'text-[#131314] dark:text-neutral-200 hover:bg-[#F5F5F7] dark:hover:bg-white/[0.08]'
                            }`}
                          >
                            <span className="inline-flex items-center gap-2 truncate">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-black/10"
                                style={{ backgroundColor: cat.dot }}
                              />
                              <span className="truncate">{cat.label}</span>
                            </span>
                            {active && <Check className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div>
                  <span className="text-xs font-semibold text-[#131314] dark:text-neutral-200 block mb-1.5">
                    Fecha
                  </span>
                  <AppleDatePopover value={eDate} onChange={setEDate} />
                </div>
              </div>

              <div>
                <label
                  htmlFor="exp-notes"
                  className="text-xs font-semibold text-[#131314] dark:text-neutral-200 block mb-1.5"
                >
                  Nota o soporte (opcional)
                </label>
                <input
                  id="exp-notes"
                  type="text"
                  value={eNotes}
                  onChange={(e) => setENotes(e.target.value)}
                  placeholder="Ej: Factura #1042 · Tarjeta Soulmar"
                  className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] dark:bg-[#14141A] border border-[#DFDEDE] dark:border-white/12 text-xs text-[#131314] dark:text-white outline-none focus:ring-2 focus:ring-[#8DA9C3]/50"
                />
              </div>

              {/* Responsable del pago (estilo idéntico a Responsable de Producción) */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold tracking-wider uppercase text-neutral-400 dark:text-neutral-500 px-1 block">
                  Responsable del pago
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {profiles.map((p) => {
                    const isSelected = ePaidBy === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setEPaidBy(p.id)}
                        className={`p-2.5 rounded-2xl border flex items-center gap-3 transition-all cursor-pointer text-left ${
                          isSelected
                            ? 'border-[#131314] dark:border-white bg-white dark:bg-[#2C2C2E] shadow-sm font-semibold'
                            : 'border-black/[0.06] dark:border-white/[0.08] bg-[#F5F5F7]/80 dark:bg-white/[0.03] hover:bg-white dark:hover:bg-white/[0.06]'
                        }`}
                      >
                        <img
                          src={p.avatarUrl}
                          alt={p.name}
                          className="w-8 h-8 rounded-full object-cover border border-black/10 dark:border-white/10 shrink-0 bg-white"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-[13px] font-semibold text-[#131314] dark:text-white truncate">
                            {p.name}
                          </div>
                          <div className="text-[10px] text-neutral-400 dark:text-neutral-500 truncate">
                            {p.id === 'rich-moshe' ? 'Admin / Productor' : 'Doctora / Clínica'}
                          </div>
                        </div>
                        {isSelected && (
                          <div className="w-5 h-5 rounded-full bg-[#131314] dark:bg-white text-white dark:text-[#131314] flex items-center justify-center shrink-0 shadow-2xs">
                            <Check className="w-3 h-3 stroke-[2.5]" />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Switch iOS: Suscripción de app (exclusivo para apps con inicio y vencimiento) */}
              <div
                className={`p-3.5 rounded-2xl border transition-colors space-y-3 ${
                  eIsSubscription
                    ? 'bg-[#8DA9C3]/[0.09] dark:bg-[#8DA9C3]/[0.09] border-[#8DA9C3]/45 dark:border-[#8DA9C3]/35'
                    : 'bg-[#F5F5F7] dark:bg-white/[0.04] border-[#DFDEDE]/70 dark:border-white/10'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                        eIsSubscription
                          ? 'bg-[#8DA9C3]/25 text-[#233B54] dark:text-[#C5D8EB]'
                          : 'bg-black/[0.04] dark:bg-white/[0.06] text-neutral-400 dark:text-neutral-500'
                      }`}
                    >
                      <CalendarRange className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-semibold text-[#131314] dark:text-white block">
                        Suscripción de app
                      </span>
                      <span className="text-[11px] text-neutral-400 block truncate">
                        {eIsSubscription
                          ? 'Registra fecha de activación y vencimiento'
                          : 'Actívalo solo si es una app con fecha de vencimiento'}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={eIsSubscription}
                    aria-label="Activar fechas de suscripción de app"
                    onClick={() => {
                      const next = !eIsSubscription;
                      setEIsSubscription(next);
                      if (next) {
                        const start = eSubStartDate || eDate || getBogotaDateString();
                        setESubStartDate(start);
                        if (!eSubEndDate || eSubEndDate < start) {
                          setESubEndDate(addMonthsYmd(start, 1));
                        }
                        if (!eAppLogoUrl) setIsLogoPickerOpen(true);
                      }
                    }}
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                      eIsSubscription ? 'bg-[#8DA9C3]' : 'bg-[#DFDEDE] dark:bg-white/20'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-[#FFFFFF] shadow-xs transition-transform ${
                        eIsSubscription ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {eIsSubscription && (
                  <div className="pt-2.5 border-t border-black/[0.06] dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-3 animate-in fade-in duration-150">
                    <div>
                      <span className="text-[11px] font-semibold text-[#131314] dark:text-neutral-200 block mb-1.5">
                        Inicio de suscripción
                      </span>
                      <AppleDatePopover
                        value={eSubStartDate}
                        align="left"
                        onChange={(nextStart) => {
                          setESubStartDate(nextStart);
                          if (!eSubEndDate || eSubEndDate < nextStart) {
                            setESubEndDate(addMonthsYmd(nextStart, 1));
                          }
                        }}
                      />
                    </div>
                    <div>
                      <span className="text-[11px] font-semibold text-[#131314] dark:text-neutral-200 block mb-1.5">
                        Fecha de vencimiento
                      </span>
                      <AppleDatePopover
                        value={eSubEndDate}
                        align="right"
                        presets={[
                          { label: '+1 mes', ymd: addMonthsYmd(eSubStartDate, 1) },
                          { label: '+1 año', ymd: addMonthsYmd(eSubStartDate, 12) },
                        ]}
                        onChange={setESubEndDate}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Switch iOS: Gasto fijo mensual */}
              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[#F5F5F7] dark:bg-white/[0.04] border border-[#DFDEDE]/70 dark:border-white/10">
                <div>
                  <span className="text-xs font-semibold text-[#131314] dark:text-white block">
                    Gasto fijo mensual
                  </span>
                  <span className="text-[11px] text-neutral-400">
                    Replícalo en 1 clic en meses futuros
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={eRecurring}
                  onClick={() => {
                    const next = !eRecurring;
                    setERecurring(next);
                    if (next) setEMembershipCancelled(false);
                  }}
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                    eRecurring ? 'bg-[#067EFC]' : 'bg-[#DFDEDE] dark:bg-white/20'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-[#FFFFFF] shadow-xs transition-transform ${
                      eRecurring ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Switch iOS: Membresía cancelada */}
              <div
                className={`flex items-center justify-between gap-3 p-3.5 rounded-2xl border transition-colors ${
                  eMembershipCancelled
                    ? 'bg-rose-50/90 dark:bg-rose-500/[0.10] border-rose-200/90 dark:border-rose-500/30'
                    : 'bg-[#F5F5F7] dark:bg-white/[0.04] border-[#DFDEDE]/70 dark:border-white/10'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                      eMembershipCancelled
                        ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                        : 'bg-black/[0.04] dark:bg-white/[0.06] text-neutral-400 dark:text-neutral-500'
                    }`}
                  >
                    <Ban className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <span
                      className={`text-xs font-semibold block ${
                        eMembershipCancelled
                          ? 'text-rose-700 dark:text-rose-300'
                          : 'text-[#131314] dark:text-white'
                      }`}
                    >
                      Membresía cancelada
                    </span>
                    <span
                      className={`text-[11px] block truncate ${
                        eMembershipCancelled
                          ? 'text-rose-600/80 dark:text-rose-400/80'
                          : 'text-neutral-400'
                      }`}
                    >
                      {eMembershipCancelled
                        ? 'Servicio cancelado · No se replicará en meses futuros'
                        : 'Marca este servicio si ya diste de baja su renovación'}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={eMembershipCancelled}
                  aria-label="Marcar como membresía cancelada"
                  onClick={() => {
                    const next = !eMembershipCancelled;
                    setEMembershipCancelled(next);
                    if (next) setERecurring(false);
                  }}
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                    eMembershipCancelled ? 'bg-rose-500' : 'bg-[#DFDEDE] dark:bg-white/20'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-[#FFFFFF] shadow-xs transition-transform ${
                      eMembershipCancelled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {eError && (
                <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  {eError}
                </p>
              )}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsExpenseModalOpen(false)}
                  className="px-4 py-2.5 rounded-full text-xs font-semibold bg-[#F5F5F7] hover:bg-[#ECECEF] dark:bg-white/10 dark:hover:bg-white/15 text-[#131314] dark:text-white transition-all cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-full text-xs font-semibold bg-[#131314] hover:bg-[#262629] text-white dark:bg-[#FFFFFF] dark:text-[#131314] dark:hover:bg-[#EAEAEA] shadow-sm active:scale-95 transition-all cursor-pointer"
                >
                  {editingExpense ? 'Guardar cambios' : 'Registrar gasto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================================
          MODAL DETALLE DEL GASTO (Apple Wallet / Soulmar Glassmorphic)
          ====================================================================== */}
      {detailExpense && (() => {
        const catMeta =
          EXPENSE_CATEGORIES.find((c) => c.id === detailExpense.category) || EXPENSE_CATEGORIES[5];
        const payer = profiles.find(
          (p) => p.id === (detailExpense.paidBy || detailExpense.createdBy)
        );
        const isCancelled = Boolean(detailExpense.membershipCancelled);
        const hasSub = Boolean(
          detailExpense.isSubscription &&
            (detailExpense.subscriptionStartDate || detailExpense.subscriptionEndDate)
        );
        const todayYmd = getBogotaDateString();
        const daysLeft = detailExpense.subscriptionEndDate
          ? diffDaysYmd(todayYmd, detailExpense.subscriptionEndDate)
          : null;
        const isExpired = daysLeft !== null && daysLeft < 0;
        const isExpiringSoon = daysLeft !== null && daysLeft >= 0 && daysLeft <= 7;

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="expense-detail-title"
            className="fixed inset-0 m-0 z-[80] flex items-center justify-center p-4 bg-[#131314]/55 dark:bg-black/75 backdrop-blur-md animate-in fade-in duration-150"
            onClick={(e) => {
              if (e.target === e.currentTarget) setDetailExpenseId(null);
            }}
          >
            <div className="w-full max-w-[420px] bg-white/95 dark:bg-[#1C1C22]/95 backdrop-blur-2xl rounded-[30px] border border-[#DFDEDE] dark:border-white/15 shadow-[0_32px_80px_rgba(19,19,20,0.28)] dark:shadow-[0_32px_80px_rgba(0,0,0,0.8)] overflow-hidden animate-in zoom-in-95 duration-150">
              {/* Header */}
              <div className="px-6 pt-5 pb-4 border-b border-[#DFDEDE]/60 dark:border-white/10 flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {detailExpense.appLogoUrl ? (
                    <img
                      src={detailExpense.appLogoUrl}
                      alt={detailExpense.title}
                      className={`w-10 h-10 rounded-2xl object-cover shrink-0 bg-white border shadow-xs ${
                        isCancelled
                          ? 'border-rose-300 dark:border-rose-500/40 ring-2 ring-rose-500/20 grayscale-[35%]'
                          : 'border-black/[0.08] dark:border-white/15'
                      }`}
                    />
                  ) : (
                    <span
                      className={`w-3 h-3 rounded-full shrink-0 ${
                        isCancelled ? 'bg-rose-500 ring-2 ring-rose-500/25' : 'ring-1 ring-black/10'
                      }`}
                      style={isCancelled ? undefined : { backgroundColor: catMeta.dot }}
                      aria-hidden="true"
                    />
                  )}
                  <div className="min-w-0">
                    <h3
                      id="expense-detail-title"
                      className={`text-base font-bold font-title truncate ${
                        isCancelled
                          ? 'text-rose-700 dark:text-rose-300 line-through decoration-rose-400/80'
                          : 'text-[#131314] dark:text-white'
                      }`}
                    >
                      {detailExpense.title}
                    </h3>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                      {catMeta.label}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailExpenseId(null)}
                  className="w-8 h-8 rounded-full bg-[#F5F5F7] dark:bg-white/10 flex items-center justify-center text-neutral-500 hover:text-[#131314] dark:hover:text-white cursor-pointer shrink-0 transition-colors"
                  aria-label="Cerrar detalle del gasto"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Body */}
              <div className="p-6 space-y-4">
                {/* Hero de Monto estilo Apple Wallet */}
                <div
                  className={`p-4 rounded-[22px] border text-center space-y-1.5 ${
                    isCancelled
                      ? 'bg-rose-50/80 dark:bg-rose-500/[0.08] border-rose-200/80 dark:border-rose-500/25'
                      : 'bg-[#F5F5F7] dark:bg-[#14141A] border-[#DFDEDE]/80 dark:border-white/10'
                  }`}
                >
                  <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 block">
                    Valor registrado
                  </span>
                  <div
                    className={`text-3xl font-bold font-title tabular-nums ${
                      isCancelled
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-[#131314] dark:text-white'
                    }`}
                  >
                    -{formatCOP(detailExpense.amount)}
                  </div>
                  <div className="flex items-center justify-center gap-1.5 flex-wrap pt-0.5">
                    {isCancelled ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-500/25">
                        <Ban className="w-3 h-3 stroke-[2.3]" aria-hidden="true" />
                        Membresía cancelada
                      </span>
                    ) : detailExpense.isRecurring ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#8DA9C3]/22 text-[#233B54] dark:text-[#C5D8EB]">
                        <Repeat className="w-3 h-3" aria-hidden="true" />
                        Gasto fijo mensual
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-black/[0.05] dark:bg-white/[0.08] text-neutral-600 dark:text-neutral-300">
                        Gasto puntual
                      </span>
                    )}
                  </div>
                </div>

                {/* Bloque de Suscripción de App (solo si aplica) */}
                {hasSub && (
                  <div
                    className={`p-3.5 rounded-2xl border space-y-2.5 ${
                      isCancelled
                        ? 'bg-rose-50/50 dark:bg-rose-500/[0.05] border-rose-200/70 dark:border-rose-500/20'
                        : 'bg-[#8DA9C3]/[0.08] dark:bg-[#8DA9C3]/[0.08] border-[#8DA9C3]/35 dark:border-[#8DA9C3]/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                        <CalendarRange
                          className={`w-3.5 h-3.5 ${
                            isCancelled ? 'text-rose-500' : 'text-[#8DA9C3]'
                          }`}
                          aria-hidden="true"
                        />
                        Suscripción de app
                      </span>
                      {!isCancelled && detailExpense.subscriptionEndDate && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            isExpired
                              ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                              : isExpiringSoon
                              ? 'bg-[#FFC876]/35 text-[#7A4F0B] dark:text-[#FFC876]'
                              : 'bg-[#8DA9C3]/22 text-[#233B54] dark:text-[#C5D8EB]'
                          }`}
                        >
                          {isExpired
                            ? 'Vencida'
                            : daysLeft === 0
                            ? 'Vence hoy'
                            : isExpiringSoon
                            ? `Vence en ${daysLeft} ${daysLeft === 1 ? 'día' : 'días'}`
                            : 'Vigente'}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="p-2.5 rounded-xl bg-white/85 dark:bg-white/[0.04] border border-black/[0.05] dark:border-white/[0.08]">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400 block">
                          Inicio
                        </span>
                        <span className="text-xs font-semibold text-[#131314] dark:text-white mt-0.5 block">
                          {detailExpense.subscriptionStartDate
                            ? formatShortDate(detailExpense.subscriptionStartDate)
                            : '—'}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-white/85 dark:bg-white/[0.04] border border-black/[0.05] dark:border-white/[0.08]">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400 block">
                          Vencimiento
                        </span>
                        <span
                          className={`text-xs font-semibold mt-0.5 block ${
                            !isCancelled && isExpired
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-[#131314] dark:text-white'
                          }`}
                        >
                          {detailExpense.subscriptionEndDate
                            ? formatShortDate(detailExpense.subscriptionEndDate)
                            : '—'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Lista de Detalles estilo Apple Settings */}
                <div className="rounded-2xl bg-[#F5F5F7]/80 dark:bg-white/[0.04] border border-[#DFDEDE]/70 dark:border-white/10 divide-y divide-[#DFDEDE]/60 dark:divide-white/[0.08]">
                  <div className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                    <span className="text-neutral-500 dark:text-neutral-400">Fecha de registro</span>
                    <span className="font-semibold text-[#131314] dark:text-white tabular-nums">
                      {formatShortDate(detailExpense.date)}
                    </span>
                  </div>

                  <div className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                    <span className="text-neutral-500 dark:text-neutral-400">Categoría</span>
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#131314] dark:text-white">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: catMeta.dot }}
                        aria-hidden="true"
                      />
                      {catMeta.label}
                    </span>
                  </div>

                  {payer && (
                    <div className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                      <span className="text-neutral-500 dark:text-neutral-400">
                        Responsable del pago
                      </span>
                      <span className="inline-flex items-center gap-2 font-semibold text-[#131314] dark:text-white">
                        <img
                          src={payer.avatarUrl}
                          alt={payer.name}
                          className="w-5 h-5 rounded-full object-cover border border-black/10 dark:border-white/15 bg-white"
                        />
                        <span>{payer.name}</span>
                      </span>
                    </div>
                  )}

                  {detailExpense.notes && (
                    <div className="px-4 py-2.5 space-y-1 text-xs">
                      <span className="text-neutral-500 dark:text-neutral-400 block">
                        Nota o soporte
                      </span>
                      <p className="font-medium text-[#131314] dark:text-neutral-200 leading-relaxed break-words">
                        {detailExpense.notes}
                      </p>
                    </div>
                  )}
                </div>

                {/* Acciones rápidas */}
                <div className="pt-1 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleMembershipCancelled(detailExpense)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold transition-all active:scale-95 cursor-pointer ${
                      isCancelled
                        ? 'bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300'
                        : 'bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/15 dark:hover:bg-rose-500/25 text-rose-600 dark:text-rose-300'
                    }`}
                  >
                    <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isCancelled ? 'Reactivar' : 'Cancelar'}</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDeleteExpense(detailExpense)}
                      className="w-9 h-9 rounded-full bg-[#F5F5F7] hover:bg-rose-50 dark:bg-white/[0.08] dark:hover:bg-rose-500/15 text-neutral-500 hover:text-rose-600 dark:text-neutral-300 dark:hover:text-rose-400 flex items-center justify-center transition-all active:scale-95 cursor-pointer"
                      aria-label={`Eliminar gasto ${detailExpense.title}`}
                      title="Eliminar gasto"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const target = detailExpense;
                        setDetailExpenseId(null);
                        openEditExpense(target);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#131314] hover:bg-[#262629] text-white dark:bg-[#FFFFFF] dark:text-[#131314] dark:hover:bg-[#EAEAEA] shadow-sm active:scale-95 transition-all cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Editar</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ======================================================================
          BOTÓN FLOTANTE CIRCULAR iOS 26 LIQUID GLASS (+) — Crear Nueva Vasija
          Cristal líquido óptico con refracción viva y destello especular interactivo
          ====================================================================== */}
      <button
        type="button"
        onClick={() => openCreateVasija()}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const x = ((e.clientX - rect.left) / rect.width) * 100;
          const y = ((e.clientY - rect.top) / rect.height) * 100;
          e.currentTarget.style.setProperty('--lx', `${Math.max(12, Math.min(88, x)).toFixed(1)}%`);
          e.currentTarget.style.setProperty('--ly', `${Math.max(12, Math.min(88, y)).toFixed(1)}%`);
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.setProperty('--lx', '28%');
          e.currentTarget.style.setProperty('--ly', '20%');
        }}
        disabled={unallocatedPct <= 0}
        aria-label={unallocatedPct <= 0 ? '100% distribuido en Vasijas' : 'Crear nueva Vasija'}
        title={unallocatedPct <= 0 ? '100% distribuido en Vasijas' : 'Crear nueva Vasija'}
        className="liquid-glass-fab fixed bottom-20 right-5 md:bottom-8 md:right-8 z-40 flex items-center justify-center w-14 h-14 md:w-[60px] md:h-[60px] rounded-full overflow-hidden cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
      >
        <Plus
          className={`relative z-10 w-6 h-6 stroke-[2.2] drop-shadow-[0_1px_2px_rgba(255,255,255,0.45)] dark:drop-shadow-[0_1px_4px_rgba(0,0,0,0.55)] transition-transform duration-300 ease-out ${
            isVasijaModalOpen ? 'rotate-45' : 'rotate-0'
          }`}
          aria-hidden="true"
        />
      </button>
    </>
  );
}
