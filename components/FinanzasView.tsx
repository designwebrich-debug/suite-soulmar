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
  ChevronLeft,
  ChevronRight,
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
} from 'lucide-react';

const TITHE_PERCENT = 10;

const formatCOP = (val: number): string => {
  const rounded = Math.round(val);
  const abs = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return rounded < 0 ? `-$${abs} COP` : `$${abs} COP`;
};

const formatShortDate = (ymd: string): string => {
  if (!ymd) return '';
  const parts = ymd.split('-');
  if (parts.length !== 3) return ymd;
  const d = new Date(
    Date.UTC(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10), 12, 0, 0)
  );
  return new Intl.DateTimeFormat('es-CO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d);
};

const VASIJA_COLORS: Array<{ hex: string; label: string }> = [
  { hex: '#067EFC', label: 'Azul Eléctrico' },
  { hex: '#A78BF7', label: 'Lavanda' },
  { hex: '#C1FF38', label: 'Lima' },
  { hex: '#8DA9C4', label: 'Azul Soulmar' },
  { hex: '#FFC876', label: 'Ámbar' },
  { hex: '#10B981', label: 'Esmeralda' },
  { hex: '#F43F5E', label: 'Coral' },
  { hex: '#EC4899', label: 'Magenta' },
  { hex: '#14B8A6', label: 'Turquesa' },
  { hex: '#0D0E12', label: 'Obsidiana' },
];

const VASIJA_ICON_LIST: Array<{
  id: FinanceVasijaIcon;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'piggy', label: 'Ahorro', Icon: PiggyBank },
  { id: 'shield', label: 'Reserva', Icon: Shield },
  { id: 'sparkles', label: 'Propósito', Icon: Sparkles },
  { id: 'briefcase', label: 'Negocio', Icon: Briefcase },
  { id: 'heart', label: 'Bienestar', Icon: Heart },
  { id: 'graduation', label: 'Formación', Icon: GraduationCap },
  { id: 'plane', label: 'Viajes', Icon: Plane },
  { id: 'home', label: 'Hogar', Icon: Home },
  { id: 'trending', label: 'Inversión', Icon: TrendingUp },
  { id: 'landmark', label: 'Impuestos', Icon: Landmark },
];

const VASIJA_PRESETS: Array<{
  name: string;
  percentage: number;
  color: string;
  icon: FinanceVasijaIcon;
  description: string;
}> = [
  {
    name: 'Ahorro & Reserva',
    percentage: 20,
    color: '#067EFC',
    icon: 'piggy',
    description: 'Fondo de tranquilidad y liquidez',
  },
  {
    name: 'Inversión Soulmar',
    percentage: 15,
    color: '#A78BF7',
    icon: 'trending',
    description: 'Crecimiento, equipo y tecnología',
  },
  {
    name: 'Impuestos & Legal',
    percentage: 15,
    color: '#FFC876',
    icon: 'landmark',
    description: 'Provisión fiscal y contable',
  },
  {
    name: 'Gastos Personales',
    percentage: 30,
    color: '#C1FF38',
    icon: 'heart',
    description: 'Estilo de vida y bienestar',
  },
  {
    name: 'Formación Clínica',
    percentage: 10,
    color: '#14B8A6',
    icon: 'graduation',
    description: 'Cursos, libros y especialización',
  },
];

const EXPENSE_CATEGORIES: Array<{
  id: FinanceExpenseCategory;
  label: string;
  dot: string;
}> = [
  { id: 'operacion', label: 'Operación & Software', dot: '#067EFC' },
  { id: 'marketing', label: 'Marketing & Contenido', dot: '#A78BF7' },
  { id: 'consultorio', label: 'Consultorio & Clínica', dot: '#14B8A6' },
  { id: 'impuestos', label: 'Impuestos & Legal', dot: '#FFC876' },
  { id: 'formacion', label: 'Formación', dot: '#EC4899' },
  { id: 'otros', label: 'Otros', dot: '#8DA9C4' },
];

function renderVasijaIcon(iconId: FinanceVasijaIcon, className = 'w-5 h-5') {
  const found = VASIJA_ICON_LIST.find((i) => i.id === iconId);
  const Comp = found?.Icon || PiggyBank;
  return <Comp className={className} />;
}

/** Determina si un hex es claro (como Lima #C1FF38 o Ámbar) para usar Grafito encima */
function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.66;
}

