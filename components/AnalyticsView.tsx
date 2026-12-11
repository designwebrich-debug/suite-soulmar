'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Calendar,
  TrendingUp,
  Clock,
  Search,
  RefreshCw,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  AlertCircle,
  Sparkles,
  X,
} from 'lucide-react';
import { getWeekMonday, parseBogotaDate, getBogotaDateString } from '@/lib/date-utils';
import type { SoulmarAnalyticsPayload } from '@/lib/analytics-types';

type TimePeriod = 'semana' | 'mes' | 'año';
type StatusFilter = 'todos' | 'confirmed' | 'pending' | 'cancelled';
type RevenueTab = 'current' | 'weekly' | 'monthly';

interface TimelineAppointment {
  date: string;
  time: string;
  status: 'pending' | 'confirmed' | 'cancelled' | 'no_show';
  reason: string;
  patientName?: string;
}

const getPatientInitials = (name?: string): string => {
  const clean = (name || '').trim();
  if (!clean) return 'PS';
  const parts = clean.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
};

interface PointData {
  index: number;
  label: string;
  fullLabel: string;
  dateKey: string;
  items: TimelineAppointment[];
}

const STATUS_PILLS: Array<{ id: StatusFilter; label: string; dotColor?: string }> = [
  { id: 'todos', label: 'Todas las citas (Fusión)' },
  { id: 'confirmed', label: 'Confirmadas', dotColor: '#067EFC' },
  { id: 'pending', label: 'Pendientes', dotColor: '#F59E0B' },
  { id: 'cancelled', label: 'Canceladas', dotColor: '#F43F5E' },
];

const STATUS_BADGE_MAP: Record<
  TimelineAppointment['status'],
  { label: string; cls: string }
> = {
  confirmed: {
    label: 'Confirmada',
    cls: 'bg-[#067EFC]/12 text-[#0558B8] dark:text-[#9BCAFF] border border-[#067EFC]/25',
  },
  pending: {
    label: 'Pendiente',
    cls: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20',
  },
  cancelled: {
    label: 'Cancelada',
    cls: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/20',
  },
  no_show: {
    label: 'No asistió',
    cls: 'bg-neutral-500/10 text-neutral-600 dark:text-neutral-300 border border-neutral-500/20',
  },
};

const formatCOP = (val: number): string => {
  return `$${Math.round(val).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')} COP`;
};

const formatShortDatePill = (ymd: string): string => {
  if (!ymd) return '';
  const parts = ymd.split('-');
  if (parts.length !== 3) return ymd;
  const d = new Date(
    Date.UTC(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10), 12, 0, 0)
  );
  return new Intl.DateTimeFormat('es-CO', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(d);
};

const formatSyncTimeBogota = (iso?: string): string => {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('es-CO', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
      timeZone: 'America/Bogota',
    }).format(new Date(iso));
  } catch {
    return '';
  }
};

/**
 * Curva cúbica monótona de Fritsch–Carlson (idéntica a DailyPublicationsChart.tsx)
 * para ondas orgánicas suaves sin sobrepasos debajo del eje base.
 */
function buildFluidMonotonePath(pts: Array<{ x: number; y: number }>): string {
  const n = pts.length;
  if (n === 0) return '';
  if (n === 1) return `M ${pts[0].x} ${pts[0].y}`;

  const secants: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = pts[i + 1].x - pts[i].x;
    const dy = pts[i + 1].y - pts[i].y;
    secants.push(dx !== 0 ? dy / dx : 0);
  }

  const tangents: number[] = [];
  for (let i = 0; i < n; i++) {
    if (i === 0) {
      tangents.push(secants[0] || 0);
    } else if (i === n - 1) {
      tangents.push(secants[n - 2] || 0);
    } else {
      const s0 = secants[i - 1];
      const s1 = secants[i];
      if (s0 * s1 <= 0) {
        tangents.push(0);
      } else {
        tangents.push((2 * s0 * s1) / (s0 + s1));
      }
    }
  }

  let path = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < n - 1; i++) {
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const dx = p2.x - p1.x;
    const cp1x = p1.x + dx / 3;
    const cp1y = p1.y + tangents[i] * (dx / 3);
    const cp2x = p2.x - dx / 3;
    const cp2y = p2.y - tangents[i + 1] * (dx / 3);
    path += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
  }
  return path;
}

