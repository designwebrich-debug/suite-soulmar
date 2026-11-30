'use client';

import React, { useState, useMemo } from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { getWeekMonday, parseBogotaDate, getBogotaDateString } from '@/lib/date-utils';
import {
  X,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  Sparkles,
} from 'lucide-react';

type TimePeriod = 'semana' | 'mes' | 'año';
type ChannelFilter = 'todos' | 'instagram' | 'facebook' | 'tiktok' | 'linkedin' | 'youtube';

interface ChartItem {
  fichaId: string;
  title: string;
  format: string;
  channelId: string;
  dateStr: string;
}

interface PointData {
  index: number;
  label: string; // e.g. 'LUN', 'Sem 1', 'ENE'
  fullLabel: string; // e.g. 'Lunes (16 nov)', 'Noviembre 2026'
  dateKey: string;
  items: ChartItem[];
}

const CHANNELS: Array<{ id: ChannelFilter; label: string; dotColor?: string }> = [
  { id: 'todos', label: 'Todas las redes (Fusión)' },
  { id: 'instagram', label: 'Instagram', dotColor: '#E4405F' },
  { id: 'facebook', label: 'Facebook', dotColor: '#1877F2' },
  { id: 'tiktok', label: 'TikTok', dotColor: '#155DFC' },
  { id: 'linkedin', label: 'LinkedIn', dotColor: '#0A66C2' },
  { id: 'youtube', label: 'YouTube', dotColor: '#FF0000' },
];