export function FinanzasView() {
  const {
    financeVasijas,
    financeExpenses,
    financeTitheStatus,
    addFinanceVasija,
    updateFinanceVasija,
    deleteFinanceVasija,
    addFinanceExpense,
    updateFinanceExpense,
    deleteFinanceExpense,
    toggleFinanceTithePaid,
    requestConfirm,
    showToast,
    profiles,
  } = useSoulmar();

  // Live Analytics Feed (misma fuente SSE en milisegundos que la pestaña Analytics)
  const [analytics, setAnalytics] = useState<SoulmarAnalyticsPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [streamConnected, setStreamConnected] = useState<boolean>(false);
  const [liveFlash, setLiveFlash] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [activeMonthIndex, setActiveMonthIndex] = useState<number>(0);
  const [expenseCategoryFilter, setExpenseCategoryFilter] = useState<
    FinanceExpenseCategory | 'all'
  >('all');

  // Vasija Modal State
  const [isVasijaModalOpen, setIsVasijaModalOpen] = useState(false);
  const [editingVasija, setEditingVasija] = useState<FinanceVasija | null>(null);
  const [vName, setVName] = useState('');
  const [vPercentage, setVPercentage] = useState<number>(15);
  const [vColor, setVColor] = useState('#067EFC');
  const [vIcon, setVIcon] = useState<FinanceVasijaIcon>('piggy');
  const [vDescription, setVDescription] = useState('');
  const [vError, setVError] = useState<string | null>(null);

  // Expense Modal State
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<FinanceExpense | null>(null);
  const [eTitle, setETitle] = useState('');
  const [eAmount, setEAmount] = useState('');
  const [eCategory, setECategory] = useState<FinanceExpenseCategory>('operacion');
  const [eDate, setEDate] = useState(getBogotaDateString());
  const [eNotes, setENotes] = useState('');
  const [eRecurring, setERecurring] = useState(false);
  const [eError, setEError] = useState<string | null>(null);

  const revisionRef = useRef<number>(0);
  const flashTimerRef = useRef<number | null>(null);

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

  // Conexión en tiempo real (SSE) con Analytics para reflejar sesiones confirmadas al instante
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

    fetchAnalytics(false).then(() => {
      if (active) connectStream();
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

  // Escape key closes open modals
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsVasijaModalOpen(false);
        setIsExpenseModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Construir lista de 12 meses (fallback al mes actual si Analytics aún está cargando)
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

  // ==============================================================================
  // MOTOR CONTABLE INTELIGENTE (Exacto al peso COP, cero errores de redondeo)
  // ==============================================================================
  const monthExpenses = useMemo(() => {
    return financeExpenses
      .filter((e) => e.date.startsWith(activeMonthKey))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [financeExpenses, activeMonthKey]);

  const filteredMonthExpenses = useMemo(() => {
    if (expenseCategoryFilter === 'all') return monthExpenses;
    return monthExpenses.filter((e) => e.category === expenseCategoryFilter);
  }, [monthExpenses, expenseCategoryFilter]);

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

  // Diezmo automático 10% sobre utilidad neta mensual
  const titheAmount = Math.round(netIncome * (TITHE_PERCENT / 100));
  const isTithePaid = Boolean(financeTitheStatus[activeMonthKey]?.paid);

  // Suma de porcentajes en Vasijas personalizadas
  const customVasijasTotalPct = useMemo(
    () => Math.round(financeVasijas.reduce((sum, v) => sum + v.percentage, 0) * 10) / 10,
    [financeVasijas]
  );
  const totalAllocatedPct = Math.round((TITHE_PERCENT + customVasijasTotalPct) * 10) / 10;
  const unallocatedPct = Math.max(0, Math.round((100 - totalAllocatedPct) * 10) / 10);

  // Cálculo exacto por Vasija (mes seleccionado + acumulado 12 meses)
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
      return {
        ...v,
        monthAmount,
        total12M,
      };
    });
  }, [financeVasijas, netIncome, monthlyNetByKey]);

  const customVasijasTotalCOP = useMemo(
    () => vasijasComputed.reduce((sum, v) => sum + v.monthAmount, 0),
    [vasijasComputed]
  );

  // Saldo libre exacto conciliado al peso (Diezmo + Vasijas + Saldo Libre === Ganancia Neta)
  const unallocatedAmount = Math.max(0, netIncome - titheAmount - customVasijasTotalCOP);

  // Gastos recurrentes de meses anteriores que aún no están registrados en el mes activo
  const pendingRecurringTemplates = useMemo(() => {
    const existingKeys = new Set(
      monthExpenses.map((e) => `${e.title.toLowerCase()}|${e.category}`)
    );
    const seen = new Set<string>();
    const list: FinanceExpense[] = [];
    for (const exp of financeExpenses) {
      if (!exp.isRecurring || exp.date.startsWith(activeMonthKey)) continue;
      const key = `${exp.title.toLowerCase()}|${exp.category}`;
      if (!existingKeys.has(key) && !seen.has(key)) {
        seen.add(key);
        list.push(exp);
      }
    }
    return list;
  }, [financeExpenses, monthExpenses, activeMonthKey]);

  // Desglose por categoría de gastos del mes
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

  // Máximo % disponible para el modal de crear/editar vasija
  const maxAvailableForModal = useMemo(() => {
    const usedByOthers = financeVasijas
      .filter((v) => v.id !== editingVasija?.id)
      .reduce((sum, v) => sum + v.percentage, 0);
    return Math.max(0, Math.round((90 - usedByOthers) * 10) / 10);
  }, [financeVasijas, editingVasija]);

  // Handlers de Modales
  const openCreateVasija = () => {
    setEditingVasija(null);
    setVName('');
    const used = financeVasijas.reduce((sum, v) => sum + v.percentage, 0);
    const avail = Math.max(0, Math.round((90 - used) * 10) / 10);
    setVPercentage(Math.min(15, avail > 0 ? avail : 10));
    setVColor(VASIJA_COLORS[financeVasijas.length % VASIJA_COLORS.length].hex);
    setVIcon(VASIJA_ICON_LIST[financeVasijas.length % VASIJA_ICON_LIST.length].id);
    setVDescription('');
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
    setVError(null);
    setIsVasijaModalOpen(true);
  };

  const handleSaveVasija = (e: React.FormEvent) => {
    e.preventDefault();
    setVError(null);
    const result = editingVasija
      ? updateFinanceVasija(editingVasija.id, {
          name: vName,
          percentage: vPercentage,
          color: vColor,
          icon: vIcon,
          description: vDescription,
        })
      : addFinanceVasija({
          name: vName,
          percentage: vPercentage,
          color: vColor,
          icon: vIcon,
          description: vDescription,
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
      description: `Se liberará el ${v.percentage}% asignado para que puedas redistribuirlo en otras vasijas o dejarlo en saldo libre.`,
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
    setEDate(today.startsWith(activeMonthKey) ? today : `${activeMonthKey}-01`);
    setENotes('');
    setERecurring(false);
    setEError(null);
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
    setEError(null);
    setIsExpenseModalOpen(true);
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
    if (editingExpense) {
      updateFinanceExpense(editingExpense.id, {
        title: cleanTitle,
        amount: numericAmount,
        category: eCategory,
        date: eDate,
        notes: eNotes,
        isRecurring: eRecurring,
      });
    } else {
      addFinanceExpense({
        title: cleanTitle,
        amount: numericAmount,
        category: eCategory,
        date: eDate,
        notes: eNotes,
        isRecurring: eRecurring,
      });
    }
    setIsExpenseModalOpen(false);
  };

  const handleDeleteExpense = (exp: FinanceExpense) => {
    requestConfirm({
      title: 'Eliminar gasto',
      itemName: exp.title,
      description: `Se retirarán ${formatCOP(exp.amount)} de los gastos de ${activeMonth.label} y se recalcularán automáticamente el Diezmo y todas las Vasijas.`,
      confirmLabel: 'Eliminar gasto',
      cancelLabel: 'Cancelar',
      tone: 'danger',
      onConfirm: () => deleteFinanceExpense(exp.id),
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
      });
    });
    showToast(
      `${pendingRecurringTemplates.length} ${
        pendingRecurringTemplates.length === 1 ? 'gasto recurrente aplicado' : 'gastos recurrentes aplicados'
      }`
    );
  };

  // Exportar Estado Financiero Mensual en CSV (Excel / Apple Numbers)
  const handleExportCSV = () => {
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const rows: string[] = [
      ['ESTADO FINANCIERO SOULMAR', activeMonth.label].map(esc).join(','),
      '',
      ['RESUMEN GENERAL', 'VALOR (COP)', 'DETALLE'].map(esc).join(','),
      ['Ingresos brutos confirmados', grossIncome, `${sessionsCount} sesiones x ${formatCOP(sessionPrice)}`].map(esc).join(','),
      ['Gastos operativos del mes', totalExpenses, `${monthExpenses.length} movimientos`].map(esc).join(','),
      ['Ganancia neta mensual', rawNetIncome, `${netMarginPct}% margen neto`].map(esc).join(','),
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
      ['LIBRO DE GASTOS DEL MES', 'FECHA', 'CATEGORÍA', 'VALOR (COP)', 'NOTAS'].map(esc).join(','),
      ...monthExpenses.map((exp) => {
        const cat = EXPENSE_CATEGORIES.find((c) => c.id === exp.category)?.label || exp.category;
        return [exp.title, exp.date, cat, exp.amount, exp.notes || ''].map(esc).join(',');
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
    showToast(`Resumen contable de ${activeMonth.label} exportado`);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* 1. HEADER PRINCIPAL — Estándar Apple Silicon Valley */}
      <header className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 pb-3 border-b border-black/5 dark:border-white/10">
        <div>
          <div className="flex items-center flex-wrap gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-black dark:text-white font-title">
              Finanzas
            </h1>
            <span
              role="status"
              aria-live="polite"
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border transition-all duration-300 ${
                error
                  ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20'
                  : liveFlash
                  ? 'bg-gradient-to-r from-[#067EFC] to-[#A78BF7] text-white font-semibold border-white/20 scale-[1.03]'
                  : 'bg-gradient-to-r from-[#067EFC]/10 to-[#A78BF7]/14 text-[#0558B8] dark:text-[#C5D8FF] border-[#067EFC]/25'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  error
                    ? 'bg-amber-500'
                    : liveFlash
                    ? 'bg-[#FFFFFF]'
                    : streamConnected
                    ? 'bg-[#067EFC] animate-pulse'
                    : 'bg-[#A78BF7]'
                }`}
                aria-hidden="true"
              />
              <span>
                {error
                  ? 'Reconectando...'
                  : liveFlash
                  ? 'Ingresos actualizados'
                  : 'Conectado a Analytics'}
              </span>
            </span>
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 font-body">
            Contabilidad inteligente, diezmo automático del 10% y distribución personalizada en Vasijas
          </p>
        </div>

        {/* Controles del Header: Stepper de Mes + Exportar + Nueva Vasija */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Navegador de Mes Inline estilo Apple */}
          <div
            className="inline-flex items-center gap-1 p-1 rounded-full border border-white/25 shadow-[0_6px_18px_rgba(6,126,252,0.20),inset_0_1px_0_rgba(255,255,255,0.28)]"
            style={{
              background:
                'radial-gradient(110% 160% at 8% 10%, rgba(6, 126, 252, 0.95) 0%, rgba(6, 126, 252, 0) 68%), radial-gradient(115% 160% at 96% 92%, rgba(167, 139, 247, 0.92) 0%, rgba(167, 139, 247, 0) 70%), linear-gradient(112deg, #067EFC 0%, #2C78FA 26%, #567BF7 52%, #7D81F6 76%, #A78BF7 100%)',
            }}
          >
            <button
              type="button"
              onClick={() => setActiveMonthIndex((i) => Math.min(monthlyList.length - 1, i + 1))}
              disabled={safeMonthIndex >= monthlyList.length - 1}
              className={`w-6 h-6 rounded-full flex items-center justify-center transition-colors text-white ${
                safeMonthIndex >= monthlyList.length - 1
                  ? 'opacity-40 cursor-not-allowed'
                  : 'hover:bg-white/20 active:scale-95 cursor-pointer'
              }`}
              title="Mes anterior"
              aria-label="Mes anterior"
            >
              <ChevronLeft className="w-3.5 h-3.5 stroke-[2.2]" aria-hidden="true" />
            </button>
            <span className="px-2 text-xs font-semibold text-white min-w-[126px] text-center select-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.14)]">
              {activeMonth.label}
            </span>
            <button
              type="button"
              onClick={() => setActiveMonthIndex((i) => Math.max(0, i - 1))}
              disabled={safeMonthIndex <= 0}
              className={`w-6 h-6 rounded-full flex items-center justify-center transition-colors text-white ${
                safeMonthIndex <= 0
                  ? 'opacity-40 cursor-not-allowed'
                  : 'hover:bg-white/20 active:scale-95 cursor-pointer'
              }`}
              title="Mes siguiente"
              aria-label="Mes siguiente"
            >
              <ChevronRight className="w-3.5 h-3.5 stroke-[2.2]" aria-hidden="true" />
            </button>
          </div>

          {safeMonthIndex > 0 && (
            <button
              type="button"
              onClick={() => setActiveMonthIndex(0)}
              className="px-3 py-2 rounded-full text-xs font-semibold text-[#067EFC] bg-[#067EFC]/10 hover:bg-[#067EFC]/15 transition-colors cursor-pointer"
            >
              Mes actual
            </button>
          )}

          <button
            type="button"
            onClick={() => fetchAnalytics(true)}
            disabled={refreshing}
            className="btn-secondary text-xs py-2 px-3 cursor-pointer disabled:opacity-60"
            title="Sincronizar ingresos con Analytics"
            aria-label="Sincronizar ingresos"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#067EFC]' : ''}`}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            className="btn-secondary text-xs py-2 px-3.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Exportar CSV</span>
          </button>

          <button
            type="button"
            onClick={openCreateVasija}
            className="btn-primary text-xs py-2 px-4 cursor-pointer shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Nueva Vasija</span>
          </button>
        </div>
      </header>

      {/* Error banner si falla la red */}
      {error && (
        <div
          role="alert"
          className="card-perla bg-white dark:bg-[#16161B] p-4 border-rose-200/80 dark:border-rose-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" aria-hidden="true" />
            <p className="text-xs text-neutral-600 dark:text-neutral-300">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => fetchAnalytics(true)}
            className="btn-primary text-xs py-1.5 px-3.5 cursor-pointer shrink-0"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* 2. FILA DE 4 KPIs FINANCIEROS EJECUTIVOS */}
      <section
        aria-label="Resumen financiero mensual"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        {/* KPI 1: Ingresos Confirmados (Live desde Analytics) */}
        <article className="card-perla bg-white dark:bg-[#16161B] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#067EFC]" aria-hidden="true" />
              <h2 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                Ingresos confirmados
              </h2>
            </div>
            <div className="w-8 h-8 rounded-xl bg-[#067EFC]/10 flex items-center justify-center text-[#067EFC]">
              <TrendingUp className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <div>
            <p className="text-2xl sm:text-[26px] font-bold text-black dark:text-white font-title tabular-nums tracking-tight">
              {loading && !analytics ? '—' : formatCOP(grossIncome)}
            </p>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1">
              {sessionsCount} {sessionsCount === 1 ? 'sesión confirmada' : 'sesiones confirmadas'} ·{' '}
              {formatCOP(sessionPrice)} c/u
            </p>
          </div>
        </article>

        {/* KPI 2: Gastos del Mes */}
        <article className="card-perla bg-white dark:bg-[#16161B] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#FFC876]" aria-hidden="true" />
              <h2 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                Gastos operativos
              </h2>
            </div>
            <button
              type="button"
              onClick={openCreateExpense}
              className="w-8 h-8 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 flex items-center justify-center text-amber-600 dark:text-amber-400 transition-colors cursor-pointer"
              title="Registrar nuevo gasto"
              aria-label="Registrar nuevo gasto"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          <div>
            <p className="text-2xl sm:text-[26px] font-bold text-black dark:text-white font-title tabular-nums tracking-tight">
              {formatCOP(totalExpenses)}
            </p>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1">
              {monthExpenses.length}{' '}
              {monthExpenses.length === 1 ? 'movimiento' : 'movimientos'}
              {grossIncome > 0 ? ` · ${expenseRatioPct}% de ingresos` : ''}
            </p>
          </div>
        </article>

        {/* KPI 3: Ganancia Neta Mensual (Base de cálculo para Diezmo y Vasijas) */}
        <article className="card-perla bg-white dark:bg-[#16161B] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className="w-2 h-2 rounded-full bg-[#C1FF38] ring-1 ring-black/15 dark:ring-[#C1FF38]/40"
                aria-hidden="true"
              />
              <h2 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                Ganancia neta mensual
              </h2>
            </div>
            <div className="w-8 h-8 rounded-xl bg-[#C1FF38]/28 dark:bg-[#C1FF38]/16 border border-[#9CD91A]/40 flex items-center justify-center text-[#131314] dark:text-[#C1FF38]">
              <Wallet className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <div>
            <p
              className={`text-2xl sm:text-[26px] font-bold font-title tabular-nums tracking-tight ${
                rawNetIncome < 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-black dark:text-white'
              }`}
            >
              {formatCOP(rawNetIncome)}
            </p>
            <div className="mt-1.5 flex items-center gap-2">
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold tabular-nums ${
                  rawNetIncome < 0
                    ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300'
                    : 'bg-[#C1FF38] text-[#131314]'
                }`}
              >
                {rawNetIncome < 0 ? 'Déficit mensual' : `${netMarginPct}% margen neto`}
              </span>
            </div>
          </div>
        </article>

        {/* KPI 4: Diezmo Automático (10% Fijo) */}
        <article className="card-perla bg-white dark:bg-[#16161B] p-5 flex flex-col justify-between gap-3 relative overflow-hidden">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#A78BF7]" aria-hidden="true" />
              <h2 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                Diezmo automático (10%)
              </h2>
            </div>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#0D0E12] text-white dark:bg-[#FFFFFF] dark:text-[#0D0E12] tabular-nums">
              10%
            </span>
          </div>
          <div>
            <p className="text-2xl sm:text-[26px] font-bold text-black dark:text-white font-title tabular-nums tracking-tight">
              {formatCOP(titheAmount)}
            </p>
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => toggleFinanceTithePaid(activeMonthKey)}
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold transition-all cursor-pointer ${
                  isTithePaid
                    ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20'
                    : 'bg-[#A78BF7]/15 text-[#4A2E9C] dark:text-[#D5C6FF] border border-[#A78BF7]/25 hover:bg-[#A78BF7]/25'
                }`}
              >
                {isTithePaid ? (
                  <>
                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                    <span>Entregado</span>
                  </>
                ) : (
                  <span>Marcar entregado</span>
                )}
              </button>
              <span className="text-[10px] text-neutral-400 tabular-nums">
                12M: {formatCOP(tithe12MTotal)}
              </span>
            </div>
          </div>
        </article>
      </section>

      {/* 3. MAPA VISUAL DE DISTRIBUCIÓN MENSUAL (100% STACKED BAR) */}
      <section className="card-perla bg-white dark:bg-[#16161B] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-black dark:text-white font-title">
              Mapa de Distribución de Ganancia Neta
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              {totalAllocatedPct}% asignado entre Diezmo (10%) y {financeVasijas.length}{' '}
              {financeVasijas.length === 1 ? 'vasija' : 'vasijas'} ·{' '}
              <span className="font-semibold text-neutral-700 dark:text-neutral-200">
                {unallocatedPct}% libre ({formatCOP(unallocatedAmount)})
              </span>
            </p>
          </div>
          <span className="text-xs font-semibold text-neutral-600 dark:text-neutral-300 bg-neutral-100 dark:bg-white/[0.06] px-3 py-1 rounded-full tabular-nums w-fit">
            Base neta: {formatCOP(netIncome)}
          </span>
        </div>

        {/* Barra apilada de 100% */}
        <div
          className="h-4 w-full rounded-full bg-neutral-100 dark:bg-white/[0.08] overflow-hidden flex gap-0.5 p-0.5"
          role="img"
          aria-label={`Distribución del 100% de la ganancia neta: 10% Diezmo, ${customVasijasTotalPct}% en vasijas personalizadas y ${unallocatedPct}% libre`}
        >
          {/* Diezmo 10% */}
          <div
            className="h-full rounded-full bg-[#0D0E12] dark:bg-white transition-all duration-500"
            style={{ width: `${TITHE_PERCENT}%` }}
            title={`Diezmo automático: 10% (${formatCOP(titheAmount)})`}
          />
          {/* Vasijas personalizadas */}
          {vasijasComputed.map((v) => (
            <div
              key={v.id}
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${v.percentage}%`,
                backgroundColor: v.color,
              }}
              title={`${v.name}: ${v.percentage}% (${formatCOP(v.monthAmount)})`}
            />
          ))}
        </div>

        {/* Leyenda interactiva */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs bg-neutral-100/90 dark:bg-white/[0.06] text-neutral-800 dark:text-neutral-200">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0D0E12] dark:bg-white" aria-hidden="true" />
            <span className="font-semibold">Diezmo</span>
            <span className="text-neutral-500 dark:text-neutral-400 tabular-nums">
              10% · {formatCOP(titheAmount)}
            </span>
          </span>

          {vasijasComputed.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => openEditVasija(v)}
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs bg-neutral-100/90 hover:bg-neutral-200/80 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-neutral-800 dark:text-neutral-200 transition-colors cursor-pointer"
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: v.color }}
                aria-hidden="true"
              />
              <span className="font-semibold">{v.name}</span>
              <span className="text-neutral-500 dark:text-neutral-400 tabular-nums">
                {v.percentage}% · {formatCOP(v.monthAmount)}
              </span>
            </button>
          ))}

          {unallocatedPct > 0 && (
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs border border-dashed border-neutral-300 dark:border-white/20 text-neutral-500 dark:text-neutral-400">
              <span className="w-2.5 h-2.5 rounded-full bg-neutral-300 dark:bg-white/25" aria-hidden="true" />
              <span>Saldo libre</span>
              <span className="tabular-nums font-medium">
                {unallocatedPct}% · {formatCOP(unallocatedAmount)}
              </span>
            </span>
          )}
        </div>
      </section>

      {/* 4. SECCIÓN DE VASIJAS (Diezmo 10% + Vasijas personalizadas ilimitadas) */}
      <section aria-label="Mis Vasijas" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-black dark:text-white font-title">
              Vasijas de Distribución
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Crea y personaliza todas las vasijas que desees; cada porcentaje se calcula automáticamente sobre la ganancia neta de {activeMonth.label}.
            </p>
          </div>
          <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400 tabular-nums">
            Disponible para asignar:{' '}
            <strong className="text-black dark:text-white">{unallocatedPct}%</strong>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {/* Vasija Maestra: Diezmo (10% Automático Fijo) */}
          <article className="card-perla bg-white dark:bg-[#16161B] p-6 flex flex-col justify-between gap-5 relative overflow-hidden">
            <div
              className="absolute top-0 left-0 right-0 h-1.5"
              style={{
                background:
                  'linear-gradient(90deg, #0D0E12 0%, #067EFC 52%, #A78BF7 100%)',
              }}
              aria-hidden="true"
            />
            <div className="flex items-start justify-between gap-3 pt-1">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-[#0D0E12] dark:bg-white text-white dark:text-[#0D0E12] flex items-center justify-center shrink-0 shadow-xs">
                  <Sparkles className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-sm font-bold text-black dark:text-white font-title truncate">
                      Diezmo
                    </h3>
                    <Lock className="w-3 h-3 text-neutral-400 shrink-0" aria-hidden="true" />
                  </div>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    Separación automática · 10% fijo mensual
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-[#0D0E12] text-white dark:bg-[#FFFFFF] dark:text-[#0D0E12] tabular-nums shrink-0">
                10%
              </span>
            </div>

            <div className="space-y-1">
              <span className="text-[11px] text-neutral-400 dark:text-neutral-500 block">
                Asignado en {activeMonth.label}
              </span>
              <p className="text-3xl font-bold text-black dark:text-white font-title tabular-nums tracking-tight">
                {formatCOP(titheAmount)}
              </p>
            </div>

            <div className="pt-3 border-t border-black/[0.05] dark:border-white/10 flex items-center justify-between gap-2">
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                Acumulado 12M: <strong className="text-black dark:text-white">{formatCOP(tithe12MTotal)}</strong>
              </span>
              <button
                type="button"
                onClick={() => toggleFinanceTithePaid(activeMonthKey)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                  isTithePaid
                    ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20'
                    : 'bg-neutral-100 hover:bg-neutral-200/80 dark:bg-white/[0.08] dark:hover:bg-white/[0.15] text-black dark:text-white'
                }`}
              >
                {isTithePaid ? (
                  <>
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Entregado</span>
                  </>
                ) : (
                  <span>Marcar entregado</span>
                )}
              </button>
            </div>
          </article>

          {/* Vasijas Personalizadas */}
          {vasijasComputed.map((v) => {
            const light = isLightHex(v.color);
            return (
              <article
                key={v.id}
                className="card-perla bg-white dark:bg-[#16161B] p-6 flex flex-col justify-between gap-5 relative overflow-hidden group"
              >
                {/* Franja superior con color personalizado */}
                <div
                  className="absolute top-0 left-0 right-0 h-1.5"
                  style={{ backgroundColor: v.color }}
                  aria-hidden="true"
                />

                <div className="flex items-start justify-between gap-3 pt-1">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-2xs"
                      style={{
                        backgroundColor: `${v.color}22`,
                        color: light ? '#131314' : v.color,
                        border: `1px solid ${v.color}40`,
                      }}
                    >
                      {renderVasijaIcon(v.icon, 'w-5 h-5')}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-black dark:text-white font-title truncate">
                        {v.name}
                      </h3>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                        {v.description || 'Vasija personalizada'}
                      </p>
                    </div>
                  </div>

                  <span
                    className="px-2.5 py-1 rounded-full text-xs font-bold tabular-nums shrink-0 shadow-2xs"
                    style={{
                      backgroundColor: v.color,
                      color: light ? '#131314' : '#FFFFFF',
                    }}
                  >
                    {v.percentage}%
                  </span>
                </div>

                <div className="space-y-2">
                  <div>
                    <span className="text-[11px] text-neutral-400 dark:text-neutral-500 block">
                      Asignado en {activeMonth.label}
                    </span>
                    <p className="text-3xl font-bold text-black dark:text-white font-title tabular-nums tracking-tight">
                      {formatCOP(v.monthAmount)}
                    </p>
                  </div>

                  <div className="h-1.5 w-full rounded-full bg-neutral-100 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.min(100, v.percentage)}%`,
                        backgroundColor: v.color,
                      }}
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-black/[0.05] dark:border-white/10 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                    Acumulado 12M:{' '}
                    <strong className="text-black dark:text-white">{formatCOP(v.total12M)}</strong>
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditVasija(v)}
                      className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 hover:text-black dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                      title={`Editar ${v.name}`}
                      aria-label={`Editar vasija ${v.name}`}
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteVasija(v)}
                      className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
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

          {/* CTA Card: Agregar Nueva Vasija */}
          <button
            type="button"
            onClick={openCreateVasija}
            disabled={unallocatedPct <= 0}
            className={`rounded-3xl p-6 border-2 border-dashed flex flex-col items-center justify-center text-center gap-3 min-h-[210px] transition-all ${
              unallocatedPct <= 0
                ? 'border-neutral-200 dark:border-white/10 opacity-50 cursor-not-allowed bg-white/40 dark:bg-white/[0.02]'
                : 'border-neutral-300/80 dark:border-white/15 hover:border-[#067EFC] dark:hover:border-[#A78BF7] bg-white/60 hover:bg-white dark:bg-white/[0.02] dark:hover:bg-white/[0.05] cursor-pointer group'
            }`}
          >
            <div className="w-12 h-12 rounded-2xl bg-neutral-100 dark:bg-white/[0.08] group-hover:bg-[#067EFC] group-hover:text-white text-neutral-600 dark:text-neutral-300 flex items-center justify-center transition-all">
              <Plus className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <span className="text-sm font-bold text-black dark:text-white font-title block">
                {unallocatedPct <= 0 ? '100% asignado' : 'Agregar nueva Vasija'}
              </span>
              <span className="text-xs text-neutral-500 dark:text-neutral-400 block max-w-[220px]">
                {unallocatedPct <= 0
                  ? 'Edita el porcentaje de una vasija existente para liberar espacio.'
                  : `Tienes ${unallocatedPct}% (${formatCOP(unallocatedAmount)}) disponible para asignar.`}
              </span>
            </div>
          </button>
        </div>
      </section>

      {/* 5. LIBRO INTELIGENTE DE GASTOS Y CONTABILIDAD */}
      <section className="card-perla bg-white dark:bg-[#16161B] p-6 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-black/[0.05] dark:border-white/10">
          <div>
            <div className="flex items-center gap-2">
              <Receipt className="w-4 h-4 text-[#067EFC]" aria-hidden="true" />
              <h2 className="text-sm sm:text-base font-bold text-black dark:text-white font-title">
                Libro de Gastos y Contabilidad · {activeMonth.label}
              </h2>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Registra egresos operativos para calcular automáticamente tu utilidad neta, Diezmo (10%) y Vasijas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {pendingRecurringTemplates.length > 0 && (
              <button
                type="button"
                onClick={handleApplyRecurringExpenses}
                className="btn-secondary text-xs py-2 px-3.5 cursor-pointer"
              >
                <Repeat className="w-3.5 h-3.5 text-[#067EFC]" aria-hidden="true" />
                <span>Aplicar recurrentes ({pendingRecurringTemplates.length})</span>
              </button>
            )}

            <button
              type="button"
              onClick={openCreateExpense}
              className="btn-primary text-xs py-2 px-4 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Registrar gasto</span>
            </button>
          </div>
        </div>

        {/* Filtros de Categoría en Píldoras */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          <button
            type="button"
            onClick={() => setExpenseCategoryFilter('all')}
            className={`px-3 py-1 rounded-full text-xs font-medium shrink-0 transition-all cursor-pointer ${
              expenseCategoryFilter === 'all'
                ? 'bg-[#0D0E12] text-white dark:bg-[#FFFFFF] dark:text-[#0D0E12] font-semibold'
                : 'bg-neutral-100 hover:bg-neutral-200/80 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-neutral-600 dark:text-neutral-300'
            }`}
          >
            Todos ({monthExpenses.length})
          </button>
          {EXPENSE_CATEGORIES.map((cat) => {
            const count = monthExpenses.filter((e) => e.category === cat.id).length;
            const isSelected = expenseCategoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setExpenseCategoryFilter(cat.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium shrink-0 transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#0D0E12] text-white dark:bg-[#FFFFFF] dark:text-[#0D0E12] font-semibold'
                    : 'bg-neutral-100 hover:bg-neutral-200/80 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-neutral-600 dark:text-neutral-300'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: cat.dot }}
                  aria-hidden="true"
                />
                <span>{cat.label}</span>
                {count > 0 && <span className="opacity-70 tabular-nums">({count})</span>}
              </button>
            );
          })}
        </div>

        {/* Mini barras por categoría si existen gastos */}
        {expenseCategoryBreakdown.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {expenseCategoryBreakdown.map((cat) => (
              <div
                key={cat.id}
                className="p-3.5 rounded-2xl bg-[#F9F9FB] dark:bg-white/[0.04] border border-black/[0.05] dark:border-white/10 space-y-2"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-black dark:text-white flex items-center gap-1.5 truncate">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: cat.dot }}
                      aria-hidden="true"
                    />
                    {cat.label}
                  </span>
                  <span className="font-bold text-black dark:text-white tabular-nums shrink-0">
                    {formatCOP(cat.amount)}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-neutral-200/70 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${Math.max(6, cat.pct)}%`, backgroundColor: cat.dot }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Lista de Movimientos de Gasto */}
        {filteredMonthExpenses.length === 0 ? (
          <div className="py-10 text-center space-y-2.5">
            <div className="w-11 h-11 rounded-2xl bg-neutral-100 dark:bg-white/[0.06] flex items-center justify-center mx-auto text-neutral-400">
              <Receipt className="w-5 h-5" aria-hidden="true" />
            </div>
            <p className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
              Sin gastos registrados en {activeMonth.label}
            </p>
            <p className="text-xs text-neutral-400 dark:text-neutral-500 max-w-md mx-auto">
              Mientras no haya egresos, el 100% de tus ingresos confirmados en Analytics entra directamente como ganancia neta para el Diezmo y tus Vasijas.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-black/[0.05] dark:divide-white/10">
            {filteredMonthExpenses.map((exp) => {
              const catMeta =
                EXPENSE_CATEGORIES.find((c) => c.id === exp.category) || EXPENSE_CATEGORIES[5];
              const author = profiles.find((p) => p.id === exp.createdBy);
              return (
                <div
                  key={exp.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-neutral-50/70 dark:hover:bg-white/[0.03] px-3 -mx-3 rounded-2xl transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0"
                      style={{ backgroundColor: catMeta.dot }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs sm:text-sm font-semibold text-black dark:text-white truncate">
                          {exp.title}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-neutral-100 dark:bg-white/[0.08] text-neutral-600 dark:text-neutral-300">
                          {catMeta.label}
                        </span>
                        {exp.isRecurring && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#067EFC]/10 text-[#0558B8] dark:text-[#9BCAFF]">
                            <Repeat className="w-2.5 h-2.5" aria-hidden="true" />
                            Mensual
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-0.5">
                        {formatShortDate(exp.date)}
                        {author ? ` · ${author.name}` : ''}
                        {exp.notes ? ` · ${exp.notes}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <span className="text-sm font-bold text-black dark:text-white font-title tabular-nums">
                      -{formatCOP(exp.amount)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditExpense(exp)}
                        className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 hover:text-black dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                        aria-label={`Editar gasto ${exp.title}`}
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteExpense(exp)}
                        className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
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

        {/* Conciliación Contable Mensual (P&L Balanceado al peso) */}
        <div className="pt-4 border-t border-black/[0.05] dark:border-white/10 grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
          <div className="p-3 rounded-2xl bg-[#F9F9FB] dark:bg-white/[0.04]">
            <span className="text-[10px] text-neutral-400 block">Ingresos</span>
            <span className="font-bold text-black dark:text-white tabular-nums">
              {formatCOP(grossIncome)}
            </span>
          </div>
          <div className="p-3 rounded-2xl bg-[#F9F9FB] dark:bg-white/[0.04]">
            <span className="text-[10px] text-neutral-400 block">Gastos</span>
            <span className="font-bold text-black dark:text-white tabular-nums">
              -{formatCOP(totalExpenses)}
            </span>
          </div>
          <div className="p-3 rounded-2xl bg-[#F9F9FB] dark:bg-white/[0.04]">
            <span className="text-[10px] text-neutral-400 block">Diezmo (10%)</span>
            <span className="font-bold text-black dark:text-white tabular-nums">
              {formatCOP(titheAmount)}
            </span>
          </div>
          <div className="p-3 rounded-2xl bg-[#F9F9FB] dark:bg-white/[0.04]">
            <span className="text-[10px] text-neutral-400 block">
              Vasijas ({customVasijasTotalPct}%)
            </span>
            <span className="font-bold text-black dark:text-white tabular-nums">
              {formatCOP(customVasijasTotalCOP)}
            </span>
          </div>
          <div className="p-3 rounded-2xl bg-[#0D0E12] text-white col-span-2 sm:col-span-1">
            <span className="text-[10px] text-white/70 block">
              Saldo libre ({unallocatedPct}%)
            </span>
            <span className="font-bold text-white tabular-nums">
              {formatCOP(unallocatedAmount)}
            </span>
          </div>
        </div>
      </section>

      {/* ========================================================================
          MODAL 1: CREAR / EDITAR VASIJA (Apple Glassmorphic)
          ======================================================================== */}
      {isVasijaModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="vasija-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 dark:bg-black/75 backdrop-blur-md animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsVasijaModalOpen(false);
          }}
        >
          <div className="w-full max-w-lg bg-white/95 dark:bg-[#1C1C22]/95 backdrop-blur-2xl rounded-[28px] border border-black/[0.08] dark:border-white/[0.12] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-6 py-4 border-b border-black/[0.05] dark:border-white/10 flex items-center justify-between">
              <div>
                <h3
                  id="vasija-modal-title"
                  className="text-base font-bold text-black dark:text-white font-title"
                >
                  {editingVasija ? 'Editar Vasija' : 'Crear nueva Vasija'}
                </h3>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Asigna un porcentaje de tus ganancias netas mensuales (máx. disponible: {maxAvailableForModal}%)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsVasijaModalOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 hover:text-black dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/10 cursor-pointer"
                aria-label="Cerrar modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveVasija} className="p-6 space-y-5 overflow-y-auto">
              {/* Sugerencias rápidas al crear */}
              {!editingVasija && (
                <div className="space-y-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                    Plantillas rápidas
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {VASIJA_PRESETS.map((preset) => (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() => {
                          setVName(preset.name);
                          setVPercentage(Math.min(preset.percentage, maxAvailableForModal || 5));
                          setVColor(preset.color);
                          setVIcon(preset.icon);
                          setVDescription(preset.description);
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-neutral-100 hover:bg-neutral-200/80 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-neutral-700 dark:text-neutral-200 transition-colors cursor-pointer"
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

              {/* Nombre y Descripción */}
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="vasija-name"
                    className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1.5"
                  >
                    Nombre de la Vasija
                  </label>
                  <input
                    id="vasija-name"
                    type="text"
                    required
                    value={vName}
                    onChange={(e) => setVName(e.target.value)}
                    placeholder="Ej: Ahorro, Impuestos, Inversión, Viajes..."
                    className="w-full px-4 py-2.5 rounded-2xl bg-[#F9F9FB] dark:bg-[#14141A] border border-black/[0.08] dark:border-white/12 text-xs font-medium text-black dark:text-white"
                  />
                </div>

                <div>
                  <label
                    htmlFor="vasija-desc"
                    className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1.5"
                  >
                    Propósito (opcional)
                  </label>
                  <input
                    id="vasija-desc"
                    type="text"
                    value={vDescription}
                    onChange={(e) => setVDescription(e.target.value)}
                    placeholder="Ej: Fondo de emergencia o proyectos futuros"
                    className="w-full px-4 py-2.5 rounded-2xl bg-[#F9F9FB] dark:bg-[#14141A] border border-black/[0.08] dark:border-white/12 text-xs text-black dark:text-white"
                  />
                </div>
              </div>

              {/* Porcentaje con Slider + Entrada directa + Vista Previa en COP */}
              <div className="p-4 rounded-2xl bg-[#F9F9FB] dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/10 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <label
                    htmlFor="vasija-pct"
                    className="text-xs font-semibold text-neutral-700 dark:text-neutral-200"
                  >
                    Porcentaje asignado
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      id="vasija-pct"
                      type="number"
                      min={0.5}
                      max={Math.max(0.5, maxAvailableForModal)}
                      step={0.5}
                      value={vPercentage}
                      onChange={(e) => setVPercentage(Number(e.target.value))}
                      className="w-20 px-2.5 py-1 rounded-xl text-center text-sm font-bold tabular-nums bg-white dark:bg-[#16161B] border border-black/10 dark:border-white/15 text-black dark:text-white"
                    />
                    <span className="text-xs font-bold text-neutral-500">%</span>
                  </div>
                </div>

                <input
                  type="range"
                  min={0.5}
                  max={Math.max(0.5, maxAvailableForModal)}
                  step={0.5}
                  value={Math.min(vPercentage || 0.5, Math.max(0.5, maxAvailableForModal))}
                  onChange={(e) => setVPercentage(Number(e.target.value))}
                  aria-label="Deslizador de porcentaje para la vasija"
                  className="w-full accent-[#067EFC] cursor-pointer"
                />

                <div className="flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400">
                  <span>
                    En {activeMonth.label} equivale a:{' '}
                    <strong className="text-black dark:text-white tabular-nums">
                      {formatCOP(Math.round(netIncome * ((vPercentage || 0) / 100)))}
                    </strong>
                  </span>
                  <span className="tabular-nums">Máx: {maxAvailableForModal}%</span>
                </div>
              </div>

              {/* Personalización de Color */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block">
                  Color personalizado
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {VASIJA_COLORS.map((c) => {
                    const selected = vColor.toLowerCase() === c.hex.toLowerCase();
                    return (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => setVColor(c.hex)}
                        title={c.label}
                        aria-label={`Color ${c.label}`}
                        className={`w-8 h-8 rounded-full flex items-center justify-center transition-transform cursor-pointer border ${
                          selected
                            ? 'scale-110 ring-2 ring-offset-2 ring-black dark:ring-white dark:ring-offset-[#1C1C22] border-black/10'
                            : 'border-black/10 dark:border-white/15 hover:scale-105'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      >
                        {selected && (
                          <Check
                            className={`w-4 h-4 stroke-[2.5] ${
                              isLightHex(c.hex) ? 'text-[#131314]' : 'text-white'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}

                  {/* Selector de color libre (cualquier color) */}
                  <label
                    className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-white/10 border border-dashed border-neutral-400 dark:border-white/30 flex items-center justify-center cursor-pointer hover:scale-105 transition-transform relative overflow-hidden"
                    title="Elegir cualquier color personalizado"
                  >
                    <Palette className="w-3.5 h-3.5 text-neutral-600 dark:text-neutral-300 pointer-events-none" />
                    <input
                      type="color"
                      value={vColor}
                      onChange={(e) => setVColor(e.target.value)}
                      className="opacity-0 absolute inset-0 cursor-pointer"
                      aria-label="Elegir color personalizado"
                    />
                  </label>
                </div>
              </div>

              {/* Selector de Ícono */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block">
                  Ícono de la Vasija
                </span>
                <div className="grid grid-cols-5 gap-2">
                  {VASIJA_ICON_LIST.map(({ id, label, Icon }) => {
                    const active = vIcon === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setVIcon(id)}
                        className={`p-2.5 rounded-2xl flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-all cursor-pointer border ${
                          active
                            ? 'bg-[#0D0E12] text-white border-[#0D0E12] dark:bg-[#FFFFFF] dark:text-[#0D0E12] dark:border-white'
                            : 'bg-[#F9F9FB] dark:bg-white/[0.04] text-neutral-600 dark:text-neutral-300 border-black/[0.05] dark:border-white/10 hover:bg-neutral-100 dark:hover:bg-white/[0.08]'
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
                  className="btn-secondary text-xs py-2 px-4 cursor-pointer"
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary text-xs py-2 px-5 cursor-pointer">
                  {editingVasija ? 'Guardar cambios' : 'Crear Vasija'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================
          MODAL 2: REGISTRAR / EDITAR GASTO (Apple Glassmorphic)
          ======================================================================== */}
      {isExpenseModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="expense-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 dark:bg-black/75 backdrop-blur-md animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsExpenseModalOpen(false);
          }}
        >
          <div className="w-full max-w-md bg-white/95 dark:bg-[#1C1C22]/95 backdrop-blur-2xl rounded-[28px] border border-black/[0.08] dark:border-white/[0.12] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-6 py-4 border-b border-black/[0.05] dark:border-white/10 flex items-center justify-between">
              <div>
                <h3
                  id="expense-modal-title"
                  className="text-base font-bold text-black dark:text-white font-title"
                >
                  {editingExpense ? 'Editar gasto' : 'Registrar gasto operativo'}
                </h3>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Se descuenta automáticamente para calcular tu ganancia neta mensual
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsExpenseModalOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 hover:text-black dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/10 cursor-pointer"
                aria-label="Cerrar modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveExpense} className="p-6 space-y-4 overflow-y-auto">
              <div>
                <label
                  htmlFor="exp-title"
                  className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1.5"
                >
                  Concepto del gasto
                </label>
                <input
                  id="exp-title"
                  type="text"
                  required
                  value={eTitle}
                  onChange={(e) => setETitle(e.target.value)}
                  placeholder="Ej: Suscripción Google Workspace, Pauta Meta Ads..."
                  className="w-full px-4 py-2.5 rounded-2xl bg-[#F9F9FB] dark:bg-[#14141A] border border-black/[0.08] dark:border-white/12 text-xs font-medium text-black dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="exp-amount"
                    className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1.5"
                  >
                    Valor (COP)
                  </label>
                  <input
                    id="exp-amount"
                    type="text"
                    inputMode="numeric"
                    required
                    value={eAmount}
                    onChange={(e) => setEAmount(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="50000"
                    className="w-full px-4 py-2.5 rounded-2xl bg-[#F9F9FB] dark:bg-[#14141A] border border-black/[0.08] dark:border-white/12 text-xs font-bold tabular-nums text-black dark:text-white"
                  />
                  {eAmount && (
                    <span className="text-[10px] text-neutral-400 mt-1 block tabular-nums">
                      {formatCOP(parseInt(eAmount, 10) || 0)}
                    </span>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="exp-date"
                    className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1.5"
                  >
                    Fecha
                  </label>
                  <input
                    id="exp-date"
                    type="date"
                    required
                    value={eDate}
                    onChange={(e) => setEDate(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-2xl bg-[#F9F9FB] dark:bg-[#14141A] border border-black/[0.08] dark:border-white/12 text-xs text-black dark:text-white"
                  />
                </div>
              </div>

              {/* Categoría en píldoras Apple (sin <select> nativo) */}
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block">
                  Categoría contable
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {EXPENSE_CATEGORIES.map((cat) => {
                    const active = eCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setECategory(cat.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium transition-all cursor-pointer ${
                          active
                            ? 'bg-[#0D0E12] text-white dark:bg-[#FFFFFF] dark:text-[#0D0E12] font-semibold'
                            : 'bg-neutral-100 hover:bg-neutral-200/80 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-neutral-600 dark:text-neutral-300'
                        }`}
                      >
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: cat.dot }}
                        />
                        {cat.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="exp-notes"
                  className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1.5"
                >
                  Nota o soporte (opcional)
                </label>
                <input
                  id="exp-notes"
                  type="text"
                  value={eNotes}
                  onChange={(e) => setENotes(e.target.value)}
                  placeholder="Ej: Factura #1042 · Pago con tarjeta"
                  className="w-full px-4 py-2.5 rounded-2xl bg-[#F9F9FB] dark:bg-[#14141A] border border-black/[0.08] dark:border-white/12 text-xs text-black dark:text-white"
                />
              </div>

              {/* Toggle Gasto Recurrente */}
              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[#F9F9FB] dark:bg-white/[0.04] border border-black/[0.05] dark:border-white/10">
                <div>
                  <span className="text-xs font-semibold text-black dark:text-white block">
                    Gasto fijo mensual
                  </span>
                  <span className="text-[11px] text-neutral-400">
                    Permite replicarlo en 1 clic en meses futuros
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={eRecurring}
                  onClick={() => setERecurring(!eRecurring)}
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
                    eRecurring ? 'bg-[#067EFC]' : 'bg-neutral-300 dark:bg-white/20'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-[#FFFFFF] shadow-xs transition-transform ${
                      eRecurring ? 'translate-x-5' : 'translate-x-0'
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
                  className="btn-secondary text-xs py-2 px-4 cursor-pointer"
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary text-xs py-2 px-5 cursor-pointer">
                  {editingExpense ? 'Guardar cambios' : 'Registrar gasto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
