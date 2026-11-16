'use client';

import React, { useState, useMemo } from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { getWeekMonday, parseBogotaDate, getBogotaDateString } from '@/lib/date-utils';
import { X } from 'lucide-react';

interface DayData {
  dayIndex: number;
  dayShort: string; // 'LUN', 'MAR', etc.
  dayFull: string; // 'Lunes', 'Martes', etc.
  dateStr: string; // 'YYYY-MM-DD'
  items: Array<{
    fichaId: string;
    title: string;
    format: string;
  }>;
}

export function DailyPublicationsChart() {
  const { fichas, openFicha } = useSoulmar();
  const currentMonday = getWeekMonday();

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

      // Find published pieces on this dateStr across all fichas - deduplicated by fichaId
      const itemsMap = new Map<string, { fichaId: string; title: string; format: string }>();

      fichas.forEach((ficha) => {
        const channels = Object.values(ficha.channels || {});
        const isPublishedOnDate = channels.some(
          (ch) =>
            ch.status === 'publicada' &&
            (ch.publishedDate === dateStr || (!ch.publishedDate && ch.scheduledDate === dateStr))
        );

        if (isPublishedOnDate && !itemsMap.has(ficha.id)) {
          // Normalise format display: Reel, Carrusel, Video YouTube, Short, Artículo
          let formatLabel = ficha.format || 'Carrusel';
          const lower = formatLabel.toLowerCase();
          if (lower.includes('reel')) formatLabel = 'Reel';
          else if (lower.includes('carrusel')) formatLabel = 'Carrusel';
          else if (lower.includes('youtube') || lower.includes('video')) formatLabel = 'Video YouTube';
          else if (lower.includes('short')) formatLabel = 'Short';
          else if (lower.includes('artículo') || lower.includes('articulo')) formatLabel = 'Artículo';

          itemsMap.set(ficha.id, {
            fichaId: ficha.id,
            title: ficha.title,
            format: formatLabel,
          });
        }
      });

      return {
        dayIndex: idx,
        dayShort: dayName.short,
        dayFull: dayName.full,
        dateStr,
        items: Array.from(itemsMap.values()),
      };
    });
  }, [fichas, currentMonday]);

  // Selected Day for interactive drill-down drawer (default to Miércoles index 2)
  const [selectedDayIndex, setSelectedDayIndex] = useState<number | null>(2);

  const selectedDay = selectedDayIndex !== null ? weekDaysData[selectedDayIndex] : null;

  // Compute SVG Geometry
  const width = 800;
  const height = 180;
  const paddingX = 45;
  const paddingYTop = 35;
  const paddingYBottom = 40;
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

  return (
    <div className="card-perla bg-white p-7 rounded-3xl border border-neutral-200/60 shadow-xs space-y-6">
      {/* 1. Header Minimalista estilo Apple */}
      <div className="flex items-start sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-sm sm:text-base text-black tracking-tight uppercase font-title">
            Volumen de Publicaciones (Últimos 7 Días)
          </h3>
          <p className="text-xs text-neutral-400 mt-0.5 font-body">
            Tendencia diaria de piezas producidas y distribuidas en la semana.
          </p>
        </div>

        {/* Fusión Pill minimalista */}
        <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-100/70 border border-neutral-200/50 text-[11px] text-neutral-600 font-medium shrink-0">
          <span className="w-2 h-2 rounded-full bg-[#C1FF38]" />
          <span className="w-2 h-2 rounded-full bg-[#A78BF7]" />
          <span className="hidden sm:inline">Fusión Lima + Lavanda</span>
        </div>
      </div>

      {/* 2. Gráfica Limpia (Apple Style) */}
      <div className="relative w-full overflow-hidden select-none">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto overflow-visible"
        >
          <defs>
            {/* Linear Gradient for Stroke: Pure Lima (#C1FF38) to Lavanda (#A78BF7) */}
            <linearGradient id="appleLimaLavandaStroke" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#C1FF38" />
              <stop offset="100%" stopColor="#A78BF7" />
            </linearGradient>

            {/* Subtle glow area fill */}
            <linearGradient id="appleLimaLavandaArea" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#C1FF38" stopOpacity="0.14" />
              <stop offset="50%" stopColor="#A78BF7" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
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
                stroke="#F1F3F5"
                strokeWidth="1"
              />
            );
          })}

          {/* Area Fill */}
          <path d={areaPath} fill="url(#appleLimaLavandaArea)" />

          {/* Smooth Line Curve */}
          <path
            d={linePath}
            fill="none"
            stroke="url(#appleLimaLavandaStroke)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Data Points and Day Labels */}
          {points.map((pt, idx) => {
            const isSelected = selectedDayIndex === idx;
            // Crisp color transition
            const pointStroke = idx < 3 ? '#C1FF38' : '#A78BF7';

            return (
              <g
                key={`pt-${idx}`}
                className="cursor-pointer group"
                onClick={() => setSelectedDayIndex(isSelected ? null : idx)}
              >
                {/* Invisible hover target */}
                <circle cx={pt.x} cy={pt.y} r="18" fill="transparent" />

                {/* Point Node */}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isSelected ? '6.5' : '4.5'}
                  fill="#ffffff"
                  stroke={pointStroke}
                  strokeWidth={isSelected ? '3' : '2.2'}
                  className="transition-all duration-150"
                />

                {isSelected && (
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r="2.2"
                    fill="#171717"
                  />
                )}

                {/* Count number above point */}
                <text
                  x={pt.x}
                  y={pt.y - 12}
                  textAnchor="middle"
                  className={`text-[12px] transition-all font-body ${
                    isSelected
                      ? 'fill-black font-bold'
                      : 'fill-neutral-400 group-hover:fill-neutral-700 font-medium'
                  }`}
                >
                  {pt.count}
                </text>

                {/* Day Label (e.g. LUN, MAR) */}
                <text
                  x={pt.x}
                  y={height - paddingYBottom + 22}
                  textAnchor="middle"
                  className={`text-[11px] uppercase tracking-wider font-body transition-colors ${
                    isSelected
                      ? 'fill-black font-bold'
                      : 'fill-neutral-400 group-hover:fill-neutral-600 font-medium'
                  }`}
                >
                  {pt.data.dayShort}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* 3. Despliegue de Ventana Minimalista (Apple Design) */}
      {selectedDay && (
        <div className="pt-4 border-t border-neutral-100">
          {/* Header del listado */}
          <div className="flex items-center justify-between pb-2.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-neutral-400 font-title">
                {selectedDay.dayFull}
              </span>
              <span className="text-xs text-neutral-300">·</span>
              <span className="text-xs text-neutral-500 font-body">
                {selectedDay.items.length === 0
                  ? 'Sin publicaciones'
                  : `${selectedDay.items.length} ${selectedDay.items.length === 1 ? 'publicación' : 'publicaciones'}`}
              </span>
            </div>

            <button
              onClick={() => setSelectedDayIndex(null)}
              className="text-neutral-400 hover:text-black p-1 rounded-full hover:bg-neutral-100 transition-colors cursor-pointer"
              aria-label="Cerrar detalle"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Listado limpio: SOLO el nombre y si era para reel, carrusel, video youtube, etc. */}
          {selectedDay.items.length === 0 ? (
            <p className="py-4 text-xs text-neutral-400 font-body">
              No hay piezas publicadas registradas en este día.
            </p>
          ) : (
            <div className="divide-y divide-neutral-100/80">
              {selectedDay.items.map((item) => (
                <div
                  key={item.fichaId}
                  onClick={() => openFicha(item.fichaId)}
                  className="py-3 flex items-center justify-between gap-4 hover:bg-neutral-50/70 px-2.5 -mx-2.5 rounded-xl transition-colors cursor-pointer group"
                >
                  {/* Nombre de lo que se publicó */}
                  <span className="text-xs sm:text-sm font-medium text-neutral-900 group-hover:text-black truncate font-body">
                    {item.title}
                  </span>

                  {/* Formato: Reel, Carrusel, Video YouTube, etc. */}
                  <span className="shrink-0 text-[11px] font-medium text-neutral-600 bg-neutral-100/80 px-2.5 py-1 rounded-full group-hover:bg-neutral-200/70 transition-colors font-body">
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
