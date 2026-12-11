'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Calendar,
  TrendingUp,
  Sparkles,
  Clock,
  Search,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Lock,
  Activity,
} from 'lucide-react';
import type { SoulmarAnalyticsPayload } from '@/lib/analytics-types';

const formatCOP = (val: number): string => {
  return `$${Math.round(val).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')} COP`;
};

const formatSyncTimeBogota = (iso?: string): string => {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('es-CO', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
      timeZone: 'America/Bogota',
    }).format(new Date(iso));
  } catch {
    return '—';
  }
};

const formatShortDayDate = (ymd: string): string => {
  if (!ymd) return '';
  const parts = ymd.split('-');
  if (parts.length !== 3) return ymd;
  const d = new Date(Date.UTC(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10), 12, 0, 0));
  return new Intl.DateTimeFormat('es-CO', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(d);
};

export function AnalyticsView() {
  const [data, setData] = useState<SoulmarAnalyticsPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [revenueTab, setRevenueTab] = useState<'current' | 'weekly' | 'monthly'>('current');
  const [hoveredPointIdx, setHoveredPointIdx] = useState<number | null>(null);

  const fetchAnalytics = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const res = await fetch('/api/analytics', {
        method: 'GET',
        cache: 'no-store',
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        setError(json?.error || 'No fue posible obtener las analíticas de soulmar.org.');
      } else {
        setData(json as SoulmarAnalyticsPayload);
        setError(null);
      }
    } catch {
      setError('Error de red al conectar con el servidor de analíticas.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Carga inicial + actualización automática cada 60 s y al volver a la pestaña
  useEffect(() => {
    fetchAnalytics(false);
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchAnalytics(false);
      }
    }, 60_000);

    const onFocus = () => {
      fetchAnalytics(false);
    };
    window.addEventListener('focus', onFocus);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', onFocus);
    };
  }, [fetchAnalytics]);

  // Geometría SVG del gráfico de 7 días (idéntica a soulmar.org/admin)
  const svgDimensions = { width: 640, height: 220, padX: 28 };
  const chartPoints = useMemo(() => {
    const days = data?.chart7Days || [];
    if (days.length === 0) return [];
    const maxVal = Math.max(...days.map((d) => d.count), 4);
    const usableW = svgDimensions.width - svgDimensions.padX * 2;
    const stepX = days.length > 1 ? usableW / (days.length - 1) : 0;

    return days.map((d, index) => {
      const x = svgDimensions.padX + index * stepX;
      const y = svgDimensions.height - 34 - (d.count / maxVal) * (svgDimensions.height - 68);
      return {
        x,
        y,
        label: d.label.toUpperCase(),
        date: d.date,
        count: d.count,
      };
    });
  }, [data?.chart7Days]);

  const pathD = useMemo(() => {
    if (chartPoints.length === 0) return '';
    return chartPoints.reduce((acc, p, index) => {
      if (index === 0) return `M ${p.x} ${p.y}`;
      const prev = chartPoints[index - 1];
      const cpX1 = prev.x + (p.x - prev.x) / 2;
      const cpY1 = prev.y;
      const cpX2 = prev.x + (p.x - prev.x) / 2;
      const cpY2 = p.y;
      return `${acc} C ${cpX1} ${cpY1}, ${cpX2} ${cpY2}, ${p.x} ${p.y}`;
    }, '');
  }, [chartPoints]);

  const areaD = useMemo(() => {
    if (chartPoints.length === 0) return '';
    const baseline = svgDimensions.height - 24;
    return `${pathD} L ${chartPoints[chartPoints.length - 1].x} ${baseline} L ${chartPoints[0].x} ${baseline} Z`;
  }, [chartPoints, pathD]);

  const maxMonthlyRevenue = useMemo(() => {
    const months = data?.revenue?.monthlyData || [];
    return Math.max(...months.map((m) => m.revenue), 120000);
  }, [data?.revenue?.monthlyData]);

  return (
    <div className="space-y-7 animate-in fade-in duration-300">
      {/* Header Principal */}
      <header className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center flex-wrap gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-black dark:text-white font-title">
              Analytics
            </h1>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-[#8DA9C4]/15 text-[#233B54] dark:text-[#BFD3E6] border border-[#8DA9C4]/30">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  error ? 'bg-amber-500' : 'bg-[#1D9E75] animate-pulse'
                }`}
                aria-hidden="true"
              />
              <span>soulmar.org/admin</span>
            </span>
          </div>
          <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400">
            Métricas en tiempo real del panel administrativo principal · Conexión nativa servidor-a-servidor
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2.5">
          {/* Estado de Google Calendar (espejo del badge superior derecho de soulmar.org/admin) */}
          {data && (
            <div
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[11px] font-bold uppercase tracking-wider border ${
                data.connectivity.googleCalendarConfigured
                  ? 'bg-[#1D9E75]/10 text-[#1D9E75] border-[#1D9E75]/25'
                  : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {data.connectivity.googleCalendarConfigured
                  ? 'Google Calendar Conectado'
                  : 'Google Calendar Pendiente'}
              </span>
            </div>
          )}

          {/* Botón Actualizar */}
          <button
            type="button"
            onClick={() => fetchAnalytics(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-semibold bg-white/90 dark:bg-[#16161B] text-neutral-800 dark:text-neutral-100 border border-black/[0.08] dark:border-white/15 hover:bg-neutral-50 dark:hover:bg-white/10 transition-all cursor-pointer shadow-2xs disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8DA9C4]"
            aria-label="Actualizar métricas de Analytics"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#8DA9C4]' : ''}`}
              aria-hidden="true"
            />
            <span>{refreshing ? 'Sincronizando...' : 'Actualizar'}</span>
          </button>

          {/* Enlace directo al panel principal */}
          <a
            href="https://www.soulmar.org/admin"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-black text-white dark:bg-white dark:text-black hover:opacity-90 transition-all shadow-2xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8DA9C4]"
          >
            <span>Abrir Panel Web</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      </header>

      {/* Banner de Error (si falla la conexión) */}
      {error && (
        <div
          role="alert"
          className="rounded-3xl p-5 bg-rose-50/90 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-rose-900 dark:text-rose-200">
                Sin conexión con el dashboard de soulmar.org
              </p>
              <p className="text-xs text-rose-700/90 dark:text-rose-300/90">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => fetchAnalytics(true)}
            className="px-4 py-2 rounded-full text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 transition-colors cursor-pointer shrink-0"
          >
            Reintentar conexión
          </button>
        </div>
      )}

      {/* Skeleton de Carga Inicial */}
      {loading && !data ? (
        <div className="space-y-6" aria-busy="true" aria-label="Cargando métricas de Soulmar">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-36 rounded-3xl bg-white/80 dark:bg-[#16161B] border border-black/[0.06] dark:border-white/10 p-7 animate-pulse flex flex-col justify-between"
              >
                <div className="h-3 w-28 rounded-full bg-neutral-200 dark:bg-white/10" />
                <div className="h-9 w-20 rounded-xl bg-neutral-200 dark:bg-white/10" />
                <div className="h-4 w-24 rounded-full bg-neutral-100 dark:bg-white/5" />
              </div>
            ))}
          </div>
          <div className="h-80 rounded-3xl bg-white/80 dark:bg-[#16161B] border border-black/[0.06] dark:border-white/10 p-8 animate-pulse" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-36 rounded-3xl bg-white/80 dark:bg-[#16161B] border border-black/[0.06] dark:border-white/10 p-7 animate-pulse"
              />
            ))}
          </div>
        </div>
      ) : data ? (
        <div className="space-y-6">
          {/* FILA 1: 3 KPIs PRINCIPALES (Citas Hoy, Conversión de Agenda, Citas Totales) */}
          <section aria-label="Indicadores clave de citas" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {/* KPI 1 - Verde Soulmar */}
            <article className="bg-white/90 dark:bg-[#16161B]/95 backdrop-blur-xl rounded-3xl p-7 border border-[#1D9E75]/20 dark:border-[#1D9E75]/25 shadow-[0_2px_12px_rgba(0,0,0,0.03)] hover:shadow-md hover:border-[#1D9E75]/35 transition-all duration-300 flex items-center justify-between gap-4 relative overflow-hidden">
              <div className="absolute inset-0 bg-[#1D9E75]/[0.025] dark:bg-[#1D9E75]/[0.04] pointer-events-none" aria-hidden="true" />
              <div className="space-y-2 relative z-10">
                <h2 className="text-[10px] font-black uppercase tracking-widest text-[#1D9E75]">
                  Citas para hoy
                </h2>
                <p className="text-4xl font-black text-black dark:text-white tabular-nums leading-none">
                  {data.kpis.todayCount}
                </p>
                <span className="text-[10px] font-bold text-[#1D9E75] bg-[#1D9E75]/10 border border-[#1D9E75]/20 px-2.5 py-0.5 rounded-full uppercase tracking-wider inline-block">
                  Sesiones activas
                </span>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-[#1D9E75]/10 border border-[#1D9E75]/20 flex items-center justify-center text-[#1D9E75] shrink-0 relative z-10">
                <Calendar className="w-5 h-5" aria-hidden="true" />
              </div>
            </article>

            {/* KPI 2 - Ámbar Soulmar */}
            <article className="bg-white/90 dark:bg-[#16161B]/95 backdrop-blur-xl rounded-3xl p-7 border border-[#BA7517]/20 dark:border-[#BA7517]/30 shadow-[0_2px_12px_rgba(0,0,0,0.03)] hover:shadow-md hover:border-[#BA7517]/40 transition-all duration-300 flex items-center justify-between gap-4 relative overflow-hidden">
              <div className="absolute inset-0 bg-[#BA7517]/[0.03] dark:bg-[#BA7517]/[0.05] pointer-events-none" aria-hidden="true" />
              <div className="space-y-2 relative z-10">
                <h2 className="text-[10px] font-black uppercase tracking-widest text-[#BA7517] dark:text-amber-400">
                  Conversión de Agenda
                </h2>
                <p className="text-4xl font-black text-black dark:text-white tabular-nums leading-none">
                  {data.kpis.conversionRate}%
                </p>
                <span className="text-[10px] font-bold text-[#BA7517] dark:text-amber-400 bg-[#BA7517]/10 border border-[#BA7517]/20 px-2.5 py-0.5 rounded-full uppercase tracking-wider inline-block">
                  Confirmación directa
                </span>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-[#BA7517]/10 border border-[#BA7517]/20 flex items-center justify-center text-[#BA7517] dark:text-amber-400 shrink-0 relative z-10">
                <TrendingUp className="w-5 h-5" aria-hidden="true" />
              </div>
            </article>

            {/* KPI 3 - Azul Soulmar (#8DA9C4) */}
            <article className="bg-white/90 dark:bg-[#16161B]/95 backdrop-blur-xl rounded-3xl p-7 border border-[#8DA9C4]/25 dark:border-[#8DA9C4]/30 shadow-[0_2px_12px_rgba(0,0,0,0.03)] hover:shadow-md hover:border-[#8DA9C4]/45 transition-all duration-300 flex items-center justify-between gap-4 relative overflow-hidden sm:col-span-2 lg:col-span-1">
              <div className="absolute inset-0 bg-[#8DA9C4]/[0.04] dark:bg-[#8DA9C4]/[0.06] pointer-events-none" aria-hidden="true" />
              <div className="space-y-2 relative z-10">
                <h2 className="text-[10px] font-black uppercase tracking-widest text-[#4c6885] dark:text-[#8DA9C4]">
                  Citas Totales
                </h2>
                <p className="text-4xl font-black text-black dark:text-white tabular-nums leading-none">
                  {data.kpis.totalActiveCount}
                </p>
                <div className="flex items-center flex-wrap gap-1.5">
                  <span className="text-[10px] font-bold text-[#233B54] dark:text-[#BFD3E6] bg-[#8DA9C4]/15 border border-[#8DA9C4]/25 px-2.5 py-0.5 rounded-full uppercase tracking-wider inline-block">
                    Reservas activas
                  </span>
                  {data.kpis.pendingCount > 0 && (
                    <span className="text-[10px] font-semibold text-neutral-500 dark:text-neutral-400">
                      · {data.kpis.pendingCount} pend.
                    </span>
                  )}
                </div>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-[#8DA9C4]/15 border border-[#8DA9C4]/25 flex items-center justify-center text-[#4c6885] dark:text-[#8DA9C4] shrink-0 relative z-10">
                <Calendar className="w-5 h-5" aria-hidden="true" />
              </div>
            </article>
          </section>

          {/* FILA 2: VOLUMEN DE CITAS (ÚLTIMOS 7 DÍAS) */}
          <section className="bg-white/95 dark:bg-[#16161B]/95 backdrop-blur-xl rounded-3xl p-6 sm:p-8 border border-black/[0.06] dark:border-white/10 shadow-[0_2px_14px_rgba(0,0,0,0.03)] space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="space-y-1">
                <h2 className="text-sm font-black text-black dark:text-white tracking-tight uppercase">
                  Volumen de Citas (Últimos 7 días)
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">
                  Tendencia diaria de reservas agendadas en la página web.
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 bg-[#EEF3F8] dark:bg-[#8DA9C4]/15 border border-[#8DA9C4]/30 px-3 py-1.5 rounded-full text-[10px] font-black text-[#233B54] dark:text-[#BFD3E6] uppercase tracking-widest w-fit">
                <Sparkles className="w-3.5 h-3.5 text-[#8DA9C4]" aria-hidden="true" />
                <span>Azul Soulmar</span>
              </div>
            </div>

            <figure className="relative w-full overflow-x-auto">
              <div className="min-w-[540px] h-60 flex flex-col justify-between relative">
                {/* Tooltip flotante sobre punto activo */}
                {hoveredPointIdx !== null && chartPoints[hoveredPointIdx] && (
                  <div
                    className="pointer-events-none absolute top-1 right-2 z-10 px-3 py-1.5 rounded-full bg-black/90 dark:bg-white/95 text-white dark:text-black text-[11px] font-semibold shadow-md flex items-center gap-2 animate-in fade-in duration-150"
                  >
                    <span className="capitalize">{formatShortDayDate(chartPoints[hoveredPointIdx].date)}</span>
                    <span className="opacity-50">·</span>
                    <span className="font-bold tabular-nums">
                      {chartPoints[hoveredPointIdx].count}{' '}
                      {chartPoints[hoveredPointIdx].count === 1 ? 'cita' : 'citas'}
                    </span>
                  </div>
                )}

                <svg
                  role="img"
                  aria-label="Gráfico de tendencia diaria de volumen de citas en los últimos 7 días"
                  viewBox={`0 0 ${svgDimensions.width} ${svgDimensions.height}`}
                  className="w-full h-full overflow-visible"
                >
                  <title>Volumen de citas agendadas en los últimos 7 días</title>
                  <defs>
                    <linearGradient id="soulmarAnalyticsArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#8DA9C4" stopOpacity="0.22" />
                      <stop offset="100%" stopColor="#8DA9C4" stopOpacity="0.0" />
                    </linearGradient>
                    <filter id="soulmarAnalyticsGlow" x="-10%" y="-10%" width="120%" height="120%">
                      <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#8DA9C4" floodOpacity="0.28" />
                    </filter>
                  </defs>

                  {/* Líneas de cuadrícula sutiles */}
                  {[0, 1, 2, 3, 4].map((gridIndex) => {
                    const y = 20 + (gridIndex / 4) * (svgDimensions.height - 54);
                    return (
                      <line
                        key={gridIndex}
                        x1={svgDimensions.padX}
                        y1={y}
                        x2={svgDimensions.width - svgDimensions.padX}
                        y2={y}
                        className="stroke-black/[0.06] dark:stroke-white/[0.08]"
                        strokeWidth="1"
                      />
                    );
                  })}

                  {/* Área bajo la curva */}
                  {areaD && <path d={areaD} fill="url(#soulmarAnalyticsArea)" />}

                  {/* Curva suave Azul Soulmar */}
                  {pathD && (
                    <path
                      d={pathD}
                      fill="none"
                      stroke="#8DA9C4"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      filter="url(#soulmarAnalyticsGlow)"
                    />
                  )}

                  {/* Nodos interactivos */}
                  {chartPoints.map((p, i) => {
                    const isHovered = hoveredPointIdx === i;
                    return (
                      <g
                        key={p.date}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredPointIdx(i)}
                        onMouseLeave={() => setHoveredPointIdx(null)}
                      >
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r={isHovered ? 14 : 10}
                          fill="transparent"
                        />
                        {isHovered && (
                          <circle
                            cx={p.x}
                            cy={p.y}
                            r="10"
                            fill="#8DA9C4"
                            fillOpacity="0.22"
                          />
                        )}
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r={isHovered ? 5.5 : 4.5}
                          className="fill-white dark:fill-[#16161B] transition-all duration-200"
                          stroke="#8DA9C4"
                          strokeWidth="3.5"
                        />
                        <text
                          x={p.x}
                          y={p.y - 13}
                          textAnchor="middle"
                          className="text-[11px] font-black fill-[#4c6885] dark:fill-[#BFD3E6]"
                        >
                          {p.count}
                        </text>
                        <text
                          x={p.x}
                          y={svgDimensions.height - 4}
                          textAnchor="middle"
                          className="text-[10px] font-extrabold fill-neutral-400 dark:fill-neutral-500 uppercase tracking-wider"
                        >
                          {p.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
              <figcaption className="sr-only">
                Tendencia diaria de citas agendadas en soulmar.org durante los últimos 7 días.
              </figcaption>
              {/* Alternativa tabular accesible para lectores de pantalla */}
              <table className="sr-only">
                <caption>Volumen diario de citas (últimos 7 días)</caption>
                <thead>
                  <tr>
                    <th scope="col">Fecha</th>
                    <th scope="col">Citas</th>
                  </tr>
                </thead>
                <tbody>
                  {data.chart7Days.map((day) => (
                    <tr key={day.date}>
                      <td>{day.date}</td>
                      <td>{day.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </figure>
          </section>

          {/* FILA 3: MÉTRICAS DE DEMANDA (3 CARDS) */}
          <section aria-label="Métricas de demanda" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {/* Card 1: Día de Mayor Demanda */}
            <article className="bg-white/95 dark:bg-[#16161B]/95 backdrop-blur-xl rounded-3xl p-7 border border-black/[0.06] dark:border-white/10 shadow-[0_2px_12px_rgba(0,0,0,0.02)] hover:shadow-md transition-all flex items-center justify-between gap-4">
              <div className="space-y-2 min-w-0">
                <h2 className="text-[10px] font-black uppercase tracking-widest text-neutral-400 dark:text-neutral-500">
                  Día de Mayor Demanda
                </h2>
                <p className="text-2xl sm:text-3xl font-black text-black dark:text-white truncate">
                  {data.demand.topDay}
                </p>
                <span className="text-[10px] font-bold text-neutral-600 dark:text-neutral-300 bg-neutral-100 dark:bg-white/10 border border-black/[0.06] dark:border-white/10 px-2.5 py-0.5 rounded-full uppercase tracking-wider inline-block tabular-nums">
                  {data.demand.topDayPct}% de las sesiones
                </span>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-neutral-100/80 dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/10 flex items-center justify-center text-black dark:text-white shrink-0">
                <Calendar className="w-5 h-5" aria-hidden="true" />
              </div>
            </article>

            {/* Card 2: Hora Pico de Sesiones */}
            <article className="bg-white/95 dark:bg-[#16161B]/95 backdrop-blur-xl rounded-3xl p-7 border border-black/[0.06] dark:border-white/10 shadow-[0_2px_12px_rgba(0,0,0,0.02)] hover:shadow-md transition-all flex items-center justify-between gap-4">
              <div className="space-y-2 min-w-0">
                <h2 className="text-[10px] font-black uppercase tracking-widest text-neutral-400 dark:text-neutral-500">
                  Hora Pico de Sesiones
                </h2>
                <p className="text-2xl sm:text-3xl font-black text-black dark:text-white tabular-nums">
                  {data.demand.peakHour}
                </p>
                <span className="text-[10px] font-bold text-[#BA7517] dark:text-amber-400 bg-[#BA7517]/10 border border-[#BA7517]/20 px-2.5 py-0.5 rounded-full uppercase tracking-wider inline-block">
                  {data.demand.peakPeriod}
                </span>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-[#BA7517]/10 border border-[#BA7517]/20 flex items-center justify-center text-[#BA7517] dark:text-amber-400 shrink-0">
                <Clock className="w-5 h-5" aria-hidden="true" />
              </div>
            </article>

            {/* Card 3: Motivo más Solicitado */}
            <article className="bg-white/95 dark:bg-[#16161B]/95 backdrop-blur-xl rounded-3xl p-7 border border-black/[0.06] dark:border-white/10 shadow-[0_2px_12px_rgba(0,0,0,0.02)] hover:shadow-md transition-all flex items-center justify-between gap-4 sm:col-span-2 lg:col-span-1">
              <div className="space-y-2 min-w-0">
                <h2 className="text-[10px] font-black uppercase tracking-widest text-neutral-400 dark:text-neutral-500">
                  Motivo más Solicitado
                </h2>
                <p
                  className="text-2xl sm:text-3xl font-black text-black dark:text-white truncate"
                  title={data.demand.topReason}
                >
                  {data.demand.topReason}
                </p>
                <span className="text-[10px] font-bold text-[#1D9E75] bg-[#1D9E75]/10 border border-[#1D9E75]/20 px-2.5 py-0.5 rounded-full uppercase tracking-wider inline-block tabular-nums">
                  {data.demand.topReasonCount}{' '}
                  {data.demand.topReasonCount === 1 ? 'reserva' : 'reservas'}
                </span>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-[#1D9E75]/10 border border-[#1D9E75]/20 flex items-center justify-center text-[#1D9E75] shrink-0">
                <Search className="w-5 h-5" aria-hidden="true" />
              </div>
            </article>
          </section>

          {/* FILA 4: INGRESOS POR CITAS */}
          <section className="bg-white/95 dark:bg-[#16161B]/95 backdrop-blur-xl rounded-3xl p-6 sm:p-8 border border-black/[0.06] dark:border-white/10 shadow-[0_2px_14px_rgba(0,0,0,0.03)] space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-black/[0.05] dark:border-white/10 pb-5">
              <div className="space-y-1">
                <h2 className="text-sm font-black text-black dark:text-white tracking-tight uppercase flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#8DA9C4]" aria-hidden="true" />
                  <span>Ingresos por Citas</span>
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">
                  Resumen de ingresos basados en sesiones de Terapia Online confirmadas ({formatCOP(data.revenue.sessionPrice)} c/u).
                </p>
              </div>

              {/* Segmented Control estilo Apple */}
              <div
                role="tablist"
                aria-label="Periodo de ingresos"
                className="inline-flex items-center gap-1 bg-[#F5F5F7] dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/10 p-1 rounded-full w-fit"
              >
                {(
                  [
                    { id: 'current', label: 'Mes Actual' },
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
                      className={`px-3.5 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8DA9C4] ${
                        isActive
                          ? 'bg-black text-white dark:bg-white dark:text-black shadow-xs'
                          : 'text-neutral-500 dark:text-neutral-400 hover:text-black dark:hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tab 1: Mes Actual */}
            {revenueTab === 'current' && (
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 py-3 animate-in fade-in duration-200">
                <div className="space-y-2">
                  <span className="text-[10px] font-black uppercase tracking-widest text-[#4c6885] dark:text-[#8DA9C4] block">
                    Ganancias del Mes en Curso
                  </span>
                  <p className="text-4xl sm:text-5xl font-black text-black dark:text-white tabular-nums tracking-tight">
                    {formatCOP(data.revenue.currentMonthRevenue)}
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium capitalize">
                    {data.revenue.currentMonthLabel}
                    {data.revenue.totalConfirmedRevenue > data.revenue.currentMonthRevenue && (
                      <span className="ml-2 text-neutral-400 dark:text-neutral-500 normal-case">
                        · Histórico confirmado: {formatCOP(data.revenue.totalConfirmedRevenue)}
                      </span>
                    )}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4 w-full md:w-auto">
                  <div className="p-4 sm:px-6 bg-[#F5F5F7]/80 dark:bg-white/[0.04] border border-black/[0.05] dark:border-white/10 rounded-2xl text-center space-y-1">
                    <span className="text-[10px] font-black text-neutral-400 dark:text-neutral-500 uppercase tracking-wider block">
                      Sesiones Realizadas
                    </span>
                    <span className="text-xl font-black text-black dark:text-white block tabular-nums">
                      {data.revenue.currentMonthCount}
                    </span>
                  </div>
                  <div className="p-4 sm:px-6 bg-[#1D9E75]/[0.06] dark:bg-[#1D9E75]/10 border border-[#1D9E75]/20 rounded-2xl text-center space-y-1">
                    <span className="text-[10px] font-black text-[#1D9E75] uppercase tracking-wider block">
                      Valor de Sesión
                    </span>
                    <span className="text-xl font-black text-black dark:text-white block tabular-nums">
                      {formatCOP(data.revenue.sessionPrice)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 2: Semanal */}
            {revenueTab === 'weekly' && (
              <div className="space-y-3 py-1 animate-in fade-in duration-200">
                <span className="text-[10px] font-black uppercase tracking-widest text-neutral-400 dark:text-neutral-500 block">
                  Desglose por Citas Semanales (Últimos 30 días)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {data.revenue.weeklyData.map((week, idx) => (
                    <div
                      key={idx}
                      className="p-5 rounded-2xl border border-black/[0.06] dark:border-white/10 bg-[#F5F5F7]/70 dark:bg-white/[0.03] flex flex-col justify-between hover:border-[#8DA9C4]/40 transition-all"
                    >
                      <div className="space-y-1">
                        <span className="text-[10px] font-black text-[#BA7517] dark:text-amber-400 uppercase tracking-widest block">
                          {week.label}
                        </span>
                        <span className="text-[11px] text-neutral-500 dark:text-neutral-400 font-semibold block">
                          {week.range}
                        </span>
                      </div>
                      <div className="mt-4 space-y-0.5">
                        <span className="text-lg font-black text-black dark:text-white block tabular-nums">
                          {formatCOP(week.revenue)}
                        </span>
                        <span className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 block uppercase tracking-wider tabular-nums">
                          {week.count} {week.count === 1 ? 'cita' : 'citas'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tab 3: Mensual (12M) */}
            {revenueTab === 'monthly' && (
              <div className="space-y-3 py-1 animate-in fade-in duration-200">
                <span className="text-[10px] font-black uppercase tracking-widest text-neutral-400 dark:text-neutral-500 block">
                  Desglose de Ingresos Mensuales (Últimos 12 meses)
                </span>
                <div className="max-h-[320px] overflow-y-auto rounded-2xl border border-black/[0.06] dark:border-white/10 divide-y divide-black/[0.05] dark:divide-white/10">
                  {data.revenue.monthlyData.map((month) => {
                    const widthPct =
                      month.revenue > 0
                        ? Math.max(6, Math.round((month.revenue / maxMonthlyRevenue) * 100))
                        : 0;
                    return (
                      <div
                        key={month.monthKey}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-4 bg-white/80 dark:bg-[#16161B] hover:bg-[#F5F5F7]/70 dark:hover:bg-white/[0.04] transition-colors"
                      >
                        <div className="space-y-1.5 flex-1 min-w-0">
                          <span className="text-xs font-bold text-black dark:text-white block">
                            {month.label}
                          </span>
                          <div className="h-1.5 w-full max-w-[220px] rounded-full bg-neutral-100 dark:bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#8DA9C4] transition-all duration-500"
                              style={{ width: `${widthPct}%` }}
                            />
                          </div>
                        </div>
                        <div className="flex items-center justify-between sm:justify-end gap-6">
                          <span className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider tabular-nums">
                            {month.count} {month.count === 1 ? 'sesión' : 'sesiones'}
                          </span>
                          <span className="text-sm font-black text-black dark:text-white tabular-nums min-w-[110px] text-right">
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

          {/* FILA 5: CONSOLA DE CONECTIVIDAD */}
          <section className="bg-white/95 dark:bg-[#16161B]/95 backdrop-blur-xl rounded-3xl p-6 sm:p-8 border border-black/[0.06] dark:border-white/10 shadow-[0_2px_14px_rgba(0,0,0,0.03)] space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="space-y-1">
                <h2 className="text-sm font-black text-black dark:text-white tracking-tight uppercase">
                  Consola de Conectividad
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">
                  Integración nativa en tiempo real entre Suite Soulmar, www.soulmar.org y Google Calendar.
                </p>
              </div>
              <span className="text-[11px] font-medium text-neutral-400 dark:text-neutral-500 tabular-nums">
                Última sincronización: {formatSyncTimeBogota(data.connectivity.syncedAt)} (Bogotá)
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              {/* Variables e Integraciones */}
              <div className="space-y-3">
                <h3 className="text-[10px] font-black uppercase tracking-widest text-neutral-400 dark:text-neutral-500">
                  Variables de Integración
                </h3>
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between p-4 bg-[#F5F5F7]/80 dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/10 rounded-2xl">
                    <span className="text-xs font-bold text-neutral-700 dark:text-neutral-200">
                      Supabase Web (soulmar.org)
                    </span>
                    <span className="text-[10px] font-extrabold text-[#1D9E75] bg-[#1D9E75]/10 border border-[#1D9E75]/20 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                      {data.connectivity.supabaseConnected ? 'Conectado' : 'Inactivo'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between p-4 bg-[#F5F5F7]/80 dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/10 rounded-2xl">
                    <span className="text-xs font-bold text-neutral-700 dark:text-neutral-200">
                      GOOGLE_CLIENT_ID
                    </span>
                    <span className="text-[10px] font-extrabold text-black dark:text-white bg-black/[0.06] dark:bg-white/15 border border-black/[0.08] dark:border-white/15 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                      {data.connectivity.hasGoogleClientId ? 'Activa' : 'Sin configurar'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between p-4 bg-[#F5F5F7]/80 dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/10 rounded-2xl">
                    <span className="text-xs font-bold text-neutral-700 dark:text-neutral-200">
                      Google Calendar
                    </span>
                    <span
                      className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider border ${
                        data.connectivity.googleCalendarConfigured
                          ? 'text-[#1D9E75] bg-[#1D9E75]/10 border-[#1D9E75]/20'
                          : 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20'
                      }`}
                    >
                      {data.connectivity.googleCalendarConfigured ? 'Sincronizado' : 'Pendiente'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Seguridad y Privacidad */}
              <div className="space-y-3">
                <h3 className="text-[10px] font-black uppercase tracking-widest text-neutral-400 dark:text-neutral-500">
                  Puente Nativo de Seguridad
                </h3>
                <div className="p-6 bg-[#F5F5F7]/80 dark:bg-white/[0.04] rounded-2xl border border-black/[0.06] dark:border-white/10 space-y-3.5">
                  <div className="flex items-center gap-2.5 text-black dark:text-white">
                    <div className="w-8 h-8 rounded-xl bg-[#8DA9C4]/15 border border-[#8DA9C4]/30 flex items-center justify-center text-[#4c6885] dark:text-[#8DA9C4]">
                      <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-xs font-black uppercase tracking-wider">
                        Conexión Encriptada 100% Privada
                      </p>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                        Autenticación servidor-a-servidor · Cero datos personales expuestos
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    Suite Soulmar consulta directamente el servidor oficial de <strong>www.soulmar.org</strong> mediante un token criptográfico de 256 bits que nunca se expone en el navegador. Solo se transmiten métricas agregadas de rendimiento e ingresos, resguardando al 100% la privacidad clínica de los pacientes.
                  </p>
                  <div className="pt-2 border-t border-black/[0.05] dark:border-white/10 flex items-center flex-wrap gap-3 text-[11px] text-neutral-500 dark:text-neutral-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-[#8DA9C4]" aria-hidden="true" />
                      Bearer 256-bit (Server-only)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Activity className="w-3.5 h-3.5 text-[#1D9E75]" aria-hidden="true" />
                      Auto-sync cada 60 s
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