export function DailyPublicationsChart() {
  const { fichas, openFicha } = useSoulmar();
  const currentMonday = getWeekMonday();

  // 1. Controls State
  const [period, setPeriod] = useState<TimePeriod>('semana');
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [selectedChannel, setSelectedChannel] = useState<ChannelFilter>('todos');

  // Hover Tooltip state
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  // Selected Day/Interval for drawer
  const [selectedIndex, setSelectedIndex] = useState<number | null>(2);

  // 2. Data aggregation based on period, selectedYear, and selectedChannel
  const pointsData: PointData[] = useMemo(() => {
    // Helper to check if a ficha matches channel filter
    const getPublishedChannels = (ficha: (typeof fichas)[0], targetDateStr?: string) => {
      const isFichaPublished = ficha.stage === 'publicada';
      const channels = Object.values(ficha.channels || {});
      return channels.filter((ch) => {
        const isChannelPublished = ch.status === 'publicada' || isFichaPublished;
        if (!isChannelPublished) return false;
        if (selectedChannel !== 'todos' && ch.channelId !== selectedChannel) return false;
        if (targetDateStr) {
          const d = ch.publishedDate || ch.scheduledDate || getBogotaDateString(new Date(ficha.updatedAt));
          return d === targetDateStr;
        }
        return true;
      });
    };

    const getFormatLabel = (rawFormat?: string) => {
      const fmt = rawFormat || 'Carrusel';
      const lower = fmt.toLowerCase();
      if (lower.includes('reel')) return 'Reel';
      if (lower.includes('carrusel')) return 'Carrusel';
      if (lower.includes('youtube') || lower.includes('video')) return 'Video YouTube';
      if (lower.includes('short')) return 'Short';
      if (lower.includes('artículo') || lower.includes('articulo')) return 'Artículo';
      return fmt;
    };

    // Mode A: SEMANA (7 days of operational week)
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

        const itemsMap = new Map<string, ChartItem>();

        fichas.forEach((ficha) => {
          const matchedChannels = getPublishedChannels(ficha, dateStr);
          if (matchedChannels.length > 0 && !itemsMap.has(ficha.id)) {
            itemsMap.set(ficha.id, {
              fichaId: ficha.id,
              title: ficha.title,
              format: getFormatLabel(ficha.format),
              channelId: matchedChannels[0].channelId,
              dateStr,
            });
          }
        });

        const dayNum = d.getUTCDate();
        const monthShort = new Intl.DateTimeFormat('es-CO', {
          timeZone: 'America/Bogota',
          month: 'short',
        }).format(d);

        return {
          index: idx,
          label: dName.short,
          fullLabel: `${dName.full} (${dayNum} ${monthShort} ${selectedYear})`,
          dateKey: dateStr,
          items: Array.from(itemsMap.values()),
        };
      });
    }

    // Mode B: MES (4 operational weeks of current active month, November 2026)
    if (period === 'mes') {
      const weeks = [
        { label: 'Sem 1', range: '1 - 7 nov', start: 1, end: 7 },
        { label: 'Sem 2', range: '8 - 14 nov', start: 8, end: 14 },
        { label: 'Sem 3', range: '15 - 21 nov', start: 15, end: 21 },
        { label: 'Sem 4', range: '22 - 30 nov', start: 22, end: 30 },
      ];

      return weeks.map((w, idx) => {
        const itemsMap = new Map<string, ChartItem>();

        fichas.forEach((ficha) => {
          const isFichaPublished = ficha.stage === 'publicada';
          const channels = Object.values(ficha.channels || {});
          channels.forEach((ch) => {
            const isChannelPublished = ch.status === 'publicada' || isFichaPublished;
            if (!isChannelPublished) return;
            if (selectedChannel !== 'todos' && ch.channelId !== selectedChannel) return;
            const pDate = ch.publishedDate || ch.scheduledDate || getBogotaDateString(new Date(ficha.updatedAt));
            if (pDate && pDate.startsWith(`${selectedYear}-11`)) {
              const day = parseInt(pDate.split('-')[2], 10);
              if (day >= w.start && day <= w.end && !itemsMap.has(ficha.id)) {
                itemsMap.set(ficha.id, {
                  fichaId: ficha.id,
                  title: ficha.title,
                  format: getFormatLabel(ficha.format),
                  channelId: ch.channelId,
                  dateStr: pDate,
                });
              }
            }
          });
        });

        return {
          index: idx,
          label: w.label,
          fullLabel: `${w.label} (${w.range} ${selectedYear})`,
          dateKey: `mes-${idx}`,
          items: Array.from(itemsMap.values()),
        };
      });
    }

    // Mode C: AÑO (12 months of selectedYear, 2026 onwards)
    const monthNames = [
      'ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN',
      'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'
    ];
    const fullMonthNames = [
      'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ];

    return monthNames.map((mShort, idx) => {
      const monthNumberStr = String(idx + 1).padStart(2, '0');
      const prefix = `${selectedYear}-${monthNumberStr}`;
      const itemsMap = new Map<string, ChartItem>();

      fichas.forEach((ficha) => {
        const isFichaPublished = ficha.stage === 'publicada';
        const channels = Object.values(ficha.channels || {});
        channels.forEach((ch) => {
          const isChannelPublished = ch.status === 'publicada' || isFichaPublished;
          if (!isChannelPublished) return;
          if (selectedChannel !== 'todos' && ch.channelId !== selectedChannel) return;
          const pDate = ch.publishedDate || ch.scheduledDate || getBogotaDateString(new Date(ficha.updatedAt));
          if (pDate && pDate.startsWith(prefix) && !itemsMap.has(ficha.id)) {
            itemsMap.set(ficha.id, {
              fichaId: ficha.id,
              title: ficha.title,
              format: getFormatLabel(ficha.format),
              channelId: ch.channelId,
              dateStr: pDate,
            });
          }
        });
      });

      return {
        index: idx,
        label: mShort,
        fullLabel: `${fullMonthNames[idx]} ${selectedYear}`,
        dateKey: prefix,
        items: Array.from(itemsMap.values()),
      };
    });
  }, [fichas, period, selectedYear, selectedChannel, currentMonday]);

  // Selected item
  const selectedPoint = selectedIndex !== null ? pointsData[selectedIndex] : null;
  const hoveredPoint = hoveredIndex !== null ? pointsData[hoveredIndex] : null;

  // 3. SVG Wave Geometry
  const width = 800;
  const height = 190;
  const paddingX = 45;
  const paddingYTop = 40;
  const paddingYBottom = 45;
  const chartHeight = height - paddingYTop - paddingYBottom;

  const maxVal = Math.max(3, ...pointsData.map((d) => d.items.length));

  // Compute point coordinates
  const numPoints = pointsData.length;
  const stepX = (width - 2 * paddingX) / (numPoints - 1 || 1);

  const points = pointsData.map((d, i) => {
    const x = paddingX + i * stepX;
    const yRatio = d.items.length / maxVal;
    // Base wave y-coordinate
    const y = height - paddingYBottom - yRatio * chartHeight;
    return { x, y, count: d.items.length, data: d };
  });

  // Build Fluid Monotone Path: Curvature only manifests at the nodes with zero phantom dips or bumps
  const buildFluidMonotonePath = (pts: Array<{ x: number; y: number }>) => {
    const n = pts.length;
    if (n === 0) return '';
    if (n === 1) return `M ${pts[0].x} ${pts[0].y}`;

    // 1. Calculate segment secants (slopes between adjacent nodes)
    const secants: number[] = [];
    for (let i = 0; i < n - 1; i++) {
      const dx = pts[i + 1].x - pts[i].x;
      const dy = pts[i + 1].y - pts[i].y;
      secants.push(dx !== 0 ? dy / dx : 0);
    }

    // 2. Calculate tangents at each node (clamped to 0 at local extrema or flat segments)
    const tangents: number[] = [];
    for (let i = 0; i < n; i++) {
      if (i === 0) {
        tangents.push(secants[0] || 0);
      } else if (i === n - 1) {
        tangents.push(secants[n - 2] || 0);
      } else {
        const s0 = secants[i - 1];
        const s1 = secants[i];
        // If local peak, valley, or flat segment: tangent is 0 (pure horizontal at the node)
        if (s0 * s1 <= 0) {
          tangents.push(0);
        } else {
          // Harmonic mean to ensure natural, fluid curvature without any overshoot
          tangents.push((2 * s0 * s1) / (s0 + s1));
        }
      }
    }

    // 3. Build smooth cubic Bézier segments connecting the nodes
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
  };

  const wavePath = buildFluidMonotonePath(points);
  const areaWavePath = `${wavePath} L ${points[points.length - 1].x} ${height - paddingYBottom} L ${points[0].x} ${height - paddingYBottom} Z`;

  // Stroke color logic: If channel filtered, highlight that channel's theme, else Lima+Lavanda
  const isAllChannels = selectedChannel === 'todos';

  return (
    <div className="card-perla bg-white dark:bg-[#16161B] p-7 rounded-3xl border border-neutral-200/60 dark:border-white/10 shadow-xs space-y-6">
      {/* 1. Header con Filtros de Periodo y Red Social */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-black dark:text-white shrink-0" />
            <h3 className="font-bold text-sm sm:text-base text-black dark:text-white tracking-tight uppercase font-title">
              Volumen de Publicaciones
            </h3>
          </div>
          <p className="text-xs text-neutral-400 dark:text-neutral-400 mt-0.5 font-body">
            Tendencia orgánica de piezas producidas y distribuidas. Pasa el cursor sobre un nudo o pulsa para ver el detalle.
          </p>
        </div>

        {/* Controles estilo Apple: Selector de Periodo (Semana/Mes/Año) y Año (2026+) */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Segmented Control Periodo */}
          <div className="inline-flex items-center bg-neutral-100 dark:bg-white/[0.06] p-1 rounded-full border border-neutral-200/50 dark:border-white/10">
            {(['semana', 'mes', 'año'] as TimePeriod[]).map((p) => {
              const active = period === p;
              return (
                <button
                  key={p}
                  onClick={() => {
                    setPeriod(p);
                    setSelectedIndex(p === 'semana' ? 2 : 0);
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
              onClick={() => setSelectedYear((y) => Math.max(2026, y - 1))}
              disabled={selectedYear <= 2026}
              className={`p-0.5 rounded-full hover:bg-white dark:hover:bg-white/10 dark:text-white transition-colors ${
                selectedYear <= 2026 ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer'
              }`}
              title="Año anterior"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono text-xs px-1 text-neutral-900 dark:text-white">{selectedYear}</span>
            <button
              onClick={() => setSelectedYear((y) => y + 1)}
              className="p-0.5 rounded-full hover:bg-white dark:hover:bg-white/10 dark:text-white transition-colors cursor-pointer"
              title="Siguiente año"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* 2. Selector de Red Social (Instagram, Facebook, TikTok, LinkedIn, YouTube, Todos) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none text-xs">
        <span className="text-[11px] font-semibold text-neutral-400 dark:text-neutral-400 uppercase tracking-wider shrink-0 mr-1 font-title">
          Canal:
        </span>
        {CHANNELS.map((ch) => {
          const isSelected = selectedChannel === ch.id;
          return (
            <button
              key={ch.id}
              onClick={() => {
                setSelectedChannel(ch.id);
                setSelectedIndex(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border transition-all cursor-pointer shrink-0 ${
                isSelected
                  ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-black dark:border-white shadow-2xs font-semibold'
                  : 'bg-neutral-50 hover:bg-neutral-100 text-neutral-600 border-neutral-200/60 dark:bg-white/[0.05] dark:border-white/10 dark:text-neutral-300 dark:hover:bg-white/[0.1] dark:hover:text-white font-medium'
              }`}
            >
              {ch.id === 'todos' ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-[#C1FF38]" />
                  <span className="w-2 h-2 rounded-full bg-[#A78BF7]" />
                </>
              ) : (
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: ch.dotColor }}
                />
              )}
              <span>{ch.label}</span>
            </button>
          );
        })}
      </div>

      {/* 3. Gráfica de Ondas Orgánicas con Trazo Grueso y Ventana Emergente al Hover */}
      <div className="relative w-full overflow-visible select-none pt-2">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto overflow-visible"
        >
          <defs>
            {/* Linear Gradient for Stroke: Pure Lima (#C1FF38) to Lavanda (#A78BF7) */}
            <linearGradient id="waveLimaLavandaStroke" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#C1FF38" />
              <stop offset="100%" stopColor="#A78BF7" />
            </linearGradient>

            {/* Subtle organic wave area glow fill */}
            <linearGradient id="waveLimaLavandaArea" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#C1FF38" stopOpacity="0.18" />
              <stop offset="60%" stopColor="#A78BF7" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>

            {/* Node drop shadow */}
            <filter id="appleNodeShadow" x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#000000" floodOpacity="0.08" />
            </filter>
          </defs>

          {/* Faint Horizontal Reference Gridlines */}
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

          {/* Wave Area Fill */}
          <path d={areaWavePath} fill="url(#waveLimaLavandaArea)" />

          {/* Línea Orgánica Gruesa Tipo Ondas */}
          <path
            d={wavePath}
            fill="none"
            stroke="url(#waveLimaLavandaStroke)"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="transition-all duration-300"
          />

          {/* Nudos / Puntos interactivos con soporte de Hover y Click */}
          {points.map((pt, idx) => {
            const isSelected = selectedIndex === idx;
            const isHovered = hoveredIndex === idx;
            // Crisp color transition across points
            const pointStroke = idx < numPoints / 2 ? '#C1FF38' : '#A78BF7';

            return (
              <g
                key={`pt-${idx}`}
                className="cursor-pointer group"
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
                onClick={() => setSelectedIndex(isSelected ? null : idx)}
              >
                {/* Invisible larger hover zone for frictionless UX */}
                <circle cx={pt.x} cy={pt.y} r="22" fill="transparent" />

                {/* Point Outer Ring */}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isSelected ? '8' : isHovered ? '7' : '5'}
                  fill="#ffffff"
                  stroke={pointStroke}
                  strokeWidth={isSelected ? '3.5' : isHovered ? '3' : '2.5'}
                  filter="url(#appleNodeShadow)"
                  className="transition-all duration-150"
                />

                {/* Inner dot when active or hovered */}
                {(isSelected || isHovered) && (
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isSelected ? '3' : '2.5'}
                    className="fill-black dark:fill-white"
                  />
                )}

                {/* Count number above point */}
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

                {/* Axis label below point */}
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

        {/* 4. Ventana Emergente Flotante al Lado del Nudo (Hover Tooltip) */}
        {hoveredPoint && (
          <div
            className="absolute z-30 pointer-events-none transition-all duration-150 ease-out animate-in fade-in zoom-in-95"
            style={{
              left: `${(points[hoveredIndex!].x / width) * 100}%`,
              top: `${(points[hoveredIndex!].y / height) * 100}%`,
              transform:
                hoveredIndex! >= points.length - 2
                  ? 'translate(calc(-100% - 14px), -50%)'
                  : 'translate(14px, -50%)',
            }}
          >
            <div className="bg-white/95 dark:bg-[#1C1C22]/95 backdrop-blur-md rounded-2xl shadow-xl border border-neutral-200/80 dark:border-white/15 p-3.5 min-w-[210px] max-w-[270px] text-left">
              <div className="flex items-center justify-between gap-2 mb-1.5 pb-1.5 border-b border-neutral-100 dark:border-white/10">
                <span className="font-bold text-xs text-black dark:text-white font-title">
                  {hoveredPoint.fullLabel}
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-neutral-100 dark:bg-white/10 text-neutral-700 dark:text-neutral-200 font-bold shrink-0">
                  {hoveredPoint.items.length} {hoveredPoint.items.length === 1 ? 'pieza' : 'piezas'}
                </span>
              </div>

              {hoveredPoint.items.length === 0 ? (
                <p className="text-[11px] text-neutral-400 dark:text-neutral-400 py-1 font-body">
                  Sin publicaciones registradas.
                </p>
              ) : (
                <div className="space-y-1.5 py-0.5">
                  {hoveredPoint.items.slice(0, 3).map((item) => (
                    <div
                      key={item.fichaId}
                      className="flex items-center justify-between gap-2 text-[11px]"
                    >
                      <span className="text-neutral-800 dark:text-neutral-200 truncate font-medium font-body">
                        {item.title}
                      </span>
                      <span className="text-[9px] font-semibold text-neutral-500 dark:text-neutral-300 bg-neutral-100 dark:bg-white/10 px-1.5 py-0.5 rounded shrink-0">
                        {item.format}
                      </span>
                    </div>
                  ))}
                  {hoveredPoint.items.length > 3 && (
                    <span className="text-[10px] text-neutral-400 dark:text-neutral-400 italic">
                      + {hoveredPoint.items.length - 3} más
                    </span>
                  )}
                </div>
              )}

              <div className="mt-2 pt-1 border-t border-neutral-100 dark:border-white/10 flex items-center gap-1 text-[10px] text-neutral-400 dark:text-neutral-400 font-medium">
                <Sparkles className="w-2.5 h-2.5 text-neutral-500 dark:text-neutral-400" />
                <span>Haz clic para fijar en el panel inferior</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 5. Ventana Desplegable Inferior al dar Clic en un Nudo */}
      {selectedPoint && (
        <div className="pt-4 border-t border-neutral-100 dark:border-white/10 animate-in fade-in duration-200">
          {/* Header del listado desplegable */}
          <div className="flex items-center justify-between pb-2.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-400 font-title">
                {selectedPoint.fullLabel}
              </span>
              <span className="text-xs text-neutral-300 dark:text-neutral-600">·</span>
              <span className="text-xs text-neutral-500 dark:text-neutral-400 font-body">
                {selectedPoint.items.length === 0
                  ? 'Sin publicaciones'
                  : `${selectedPoint.items.length} ${selectedPoint.items.length === 1 ? 'publicación' : 'publicaciones'}`}
              </span>
            </div>

            <button
              onClick={() => setSelectedIndex(null)}
              className="text-neutral-400 hover:text-black dark:text-neutral-400 dark:hover:text-white p-1 rounded-full hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Cerrar detalle"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Listado limpio: SOLO el nombre y si era para reel, carrusel, video youtube, etc. */}
          {selectedPoint.items.length === 0 ? (
            <p className="py-4 text-xs text-neutral-400 dark:text-neutral-400 font-body">
              No hay piezas publicadas registradas para esta selección.
            </p>
          ) : (
            <div className="divide-y divide-neutral-100/80 dark:divide-white/[0.08]">
              {selectedPoint.items.map((item) => (
                <div
                  key={item.fichaId}
                  onClick={() => openFicha(item.fichaId)}
                  className="py-3 flex items-center justify-between gap-4 hover:bg-neutral-50/70 dark:hover:bg-white/[0.04] px-2.5 -mx-2.5 rounded-xl transition-colors cursor-pointer group"
                >
                  {/* Nombre de lo que se publicó */}
                  <span className="text-xs sm:text-sm font-medium text-neutral-900 dark:text-neutral-100 group-hover:text-black dark:group-hover:text-white truncate font-body">
                    {item.title}
                  </span>

                  {/* Formato: Reel, Carrusel, Video YouTube, etc. */}
                  <span className="shrink-0 text-[11px] font-medium text-neutral-600 bg-neutral-100/80 dark:bg-white/10 dark:text-neutral-200 dark:border dark:border-white/10 px-2.5 py-1 rounded-full group-hover:bg-neutral-200/70 dark:group-hover:bg-white/15 dark:group-hover:text-white transition-colors font-body">
                    {item.format}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