export function AnalyticsView() {
  const [data, setData] = useState<SoulmarAnalyticsPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [liveFlash, setLiveFlash] = useState<boolean>(false);
  const [streamConnected, setStreamConnected] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Chart Controls (mirroring DailyPublicationsChart.tsx in Tablero)
  const [period, setPeriod] = useState<TimePeriod>('semana');
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [selectedStatus, setSelectedStatus] = useState<StatusFilter>('todos');
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  // Revenue & Popover State
  const [revenueTab, setRevenueTab] = useState<RevenueTab>('current');
  const [activeMonthIndex, setActiveMonthIndex] = useState<number>(0);
  const [openPopover, setOpenPopover] = useState<'reasons' | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const revisionRef = useRef<number>(0);
  const flashTimerRef = useRef<number | null>(null);

  const triggerLiveFlash = useCallback(() => {
    setLiveFlash(true);
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => setLiveFlash(false), 1800);
  }, []);

  // Close popovers on outside click / Escape
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenPopover(null);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpenPopover(null);
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const fetchAnalytics = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      try {
        const res = await fetch('/api/analytics', {
          method: 'GET',
          cache: 'no-store',
        });
        const json = await res.json();
        if (!res.ok || !json?.ok) {
          setError(json?.error || 'No fue posible sincronizar con soulmar.org.');
        } else {
          const payload = json as SoulmarAnalyticsPayload;
          setData(payload);
          if (typeof payload.revision === 'number' && payload.revision > revisionRef.current) {
            revisionRef.current = payload.revision;
          }
          setError(null);
          if (isManual) triggerLiveFlash();
        }
      } catch {
        setError('Error de red al conectar con el servidor de analíticas.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [triggerLiveFlash]
  );

  // Carga inicial + SSE en tiempo real (sub-segundo) + re-sincronización al enfocar ventana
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
            setData(payload);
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
      if (document.visibilityState === 'visible') {
        fetchAnalytics(false);
      }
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

    const handleFocus = () => {
      fetchAnalytics(false);
    };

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

  // Agregación de datos idéntica a DailyPublicationsChart.tsx (Semana / Mes / Año + Estado + Año)
  const pointsData: PointData[] = useMemo(() => {
    if (!data) return [];

    const allItems: TimelineAppointment[] = Array.isArray(data.timelineItems)
      ? data.timelineItems
      : [];

    const matchesStatus = (item: TimelineAppointment): boolean => {
      if (selectedStatus === 'todos') return item.status !== 'cancelled' && item.status !== 'no_show';
      if (selectedStatus === 'cancelled') {
        return item.status === 'cancelled' || item.status === 'no_show';
      }
      return item.status === selectedStatus;
    };

    const filteredItems = allItems.filter(matchesStatus);
    const todayStr = data.todayDate || getBogotaDateString();
    const currentMonday = getWeekMonday(todayStr);

    // Modo A: SEMANA (7 días de la semana operativa lunes-domingo)
    if (period === 'semana') {
      const mondayDate = parseBogotaDate(currentMonday);
      const dayNames = [
        { short: 'LUN', full: 'Lunes' },
        { short: 'MAR', full: 'Martes' },
        { short: 'MIÉ', full: 'Miércoles' },
        { short: 'JUE', full: 'Jueves' },
        { short: 'VIE', full: 'Viernes' },
        { short: 'SÁB', full: 'Sábado' },
        { short: 'DOM', full: 'Domingo' },
      ];

      return dayNames.map((dName, idx) => {
        const d = new Date(mondayDate);
        d.setUTCDate(mondayDate.getUTCDate() + idx);
        const dateStr = getBogotaDateString(d);
        const items = filteredItems.filter((item) => item.date === dateStr);

        const dayNum = d.getUTCDate();
        const monthShort = new Intl.DateTimeFormat('es-CO', {
          timeZone: 'UTC',
          month: 'short',
        }).format(d);

        return {
          index: idx,
          label: dName.short,
          fullLabel: `${dName.full} (${dayNum} ${monthShort} ${d.getUTCFullYear()})`,
          dateKey: dateStr,
          items,
        };
      });
    }

    // Modo B: MES (4 semanas operativas del mes actual en el año seleccionado)
    if (period === 'mes') {
      const todayMonthNum = parseInt(todayStr.split('-')[1] || '12', 10);
      const monthPadded = String(todayMonthNum).padStart(2, '0');
      const daysInMonth = new Date(Date.UTC(selectedYear, todayMonthNum, 0)).getUTCDate();
      const monthShort = new Intl.DateTimeFormat('es-CO', {
        month: 'short',
        timeZone: 'UTC',
      })
        .format(new Date(Date.UTC(selectedYear, todayMonthNum - 1, 15, 12, 0, 0)))
        .replace(/\.$/, '');

      const weeks = [
        { label: 'Sem 1', range: `1 - 7 ${monthShort}`, start: 1, end: 7 },
        { label: 'Sem 2', range: `8 - 14 ${monthShort}`, start: 8, end: 14 },
        { label: 'Sem 3', range: `15 - 21 ${monthShort}`, start: 15, end: 21 },
        { label: 'Sem 4', range: `22 - ${daysInMonth} ${monthShort}`, start: 22, end: daysInMonth },
      ];

      return weeks.map((w, idx) => {
        const prefix = `${selectedYear}-${monthPadded}`;
        const items = filteredItems.filter((item) => {
          if (!item.date.startsWith(prefix)) return false;
          const day = parseInt(item.date.split('-')[2], 10);
          return day >= w.start && day <= w.end;
        });

        return {
          index: idx,
          label: w.label,
          fullLabel: `${w.label} (${w.range} ${selectedYear})`,
          dateKey: `${prefix}-w${idx + 1}`,
          items,
        };
      });
    }

    // Modo C: AÑO (12 meses del año seleccionado)
    const monthNames = [
      'ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN',
      'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC',
    ];
    const fullMonthNames = [
      'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
    ];

    return monthNames.map((mShort, idx) => {
      const monthNumberStr = String(idx + 1).padStart(2, '0');
      const prefix = `${selectedYear}-${monthNumberStr}`;
      const items = filteredItems.filter((item) => item.date.startsWith(prefix));

      return {
        index: idx,
        label: mShort,
        fullLabel: `${fullMonthNames[idx]} ${selectedYear}`,
        dateKey: prefix,
        items,
      };
    });
  }, [data, period, selectedYear, selectedStatus]);

  const selectedPoint = selectedIndex !== null ? pointsData[selectedIndex] ?? null : null;
  const hoveredPoint = hoveredIndex !== null ? pointsData[hoveredIndex] ?? null : null;

  // Geometría SVG idéntica a DailyPublicationsChart.tsx
  const width = 800;
  const height = 190;
  const paddingX = 45;
  const paddingYTop = 40;
  const paddingYBottom = 45;
  const chartHeight = height - paddingYTop - paddingYBottom;

  const maxVal = Math.max(3, ...pointsData.map((d) => d.items.length));
  const numPoints = pointsData.length;
  const stepX = (width - 2 * paddingX) / (numPoints - 1 || 1);

  const points = useMemo(
    () =>
      pointsData.map((d, i) => {
        const x = paddingX + i * stepX;
        const yRatio = d.items.length / maxVal;
        const y = height - paddingYBottom - yRatio * chartHeight;
        return { x, y, count: d.items.length, data: d };
      }),
    [pointsData, stepX, maxVal, chartHeight]
  );

  const wavePath = useMemo(() => buildFluidMonotonePath(points), [points]);
  const areaWavePath = useMemo(() => {
    if (points.length === 0) return '';
    return `${wavePath} L ${points[points.length - 1].x} ${height - paddingYBottom} L ${points[0].x} ${height - paddingYBottom} Z`;
  }, [points, wavePath]);

  // Mes seleccionado para el detalle de Ingresos (inline Apple stepper, 0 = mes en curso)
  const monthlyList = data?.revenue?.monthlyData || [];
  const safeMonthIndex = Math.min(activeMonthIndex, Math.max(0, monthlyList.length - 1));
  const activeRevenueMonth = monthlyList[safeMonthIndex] || null;
  const prevRevenueMonth = monthlyList[safeMonthIndex + 1] || null;

  const monthDelta = useMemo(() => {
    if (!activeRevenueMonth || !prevRevenueMonth) return null;
    const curr = activeRevenueMonth.revenue;
    const prev = prevRevenueMonth.revenue;
    const prevShort = (prevRevenueMonth.shortLabel || prevRevenueMonth.label.slice(0, 3)).toLowerCase();
    if (curr === 0 && prev === 0) return null;
    if (prev === 0 && curr > 0) {
      return { label: `Nuevo vs ${prevShort}`, tone: 'up' as const };
    }
    const diffPct = Math.round(((curr - prev) / prev) * 100);
    if (diffPct === 0) {
      return { label: `Igual vs ${prevShort}`, tone: 'flat' as const };
    }
    return {
      label: `${diffPct > 0 ? '+' : ''}${diffPct}% vs ${prevShort}`,
      tone: diffPct > 0 ? ('up' as const) : ('down' as const),
    };
  }, [activeRevenueMonth, prevRevenueMonth]);

  const maxWeeklyRevenue = useMemo(() => {
    const weeks = data?.revenue?.weeklyData || [];
    return Math.max(...weeks.map((w) => w.revenue), 120000);
  }, [data?.revenue?.weeklyData]);

  const maxMonthlyRevenue = useMemo(() => {
    return Math.max(...monthlyList.map((m) => m.revenue), 120000);
  }, [monthlyList]);

  return (
    <div ref={containerRef} className="space-y-6 animate-in fade-in duration-200">
      {/* 1. Header Principal — Línea Gráfica Oficial Suite Soulmar */}
      <header className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-3 border-b border-black/5 dark:border-white/10">
        <div>
          <div className="flex items-center flex-wrap gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-black dark:text-white font-title">
              Analytics
            </h1>
            <span
              role="status"
              aria-live="polite"
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border transition-all duration-300 ${
                error
                  ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20'
                  : liveFlash
                  ? 'bg-gradient-to-r from-[#067EFC] to-[#A78BF7] text-[#131314] font-semibold border-white/20 scale-[1.03]'
                  : 'bg-gradient-to-r from-[#067EFC]/10 to-[#A78BF7]/14 text-[#0558B8] dark:text-[#C5D8FF] border-[#067EFC]/25'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  error
                    ? 'bg-amber-500'
                    : liveFlash
                    ? 'bg-[#131314]'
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
                  ? 'Sincronizado ahora'
                  : 'En vivo · soulmar.org'}
              </span>
            </span>
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 font-body">
            Rendimiento clínico, agenda e ingresos de soulmar.org actualizados en tiempo real
            {data?.connectivity.syncedAt && (
              <span className="text-neutral-400 dark:text-neutral-500">
                {' '}
                · {formatSyncTimeBogota(data.connectivity.syncedAt)}
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data && (
            <div
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-medium bg-white dark:bg-[#16161B] text-neutral-700 dark:text-neutral-200 border border-black/[0.08] dark:border-white/10 shadow-2xs"
              title="Estado de integración con Google Calendar en soulmar.org"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  data.connectivity.googleCalendarConfigured
                    ? 'bg-gradient-to-r from-[#067EFC] to-[#A78BF7]'
                    : 'bg-amber-400'
                }`}
                aria-hidden="true"
              />
              <span>
                {data.connectivity.googleCalendarConfigured
                  ? 'Google Calendar conectado'
                  : 'Google Calendar pendiente'}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={() => fetchAnalytics(true)}
            disabled={refreshing}
            className="btn-secondary text-xs py-2 px-3.5 cursor-pointer disabled:opacity-60"
            aria-label="Actualizar datos de Analytics"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#067EFC]' : ''}`}
              aria-hidden="true"
            />
            <span>{refreshing ? 'Sincronizando' : 'Actualizar'}</span>
          </button>

          <a
            href="https://www.soulmar.org/admin"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary text-xs py-2 px-4 shadow-xs"
          >
            <span>Abrir panel web</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      </header>

      {/* Banner de Error */}
      {error && (
        <div
          role="alert"
          className="card-perla bg-white dark:bg-[#16161B] p-4 sm:p-5 border-rose-200/80 dark:border-rose-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-full bg-rose-500/10 flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0">
              <AlertCircle className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-semibold text-black dark:text-white">
                Conexión interrumpida con soulmar.org
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => fetchAnalytics(true)}
            className="btn-primary text-xs py-1.5 px-4 cursor-pointer shrink-0"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* Skeleton de Carga Inicial */}
      {loading && !data ? (
        <div className="space-y-6" aria-busy="true" aria-label="Cargando Analytics">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="card-perla bg-white dark:bg-[#16161B] h-36 p-6 animate-pulse flex flex-col justify-between"
              >
                <div className="h-3 w-28 rounded-full bg-neutral-200 dark:bg-white/10" />
                <div className="h-9 w-20 rounded-xl bg-neutral-200 dark:bg-white/10" />
                <div className="h-4 w-28 rounded-full bg-neutral-100 dark:bg-white/5" />
              </div>
            ))}
          </div>
          <div className="card-perla bg-white dark:bg-[#16161B] h-80 p-7 animate-pulse" />
        </div>
      ) : data ? (
        <div className="space-y-6">
          {/* 2. FILA DE KPIs PRINCIPALES — Tarjetas .card-perla Apple */}
          <section
            aria-label="Indicadores principales"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
          >
            {/* KPI 1: Citas para hoy (Azul Eléctrico #067EFC + Lavanda #A78BF7) */}
            <article className="card-perla bg-white dark:bg-[#16161B] p-6 flex items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#067EFC]" aria-hidden="true" />
                  <h2 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                    Citas para hoy
                  </h2>
                </div>
                <p className="text-3xl sm:text-4xl font-bold text-black dark:text-white font-title tabular-nums tracking-tight">
                  {data.kpis.todayCount}
                </p>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-gradient-to-r from-[#067EFC]/12 to-[#A78BF7]/16 text-[#0558B8] dark:text-[#BFD9FF] border border-[#067EFC]/20">
                  Sesiones activas
                </span>
              </div>
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#067EFC]/12 to-[#A78BF7]/16 border border-[#067EFC]/20 flex items-center justify-center text-[#067EFC] dark:text-[#9BCAFF] shrink-0">
                <Calendar className="w-5 h-5" aria-hidden="true" />
              </div>
            </article>

            {/* KPI 2: Conversión de agenda */}
            <article className="card-perla bg-white dark:bg-[#16161B] p-6 flex items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#FFC876]" aria-hidden="true" />
                  <h2 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                    Conversión de agenda
                  </h2>
                </div>
                <p className="text-3xl sm:text-4xl font-bold text-black dark:text-white font-title tabular-nums tracking-tight">
                  {data.kpis.conversionRate}%
                </p>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/10 text-amber-700 dark:text-amber-300">
                  Confirmación directa
                </span>
              </div>
              <div className="w-11 h-11 rounded-2xl bg-amber-500/10 border border-amber-500/15 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
                <TrendingUp className="w-5 h-5" aria-hidden="true" />
              </div>
            </article>

            {/* KPI 3: Citas totales (Lima oficial Soulmar #C1FF38 · Vitalidad) */}
            <article className="card-perla bg-white dark:bg-[#16161B] p-6 flex items-center justify-between gap-4 sm:col-span-2 lg:col-span-1">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2 h-2 rounded-full bg-[#C1FF38] ring-1 ring-black/15 dark:ring-[#C1FF38]/40"
                    aria-hidden="true"
                  />
                  <h2 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                    Citas totales
                  </h2>
                </div>
                <p className="text-3xl sm:text-4xl font-bold text-black dark:text-white font-title tabular-nums tracking-tight">
                  {data.kpis.totalActiveCount}
                </p>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#C1FF38] text-[#131314] shadow-2xs">
                    Reservas activas
                  </span>
                  {data.kpis.pendingCount > 0 && (
                    <span className="text-[11px] text-neutral-400 dark:text-neutral-500">
                      · {data.kpis.pendingCount} por confirmar
                    </span>
                  )}
                </div>
              </div>
              <div className="w-11 h-11 rounded-2xl bg-[#C1FF38]/28 dark:bg-[#C1FF38]/16 border border-[#9CD91A]/45 dark:border-[#C1FF38]/30 flex items-center justify-center text-[#131314] dark:text-[#C1FF38] shrink-0">
                <Calendar className="w-5 h-5" aria-hidden="true" />
              </div>
            </article>
          </section>

          {/* 3. VOLUMEN DE CITAS — Mismas funcionalidades que Tablero + Fusión Azul Eléctrico (#067EFC) & Lavanda (#A78BF7) */}
          <section className="card-perla bg-white dark:bg-[#16161B] p-6 sm:p-7 rounded-3xl border border-neutral-200/60 dark:border-white/10 shadow-xs space-y-6">
            {/* Header con Controles de Periodo (Semana / Mes / Año) y Navegador de Año */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#067EFC] shrink-0" aria-hidden="true" />
                  <h2 className="font-bold text-sm sm:text-base text-black dark:text-white tracking-tight uppercase font-title">
                    Volumen de Citas
                  </h2>
                </div>
                <p className="text-xs text-neutral-400 dark:text-neutral-400 mt-0.5 font-body">
                  Tendencia orgánica de reservas agendadas en soulmar.org. Pasa el cursor sobre un nudo o pulsa para ver el detalle.
                </p>
              </div>

              {/* Controles estilo Apple: Selector de Periodo (Semana/Mes/Año) y Año (2026+) */}
              <div className="flex flex-wrap items-center gap-2.5">
                <div
                  role="tablist"
                  aria-label="Periodo del gráfico de citas"
                  className="inline-flex items-center bg-neutral-100 dark:bg-white/[0.06] p-1 rounded-full border border-neutral-200/50 dark:border-white/10"
                >
                  {(['semana', 'mes', 'año'] as TimePeriod[]).map((p) => {
                    const active = period === p;
                    return (
                      <button
                        key={p}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          setPeriod(p);
                          setSelectedIndex(null);
                          setHoveredIndex(null);
                        }}
                        className={`px-3 py-1 rounded-full text-xs font-medium capitalize transition-all cursor-pointer ${
                          active
                            ? 'bg-white text-black dark:bg-white/[0.18] dark:text-white shadow-xs font-semibold'
                            : 'text-neutral-500 hover:text-black dark:text-neutral-400 dark:hover:text-white'
                        }`}
                      >
                        {p}
                      </button>
                    );
                  })}
                </div>

                {/* Navegador de Año (2026 en adelante) */}
                <div className="inline-flex items-center gap-1.5 bg-neutral-100 dark:bg-white/[0.06] px-2.5 py-1 rounded-full border border-neutral-200/50 dark:border-white/10 text-xs font-semibold text-neutral-800 dark:text-white">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedYear((y) => Math.max(2026, y - 1));
                      setSelectedIndex(null);
                    }}
                    disabled={selectedYear <= 2026}
                    className={`p-0.5 rounded-full hover:bg-white dark:hover:bg-white/10 dark:text-white transition-colors ${
                      selectedYear <= 2026 ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer'
                    }`}
                    title="Año anterior"
                    aria-label="Año anterior"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <span className="font-mono text-xs px-1 text-neutral-900 dark:text-white">
                    {selectedYear}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedYear((y) => y + 1);
                      setSelectedIndex(null);
                    }}
                    className="p-0.5 rounded-full hover:bg-white dark:hover:bg-white/10 dark:text-white transition-colors cursor-pointer"
                    title="Siguiente año"
                    aria-label="Siguiente año"
                  >
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {/* Selector Horizontal de Estado (mismo patrón que Canal: en Tablero) */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none text-xs">
              <span className="text-[11px] font-semibold text-neutral-400 dark:text-neutral-400 uppercase tracking-wider shrink-0 mr-1 font-title">
                Estado:
              </span>
              {STATUS_PILLS.map((st) => {
                const isSelected = selectedStatus === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setSelectedStatus(st.id);
                      setSelectedIndex(null);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border transition-all cursor-pointer shrink-0 ${
                      isSelected
                        ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-black dark:border-white shadow-2xs font-semibold'
                        : 'bg-neutral-50 hover:bg-neutral-100 text-neutral-600 border-neutral-200/60 dark:bg-white/[0.05] dark:border-white/10 dark:text-neutral-300 dark:hover:bg-white/[0.1] dark:hover:text-white font-medium'
                    }`}
                  >
                    {st.id === 'todos' ? (
                      <>
                        <span className="w-2 h-2 rounded-full bg-[#067EFC]" aria-hidden="true" />
                        <span className="w-2 h-2 rounded-full bg-[#A78BF7]" aria-hidden="true" />
                      </>
                    ) : (
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: st.dotColor }}
                        aria-hidden="true"
                      />
                    )}
                    <span>{st.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Gráfica de Ondas Orgánicas: Fusión Azul Eléctrico (#067EFC) → Lavanda (#A78BF7) */}
            <figure className="relative w-full overflow-visible select-none pt-2">
              <svg
                role="img"
                aria-label="Gráfico de ondas del volumen de citas agendadas en soulmar.org"
                viewBox={`0 0 ${width} ${height}`}
                className="w-full h-auto overflow-visible"
              >
                <defs>
                  {/* Fusión oficial secundaria Soulmar: Azul Eléctrico (#067EFC) a Lavanda (#A78BF7) */}
                  <linearGradient id="waveElectricLavandaStroke" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#067EFC" />
                    <stop offset="100%" stopColor="#A78BF7" />
                  </linearGradient>

                  {/* Área translúcida bajo la onda con la misma fusión */}
                  <linearGradient id="waveElectricLavandaArea" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#067EFC" stopOpacity="0.22" />
                    <stop offset="60%" stopColor="#A78BF7" stopOpacity="0.10" />
                    <stop offset="100%" stopColor="#A78BF7" stopOpacity="0" />
                  </linearGradient>

                  {/* Sombra suave estilo Apple para los nodos */}
                  <filter id="analyticsAppleNodeShadow" x="-30%" y="-30%" width="160%" height="160%">
                    <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#067EFC" floodOpacity="0.18" />
                  </filter>
                </defs>

                {/* Cuadrícula horizontal sutil */}
                {[0, 1, 2].map((lvl) => {
                  const y = height - paddingYBottom - (lvl / 2) * chartHeight;
                  return (
                    <line
                      key={`grid-${lvl}`}
                      x1={paddingX}
                      y1={y}
                      x2={width - paddingX}
                      y2={y}
                      stroke="currentColor"
                      className="text-neutral-200/60 dark:text-white/[0.08]"
                      strokeWidth="1"
                    />
                  );
                })}

                {/* Relleno degradado bajo la onda */}
                {areaWavePath && <path d={areaWavePath} fill="url(#waveElectricLavandaArea)" />}

                {/* Línea Orgánica Gruesa Tipo Ondas (Azul Eléctrico → Lavanda) */}
                {wavePath && (
                  <path
                    d={wavePath}
                    fill="none"
                    stroke="url(#waveElectricLavandaStroke)"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="transition-all duration-300"
                  />
                )}

                {/* Nudos interactivos con Hover y Click */}
                {points.map((pt, idx) => {
                  const isSelected = selectedIndex === idx;
                  const isHovered = hoveredIndex === idx;
                  const pointStroke = idx < numPoints / 2 ? '#067EFC' : '#A78BF7';

                  return (
                    <g
                      key={`pt-${pt.data.dateKey}`}
                      className="cursor-pointer group"
                      onMouseEnter={() => setHoveredIndex(idx)}
                      onMouseLeave={() => setHoveredIndex(null)}
                      onClick={() => setSelectedIndex(isSelected ? null : idx)}
                    >
                      {/* Área táctil/hover ampliada */}
                      <circle cx={pt.x} cy={pt.y} r="22" fill="transparent" />

                      {/* Anillo exterior del nodo */}
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isSelected ? '8' : isHovered ? '7' : '5'}
                        className="fill-white dark:fill-[#16161B] transition-all duration-150"
                        stroke={pointStroke}
                        strokeWidth={isSelected ? '3.5' : isHovered ? '3' : '2.5'}
                        filter="url(#analyticsAppleNodeShadow)"
                      />

                      {/* Punto central al seleccionar o hacer hover */}
                      {(isSelected || isHovered) && (
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isSelected ? '3' : '2.5'}
                          className="fill-black dark:fill-white"
                        />
                      )}

                      {/* Conteo sobre el nodo */}
                      <text
                        x={pt.x}
                        y={pt.y - 13}
                        textAnchor="middle"
                        className={`text-[12px] transition-all font-body ${
                          isSelected || isHovered
                            ? 'fill-black dark:fill-white font-bold'
                            : 'fill-neutral-400 dark:fill-neutral-400 group-hover:fill-neutral-700 dark:group-hover:fill-neutral-200 font-medium'
                        }`}
                      >
                        {pt.count}
                      </text>

                      {/* Etiqueta del eje X */}
                      <text
                        x={pt.x}
                        y={height - paddingYBottom + 22}
                        textAnchor="middle"
                        className={`text-[11px] uppercase tracking-wider font-body transition-colors ${
                          isSelected || isHovered
                            ? 'fill-black dark:fill-white font-bold'
                            : 'fill-neutral-400 dark:fill-neutral-400 group-hover:fill-neutral-600 dark:group-hover:fill-neutral-200 font-medium'
                        }`}
                      >
                        {pt.data.label}
                      </text>
                    </g>
                  );
                })}
              </svg>

              {/* Ventana Emergente Flotante al Lado del Nudo (Hover Tooltip idéntico a Tablero) */}
              {hoveredPoint && hoveredIndex !== null && points[hoveredIndex] && (
                <div
                  className="absolute z-30 pointer-events-none transition-all duration-150 ease-out animate-in fade-in zoom-in-95"
                  style={{
                    left: `${(points[hoveredIndex].x / width) * 100}%`,
                    top: `${(points[hoveredIndex].y / height) * 100}%`,
                    transform:
                      hoveredIndex >= points.length - 2
                        ? 'translate(calc(-100% - 14px), -50%)'
                        : 'translate(14px, -50%)',
                  }}
                >
                  <div className="bg-white/95 dark:bg-[#1C1C22]/95 backdrop-blur-md rounded-2xl shadow-xl border border-neutral-200/80 dark:border-white/15 p-3.5 min-w-[220px] max-w-[280px] text-left">
                    <div className="flex items-center justify-between gap-2 mb-1.5 pb-1.5 border-b border-neutral-100 dark:border-white/10">
                      <span className="font-bold text-xs text-black dark:text-white font-title">
                        {hoveredPoint.fullLabel}
                      </span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-neutral-100 dark:bg-white/10 text-neutral-700 dark:text-neutral-200 font-bold shrink-0">
                        {hoveredPoint.items.length}{' '}
                        {hoveredPoint.items.length === 1 ? 'cita' : 'citas'}
                      </span>
                    </div>

                    {hoveredPoint.items.length === 0 ? (
                      <p className="text-[11px] text-neutral-400 dark:text-neutral-400 py-1 font-body">
                        Sin citas registradas.
                      </p>
                    ) : (
                      <div className="space-y-2 py-0.5">
                        {hoveredPoint.items.slice(0, 3).map((item, idx) => {
                          const badge = STATUS_BADGE_MAP[item.status] || STATUS_BADGE_MAP.pending;
                          return (
                            <div
                              key={`${item.date}-${item.time}-${idx}`}
                              className="flex items-start justify-between gap-2.5 text-[11px]"
                            >
                              <div className="min-w-0">
                                <span className="text-neutral-900 dark:text-white truncate font-semibold block font-body leading-tight">
                                  {item.patientName || 'Paciente Soulmar'}
                                </span>
                                <span className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate block font-body">
                                  {item.reason}
                                  {item.time ? ` · ${item.time}` : ''}
                                </span>
                              </div>
                              <span
                                className={`text-[9px] font-semibold px-1.5 py-0.5 rounded shrink-0 mt-0.5 ${badge.cls}`}
                              >
                                {badge.label}
                              </span>
                            </div>
                          );
                        })}
                        {hoveredPoint.items.length > 3 && (
                          <span className="text-[10px] text-neutral-400 dark:text-neutral-400 italic block">
                            + {hoveredPoint.items.length - 3} más
                          </span>
                        )}
                      </div>
                    )}

                    <div className="mt-2 pt-1 border-t border-neutral-100 dark:border-white/10 flex items-center gap-1 text-[10px] text-neutral-400 dark:text-neutral-400 font-medium">
                      <Sparkles className="w-2.5 h-2.5 text-[#067EFC]" aria-hidden="true" />
                      <span>Haz clic para fijar en el panel inferior</span>
                    </div>
                  </div>
                </div>
              )}

              <figcaption className="sr-only">
                Tendencia orgánica del volumen de citas en soulmar.org por semana, mes o año.
              </figcaption>
              <table className="sr-only">
                <caption>Volumen de citas</caption>
                <thead>
                  <tr>
                    <th scope="col">Periodo</th>
                    <th scope="col">Citas</th>
                  </tr>
                </thead>
                <tbody>
                  {pointsData.map((pt) => (
                    <tr key={pt.dateKey}>
                      <td>{pt.fullLabel}</td>
                      <td>{pt.items.length}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </figure>

            {/* Ventana Desplegable Inferior al dar Clic en un Nudo (idéntica a Tablero) */}
            {selectedPoint && (
              <div className="pt-4 border-t border-neutral-100 dark:border-white/10 animate-in fade-in duration-200">
                <div className="flex items-center justify-between pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-400 font-title">
                      {selectedPoint.fullLabel}
                    </span>
                    <span className="text-xs text-neutral-300 dark:text-neutral-600">·</span>
                    <span className="text-xs text-neutral-500 dark:text-neutral-400 font-body">
                      {selectedPoint.items.length === 0
                        ? 'Sin citas'
                        : `${selectedPoint.items.length} ${selectedPoint.items.length === 1 ? 'cita' : 'citas'}`}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedIndex(null)}
                    className="text-neutral-400 hover:text-black dark:text-neutral-400 dark:hover:text-white p-1 rounded-full hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                    aria-label="Cerrar detalle"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                {selectedPoint.items.length === 0 ? (
                  <p className="py-4 text-xs text-neutral-400 dark:text-neutral-400 font-body">
                    No hay citas registradas para esta selección.
                  </p>
                ) : (
                  <div className="divide-y divide-neutral-100/80 dark:divide-white/[0.08]">
                    {selectedPoint.items.map((item, idx) => {
                      const badge = STATUS_BADGE_MAP[item.status] || STATUS_BADGE_MAP.pending;
                      const patientLabel = item.patientName || 'Paciente Soulmar';
                      return (
                        <div
                          key={`${item.date}-${item.time}-${idx}`}
                          className="py-3 flex items-center justify-between gap-4 hover:bg-neutral-50/70 dark:hover:bg-white/[0.04] px-2.5 -mx-2.5 rounded-xl transition-colors"
                        >
                          <div className="min-w-0 flex items-center gap-3">
                            <span
                              className="w-8 h-8 rounded-full shrink-0 flex items-center justify-center text-[11px] font-bold text-white shadow-2xs"
                              style={{
                                background:
                                  'linear-gradient(135deg, #067EFC 0%, #A78BF7 100%)',
                              }}
                              aria-hidden="true"
                            >
                              {getPatientInitials(patientLabel)}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs sm:text-sm font-semibold text-neutral-900 dark:text-white truncate font-body">
                                  {patientLabel}
                                </span>
                                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-neutral-100 dark:bg-white/[0.08] text-neutral-600 dark:text-neutral-300 truncate max-w-[200px]">
                                  {item.reason}
                                </span>
                              </div>
                              <span className="text-[11px] text-neutral-400 dark:text-neutral-500 font-body block mt-0.5">
                                {formatShortDatePill(item.date)}
                                {item.time ? ` · ${item.time}` : ''}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0">
                            {item.status === 'confirmed' && (
                              <span className="hidden sm:inline text-xs font-semibold text-neutral-600 dark:text-neutral-300 tabular-nums">
                                {formatCOP(data.revenue.sessionPrice)}
                              </span>
                            )}
                            <span
                              className={`text-[11px] font-medium px-2.5 py-1 rounded-full font-body ${badge.cls}`}
                            >
                              {badge.label}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 4. MÉTRICAS DE DEMANDA (3 TARJETAS .card-perla + POPOVER DE MOTIVOS) */}
          <section
            aria-label="Métricas de demanda"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
          >
            {/* Día de mayor demanda */}
            <article className="card-perla bg-white dark:bg-[#16161B] p-6 flex items-center justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <h2 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                  Día de mayor demanda
                </h2>
                <p className="text-2xl sm:text-3xl font-bold text-black dark:text-white font-title truncate">
                  {data.demand.topDay}
                </p>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-neutral-100 dark:bg-white/[0.08] text-neutral-600 dark:text-neutral-300 tabular-nums">
                  {data.demand.topDayPct}% de las sesiones
                </span>
              </div>
              <div className="w-11 h-11 rounded-2xl bg-neutral-100 dark:bg-white/[0.06] border border-black/[0.05] dark:border-white/10 flex items-center justify-center text-neutral-800 dark:text-neutral-200 shrink-0">
                <Calendar className="w-5 h-5" aria-hidden="true" />
              </div>
            </article>

            {/* Hora pico de sesiones */}
            <article className="card-perla bg-white dark:bg-[#16161B] p-6 flex items-center justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <h2 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                  Hora pico de sesiones
                </h2>
                <p className="text-2xl sm:text-3xl font-bold text-black dark:text-white font-title tabular-nums">
                  {data.demand.peakHour}
                </p>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/10 text-amber-700 dark:text-amber-300">
                  {data.demand.peakPeriod}
                </span>
              </div>
              <div className="w-11 h-11 rounded-2xl bg-amber-500/10 border border-amber-500/15 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
                <Clock className="w-5 h-5" aria-hidden="true" />
              </div>
            </article>

            {/* Motivo más solicitado + Popover Glassmorphic de desglose */}
            <article className="relative card-perla bg-white dark:bg-[#16161B] p-6 flex items-center justify-between gap-4 sm:col-span-2 lg:col-span-1">
              <div className="space-y-1.5 min-w-0 flex-1">
                <h2 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                  Motivo más solicitado
                </h2>
                <p
                  className="text-2xl sm:text-3xl font-bold text-black dark:text-white font-title truncate"
                  title={data.demand.topReason}
                >
                  {data.demand.topReason}
                </p>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-gradient-to-r from-[#067EFC]/12 to-[#A78BF7]/18 text-[#4A2E9C] dark:text-[#D5C6FF] border border-[#A78BF7]/25 tabular-nums">
                    {data.demand.topReasonCount}{' '}
                    {data.demand.topReasonCount === 1 ? 'reserva' : 'reservas'}
                  </span>

                  {data.demand.topReasons.length > 1 && (
                    <button
                      type="button"
                      aria-expanded={openPopover === 'reasons'}
                      onClick={() => setOpenPopover(openPopover === 'reasons' ? null : 'reasons')}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-neutral-100 hover:bg-neutral-200/80 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-neutral-600 dark:text-neutral-300 transition-colors cursor-pointer"
                    >
                      <span>Ver todos</span>
                      <ChevronDown
                        className={`w-3 h-3 transition-transform duration-200 ${
                          openPopover === 'reasons' ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  )}
                </div>
              </div>
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#A78BF7]/18 to-[#067EFC]/12 border border-[#A78BF7]/25 flex items-center justify-center text-[#6842D8] dark:text-[#C5B3FF] shrink-0">
                <Search className="w-5 h-5" aria-hidden="true" />
              </div>

              {/* Popover Apple Glassmorphic con ranking completo de motivos */}
              {openPopover === 'reasons' && data.demand.topReasons.length > 0 && (
                <div className="absolute right-4 top-[calc(100%-8px)] z-50 w-72 rounded-2xl p-3 bg-white/95 dark:bg-[#181822]/95 backdrop-blur-2xl border border-black/[0.08] dark:border-white/[0.12] shadow-2xl space-y-2.5 animate-in fade-in-0 zoom-in-95 duration-150">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                      Motivos de consulta
                    </span>
                    <span className="text-[10px] font-medium text-neutral-400 tabular-nums">
                      Top {data.demand.topReasons.length}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {data.demand.topReasons.map((item) => (
                      <div key={item.reason} className="space-y-1 px-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-medium text-black dark:text-white truncate">
                            {item.reason}
                          </span>
                          <span className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums shrink-0">
                            {item.count} ({item.pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-neutral-100 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.max(8, item.pct)}%`,
                              background: 'linear-gradient(90deg, #067EFC 0%, #A78BF7 100%)',
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </article>
          </section>

          {/* 5. INGRESOS POR CITAS — Tarjeta .card-perla + Segmented Control + Popover de Mes */}
          <section className="card-perla bg-white dark:bg-[#16161B] p-6 sm:p-7 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-black/[0.05] dark:border-white/10">
              <div>
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#8DA9C4]" aria-hidden="true" />
                  <h2 className="font-bold text-sm sm:text-base text-black dark:text-white tracking-tight font-title">
                    Ingresos por Citas
                  </h2>
                </div>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 font-body">
                  Resumen basado en sesiones de Terapia Online confirmadas ({formatCOP(data.revenue.sessionPrice)} c/u).
                </p>
              </div>

              {/* Apple Liquid Glass Segmented Control */}
              <div
                role="tablist"
                aria-label="Vista de ingresos"
                className="inline-flex items-center bg-neutral-100 dark:bg-white/[0.06] p-1 rounded-full border border-neutral-200/60 dark:border-white/10 w-fit"
              >
                {(
                  [
                    { id: 'current', label: 'Mes actual' },
                    { id: 'weekly', label: 'Semanal' },
                    { id: 'monthly', label: 'Mensual (12M)' },
                  ] as const
                ).map((tab) => {
                  const isActive = revenueTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setRevenueTab(tab.id)}
                      className={`px-3.5 py-1 rounded-full text-xs transition-all cursor-pointer ${
                        isActive
                          ? 'bg-white text-black dark:bg-white/[0.18] dark:text-white shadow-xs font-semibold'
                          : 'text-neutral-500 hover:text-black dark:text-neutral-400 dark:hover:text-white font-medium'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tab 1: Mes Actual — Apple Inline Stepper (cero menús desplegables que tapen o se corten) */}
            {revenueTab === 'current' && activeRevenueMonth && (
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 py-2 animate-in fade-in duration-200">
                <div className="space-y-3">
                  {/* Navegador de mes inline con degradado orgánico multi-stop Azul Eléctrico → Lavanda y texto blanco */}
                  <div className="flex items-center flex-wrap gap-2">
                    <div
                      className="inline-flex items-center gap-1 p-1 rounded-full border border-white/25 shadow-[0_6px_18px_rgba(6,126,252,0.22),inset_0_1px_0_rgba(255,255,255,0.28)]"
                      style={{
                        background:
                          'radial-gradient(110% 160% at 8% 10%, rgba(6, 126, 252, 0.95) 0%, rgba(6, 126, 252, 0) 68%), radial-gradient(115% 160% at 96% 92%, rgba(167, 139, 247, 0.92) 0%, rgba(167, 139, 247, 0) 70%), linear-gradient(112deg, #067EFC 0%, #2C78FA 26%, #567BF7 52%, #7D81F6 76%, #A78BF7 100%)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setActiveMonthIndex((i) => Math.min(monthlyList.length - 1, i + 1))
                        }
                        disabled={safeMonthIndex >= monthlyList.length - 1}
                        className={`w-6 h-6 rounded-full flex items-center justify-center transition-colors text-white ${
                          safeMonthIndex >= monthlyList.length - 1
                            ? 'opacity-40 cursor-not-allowed'
                            : 'hover:bg-white/20 active:scale-95 cursor-pointer'
                        }`}
                        title="Mes anterior"
                        aria-label="Ver mes anterior"
                      >
                        <ChevronLeft className="w-3.5 h-3.5 stroke-[2.2]" aria-hidden="true" />
                      </button>

                      <span className="px-2.5 text-xs font-semibold text-white min-w-[132px] text-center select-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.14)]">
                        {activeRevenueMonth.label}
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
                        aria-label="Ver mes siguiente"
                      >
                        <ChevronRight className="w-3.5 h-3.5 stroke-[2.2]" aria-hidden="true" />
                      </button>
                    </div>

                    {safeMonthIndex > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveMonthIndex(0)}
                        className="px-2.5 py-1 rounded-full text-[11px] font-semibold text-[#067EFC] bg-[#067EFC]/10 hover:bg-[#067EFC]/15 transition-colors cursor-pointer"
                      >
                        Mes actual
                      </button>
                    )}

                    {monthDelta && (
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium tabular-nums ${
                          monthDelta.tone === 'up'
                            ? 'bg-[#067EFC]/12 text-[#0558B8] dark:text-[#9BCAFF]'
                            : monthDelta.tone === 'down'
                            ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300'
                            : 'bg-neutral-100 dark:bg-white/[0.08] text-neutral-500 dark:text-neutral-400'
                        }`}
                      >
                        {monthDelta.label}
                      </span>
                    )}
                  </div>

                  <p className="text-4xl sm:text-5xl font-bold text-black dark:text-white font-title tabular-nums tracking-tight leading-none">
                    {formatCOP(activeRevenueMonth.revenue)}
                  </p>

                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Histórico total confirmado:{' '}
                    <span className="font-semibold text-neutral-700 dark:text-neutral-200 tabular-nums">
                      {formatCOP(data.revenue.totalConfirmedRevenue)}
                    </span>
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3.5 w-full md:w-auto">
                  <div
                    className="p-4 sm:px-6 rounded-2xl text-center space-y-1 border border-white/25 shadow-[0_10px_26px_rgba(6,126,252,0.20),inset_0_1px_0_rgba(255,255,255,0.28)]"
                    style={{
                      background:
                        'radial-gradient(125% 135% at 5% 0%, rgba(6, 126, 252, 0.94) 0%, rgba(6, 126, 252, 0) 66%), radial-gradient(125% 135% at 98% 100%, rgba(167, 139, 247, 0.92) 0%, rgba(167, 139, 247, 0) 68%), linear-gradient(130deg, #067EFC 0%, #2A78FA 26%, #577BF7 52%, #7E81F6 76%, #A78BF7 100%)',
                    }}
                  >
                    <span className="text-[11px] font-medium text-white/90 block drop-shadow-[0_1px_1px_rgba(0,0,0,0.12)]">
                      Sesiones realizadas
                    </span>
                    <span className="text-xl font-bold text-white font-title block tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.16)]">
                      {activeRevenueMonth.count}
                    </span>
                  </div>
                  <div className="p-4 sm:px-6 bg-gradient-to-br from-[#067EFC]/[0.08] to-[#A78BF7]/[0.15] border border-[#A78BF7]/25 rounded-2xl text-center space-y-1">
                    <span className="text-[11px] font-semibold text-[#0558B8] dark:text-[#C5B3FF] block">
                      Valor de sesión
                    </span>
                    <span className="text-xl font-bold text-black dark:text-white font-title block tabular-nums">
                      {formatCOP(data.revenue.sessionPrice)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 2: Semanal */}
            {revenueTab === 'weekly' && (
              <div className="space-y-3 animate-in fade-in duration-200">
                <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                  Desglose semanal de sesiones confirmadas (últimos 30 días)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {data.revenue.weeklyData.map((week, idx) => {
                    const barPct =
                      week.revenue > 0
                        ? Math.max(10, Math.round((week.revenue / maxWeeklyRevenue) * 100))
                        : 0;
                    return (
                      <div
                        key={idx}
                        className="p-5 rounded-2xl border border-black/[0.06] dark:border-white/10 bg-[#F9F9FB] dark:bg-white/[0.04] flex flex-col justify-between gap-4 hover:border-[#067EFC]/40 transition-all"
                      >
                        <div className="space-y-0.5">
                          <span className="text-xs font-semibold text-[#233B54] dark:text-[#BFD3E6] block">
                            {week.label}
                          </span>
                          <span className="text-[11px] text-neutral-400 dark:text-neutral-500 block">
                            {week.range}
                          </span>
                        </div>
                        <div className="space-y-2">
                          <div className="space-y-0.5">
                            <span className="text-lg font-bold text-black dark:text-white font-title block tabular-nums">
                              {formatCOP(week.revenue)}
                            </span>
                            <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block tabular-nums">
                              {week.count}{' '}
                              {week.count === 1 ? 'sesión confirmada' : 'sesiones confirmadas'}
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-neutral-200/70 dark:bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{
                                width: `${barPct}%`,
                                background: 'linear-gradient(90deg, #067EFC 0%, #A78BF7 100%)',
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Tab 3: Mensual (12M) — Clic en cualquier mes abre su vista detallada */}
            {revenueTab === 'monthly' && (
              <div className="space-y-3 animate-in fade-in duration-200">
                <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                  Evolución mensual de ingresos (últimos 12 meses) · Haz clic en un mes para inspeccionarlo
                </p>
                <div className="max-h-[320px] overflow-y-auto rounded-2xl border border-black/[0.06] dark:border-white/10 divide-y divide-black/[0.05] dark:divide-white/10">
                  {data.revenue.monthlyData.map((month, idx) => {
                    const widthPct =
                      month.revenue > 0
                        ? Math.max(6, Math.round((month.revenue / maxMonthlyRevenue) * 100))
                        : 0;
                    const isSelected = idx === safeMonthIndex;
                    return (
                      <button
                        key={month.monthKey}
                        type="button"
                        onClick={() => {
                          setActiveMonthIndex(idx);
                          setRevenueTab('current');
                        }}
                        className={`w-full text-left flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-4 transition-colors cursor-pointer group ${
                          isSelected
                            ? 'bg-[#EEF3F8]/60 dark:bg-[#067EFC]/[0.08]'
                            : 'bg-white dark:bg-[#16161B] hover:bg-[#F9F9FB] dark:hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="space-y-1.5 flex-1 min-w-0">
                          <span className="text-xs font-semibold text-black dark:text-white block">
                            {month.label}
                          </span>
                          <div className="h-1.5 w-full max-w-[240px] rounded-full bg-neutral-100 dark:bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{
                                width: `${widthPct}%`,
                                background: 'linear-gradient(90deg, #067EFC 0%, #A78BF7 100%)',
                              }}
                            />
                          </div>
                        </div>
                        <div className="flex items-center justify-between sm:justify-end gap-4">
                          <span className="text-xs text-neutral-400 dark:text-neutral-500 tabular-nums">
                            {month.count} {month.count === 1 ? 'sesión' : 'sesiones'}
                          </span>
                          <span className="text-sm font-bold text-black dark:text-white font-title tabular-nums min-w-[116px] text-right">
                            {formatCOP(month.revenue)}
                          </span>
                          <ChevronRight
                            className="w-4 h-4 text-neutral-300 dark:text-neutral-600 group-hover:text-black dark:group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0 hidden sm:block"
                            aria-hidden="true"
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}
