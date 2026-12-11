'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Calendar,
  TrendingUp,
  Clock,
  Search,
  RefreshCw,
  ExternalLink,
  ChevronDown,
  Check,
  AlertCircle,
  Filter,
  Sparkles,
} from 'lucide-react';
import type { SoulmarAnalyticsPayload } from '@/lib/analytics-types';

type ChartRange = '7d' | '4w' | '12m';
type StatusFilter = 'all' | 'confirmed' | 'pending';
type RevenueTab = 'current' | 'weekly' | 'monthly';

interface ChartPointInput {
  key: string;
  label: string;
  fullLabel: string;
  value: number;
  confirmed: number;
  pending: number;
}

const formatCOP = (val: number): string => {
  return `$${Math.round(val).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')} COP`;
};

const formatShortDayDate = (ymd: string): string => {
  if (!ymd) return '';
  const parts = ymd.split('-');
  if (parts.length !== 3) return ymd;
  const d = new Date(
    Date.UTC(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10), 12, 0, 0)
  );
  const formatted = new Intl.DateTimeFormat('es-CO', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(d);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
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
 * para ondas suaves estilo Apple sin sobrepasos debajo del eje base.
 */
function buildFluidMonotonePath(pts: Array<{ x: number; y: number }>): string {
  const n = pts.length;
  if (n === 0) return '';
  if (n === 1) return `M ${pts[0].x} ${pts[0].y}`;

  const slopes: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = pts[i + 1].x - pts[i].x;
    const dy = pts[i + 1].y - pts[i].y;
    slopes.push(dx === 0 ? 0 : dy / dx);
  }

  const tangents: number[] = [];
  for (let i = 0; i < n; i++) {
    if (i === 0) {
      tangents.push(slopes[0]);
    } else if (i === n - 1) {
      tangents.push(slopes[n - 2]);
    } else {
      const s0 = slopes[i - 1];
      const s1 = slopes[i];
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

  // Interactive Controls
  const [chartRange, setChartRange] = useState<ChartRange>('7d');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [revenueTab, setRevenueTab] = useState<RevenueTab>('current');
  const [selectedMonthKey, setSelectedMonthKey] = useState<string | null>(null);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  // Apple Glassmorphic Popovers
  const [openPopover, setOpenPopover] = useState<'status' | 'month' | 'reasons' | null>(null);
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

  // 1. Carga inicial + SSE en tiempo real (sub-segundo) + re-sincronización al enfocar ventana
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
        // Reconexión rápida tras cierre natural de ventana serverless (24 s)
        es.close();
        if (eventSource === es) eventSource = null;
        if (active && document.visibilityState === 'visible') {
          reconnectTimer = window.setTimeout(connectStream, 350);
        }
      };
    };

    // Carga inicial inmediata y apertura de stream SSE
    fetchAnalytics(false).then(() => {
      if (active) connectStream();
    });

    // Respaldo de consistencia cada 30 s solo si la pestaña está visible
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

  // Datos normalizados para el gráfico según rango (7d / 4w / 12m) y estado (all / confirmed / pending)
  const chartSeries: ChartPointInput[] = useMemo(() => {
    if (!data) return [];

    const pickCount = (total: number, confirmed: number, pending: number) => {
      if (statusFilter === 'confirmed') return confirmed;
      if (statusFilter === 'pending') return pending;
      return total;
    };

    if (chartRange === '7d') {
      return data.chart7Days.map((d) => {
        const confirmed = d.confirmed ?? d.count;
        const pending = d.pending ?? 0;
        return {
          key: d.date,
          label: d.label.toUpperCase(),
          fullLabel: formatShortDayDate(d.date),
          value: pickCount(d.count, confirmed, pending),
          confirmed,
          pending,
        };
      });
    }

    if (chartRange === '4w') {
      return [...data.revenue.weeklyData].reverse().map((w, idx) => {
        const total = w.totalCount ?? w.count;
        const pending = w.pendingCount ?? 0;
        return {
          key: `week-${idx}`,
          label: w.label === 'Esta semana' ? 'ACTUAL' : w.range.split('–')[0]?.trim().toUpperCase() || `S${idx + 1}`,
          fullLabel: `${w.label} (${w.range})`,
          value: pickCount(total, w.count, pending),
          confirmed: w.count,
          pending,
        };
      });
    }

    return [...data.revenue.monthlyData].reverse().map((m) => {
      const total = m.totalCount ?? m.count;
      const pending = m.pendingCount ?? 0;
      return {
        key: m.monthKey,
        label: m.shortLabel || m.label.slice(0, 3).toUpperCase(),
        fullLabel: m.label,
        value: pickCount(total, m.count, pending),
        confirmed: m.count,
        pending,
      };
    });
  }, [data, chartRange, statusFilter]);

  // Geometría SVG responsiva sin barras de desplazamiento (misma estética que DailyPublicationsChart)
  const svgW = 720;
  const svgH = 220;
  const padX = 34;
  const padTop = 30;
  const padBottom = 32;
  const usableH = svgH - padTop - padBottom;

  const chartPoints = useMemo(() => {
    if (chartSeries.length === 0) return [];
    const maxVal = Math.max(...chartSeries.map((d) => d.value), 3);
    const usableW = svgW - padX * 2;
    const stepX = chartSeries.length > 1 ? usableW / (chartSeries.length - 1) : 0;

    return chartSeries.map((item, idx) => {
      const x = padX + idx * stepX;
      const y = padTop + usableH - (item.value / maxVal) * usableH;
      return { ...item, x, y };
    });
  }, [chartSeries, usableH]);

  const wavePath = useMemo(() => buildFluidMonotonePath(chartPoints), [chartPoints]);
  const areaPath = useMemo(() => {
    if (chartPoints.length === 0) return '';
    const baseline = padTop + usableH;
    return `${wavePath} L ${chartPoints[chartPoints.length - 1].x} ${baseline} L ${chartPoints[0].x} ${baseline} Z`;
  }, [chartPoints, wavePath, usableH]);

  const activeStrokeColor =
    statusFilter === 'confirmed'
      ? '#10B981'
      : statusFilter === 'pending'
      ? '#F59E0B'
      : '#8DA9C4';

  const statusFilterOptions: Array<{
    id: StatusFilter;
    label: string;
    dot: string;
    count: number;
  }> = [
    {
      id: 'all',
      label: 'Todas las citas',
      dot: '#8DA9C4',
      count: data?.kpis.totalActiveCount ?? 0,
    },
    {
      id: 'confirmed',
      label: 'Confirmadas',
      dot: '#10B981',
      count: data?.kpis.confirmedCount ?? 0,
    },
    {
      id: 'pending',
      label: 'Pendientes',
      dot: '#F59E0B',
      count: data?.kpis.pendingCount ?? 0,
    },
  ];

  const activeStatusMeta =
    statusFilterOptions.find((o) => o.id === statusFilter) || statusFilterOptions[0];

  // Mes seleccionado para el detalle de Ingresos (por defecto el mes en curso)
  const activeRevenueMonth = useMemo(() => {
    if (!data) return null;
    if (selectedMonthKey) {
      const match = data.revenue.monthlyData.find((m) => m.monthKey === selectedMonthKey);
      if (match) return match;
    }
    return data.revenue.monthlyData[0] || null;
  }, [data, selectedMonthKey]);

  const maxMonthlyRevenue = useMemo(() => {
    const months = data?.revenue?.monthlyData || [];
    return Math.max(...months.map((m) => m.revenue), 120000);
  }, [data?.revenue?.monthlyData]);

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
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 scale-[1.03]'
                  : 'bg-[#EEF3F8] dark:bg-[#8DA9C4]/15 text-[#233B54] dark:text-[#BFD3E6] border-[#8DA9C4]/30'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  error
                    ? 'bg-amber-500'
                    : streamConnected
                    ? 'bg-emerald-500 animate-pulse'
                    : 'bg-[#8DA9C4]'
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
                  data.connectivity.googleCalendarConfigured ? 'bg-emerald-500' : 'bg-amber-400'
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
              className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#8DA9C4]' : ''}`}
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
            {/* KPI 1: Citas para hoy */}
            <article className="card-perla bg-white dark:bg-[#16161B] p-6 flex items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" aria-hidden="true" />
                  <h2 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                    Citas para hoy
                  </h2>
                </div>
                <p className="text-3xl sm:text-4xl font-bold text-black dark:text-white font-title tabular-nums tracking-tight">
                  {data.kpis.todayCount}
                </p>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                  Sesiones activas
                </span>
              </div>
              <div className="w-11 h-11 rounded-2xl bg-emerald-500/10 border border-emerald-500/15 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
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

            {/* KPI 3: Citas totales (Azul Soulmar #8DA9C4) */}
            <article className="card-perla bg-white dark:bg-[#16161B] p-6 flex items-center justify-between gap-4 sm:col-span-2 lg:col-span-1">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#8DA9C4]" aria-hidden="true" />
                  <h2 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                    Citas totales
                  </h2>
                </div>
                <p className="text-3xl sm:text-4xl font-bold text-black dark:text-white font-title tabular-nums tracking-tight">
                  {data.kpis.totalActiveCount}
                </p>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#EEF3F8] dark:bg-[#8DA9C4]/15 text-[#233B54] dark:text-[#BFD3E6]">
                    Reservas activas
                  </span>
                  {data.kpis.pendingCount > 0 && (
                    <span className="text-[11px] text-neutral-400 dark:text-neutral-500">
                      · {data.kpis.pendingCount} por confirmar
                    </span>
                  )}
                </div>
              </div>
              <div className="w-11 h-11 rounded-2xl bg-[#EEF3F8] dark:bg-[#8DA9C4]/15 border border-[#8DA9C4]/25 flex items-center justify-center text-[#233B54] dark:text-[#8DA9C4] shrink-0">
                <Calendar className="w-5 h-5" aria-hidden="true" />
              </div>
            </article>
          </section>

          {/* 3. VOLUMEN DE CITAS — Gráfica Apple Wave (misma línea de DailyPublicationsChart.tsx) */}
          <section className="card-perla bg-white dark:bg-[#16161B] p-6 sm:p-7 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#8DA9C4] shrink-0" aria-hidden="true" />
                  <h2 className="font-bold text-sm sm:text-base text-black dark:text-white tracking-tight font-title">
                    Volumen de Citas
                  </h2>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#EEF3F8] dark:bg-[#8DA9C4]/15 text-[#233B54] dark:text-[#BFD3E6]">
                    <Sparkles className="w-3 h-3 text-[#8DA9C4]" aria-hidden="true" />
                    Azul Soulmar
                  </span>
                </div>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 font-body">
                  Tendencia de reservas agendadas en soulmar.org. Pasa el cursor sobre un nodo para ver el detalle.
                </p>
              </div>

              {/* Controles Apple: Segmented Control + Popover Glassmorphic de Estado */}
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Segmented Control Rango */}
                <div
                  role="tablist"
                  aria-label="Rango de tiempo de citas"
                  className="inline-flex items-center bg-neutral-100 dark:bg-white/[0.06] p-1 rounded-full border border-neutral-200/60 dark:border-white/10"
                >
                  {(
                    [
                      { id: '7d', label: '7 días' },
                      { id: '4w', label: '4 semanas' },
                      { id: '12m', label: '12 meses' },
                    ] as const
                  ).map((item) => {
                    const active = chartRange === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          setChartRange(item.id);
                          setHoveredIdx(null);
                        }}
                        className={`px-3 py-1 rounded-full text-xs transition-all cursor-pointer ${
                          active
                            ? 'bg-white text-black dark:bg-white/[0.18] dark:text-white shadow-xs font-semibold'
                            : 'text-neutral-500 hover:text-black dark:text-neutral-400 dark:hover:text-white font-medium'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                {/* Apple Glassmorphic Popover: Estado de citas */}
                <div className="relative">
                  <button
                    type="button"
                    aria-expanded={openPopover === 'status'}
                    aria-haspopup="listbox"
                    onClick={() => setOpenPopover(openPopover === 'status' ? null : 'status')}
                    className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-all select-none active:scale-95 ${
                      statusFilter !== 'all'
                        ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-semibold shadow-xs'
                        : 'bg-neutral-100/90 dark:bg-white/[0.06] hover:bg-neutral-200/80 dark:hover:bg-white/[0.1] text-neutral-800 dark:text-neutral-200 border border-neutral-200/80 dark:border-white/10'
                    }`}
                  >
                    <Filter className="w-3.5 h-3.5 opacity-70" aria-hidden="true" />
                    <span>{activeStatusMeta.label}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 opacity-60 transition-transform duration-200 ${
                        openPopover === 'status' ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {openPopover === 'status' && (
                    <div
                      role="listbox"
                      aria-label="Filtrar por estado de cita"
                      className="absolute right-0 top-full mt-2 z-50 w-56 rounded-2xl p-1.5 bg-white/95 dark:bg-[#181822]/95 backdrop-blur-2xl border border-black/[0.08] dark:border-white/[0.12] shadow-2xl animate-in fade-in-0 zoom-in-95 duration-150"
                    >
                      <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                        Estado de reserva
                      </div>
                      {statusFilterOptions.map((opt) => {
                        const isSelected = statusFilter === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => {
                              setStatusFilter(opt.id);
                              setOpenPopover(null);
                            }}
                            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-colors cursor-pointer text-left ${
                              isSelected
                                ? 'bg-neutral-100/90 dark:bg-white/[0.1] text-black dark:text-white font-semibold'
                                : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100/60 dark:hover:bg-white/[0.06] font-medium'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: opt.dot }}
                                aria-hidden="true"
                              />
                              <span>{opt.label}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] text-neutral-400 dark:text-neutral-500 tabular-nums">
                                {opt.count}
                              </span>
                              {isSelected && (
                                <Check className="w-3.5 h-3.5 text-black dark:text-white" aria-hidden="true" />
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Gráfica SVG sin barras de desplazamiento */}
            <figure className="relative w-full overflow-visible select-none pt-1">
              {/* Tooltip flotante Apple Glass */}
              {hoveredIdx !== null && chartPoints[hoveredIdx] && (
                <div className="pointer-events-none absolute -top-2 right-0 z-20 px-3.5 py-1.5 rounded-full bg-neutral-950/92 dark:bg-white/95 backdrop-blur-xl text-white dark:text-neutral-950 text-xs font-medium shadow-lg flex items-center gap-2 animate-in fade-in zoom-in-95 duration-150">
                  <span>{chartPoints[hoveredIdx].fullLabel}</span>
                  <span className="opacity-40">·</span>
                  <span className="font-semibold tabular-nums">
                    {chartPoints[hoveredIdx].value}{' '}
                    {chartPoints[hoveredIdx].value === 1 ? 'cita' : 'citas'}
                  </span>
                </div>
              )}

              <svg
                role="img"
                aria-label="Gráfico de tendencia de volumen de citas agendadas en soulmar.org"
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-auto overflow-visible"
              >
                <title>Volumen de citas agendadas en soulmar.org</title>
                <defs>
                  <linearGradient id="analyticsWaveArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={activeStrokeColor} stopOpacity="0.22" />
                    <stop offset="100%" stopColor={activeStrokeColor} stopOpacity="0.0" />
                  </linearGradient>
                  <filter id="analyticsNodeShadow" x="-30%" y="-30%" width="160%" height="160%">
                    <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#000000" floodOpacity="0.08" />
                  </filter>
                </defs>

                {/* Cuadrícula horizontal sutil */}
                {[0, 1, 2, 3].map((lvl) => {
                  const y = padTop + (lvl / 3) * usableH;
                  return (
                    <line
                      key={lvl}
                      x1={padX}
                      y1={y}
                      x2={svgW - padX}
                      y2={y}
                      stroke="#F1F3F5"
                      strokeWidth="1"
                    />
                  );
                })}

                {/* Área bajo la onda */}
                {areaPath && <path d={areaPath} fill="url(#analyticsWaveArea)" />}

                {/* Línea suave */}
                {wavePath && (
                  <path
                    d={wavePath}
                    fill="none"
                    stroke={activeStrokeColor}
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Nodos interactivos */}
                {chartPoints.map((p, i) => {
                  const isHovered = hoveredIdx === i;
                  return (
                    <g
                      key={p.key}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredIdx(i)}
                      onMouseLeave={() => setHoveredIdx(null)}
                    >
                      <circle cx={p.x} cy={p.y} r="16" fill="transparent" />
                      {isHovered && (
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r="11"
                          fill={activeStrokeColor}
                          fillOpacity="0.18"
                        />
                      )}
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r={isHovered ? 5.5 : 4.2}
                        className="fill-white dark:fill-[#16161B] transition-all duration-150"
                        stroke={activeStrokeColor}
                        strokeWidth="3"
                        filter="url(#analyticsNodeShadow)"
                      />
                      <text
                        x={p.x}
                        y={p.y - 12}
                        textAnchor="middle"
                        className="text-[11px] font-semibold fill-neutral-700 dark:fill-neutral-200 tabular-nums"
                      >
                        {p.value}
                      </text>
                      <text
                        x={p.x}
                        y={svgH - 6}
                        textAnchor="middle"
                        className="text-[10px] font-medium fill-neutral-400 dark:fill-neutral-500 tracking-wide"
                      >
                        {p.label}
                      </text>
                    </g>
                  );
                })}
              </svg>

              <figcaption className="sr-only">
                Tendencia del volumen de citas en soulmar.org filtrada por periodo y estado.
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
                  {chartSeries.map((pt) => (
                    <tr key={pt.key}>
                      <td>{pt.fullLabel}</td>
                      <td>{pt.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </figure>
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
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 tabular-nums">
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
              <div className="w-11 h-11 rounded-2xl bg-emerald-500/10 border border-emerald-500/15 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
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
                            className="h-full rounded-full bg-[#8DA9C4]"
                            style={{ width: `${Math.max(8, item.pct)}%` }}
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

            {/* Tab 1: Mes Actual (con selector glassmorphic de cualquier mes) */}
            {revenueTab === 'current' && activeRevenueMonth && (
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 py-2 animate-in fade-in duration-200">
                <div className="space-y-2">
                  {/* Popover selector de mes estilo Apple Glassmorphic */}
                  <div className="relative inline-block">
                    <button
                      type="button"
                      aria-expanded={openPopover === 'month'}
                      aria-haspopup="listbox"
                      onClick={() => setOpenPopover(openPopover === 'month' ? null : 'month')}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#EEF3F8] dark:bg-[#8DA9C4]/15 text-[#233B54] dark:text-[#BFD3E6] border border-[#8DA9C4]/25 hover:bg-[#E2ECF5] dark:hover:bg-[#8DA9C4]/25 transition-colors cursor-pointer"
                    >
                      <span>{activeRevenueMonth.label}</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform duration-200 ${
                          openPopover === 'month' ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    {openPopover === 'month' && (
                      <div
                        role="listbox"
                        aria-label="Seleccionar mes de ingresos"
                        className="absolute left-0 top-full mt-2 z-50 w-64 max-h-72 overflow-y-auto rounded-2xl p-1.5 bg-white/95 dark:bg-[#181822]/95 backdrop-blur-2xl border border-black/[0.08] dark:border-white/[0.12] shadow-2xl animate-in fade-in-0 zoom-in-95 duration-150"
                      >
                        <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                          Últimos 12 meses
                        </div>
                        {data.revenue.monthlyData.map((m) => {
                          const isSelected = m.monthKey === activeRevenueMonth.monthKey;
                          return (
                            <button
                              key={m.monthKey}
                              type="button"
                              role="option"
                              aria-selected={isSelected}
                              onClick={() => {
                                setSelectedMonthKey(m.monthKey);
                                setOpenPopover(null);
                              }}
                              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-colors cursor-pointer text-left ${
                                isSelected
                                  ? 'bg-neutral-100/90 dark:bg-white/[0.1] text-black dark:text-white font-semibold'
                                  : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100/60 dark:hover:bg-white/[0.06] font-medium'
                              }`}
                            >
                              <span>{m.label}</span>
                              <div className="flex items-center gap-1.5">
                                <span className="text-[11px] text-neutral-400 dark:text-neutral-500 tabular-nums">
                                  {formatCOP(m.revenue)}
                                </span>
                                {isSelected && (
                                  <Check className="w-3.5 h-3.5 text-black dark:text-white" aria-hidden="true" />
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <p className="text-4xl sm:text-5xl font-bold text-black dark:text-white font-title tabular-nums tracking-tight">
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
                  <div className="p-4 sm:px-6 bg-[#F9F9FB] dark:bg-white/[0.04] border border-black/[0.05] dark:border-white/10 rounded-2xl text-center space-y-1">
                    <span className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400 block">
                      Sesiones realizadas
                    </span>
                    <span className="text-xl font-bold text-black dark:text-white font-title block tabular-nums">
                      {activeRevenueMonth.count}
                    </span>
                  </div>
                  <div className="p-4 sm:px-6 bg-emerald-500/[0.06] dark:bg-emerald-500/10 border border-emerald-500/15 rounded-2xl text-center space-y-1">
                    <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 block">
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
                  {data.revenue.weeklyData.map((week, idx) => (
                    <div
                      key={idx}
                      className="p-5 rounded-2xl border border-black/[0.06] dark:border-white/10 bg-[#F9F9FB] dark:bg-white/[0.04] flex flex-col justify-between hover:border-[#8DA9C4]/50 transition-all"
                    >
                      <div className="space-y-0.5">
                        <span className="text-xs font-semibold text-[#233B54] dark:text-[#BFD3E6] block">
                          {week.label}
                        </span>
                        <span className="text-[11px] text-neutral-400 dark:text-neutral-500 block">
                          {week.range}
                        </span>
                      </div>
                      <div className="mt-4 space-y-0.5">
                        <span className="text-lg font-bold text-black dark:text-white font-title block tabular-nums">
                          {formatCOP(week.revenue)}
                        </span>
                        <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block tabular-nums">
                          {week.count} {week.count === 1 ? 'sesión confirmada' : 'sesiones confirmadas'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tab 3: Mensual (12M) */}
            {revenueTab === 'monthly' && (
              <div className="space-y-3 animate-in fade-in duration-200">
                <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                  Evolución mensual de ingresos (últimos 12 meses)
                </p>
                <div className="max-h-[320px] overflow-y-auto rounded-2xl border border-black/[0.06] dark:border-white/10 divide-y divide-black/[0.05] dark:divide-white/10">
                  {data.revenue.monthlyData.map((month) => {
                    const widthPct =
                      month.revenue > 0
                        ? Math.max(6, Math.round((month.revenue / maxMonthlyRevenue) * 100))
                        : 0;
                    return (
                      <div
                        key={month.monthKey}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-4 bg-white dark:bg-[#16161B] hover:bg-[#F9F9FB] dark:hover:bg-white/[0.04] transition-colors"
                      >
                        <div className="space-y-1.5 flex-1 min-w-0">
                          <span className="text-xs font-semibold text-black dark:text-white block">
                            {month.label}
                          </span>
                          <div className="h-1.5 w-full max-w-[240px] rounded-full bg-neutral-100 dark:bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#8DA9C4] transition-all duration-500"
                              style={{ width: `${widthPct}%` }}
                            />
                          </div>
                        </div>
                        <div className="flex items-center justify-between sm:justify-end gap-6">
                          <span className="text-xs text-neutral-400 dark:text-neutral-500 tabular-nums">
                            {month.count} {month.count === 1 ? 'sesión' : 'sesiones'}
                          </span>
                          <span className="text-sm font-bold text-black dark:text-white font-title tabular-nums min-w-[116px] text-right">
                            {formatCOP(month.revenue)}
                          </span>
                        </div>
                      </div>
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
