'use client';

import React, { useState, useMemo } from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { getWeekMonday, parseBogotaDate, getBogotaDateString } from '@/lib/date-utils';
import {
  Sparkles,
  ArrowRight,
  X,
  Layers,
  Video,
  Film,
  FileText,
  Clock,
  ExternalLink,
  ChevronRight,
  TrendingUp,
} from 'lucide-react';

interface DayData {
  dayIndex: number;
  dayShort: string; // 'LUN', 'MAR', etc.
  dayFull: string; // 'Lunes', 'Martes', etc.
  dateStr: string; // 'YYYY-MM-DD'
  dateLabel: string; // '16 nov'
  items: Array<{
    fichaId: string;
    title: string;
    format: string;
    channelId: string;
    publishedUrl?: string;
    assigneeName: string;
    assigneeRole: string;
    assigneeColor: string; // '#C1FF38' or '#A78BF7'
  }>;
}

export function DailyPublicationsChart() {
  const { fichas, profiles, openFicha } = useSoulmar();
  const currentMonday = getWeekMonday();

  // Helper to format short date in Bogota
  const formatDayDate = (d: Date) => {
    return new Intl.DateTimeFormat('es-CO', {
      timeZone: 'America/Bogota',
      day: 'numeric',
      month: 'short',
    }).format(d);
  };

  // Build the 7 operational days starting from currentMonday (Monday to Sunday)
  const weekDaysData: DayData[] = useMemo(() => {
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

    return dayNames.map((dayName, idx) => {
      const d = new Date(mondayDate);
      d.setUTCDate(mondayDate.getUTCDate() + idx);
      const dateStr = getBogotaDateString(d);
      const dateLabel = formatDayDate(d);

      // Find published pieces on this dateStr across all fichas and their channels
      const items: DayData['items'] = [];
      const seenFichaIds = new Set<string>();

      fichas.forEach((ficha) => {
        const channels = Object.values(ficha.channels || {});
        channels.forEach((ch) => {
          const isPublishedOnDate =
            ch.status === 'publicada' &&
            (ch.publishedDate === dateStr || (!ch.publishedDate && ch.scheduledDate === dateStr));

          if (isPublishedOnDate) {
            // Deduplicate per ficha-channel or per ficha
            const key = `${ficha.id}-${ch.channelId}`;
            if (!seenFichaIds.has(key)) {
              seenFichaIds.add(key);
              const assignee = profiles.find((p) => p.id === ficha.assigneeId);
              const isRich = ficha.assigneeId === 'rich-moshe';
              items.push({
                fichaId: ficha.id,
                title: ficha.title,
                format: ficha.format || 'Carrusel',
                channelId: ch.channelId,
                publishedUrl: ch.publishedUrl,
                assigneeName: isRich ? 'Rich Moshe' : 'Dra. Mariana',
                assigneeRole: isRich ? 'Administrador' : 'Doctora',
                assigneeColor: isRich ? '#C1FF38' : '#A78BF7',
              });
            }
          }
        });
      });

      return {
        dayIndex: idx,
        dayShort: dayName.short,
        dayFull: dayName.full,
        dateStr,
        dateLabel,
        items,
      };
    });
  }, [fichas, profiles, currentMonday]);

  // Selected Day for interactive drill-down drawer (default to day with items e.g. Miércoles index 2)
  const [selectedDayIndex, setSelectedDayIndex] = useState<number | null>(2);

  const selectedDay = selectedDayIndex !== null ? weekDaysData[selectedDayIndex] : null;

  // Compute SVG Geometry
  const width = 760;
  const height = 180;
  const paddingX = 55;
  const paddingYTop = 35;
  const paddingYBottom = 45;
  const chartHeight = height - paddingYTop - paddingYBottom;

  const maxVal = Math.max(3, ...weekDaysData.map((d) => d.items.length));

  // Points coordinates
  const points = weekDaysData.map((d, i) => {
    const x = paddingX + i * ((width - 2 * paddingX) / 6);
    const yRatio = d.items.length / maxVal;
    const y = height - paddingYBottom - yRatio * chartHeight;
    return { x, y, count: d.items.length, data: d };
  });

  // Build Smooth Cubic Bezier Path
  const buildSmoothPath = (pts: Array<{ x: number; y: number }>) => {
    if (pts.length === 0) return '';
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = i > 0 ? pts[i - 1] : pts[i];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = i < pts.length - 2 ? pts[i + 2] : p2;

      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;

      d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
    }
    return d;
  };

  const linePath = buildSmoothPath(points);
  const areaPath = `${linePath} L ${points[points.length - 1].x} ${height - paddingYBottom} L ${points[0].x} ${height - paddingYBottom} Z`;

  // Format badge rendering helper
  const renderFormatBadge = (format: string) => {
    const lower = format.toLowerCase();
    if (lower.includes('reel')) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60">
          <Film className="w-3 h-3 text-emerald-600" />
          <span>Reel</span>
        </span>
      );
    }
    if (lower.includes('carrusel')) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200/60">
          <Layers className="w-3 h-3 text-blue-600" />
          <span>Carrusel</span>
        </span>
      );
    }
    if (lower.includes('youtube') || lower.includes('video')) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-red-50 text-red-700 border border-red-200/60">
          <Video className="w-3 h-3 text-red-600" />
          <span>Video YouTube</span>
        </span>
      );
    }
    if (lower.includes('short')) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/60">
          <Sparkles className="w-3 h-3 text-amber-600" />
          <span>Short</span>
        </span>
      );
    }
    if (lower.includes('artículo') || lower.includes('articulo') || lower.includes('web')) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-purple-50 text-purple-700 border border-purple-200/60">
          <FileText className="w-3 h-3 text-purple-600" />
          <span>Artículo</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-neutral-100 text-neutral-700 border border-neutral-200/60">
        <Clock className="w-3 h-3 text-neutral-500" />
        <span>{format}</span>
      </span>
    );
  };

  return (
    <div className="card-perla bg-white p-6 rounded-3xl border border-neutral-200/70 shadow-xs space-y-4">
      {/* 1. Header: Titulo y Subtitulo estilo Apple */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-black shrink-0" />
            <h3 className="font-bold text-sm sm:text-base text-black tracking-tight uppercase">
              Volumen de Publicaciones (Últimos 7 días)
            </h3>
          </div>
          <p className="text-xs text-neutral-400 mt-0.5">
            Tendencia diaria de piezas producidas y distribuidas en canales. Pulsa en cualquier día para desplegar el detalle.
          </p>
        </div>

        {/* Fusión Badge */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span className="px-3 py-1 rounded-full text-[11px] font-semibold bg-gradient-to-r from-[#C1FF38]/20 via-[#A78BF7]/20 to-[#A78BF7]/30 text-neutral-800 border border-black/5 flex items-center gap-1.5 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-[#C1FF38]" />
            <span className="w-2 h-2 rounded-full bg-[#A78BF7]" />
            <span>Fusión Lima + Lavanda</span>
          </span>
        </div>
      </div>

      {/* 2. SVG Line Chart with Lima + Lavanda Gradient */}
      <div className="relative w-full overflow-hidden pt-2">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto overflow-visible select-none"
        >
          <defs>
            {/* Linear Gradient for Stroke: Lima (#C1FF38) to Lavanda (#A78BF7) */}
            <linearGradient id="limaLavandaStroke" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#C1FF38" />
              <stop offset="50%" stopColor="#8DA9C3" />
              <stop offset="100%" stopColor="#A78BF7" />
            </linearGradient>

            {/* Linear Gradient for Fill Area */}
            <linearGradient id="limaLavandaArea" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#C1FF38" stopOpacity="0.24" />
              <stop offset="60%" stopColor="#A78BF7" stopOpacity="0.10" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>

            {/* Node drop shadows */}
            <filter id="nodeShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#000000" floodOpacity="0.12" />
            </filter>
          </defs>

          {/* Horizontal Gridlines */}
          {[0, 1, 2, 3].map((gridLevel) => {
            const y = height - paddingYBottom - (gridLevel / 3) * chartHeight;
            return (
              <line
                key={`grid-${gridLevel}`}
                x1={paddingX - 10}
                y1={y}
                x2={width - paddingX + 10}
                y2={y}
                stroke="rgba(0, 0, 0, 0.05)"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
            );
          })}

          {/* Area Fill Path */}
          <path d={areaPath} fill="url(#limaLavandaArea)" />

          {/* Smooth Gradient Line */}
          <path
            d={linePath}
            fill="none"
            stroke="url(#limaLavandaStroke)"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Interactive Day Points */}
          {points.map((pt, idx) => {
            const isSelected = selectedDayIndex === idx;
            // Transition color from Lima to Lavanda based on day index
            const nodeRingColor = idx < 2 ? '#C1FF38' : idx < 5 ? '#8DA9C3' : '#A78BF7';

            return (
              <g
                key={`pt-${idx}`}
                className="cursor-pointer group"
                onClick={() => setSelectedDayIndex(isSelected ? null : idx)}
              >
                {/* Active Outer Ring / Halo when selected */}
                {isSelected && (
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r="15"
                    fill="none"
                    stroke={nodeRingColor}
                    strokeWidth="2"
                    opacity="0.5"
                    className="animate-ping"
                  />
                )}

                {/* Node Outer Background */}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isSelected ? '9' : '7.5'}
                  fill="#ffffff"
                  stroke={nodeRingColor}
                  strokeWidth={isSelected ? '4' : '3.5'}
                  filter="url(#nodeShadow)"
                  className="transition-all duration-200 group-hover:scale-125"
                />

                {/* Inner Dot */}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isSelected ? '3.5' : '2.5'}
                  fill="#131314"
                />

                {/* Count Badge above dot */}
                <text
                  x={pt.x}
                  y={pt.y - 14}
                  textAnchor="middle"
                  className={`text-[12px] font-mono font-bold transition-all ${
                    isSelected ? 'fill-black scale-110 font-black' : 'fill-neutral-600'
                  }`}
                >
                  {pt.count}
                </text>

                {/* Day Label (e.g. LUN, MAR) */}
                <text
                  x={pt.x}
                  y={height - paddingYBottom + 18}
                  textAnchor="middle"
                  className={`text-[11px] uppercase tracking-wider transition-colors ${
                    isSelected ? 'fill-black font-bold' : 'fill-neutral-400 font-semibold'
                  }`}
                >
                  {pt.data.dayShort}
                </text>

                {/* Date Label (e.g. 16 nov) */}
                <text
                  x={pt.x}
                  y={height - paddingYBottom + 32}
                  textAnchor="middle"
                  className={`text-[10px] font-mono transition-colors ${
                    isSelected ? 'fill-neutral-800 font-medium' : 'fill-neutral-400'
                  }`}
                >
                  {pt.data.dateLabel}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* 3. Despliegue de Ventana en la misma gráfica (Click en un día) */}
      {selectedDay && (
        <div className="pt-4 border-t border-black/5 animate-in fade-in slide-in-from-top-2 duration-200">
          {/* Drawer Header */}
          <div className="flex items-center justify-between pb-3">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-r from-[#C1FF38] to-[#A78BF7]" />
              <h4 className="font-bold text-sm text-black">
                Publicaciones del {selectedDay.dayFull} ({selectedDay.dateLabel})
              </h4>
              <span className="text-xs font-mono text-neutral-400">
                · {selectedDay.items.length} {selectedDay.items.length === 1 ? 'pieza registrada' : 'piezas registradas'}
              </span>
            </div>

            <button
              onClick={() => setSelectedDayIndex(null)}
              className="text-neutral-400 hover:text-black p-1 rounded-full hover:bg-neutral-100 transition-colors cursor-pointer"
              title="Cerrar detalle"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Listado de publicaciones de ese día en forma de listado limpio */}
          {selectedDay.items.length === 0 ? (
            <div className="py-6 text-center text-xs text-neutral-400 bg-neutral-50/60 rounded-2xl border border-neutral-100">
              No se registraron piezas publicadas para este día.
            </div>
          ) : (
            <div className="divide-y divide-neutral-100 rounded-2xl bg-neutral-50/60 border border-neutral-200/70 overflow-hidden shadow-2xs">
              {selectedDay.items.map((item, idx) => (
                <div
                  key={`${item.fichaId}-${item.channelId}-${idx}`}
                  onClick={() => openFicha(item.fichaId)}
                  className="p-3.5 sm:px-4 flex items-center justify-between gap-4 hover:bg-white transition-all cursor-pointer group"
                >
                  {/* Left: Assignee dot + piece title */}
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 shadow-2xs"
                      style={{ backgroundColor: item.assigneeColor }}
                      title={`${item.assigneeName} (${item.assigneeRole})`}
                    />
                    <span className="font-semibold text-xs sm:text-sm text-black group-hover:text-neutral-700 transition-colors truncate font-body">
                      {item.title}
                    </span>
                  </div>

                  {/* Right: Format tag (Reel, Carrusel, Video YouTube, etc.) + Channel */}
                  <div className="flex items-center gap-2.5 shrink-0">
                    {renderFormatBadge(item.format)}
                    <span className="text-[10px] uppercase font-bold tracking-wider text-neutral-500 bg-white px-2 py-0.5 rounded-full border border-neutral-200/70 shadow-2xs">
                      {item.channelId}
                    </span>
                    <ChevronRight className="w-4 h-4 text-neutral-300 group-hover:text-black group-hover:translate-x-0.5 transition-all" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
