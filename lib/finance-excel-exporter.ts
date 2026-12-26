'use client';

import type ExcelJS from 'exceljs';
import type { FinanceExpense, FinanceExpenseCategory } from '@/types/soulmar';
import {
  analyzeFinanceGrowth,
  generateExecutiveConclusion,
  type GrowthAnalysis,
} from '@/lib/finance-insights';

const TITHE_PERCENT = 10;

// Paleta estricta Apple Keynote Finanzas Soulmar:
// Fondos Blancos + Negro (#131314), Verde Lima (#C1FF38), Lavanda (#A78BF7) y Azul Eléctrico (#067EFC)
const PALETTE = {
  black: '#131314',
  lime: '#C1FF38',
  lavender: '#A78BF7',
  electric: '#067EFC',
  white: '#FFFFFF',
} as const;

const EXPENSE_CATEGORIES: Array<{ id: FinanceExpenseCategory; label: string; dot: string }> = [
  { id: 'operacion', label: 'Operación & Software', dot: PALETTE.electric },
  { id: 'marketing', label: 'Marketing & Contenido', dot: PALETTE.lavender },
  { id: 'consultorio', label: 'Consultorio & Clínica', dot: PALETTE.black },
  { id: 'impuestos', label: 'Impuestos & Legal', dot: PALETTE.electric },
  { id: 'formacion', label: 'Formación', dot: PALETTE.lavender },
  { id: 'otros', label: 'Otros', dot: PALETTE.black },
];

const formatCOP = (val: number): string => {
  const rounded = Math.round(val);
  const abs = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return rounded < 0 ? `-$${abs} COP` : `$${abs} COP`;
};

function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '').toLowerCase();
  if (clean === 'a78bf7') return false;
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.58;
}

export interface FinanceExcelVasijaItem {
  id: string;
  name: string;
  percentage: number;
  monthAmount: number;
  total12M: number;
  color: string;
  description?: string;
  hasGoal: boolean;
  goalAmount: number;
  savedTotal: number;
  goalProgressPct: number;
  goalCompleted: boolean;
}

export interface FinanceExcelMonthlyPoint {
  monthKey: string;
  label: string;
  shortLabel: string;
  revenue: number;
  expenses: number;
  netAvailable: number;
}

export interface FinanceExcelExportInput {
  monthKey: string;
  monthLabel: string;
  sessionsCount: number;
  sessionPrice: number;
  grossIncome: number;
  totalExpenses: number;
  rawNetIncome: number;
  netMarginPct: number;
  expenseRatioPct: number;
  titheAmount: number;
  tithe12MTotal: number;
  isTithePaid: boolean;
  totalAllocatedPct: number;
  unallocatedPct: number;
  totalVasijasAllocatedCOP: number;
  finalNetAvailable: number;
  finalNetMarginPct: number;
  unallocatedAmount: number;
  vasijas: FinanceExcelVasijaItem[];
  expenses: Array<
    FinanceExpense & {
      categoryLabel: string;
      categoryColor: string;
      payerName: string;
    }
  >;
  monthlySeries: FinanceExcelMonthlyPoint[];
  profiles: Array<{ id: string; name: string }>;
}

const FONT_FAMILY = 'Poppins';
const COP_FORMAT = '"$"#,##0" COP"';
const PCT_FORMAT = '0.0%';

// Colores ARGB estrictos: Fondos blancos + Negro, Verde Lima, Lavanda, Azul Eléctrico
const C = {
  white: 'FFFFFFFF',
  surface: 'FFF8F9FB',
  hairline: 'FFE6E8EC',
  black: 'FF131314',
  electric: 'FF067EFC',
  electricSoft: 'FFECF5FF',
  lavender: 'FFA78BF7',
  lavenderSoft: 'FFF4F0FF',
  lime: 'FFC1FF38',
  limeSoft: 'FFF3FFD6',
  textSec: 'FF5C616C',
  textMuted: 'FF8E96A4',
} as const;

function hexToArgb(hex: string, fallback: string = C.electric): string {
  const clean = (hex || '').replace('#', '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `FF${clean.toUpperCase()}`;
  return fallback;
}

function formatCompactCOP(val: number): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    const m = abs / 1_000_000;
    return `${sign}$${m % 1 === 0 ? m.toFixed(0) : m.toFixed(1)}M`;
  }
  if (abs >= 1_000) return `${sign}$${Math.round(abs / 1_000)}k`;
  return `${sign}$${Math.round(abs)}`;
}

function formatBogotaTimestamp(): string {
  try {
    return new Intl.DateTimeFormat('es-CO', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'America/Bogota',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

interface TrimmedLogoAsset {
  dataUrl: string;
  aspectRatio: number;
}

/**
 * Carga el logo maestro desde /public y recorta únicamente sus márgenes
 * transparentes preservando exactamente su proporción natural (0% estiramiento).
 */
async function loadTrimmedLogoDataUrl(path: string): Promise<TrimmedLogoAsset | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`No se pudo cargar ${path}`));
      el.src = path;
    });

    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return null;

    const src = document.createElement('canvas');
    src.width = w;
    src.height = h;
    const sctx = src.getContext('2d');
    if (!sctx) return null;
    sctx.drawImage(img, 0, 0);

    const pixels = sctx.getImageData(0, 0, w, h).data;
    let minX = w;
    let minY = h;
    let maxX = 0;
    let maxY = 0;
    let found = false;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (pixels[(y * w + x) * 4 + 3] > 12) {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
          found = true;
        }
      }
    }

    if (!found) {
      return { dataUrl: src.toDataURL('image/png'), aspectRatio: w / h };
    }

    const pad = 2;
    const sx = Math.max(0, minX - pad);
    const sy = Math.max(0, minY - pad);
    const sw = Math.min(w - sx, maxX - minX + 1 + pad * 2);
    const sh = Math.min(h - sy, maxY - minY + 1 + pad * 2);

    const out = document.createElement('canvas');
    out.width = sw;
    out.height = sh;
    const octx = out.getContext('2d');
    if (!octx) return { dataUrl: src.toDataURL('image/png'), aspectRatio: w / h };
    octx.drawImage(src, sx, sy, sw, sh, 0, 0, sw, sh);

    return {
      dataUrl: out.toDataURL('image/png'),
      aspectRatio: sw / sh,
    };
  } catch {
    return null;
  }
}

// ============================================================================
// MOTOR DE GRÁFICAS APPLE CLEAN (2X RETINA · FONDOS BLANCOS · 4 COLORES)
// ============================================================================
function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawRoundedDonutSlice(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startDeg: number,
  endDeg: number,
  cornerRadius: number,
  fillStyle: string
) {
  if (endDeg - startDeg <= 0.15) return;
  const toRad = (d: number) => ((d - 90) * Math.PI) / 180;
  const startRad = toRad(startDeg);
  const endRad = toRad(endDeg);
  const spanRad = endRad - startRad;
  const thickness = outerR - innerR;
  const cr = Math.max(0, Math.min(cornerRadius, thickness / 2.2, (spanRad * innerR) / 2.4));
  const dOut = cr / outerR;
  const dIn = cr / innerR;
  const outStart = startRad + dOut;
  const outEnd = endRad - dOut;
  const inStart = startRad + dIn;
  const inEnd = endRad - dIn;
  const px = (r: number, rad: number) => cx + r * Math.cos(rad);
  const py = (r: number, rad: number) => cy + r * Math.sin(rad);

  ctx.beginPath();
  ctx.moveTo(px(outerR, outStart), py(outerR, outStart));
  ctx.arc(cx, cy, outerR, outStart, outEnd, false);
  ctx.quadraticCurveTo(px(outerR, endRad), py(outerR, endRad), px(outerR - cr, endRad), py(outerR - cr, endRad));
  ctx.lineTo(px(innerR + cr, endRad), py(innerR + cr, endRad));
  ctx.quadraticCurveTo(px(innerR, endRad), py(innerR, endRad), px(innerR, inEnd), py(innerR, inEnd));
  ctx.arc(cx, cy, innerR, inEnd, inStart, true);
  ctx.quadraticCurveTo(px(innerR, startRad), py(innerR, startRad), px(innerR + cr, startRad), py(innerR + cr, startRad));
  ctx.lineTo(px(outerR - cr, startRad), py(outerR - cr, startRad));
  ctx.quadraticCurveTo(px(outerR, startRad), py(outerR, startRad), px(outerR, outStart), py(outerR, outStart));
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

/** Gráfica 1: Anillo Comparativo Minimalista sobre Fondo 100% Blanco (1160x720) */
function renderDistributionDonutChart(input: FinanceExcelExportInput): string | null {
  if (typeof document === 'undefined') return null;
  const W = 1160;
  const H = 720;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);
  drawRoundedRect(ctx, 4, 4, W - 8, H - 8, 32);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#E6E8EC';
  ctx.stroke();

  // Encabezado limpio
  ctx.fillStyle = '#131314';
  ctx.font = '700 28px -apple-system, BlinkMacSystemFont, "Poppins", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Distribución de Utilidad Operativa', 44, 62);

  ctx.fillStyle = '#5C616C';
  ctx.font = '500 18px -apple-system, BlinkMacSystemFont, "Poppins", sans-serif';
  ctx.fillText(`Base operativa: ${formatCOP(Math.max(0, input.rawNetIncome))} · ${input.monthLabel}`, 44, 94);

  // Badge derecho en Lavanda
  const badgeText = `${input.totalAllocatedPct}% apartado`;
  ctx.font = '700 17px -apple-system, BlinkMacSystemFont, "Poppins", sans-serif';
  const badgeW = ctx.measureText(badgeText).width + 36;
  drawRoundedRect(ctx, W - 44 - badgeW, 34, badgeW, 40, 20);
  ctx.fillStyle = '#F4F0FF';
  ctx.fill();
  ctx.fillStyle = '#131314';
  ctx.textAlign = 'center';
  ctx.fillText(badgeText, W - 44 - badgeW / 2, 60);

  ctx.beginPath();
  ctx.moveTo(44, 120);
  ctx.lineTo(W - 44, 120);
  ctx.strokeStyle = '#EFEFF4';
  ctx.lineWidth = 2;
  ctx.stroke();

  const slices = [
    { name: 'Diezmo (10%)', pct: TITHE_PERCENT, amount: input.titheAmount, color: PALETTE.lavender },
    ...input.vasijas.map((v) => ({
      name: v.name,
      pct: v.percentage,
      amount: v.monthAmount,
      color: v.color,
    })),
  ];

  const cx = 286;
  const cy = 420;
  const outerR = 200;
  const innerR = 146;
  const totalSegments = slices.length + (input.unallocatedPct > 0 ? 1 : 0);
  const gapDeg = totalSegments > 1 ? 2.4 : 0;

  let curDeg = 0;
  for (const s of slices) {
    const sweep = (s.pct / 100) * 360;
    const start = curDeg + gapDeg / 2;
    const end = Math.max(start + 0.8, curDeg + sweep - gapDeg / 2);
    drawRoundedDonutSlice(ctx, cx, cy, innerR, outerR, start, end, 9, s.color);
    curDeg += sweep;
  }

  if (input.unallocatedPct > 0) {
    const sweep = (input.unallocatedPct / 100) * 360;
    const start = curDeg + gapDeg / 2;
    const end = Math.max(start + 0.8, curDeg + sweep - gapDeg / 2);
    drawRoundedDonutSlice(ctx, cx, cy, innerR, outerR, start, end, 9, '#ECEEF2');
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#8E96A4';
  ctx.font = '700 15px -apple-system, BlinkMacSystemFont, "Poppins", sans-serif';
  ctx.fillText('APARTADO EN VASIJAS', cx, cy - 36);

  ctx.fillStyle = '#131314';
  ctx.font = '800 66px -apple-system, BlinkMacSystemFont, "Poppins", sans-serif';
  ctx.fillText(`${input.totalAllocatedPct}%`, cx, cy + 28);

  ctx.fillStyle = '#5C616C';
  ctx.font = '600 20px -apple-system, BlinkMacSystemFont, "Poppins", sans-serif';
  ctx.fillText(formatCOP(input.totalVasijasAllocatedCOP), cx, cy + 62);

  // Leyenda derecha ultra-limpia y aireada
  const legendX = 550;
  const legendRight = W - 46;
  const visibleSlices = slices.slice(0, 6);
  const rowHeight = 64;
  const totalItems = visibleSlices.length + (input.unallocatedPct > 0 ? 1 : 0);
  const startY = Math.max(168, cy - (totalItems * rowHeight) / 2 + 12);

  visibleSlices.forEach((s, idx) => {
    const ry = startY + idx * rowHeight;
    if (idx % 2 === 0) {
      drawRoundedRect(ctx, legendX - 16, ry - 27, legendRight - legendX + 28, 48, 16);
      ctx.fillStyle = '#F8F9FB';
      ctx.fill();
    }

    ctx.beginPath();
    ctx.arc(legendX + 10, ry - 3, 10, 0, Math.PI * 2);
    ctx.fillStyle = s.color;
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#131314';
    ctx.font = '600 20px -apple-system, BlinkMacSystemFont, "Poppins", sans-serif';
    ctx.fillText(truncateText(ctx, s.name, 250), legendX + 34, ry + 4);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#131314';
    ctx.font = '700 20px -apple-system, BlinkMacSystemFont, "Poppins", sans-serif';
    ctx.fillText(`${s.pct}%`, legendRight - 168, ry + 4);

    ctx.fillStyle = '#5C616C';
    ctx.font = '600 19px -apple-system, BlinkMacSystemFont, "Poppins", sans-serif';
    ctx.fillText(formatCOP(s.amount), legendRight, ry + 4);
  });

  if (input.unallocatedPct > 0) {
    const fy = startY + visibleSlices.length * rowHeight + 8;
    drawRoundedRect(ctx, legendX - 16, fy - 28, legendRight - legendX + 28, 52, 16);
    ctx.fillStyle = '#C1FF38';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(legendX + 10, fy - 2, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#131314';
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#131314';
    ctx.font = '700 20px -apple-system, BlinkMacSystemFont, "Poppins", sans-serif';
    ctx.fillText('Valor neto libre', legendX + 34, fy + 5);

    ctx.textAlign = 'right';
    ctx.font = '800 20px -apple-system, BlinkMacSystemFont, "Poppins", sans-serif';
    ctx.fillText(`${input.unallocatedPct}%`, legendRight - 168, fy + 5);
    ctx.fillText(formatCOP(input.unallocatedAmount), legendRight, fy + 5);
  }

  return canvas.toDataURL('image/png');
}

/** Gráfica 2: Evolución Mensual + Veredicto de Crecimiento sobre Fondo Blanco (1320x720) */
function renderMonthlyTrendChart(
  input: FinanceExcelExportInput,
  growth: GrowthAnalysis
): string | null {
  if (typeof document === 'undefined') return null;
  const W = 1320;
  const H = 720;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);
  drawRoundedRect(ctx, 4, 4, W - 8, H - 8, 32);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#E6E8EC';
  ctx.stroke();

  ctx.fillStyle = '#131314';
  ctx.font = '700 28px -apple-system, BlinkMacSystemFont, "Poppins", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('¿Estamos creciendo? · Evolución Mensual', 44, 58);

  ctx.fillStyle = '#5C616C';
  ctx.font = '500 17px -apple-system, BlinkMacSystemFont, "Poppins", sans-serif';
  ctx.fillText(truncateText(ctx, growth.subtitleText, 760), 44, 90);

  // Píldora de veredicto arriba a la derecha
  const badgePrefix =
    growth.status === 'growing' ? '▲ ' : growth.status === 'declining' ? '▼ ' : '● ';
  const verdictLabel = `${badgePrefix}${growth.badgeText}`;
  ctx.font = '700 16px -apple-system, BlinkMacSystemFont, "Poppins", sans-serif';
  const badgeW = Math.min(440, ctx.measureText(verdictLabel).width + 36);
  const badgeBg =
    growth.status === 'growing'
      ? PALETTE.lime
      : growth.status === 'declining'
      ? PALETTE.black
      : '#ECF5FF';
  const badgeFg = growth.status === 'declining' ? '#FFFFFF' : '#131314';

  drawRoundedRect(ctx, W - 44 - badgeW, 28, badgeW, 38, 19);
  ctx.fillStyle = badgeBg;
  ctx.fill();
  ctx.fillStyle = badgeFg;
  ctx.textAlign = 'center';
  ctx.fillText(truncateText(ctx, verdictLabel, badgeW - 22), W - 44 - badgeW / 2, 53);

  // Leyenda compacta alineada a la derecha debajo del veredicto
  const legendItems = [
    { label: 'Ingresos', color: PALETTE.electric },
    { label: 'Gastos', color: PALETTE.black },
    { label: 'Neto real', color: PALETTE.lime, stroke: '#131314' },
  ];
  let lx = W - 44;
  ctx.font = '600 15px -apple-system, BlinkMacSystemFont, "Poppins", sans-serif';
  for (let i = legendItems.length - 1; i >= 0; i--) {
    const item = legendItems[i];
    const tw = ctx.measureText(item.label).width;
    lx -= tw;
    ctx.fillStyle = '#131314';
    ctx.textAlign = 'left';
    ctx.fillText(item.label, lx, 92);
    lx -= 18;
    ctx.beginPath();
    ctx.arc(lx + 5, 87, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = item.color;
    ctx.fill();
    if (item.stroke) {
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = item.stroke;
      ctx.stroke();
    }
    lx -= 24;
  }

  ctx.beginPath();
  ctx.moveTo(44, 118);
  ctx.lineTo(W - 44, 118);
  ctx.strokeStyle = '#EFEFF4';
  ctx.lineWidth = 2;
  ctx.stroke();

  const rawSeries = [...input.monthlySeries].slice(0, 6).reverse();
  const series =
    rawSeries.length > 0
      ? rawSeries
      : [
          {
            monthKey: input.monthKey,
            label: input.monthLabel,
            shortLabel: input.monthLabel.slice(0, 3).toUpperCase(),
            revenue: input.grossIncome,
            expenses: input.totalExpenses,
            netAvailable: input.finalNetAvailable,
          },
        ];

  const padLeft = 108;
  const padRight = 52;
  const padTop = 172;
  const padBottom = 90;
  const plotW = W - padLeft - padRight;
  const plotH = H - padTop - padBottom;

  const maxVal = Math.max(
    120_000,
    ...series.map((p) => Math.max(p.revenue, p.expenses, Math.abs(p.netAvailable)))
  );
  const stepUnit = maxVal >= 1_000_000 ? 250_000 : 60_000;
  const yMax = Math.ceil((maxVal * 1.15) / stepUnit) * stepUnit;
  const yOf = (v: number) => padTop + plotH - (Math.max(0, v) / yMax) * plotH;

  const ticks = 4;
  ctx.font = '600 16px -apple-system, BlinkMacSystemFont, "Poppins", sans-serif';
  for (let i = 0; i <= ticks; i++) {
    const val = (yMax / ticks) * i;
    const y = yOf(val);
    ctx.beginPath();
    ctx.setLineDash(i === 0 ? [] : [6, 8]);
    ctx.moveTo(padLeft, y);
    ctx.lineTo(W - padRight, y);
    ctx.strokeStyle = i === 0 ? '#E6E8EC' : '#F0F2F5';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#8E96A4';
    ctx.textAlign = 'right';
    ctx.fillText(formatCompactCOP(val), padLeft - 16, y + 6);
  }

  const slotW = plotW / series.length;
  const barW = Math.min(44, slotW * 0.24);
  const gapBars = 10;

  const revGrad = ctx.createLinearGradient(0, padTop, 0, padTop + plotH);
  revGrad.addColorStop(0, PALETTE.electric);
  revGrad.addColorStop(1, PALETTE.lavender);

  const netPoints: Array<{ x: number; y: number; isActive: boolean }> = [];

  series.forEach((pt, idx) => {
    const cx = padLeft + slotW * idx + slotW / 2;
    const isActive = pt.monthKey === input.monthKey;

    if (isActive) {
      drawRoundedRect(ctx, cx - slotW * 0.42, padTop - 16, slotW * 0.84, plotH + 54, 22);
      ctx.fillStyle = '#F8F9FB';
      ctx.fill();
    }

    const revY = yOf(pt.revenue);
    const revH = Math.max(pt.revenue > 0 ? 12 : 0, padTop + plotH - revY);
    if (revH > 0) {
      drawRoundedRect(ctx, cx - barW - gapBars / 2, revY, barW, revH, 12);
      ctx.fillStyle = revGrad;
      ctx.fill();
    }

    const expY = yOf(pt.expenses);
    const expH = Math.max(pt.expenses > 0 ? 12 : 0, padTop + plotH - expY);
    if (expH > 0) {
      drawRoundedRect(ctx, cx + gapBars / 2, expY, barW, expH, 12);
      ctx.fillStyle = PALETTE.black;
      ctx.fill();
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = isActive ? '#131314' : '#8E96A4';
    ctx.font = isActive
      ? '700 18px -apple-system, BlinkMacSystemFont, "Poppins", sans-serif'
      : '600 17px -apple-system, BlinkMacSystemFont, "Poppins", sans-serif';
    ctx.fillText(pt.shortLabel, cx, padTop + plotH + 34);

    if (pt.revenue > 0) {
      ctx.fillStyle = isActive ? PALETTE.electric : '#5C616C';
      ctx.font = '600 14px -apple-system, BlinkMacSystemFont, "Poppins", sans-serif';
      ctx.fillText(formatCompactCOP(pt.revenue), cx, revY - 10);
    }

    netPoints.push({ x: cx, y: yOf(Math.max(0, pt.netAvailable)), isActive });
  });

  if (netPoints.length > 1) {
    // Área sutil verde lima debajo de la curva de Neto Real
    const baseY = padTop + plotH;
    const areaGrad = ctx.createLinearGradient(0, padTop, 0, baseY);
    areaGrad.addColorStop(0, 'rgba(193, 255, 56, 0.28)');
    areaGrad.addColorStop(1, 'rgba(193, 255, 56, 0.02)');
    ctx.beginPath();
    ctx.moveTo(netPoints[0].x, baseY);
    ctx.lineTo(netPoints[0].x, netPoints[0].y);
    for (let i = 0; i < netPoints.length - 1; i++) {
      const p0 = netPoints[i];
      const p1 = netPoints[i + 1];
      const midX = (p0.x + p1.x) / 2;
      ctx.bezierCurveTo(midX, p0.y, midX, p1.y, p1.x, p1.y);
    }
    ctx.lineTo(netPoints[netPoints.length - 1].x, baseY);
    ctx.closePath();
    ctx.fillStyle = areaGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(netPoints[0].x, netPoints[0].y);
    for (let i = 0; i < netPoints.length - 1; i++) {
      const p0 = netPoints[i];
      const p1 = netPoints[i + 1];
      const midX = (p0.x + p1.x) / 2;
      ctx.bezierCurveTo(midX, p0.y, midX, p1.y, p1.x, p1.y);
    }
    ctx.strokeStyle = PALETTE.black;
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  for (const np of netPoints) {
    ctx.beginPath();
    ctx.arc(np.x, np.y, np.isActive ? 10 : 7.5, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.lime;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = PALETTE.black;
    ctx.stroke();
  }

  return canvas.toDataURL('image/png');
}

/** Gráfica 3: Análisis de Egresos en Azul Eléctrico, Lavanda y Negro sobre Fondo Blanco (1220x520) */
function renderExpensesBreakdownChart(input: FinanceExcelExportInput): string | null {
  if (typeof document === 'undefined') return null;
  const W = 1220;
  const H = 520;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);
  drawRoundedRect(ctx, 4, 4, W - 8, H - 8, 28);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#E6E8EC';
  ctx.stroke();

  ctx.fillStyle = '#131314';
  ctx.font = '700 26px -apple-system, BlinkMacSystemFont, "Poppins", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Análisis de Egresos · ${input.monthLabel}`, 44, 58);

  ctx.fillStyle = '#5C616C';
  ctx.font = '500 17px -apple-system, BlinkMacSystemFont, "Poppins", sans-serif';
  ctx.fillText(`Total: ${formatCOP(input.totalExpenses)} (${input.expenses.length} movimientos)`, 44, 86);

  ctx.beginPath();
  ctx.moveTo(44, 110);
  ctx.lineTo(W - 44, 110);
  ctx.strokeStyle = '#EFEFF4';
  ctx.lineWidth = 2;
  ctx.stroke();

  if (input.totalExpenses <= 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#131314';
    ctx.font = '700 23px -apple-system, BlinkMacSystemFont, "Poppins", sans-serif';
    ctx.fillText(`Sin gastos operativos en ${input.monthLabel}`, W / 2, H / 2 + 12);
    return canvas.toDataURL('image/png');
  }

  const barColors = [PALETTE.electric, PALETTE.lavender, PALETTE.black, PALETTE.lime];

  const catMap = new Map<string, { label: string; amount: number }>();
  for (const exp of input.expenses) {
    const prev = catMap.get(exp.category);
    catMap.set(exp.category, { label: exp.categoryLabel, amount: (prev?.amount || 0) + exp.amount });
  }
  const catList = Array.from(catMap.values()).sort((a, b) => b.amount - a.amount).slice(0, 5);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#8E96A4';
  ctx.font = '700 15px -apple-system, BlinkMacSystemFont, "Poppins", sans-serif';
  ctx.fillText('POR CATEGORÍA', 44, 150);

  const leftBarMaxW = 515;
  catList.forEach((cat, idx) => {
    const y = 190 + idx * 64;
    const pct = Math.round((cat.amount / input.totalExpenses) * 100);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#131314';
    ctx.font = '600 18px -apple-system, BlinkMacSystemFont, "Poppins", sans-serif';
    ctx.fillText(truncateText(ctx, cat.label, 290), 44, y);

    ctx.textAlign = 'right';
    ctx.font = '700 18px -apple-system, BlinkMacSystemFont, "Poppins", sans-serif';
    ctx.fillText(`${formatCOP(cat.amount)} (${pct}%)`, 44 + leftBarMaxW, y);

    drawRoundedRect(ctx, 44, y + 12, leftBarMaxW, 14, 7);
    ctx.fillStyle = '#F0F2F5';
    ctx.fill();

    drawRoundedRect(ctx, 44, y + 12, Math.max(16, (cat.amount / input.totalExpenses) * leftBarMaxW), 14, 7);
    ctx.fillStyle = barColors[idx % barColors.length];
    ctx.fill();
  });

  ctx.beginPath();
  ctx.moveTo(W / 2 + 6, 130);
  ctx.lineTo(W / 2 + 6, H - 40);
  ctx.strokeStyle = '#EFEFF4';
  ctx.lineWidth = 2;
  ctx.stroke();

  const payerMap = new Map<string, number>();
  for (const exp of input.expenses) {
    const name = exp.payerName || 'Sin asignar';
    payerMap.set(name, (payerMap.get(name) || 0) + exp.amount);
  }
  const payerList = Array.from(payerMap.entries())
    .map(([name, amount]) => ({ name, amount }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);

  const rightX = W / 2 + 44;
  const rightBarMaxW = W - rightX - 44;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8E96A4';
  ctx.font = '700 15px -apple-system, BlinkMacSystemFont, "Poppins", sans-serif';
  ctx.fillText('POR RESPONSABLE DE PAGO', rightX, 150);

  payerList.forEach((p, idx) => {
    const y = 190 + idx * 76;
    const pct = Math.round((p.amount / input.totalExpenses) * 100);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#131314';
    ctx.font = '600 18px -apple-system, BlinkMacSystemFont, "Poppins", sans-serif';
    ctx.fillText(truncateText(ctx, p.name, 260), rightX, y);

    ctx.textAlign = 'right';
    ctx.font = '700 18px -apple-system, BlinkMacSystemFont, "Poppins", sans-serif';
    ctx.fillText(`${formatCOP(p.amount)} (${pct}%)`, rightX + rightBarMaxW, y);

    drawRoundedRect(ctx, rightX, y + 14, rightBarMaxW, 16, 8);
    ctx.fillStyle = '#F0F2F5';
    ctx.fill();

    drawRoundedRect(ctx, rightX, y + 14, Math.max(16, (p.amount / input.totalExpenses) * rightBarMaxW), 16, 8);
    ctx.fillStyle = idx === 0 ? PALETTE.lavender : PALETTE.electric;
    ctx.fill();
  });

  return canvas.toDataURL('image/png');
}

// ============================================================================
// HELPERS EXCELJS (LIMPIOS SOBRE FONDO 100% BLANCO)
// ============================================================================
function fillRange(
  ws: ExcelJS.Worksheet,
  r1: number,
  c1: number,
  r2: number,
  c2: number,
  argb: string
) {
  for (let r = r1; r <= r2; r++) {
    for (let c = c1; c <= c2; c++) {
      ws.getCell(r, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb } };
    }
  }
}

function applyBoxBorder(
  ws: ExcelJS.Worksheet,
  r1: number,
  c1: number,
  r2: number,
  c2: number,
  color: string = C.hairline
) {
  const side: ExcelJS.Border = { style: 'thin', color: { argb: color } };
  for (let r = r1; r <= r2; r++) {
    for (let c = c1; c <= c2; c++) {
      const cell = ws.getCell(r, c);
      cell.border = {
        top: r === r1 ? side : cell.border?.top,
        bottom: r === r2 ? side : cell.border?.bottom,
        left: c === c1 ? side : cell.border?.left,
        right: c === c2 ? side : cell.border?.right,
      };
    }
  }
}

// ============================================================================
// GENERADOR WORKBOOK .XLSX — APPLE CLEAN (FONDOS BLANCOS + NEGRO, LIMA, LAVANDA, AZUL ELÉCTRICO)
// ============================================================================
export async function buildSoulmarFinanceWorkbookBuffer(
  input: FinanceExcelExportInput,
  options?: {
    logoBase64?: string | null;
    donutChartBase64?: string | null;
    trendChartBase64?: string | null;
    expensesChartBase64?: string | null;
  }
): Promise<ArrayBuffer> {
  const ExcelModule = await import('exceljs');
  const Excel =
    (ExcelModule as unknown as { default?: typeof ExcelModule }).default || ExcelModule;
  const wb = new Excel.Workbook();

  wb.creator = 'Suite Soulmar';
  wb.lastModifiedBy = 'Suite Soulmar · Finanzas';
  wb.created = new Date();
  wb.modified = new Date();
  wb.calcProperties.fullCalcOnLoad = true;

  const growth = analyzeFinanceGrowth(input);
  const conclusion = generateExecutiveConclusion(input, growth);

  // Logo NEGRO maestro sin distorsión (recorte automático de alpha preservando aspect ratio)
  const logoBlackAsset: TrimmedLogoAsset | null =
    options?.logoBase64 !== undefined
      ? options.logoBase64
        ? { dataUrl: options.logoBase64, aspectRatio: 3.15 }
        : null
      : await loadTrimmedLogoDataUrl('/assets/logo-negro.png');

  const donutChart =
    options?.donutChartBase64 !== undefined
      ? options.donutChartBase64
      : renderDistributionDonutChart(input);

  const trendChart =
    options?.trendChartBase64 !== undefined
      ? options.trendChartBase64
      : renderMonthlyTrendChart(input, growth);

  const expensesChart =
    options?.expensesChartBase64 !== undefined
      ? options.expensesChartBase64
      : renderExpensesBreakdownChart(input);

  const emittedAt = formatBogotaTimestamp();
  const periodUpper = input.monthLabel.toUpperCase();

  const vasijaStartRow = 10;
  const vasijaCount = 1 + input.vasijas.length;
  const vasijaLastRow = vasijaStartRow + vasijaCount - 1;
  const vasijaSubtotalRow = vasijaLastRow + 1;
  const vasijaFreeRow = vasijaSubtotalRow + 1;
  const vasijaTotalRow = vasijaFreeRow + 1;

  const expStartRow = 9;
  const expRowCount = Math.max(1, input.expenses.length);
  const expLastRow = expStartRow + expRowCount - 1;
  const expTotalRow = expLastRow + 1;

  // ==========================================================================
  // HOJA 1: DASHBOARD EJECUTIVO (100% FONDO BLANCO ESTILO APPLE KEYNOTE)
  // ==========================================================================
  const wsDash = wb.addWorksheet('Dashboard Ejecutivo', {
    properties: { tabColor: { argb: C.black }, defaultRowHeight: 22 },
    views: [{ showGridLines: false }],
    pageSetup: {
      orientation: 'landscape',
      paperSize: 9,
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 1,
      margins: { left: 0.35, right: 0.35, top: 0.35, bottom: 0.35, header: 0.15, footer: 0.15 },
    },
  });

  wsDash.columns = [
    { key: 'A', width: 3 },
    { key: 'B', width: 17 },
    { key: 'C', width: 17 },
    { key: 'D', width: 2.5 },
    { key: 'E', width: 17 },
    { key: 'F', width: 17 },
    { key: 'G', width: 2.5 },
    { key: 'H', width: 17 },
    { key: 'I', width: 17 },
    { key: 'J', width: 2.5 },
    { key: 'K', width: 17 },
    { key: 'L', width: 17 },
    { key: 'M', width: 3 },
  ];

  // Lienzo 100% BLANCO PURO
  fillRange(wsDash, 1, 1, 44, 13, C.white);

  wsDash.getRow(1).height = 10;
  wsDash.getRow(2).height = 24;
  wsDash.getRow(3).height = 20;
  wsDash.getRow(4).height = 8;
  wsDash.getRow(5).height = 14;
  wsDash.getRow(6).height = 5;
  wsDash.getRow(7).height = 24;
  wsDash.getRow(8).height = 38;
  wsDash.getRow(9).height = 22;
  wsDash.getRow(10).height = 10;
  wsDash.getRow(11).height = 14;
  for (let r = 12; r <= 26; r++) wsDash.getRow(r).height = 22;
  wsDash.getRow(27).height = 14;
  wsDash.getRow(28).height = 28;
  wsDash.getRow(29).height = 24;
  wsDash.getRow(30).height = 27;
  wsDash.getRow(31).height = 27;
  wsDash.getRow(32).height = 28;
  wsDash.getRow(33).height = 27;
  wsDash.getRow(34).height = 32;
  wsDash.getRow(35).height = 12;
  wsDash.getRow(36).height = 28;
  wsDash.getRow(37).height = 30;
  wsDash.getRow(38).height = 42;
  wsDash.getRow(39).height = 46;
  wsDash.getRow(40).height = 42;
  wsDash.getRow(41).height = 10;
  wsDash.getRow(42).height = 18;

  // --- MASTHEAD MINIMALISTA APPLE SOBRE FONDO BLANCO (B2:L3) ---
  if (logoBlackAsset) {
    const logoH = 34;
    const logoW = Math.min(200, Math.round(logoH * logoBlackAsset.aspectRatio));
    const logoId = wb.addImage({ base64: logoBlackAsset.dataUrl, extension: 'png' });
    wsDash.addImage(logoId, {
      tl: { col: 1.05, row: 1.15 },
      ext: { width: logoW, height: logoH },
      editAs: 'oneCell',
    });
  } else {
    wsDash.mergeCells('B2:D3');
    wsDash.getCell('B2').value = 'SOULMAR';
    wsDash.getCell('B2').font = { name: FONT_FAMILY, size: 17, bold: true, color: { argb: C.black } };
    wsDash.getCell('B2').alignment = { vertical: 'middle', horizontal: 'left' };
  }

  wsDash.mergeCells('E2:I2');
  const titleCell = wsDash.getCell('E2');
  titleCell.value = 'INFORME FINANCIERO MENSUAL';
  titleCell.font = { name: FONT_FAMILY, size: 14, bold: true, color: { argb: C.black } };
  titleCell.alignment = { vertical: 'bottom', horizontal: 'left' };

  wsDash.mergeCells('E3:I3');
  const subCell = wsDash.getCell('E3');
  subCell.value = `Suite Soulmar · Analytics en vivo · Emitido ${emittedAt}`;
  subCell.font = { name: FONT_FAMILY, size: 9, color: { argb: C.textSec } };
  subCell.alignment = { vertical: 'top', horizontal: 'left' };

  // Píldora derecha en Negro con texto Verde Lima (idéntica al PDF!)
  wsDash.mergeCells('J2:L3');
  const periodCell = wsDash.getCell('J2');
  periodCell.value = periodUpper;
  periodCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.black } };
  periodCell.font = { name: FONT_FAMILY, size: 11, bold: true, color: { argb: C.lime } };
  periodCell.alignment = { vertical: 'middle', horizontal: 'center' };

  // Línea divisoria limpia debajo del masthead
  for (let col = 2; col <= 12; col++) {
    wsDash.getCell(4, col).border = {
      bottom: { style: 'thin', color: { argb: C.hairline } },
    };
  }

  // --- 4 TARJETAS KPI APPLE KEYNOTE (Filas 6-10) ---
  const kpiCards: Array<{
    c1: number;
    c2: number;
    accent: string;
    bg: string;
    label: string;
    labelColor: string;
    formula: string;
    result: number;
    valueColor: string;
    detail: string;
    detailColor: string;
    borderColor: string;
  }> = [
    {
      c1: 2,
      c2: 3,
      accent: C.electric,
      bg: C.white,
      label: 'INGRESOS CONFIRMADOS',
      labelColor: C.electric,
      formula: 'E30',
      result: input.grossIncome,
      valueColor: C.black,
      detail: `${input.sessionsCount} ${input.sessionsCount === 1 ? 'sesión' : 'sesiones'} · ${formatCOP(input.sessionPrice)} c/u`,
      detailColor: C.textSec,
      borderColor: C.hairline,
    },
    {
      c1: 5,
      c2: 6,
      accent: C.black,
      bg: C.white,
      label: 'GASTOS OPERATIVOS',
      labelColor: C.textSec,
      formula: 'E31',
      result: input.totalExpenses,
      valueColor: C.black,
      detail: `${input.expenses.length} ${input.expenses.length === 1 ? 'movimiento' : 'movimientos'} · ${input.expenseRatioPct}% de ingresos`,
      detailColor: C.textSec,
      borderColor: C.hairline,
    },
    {
      c1: 8,
      c2: 9,
      accent: C.lavender,
      bg: C.lavenderSoft,
      label: 'DIEZMO Y VASIJAS',
      labelColor: C.black,
      formula: 'E33',
      result: input.totalVasijasAllocatedCOP,
      valueColor: C.black,
      detail: `${input.totalAllocatedPct}% apartado · Diezmo ${formatCOP(input.titheAmount)}`,
      detailColor: C.textSec,
      borderColor: C.lavender,
    },
    {
      c1: 11,
      c2: 12,
      accent: C.black,
      bg: C.lime,
      label: 'VALOR NETO REAL',
      labelColor: C.black,
      formula: 'E34',
      result: input.finalNetAvailable,
      valueColor: C.black,
      detail: `${input.finalNetMarginPct}% neto libre · Tras gastos y vasijas`,
      detailColor: C.black,
      borderColor: C.lime,
    },
  ];

  for (const card of kpiCards) {
    fillRange(wsDash, 7, card.c1, 10, card.c2, card.bg);
    fillRange(wsDash, 6, card.c1, 6, card.c2, card.accent);
    applyBoxBorder(wsDash, 6, card.c1, 10, card.c2, card.borderColor);

    wsDash.mergeCells(7, card.c1, 7, card.c2);
    const lbl = wsDash.getCell(7, card.c1);
    lbl.value = card.label;
    lbl.font = { name: FONT_FAMILY, size: 8.5, bold: true, color: { argb: card.labelColor } };
    lbl.alignment = { vertical: 'bottom', horizontal: 'left', indent: 1 };

    wsDash.mergeCells(8, card.c1, 8, card.c2);
    const val = wsDash.getCell(8, card.c1);
    val.value = { formula: card.formula, result: card.result };
    val.numFmt = COP_FORMAT;
    val.font = { name: FONT_FAMILY, size: 19, bold: true, color: { argb: card.valueColor } };
    val.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

    wsDash.mergeCells(9, card.c1, 9, card.c2);
    const det = wsDash.getCell(9, card.c1);
    det.value = card.detail;
    det.font = { name: FONT_FAMILY, size: 8.5, color: { argb: card.detailColor } };
    det.alignment = { vertical: 'top', horizontal: 'left', indent: 1 };
  }

  // --- GRÁFICAS 2X RETINA SOBRE FONDO BLANCO (Filas 12-26) ---
  if (donutChart) {
    const donutId = wb.addImage({ base64: donutChart, extension: 'png' });
    wsDash.addImage(donutId, {
      tl: { col: 1.0, row: 11.1 },
      ext: { width: 516, height: 320 },
      editAs: 'oneCell',
    });
  }

  if (trendChart) {
    const trendId = wb.addImage({ base64: trendChart, extension: 'png' });
    wsDash.addImage(trendId, {
      tl: { col: 7.0, row: 11.1 },
      ext: { width: 586, height: 320 },
      editAs: 'oneCell',
    });
  }

  // --- CONCILIACIÓN CONTABLE P&G (Filas 28-34) ---
  wsDash.mergeCells('B28:L28');
  const pgBanner = wsDash.getCell('B28');
  pgBanner.value = `CONCILIACIÓN CONTABLE (P&G)  ·  ${periodUpper}`;
  pgBanner.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.black } };
  pgBanner.font = { name: FONT_FAMILY, size: 10.5, bold: true, color: { argb: C.white } };
  pgBanner.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  fillRange(wsDash, 29, 2, 29, 12, C.surface);
  wsDash.mergeCells('B29:D29');
  wsDash.mergeCells('E29:F29');
  wsDash.mergeCells('H29:L29');

  const pgHeaders: Array<[string, string, ExcelJS.Alignment['horizontal']]> = [
    ['B29', 'CONCEPTO', 'left'],
    ['E29', 'VALOR (COP)', 'right'],
    ['G29', '% INGR.', 'center'],
    ['H29', 'DETALLE', 'left'],
  ];
  for (const [ref, text, align] of pgHeaders) {
    const cell = wsDash.getCell(ref);
    cell.value = text;
    cell.font = { name: FONT_FAMILY, size: 8.5, bold: true, color: { argb: C.textSec } };
    cell.alignment = { vertical: 'middle', horizontal: align, indent: align === 'left' ? 1 : 0 };
  }

  const pgRows: Array<{
    row: number;
    concept: string;
    value: ExcelJS.CellValue;
    pctFormula: string;
    pctResult: number;
    detail: string;
    bg: string;
    bold?: boolean;
  }> = [
    {
      row: 30,
      concept: '(+) Ingresos brutos confirmados',
      value: input.grossIncome,
      pctFormula: 'IF(E30>0,1,0)',
      pctResult: input.grossIncome > 0 ? 1 : 0,
      detail: `${input.sessionsCount} sesiones confirmadas x ${formatCOP(input.sessionPrice)}`,
      bg: C.white,
    },
    {
      row: 31,
      concept: '(-) Gastos operativos del mes',
      value: { formula: `'Libro de Gastos'!G${expTotalRow}`, result: input.totalExpenses },
      pctFormula: 'IF(E30>0,E31/E30,0)',
      pctResult: input.grossIncome > 0 ? input.totalExpenses / input.grossIncome : 0,
      detail: `${input.expenses.length} movimientos registrados en Libro de Gastos`,
      bg: C.surface,
    },
    {
      row: 32,
      concept: '(=) Utilidad operativa (Base de cálculo)',
      value: { formula: 'E30-E31', result: input.rawNetIncome },
      pctFormula: 'IF(E30>0,E32/E30,0)',
      pctResult: input.grossIncome > 0 ? input.rawNetIncome / input.grossIncome : 0,
      detail: 'Base exacta para calcular Diezmo (10%) y Vasijas',
      bg: C.electricSoft,
      bold: true,
    },
    {
      row: 33,
      concept: '(-) Total apartado en Diezmo y Vasijas',
      value: { formula: `'Vasijas y Diezmo'!E${vasijaSubtotalRow}`, result: input.totalVasijasAllocatedCOP },
      pctFormula: 'IF(E30>0,E33/E30,0)',
      pctResult: input.grossIncome > 0 ? input.totalVasijasAllocatedCOP / input.grossIncome : 0,
      detail: `${input.totalAllocatedPct}% de la utilidad operativa (Diezmo 10% + ${input.vasijas.length} vasijas)`,
      bg: C.lavenderSoft,
    },
    {
      row: 34,
      concept: '(=) VALOR NETO REAL DISPONIBLE',
      value: { formula: 'E32-E33', result: input.finalNetAvailable },
      pctFormula: 'IF(E30>0,E34/E30,0)',
      pctResult: input.grossIncome > 0 ? input.finalNetAvailable / input.grossIncome : 0,
      detail: 'Saldo neto libre final tras gastos operativos, diezmo y vasijas',
      bg: C.lime,
      bold: true,
    },
  ];

  for (const r of pgRows) {
    fillRange(wsDash, r.row, 2, r.row, 12, r.bg);
    wsDash.mergeCells(`B${r.row}:D${r.row}`);
    wsDash.mergeCells(`E${r.row}:F${r.row}`);
    wsDash.mergeCells(`H${r.row}:L${r.row}`);

    const cConcept = wsDash.getCell(`B${r.row}`);
    cConcept.value = r.concept;
    cConcept.font = {
      name: FONT_FAMILY,
      size: r.row === 34 ? 10.5 : 9.5,
      bold: Boolean(r.bold),
      color: { argb: C.black },
    };
    cConcept.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

    const cVal = wsDash.getCell(`E${r.row}`);
    cVal.value = r.value;
    cVal.numFmt = COP_FORMAT;
    cVal.font = {
      name: FONT_FAMILY,
      size: r.row === 34 ? 11.5 : 10,
      bold: Boolean(r.bold) || r.row === 30,
      color: { argb: C.black },
    };
    cVal.alignment = { vertical: 'middle', horizontal: 'right' };

    const cPct = wsDash.getCell(`G${r.row}`);
    cPct.value = { formula: r.pctFormula, result: r.pctResult };
    cPct.numFmt = PCT_FORMAT;
    cPct.font = {
      name: FONT_FAMILY,
      size: 9.5,
      bold: Boolean(r.bold),
      color: { argb: r.row === 34 ? C.black : C.textSec },
    };
    cPct.alignment = { vertical: 'middle', horizontal: 'center' };

    const cDet = wsDash.getCell(`H${r.row}`);
    cDet.value = r.detail;
    cDet.font = {
      name: FONT_FAMILY,
      size: 9,
      color: { argb: r.row === 34 ? C.black : C.textSec },
    };
    cDet.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

    for (let col = 2; col <= 12; col++) {
      wsDash.getCell(r.row, col).border = {
        bottom: { style: 'thin', color: { argb: C.hairline } },
      };
    }
  }
  applyBoxBorder(wsDash, 28, 2, 34, 12, C.hairline);

  // --- CONCLUSIÓN EJECUTIVA ESCRITA (Filas 36-40) ---
  const verdictSymbol =
    growth.status === 'growing' ? '▲ ' : growth.status === 'declining' ? '▼ ' : '● ';
  const verdictBg =
    growth.status === 'growing'
      ? C.lime
      : growth.status === 'declining'
      ? C.lavender
      : C.electric;
  const verdictFg = growth.status === 'growing' ? C.black : C.white;

  wsDash.mergeCells('B36:I36');
  const concBanner = wsDash.getCell('B36');
  concBanner.value = `CONCLUSIÓN EJECUTIVA · ESTADO FINANCIERO DE ${periodUpper}`;
  concBanner.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.black } };
  concBanner.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: C.white } };
  concBanner.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  wsDash.mergeCells('J36:L36');
  const concBadge = wsDash.getCell('J36');
  concBadge.value = `${verdictSymbol}${growth.badgeText}`;
  concBadge.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: verdictBg } };
  concBadge.font = { name: FONT_FAMILY, size: 9, bold: true, color: { argb: verdictFg } };
  concBadge.alignment = { vertical: 'middle', horizontal: 'center' };

  fillRange(wsDash, 37, 2, 37, 12, C.surface);
  wsDash.mergeCells('B37:L37');
  const concHeadline = wsDash.getCell('B37');
  concHeadline.value = conclusion.headline;
  concHeadline.font = { name: FONT_FAMILY, size: 10.5, bold: true, color: { argb: C.black } };
  concHeadline.alignment = { vertical: 'middle', horizontal: 'left', indent: 1, wrapText: true };

  const narrativeRows: Array<{
    row: number;
    tag: string;
    tagBg: string;
    tagFg: string;
    body: string;
    bodyBg: string;
  }> = [
    {
      row: 38,
      tag: '1. CRECIMIENTO Y TENDENCIA',
      tagBg: C.electricSoft,
      tagFg: C.electric,
      body: conclusion.growthParagraph,
      bodyBg: C.white,
    },
    {
      row: 39,
      tag: '2. GASTOS Y VASIJAS',
      tagBg: C.lavenderSoft,
      tagFg: C.black,
      body: conclusion.efficiencyParagraph,
      bodyBg: C.surface,
    },
    {
      row: 40,
      tag: '3. SIGUIENTE PASO',
      tagBg: C.lime,
      tagFg: C.black,
      body: conclusion.actionParagraph,
      bodyBg: C.white,
    },
  ];

  for (const nr of narrativeRows) {
    fillRange(wsDash, nr.row, 2, nr.row, 3, nr.tagBg);
    fillRange(wsDash, nr.row, 4, nr.row, 12, nr.bodyBg);
    wsDash.mergeCells(`B${nr.row}:C${nr.row}`);
    wsDash.mergeCells(`D${nr.row}:L${nr.row}`);

    const cTag = wsDash.getCell(`B${nr.row}`);
    cTag.value = nr.tag;
    cTag.font = { name: FONT_FAMILY, size: 8.5, bold: true, color: { argb: nr.tagFg } };
    cTag.alignment = { vertical: 'middle', horizontal: 'left', indent: 1, wrapText: true };

    const cBody = wsDash.getCell(`D${nr.row}`);
    cBody.value = nr.body;
    cBody.font = { name: FONT_FAMILY, size: 9, color: { argb: C.black } };
    cBody.alignment = { vertical: 'middle', horizontal: 'left', indent: 1, wrapText: true };

    for (let col = 2; col <= 12; col++) {
      wsDash.getCell(nr.row, col).border = {
        bottom: { style: 'thin', color: { argb: C.hairline } },
      };
    }
  }
  applyBoxBorder(wsDash, 36, 2, 40, 12, C.hairline);

  wsDash.mergeCells('B42:L42');
  const foot = wsDash.getCell('B42');
  foot.value = `Suite Soulmar · Finanzas Inteligentes · Fórmulas dinámicas compatibles con Google Sheets, Excel y Numbers (${emittedAt})`;
  foot.font = { name: FONT_FAMILY, size: 8.5, color: { argb: C.textMuted } };
  foot.alignment = { vertical: 'middle', horizontal: 'center' };

  // ==========================================================================
  // HOJA 2: VASIJAS Y DIEZMO (100% FONDO BLANCO)
  // ==========================================================================
  const wsVas = wb.addWorksheet('Vasijas y Diezmo', {
    properties: { tabColor: { argb: C.lavender }, defaultRowHeight: 24 },
    views: [{ showGridLines: false }],
    pageSetup: { orientation: 'landscape', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 1 },
  });

  wsVas.columns = [
    { key: 'A', width: 3 },
    { key: 'B', width: 4.5 },
    { key: 'C', width: 28 },
    { key: 'D', width: 14 },
    { key: 'E', width: 22 },
    { key: 'F', width: 22 },
    { key: 'G', width: 26 },
    { key: 'H', width: 16 },
    { key: 'I', width: 34 },
    { key: 'J', width: 3 },
  ];

  fillRange(wsVas, 1, 1, vasijaTotalRow + 4, 10, C.white);

  wsVas.getRow(1).height = 10;
  wsVas.getRow(2).height = 24;
  wsVas.getRow(3).height = 20;
  wsVas.getRow(4).height = 8;
  wsVas.getRow(5).height = 12;
  wsVas.getRow(6).height = 28;
  wsVas.getRow(7).height = 12;
  wsVas.getRow(8).height = 28;
  wsVas.getRow(9).height = 4;

  // Masthead limpio sobre blanco
  wsVas.mergeCells('B2:G2');
  wsVas.getCell('B2').value = 'VASIJAS DE DISTRIBUCIÓN Y DIEZMO (10%)';
  wsVas.getCell('B2').font = { name: FONT_FAMILY, size: 14, bold: true, color: { argb: C.black } };
  wsVas.getCell('B2').alignment = { vertical: 'bottom', horizontal: 'left' };

  wsVas.mergeCells('B3:G3');
  wsVas.getCell('B3').value = 'Fórmulas vinculadas en vivo a la Utilidad Operativa del Dashboard Ejecutivo';
  wsVas.getCell('B3').font = { name: FONT_FAMILY, size: 9, color: { argb: C.textSec } };
  wsVas.getCell('B3').alignment = { vertical: 'top', horizontal: 'left' };

  wsVas.mergeCells('H2:I3');
  wsVas.getCell('H2').value = periodUpper;
  wsVas.getCell('H2').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.lavender } };
  wsVas.getCell('H2').font = { name: FONT_FAMILY, size: 11, bold: true, color: { argb: C.white } };
  wsVas.getCell('H2').alignment = { vertical: 'middle', horizontal: 'center' };

  for (let col = 2; col <= 9; col++) {
    wsVas.getCell(4, col).border = { bottom: { style: 'thin', color: { argb: C.hairline } } };
  }

  // Barra resumen limpia (Fila 6)
  fillRange(wsVas, 6, 2, 6, 9, C.surface);
  applyBoxBorder(wsVas, 6, 2, 6, 9, C.hairline);

  wsVas.mergeCells('B6:C6');
  wsVas.getCell('B6').value = 'BASE OPERATIVA DEL MES:';
  wsVas.getCell('B6').font = { name: FONT_FAMILY, size: 9, bold: true, color: { argb: C.textSec } };
  wsVas.getCell('B6').alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  wsVas.mergeCells('D6:E6');
  wsVas.getCell('D6').value = {
    formula: `MAX(0,'Dashboard Ejecutivo'!E32)`,
    result: Math.max(0, input.rawNetIncome),
  };
  wsVas.getCell('D6').numFmt = COP_FORMAT;
  wsVas.getCell('D6').font = { name: FONT_FAMILY, size: 12, bold: true, color: { argb: C.electric } };
  wsVas.getCell('D6').alignment = { vertical: 'middle', horizontal: 'left' };

  wsVas.mergeCells('F6:G6');
  wsVas.getCell('F6').value = 'TOTAL APARTADO (DIEZMO + VASIJAS):';
  wsVas.getCell('F6').font = { name: FONT_FAMILY, size: 9, bold: true, color: { argb: C.textSec } };
  wsVas.getCell('F6').alignment = { vertical: 'middle', horizontal: 'right' };

  wsVas.mergeCells('H6:I6');
  wsVas.getCell('H6').value = { formula: `E${vasijaSubtotalRow}`, result: input.totalVasijasAllocatedCOP };
  wsVas.getCell('H6').numFmt = COP_FORMAT;
  wsVas.getCell('H6').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.lavenderSoft } };
  wsVas.getCell('H6').font = { name: FONT_FAMILY, size: 12, bold: true, color: { argb: C.black } };
  wsVas.getCell('H6').alignment = { vertical: 'middle', horizontal: 'center' };

  // Cabecera tabla (Fila 8)
  fillRange(wsVas, 8, 2, 8, 9, C.black);
  const vasHeaders: Array<[number, string, ExcelJS.Alignment['horizontal']]> = [
    [2, '', 'center'],
    [3, 'VASIJA', 'left'],
    [4, '% ASIGNADO', 'center'],
    [5, 'ASIGNACIÓN MENSUAL', 'right'],
    [6, 'ACUMULADO 12M', 'right'],
    [7, 'META / AHORRO', 'center'],
    [8, 'ESTADO', 'center'],
    [9, 'PROPÓSITO / NOTAS', 'left'],
  ];
  for (const [col, label, align] of vasHeaders) {
    const cell = wsVas.getCell(8, col);
    cell.value = label;
    cell.font = { name: FONT_FAMILY, size: 9, bold: true, color: { argb: C.white } };
    cell.alignment = { vertical: 'middle', horizontal: align };
  }

  const allVasijaRows = [
    {
      name: 'Diezmo (Automático 10%)',
      pctDecimal: TITHE_PERCENT / 100,
      monthAmount: input.titheAmount,
      total12M: input.tithe12MTotal,
      color: PALETTE.lavender,
      goalText: 'Separación fija mensual',
      status: input.isTithePaid ? 'Entregado' : 'Pendiente',
      statusBg: input.isTithePaid ? C.lime : C.lavenderSoft,
      notes: '10% fijo sobre utilidad operativa',
    },
    ...input.vasijas.map((v) => ({
      name: v.name,
      pctDecimal: v.percentage / 100,
      monthAmount: v.monthAmount,
      total12M: v.total12M,
      color: v.color,
      goalText: v.hasGoal
        ? `${formatCOP(v.savedTotal)} / ${formatCOP(v.goalAmount)} (${v.goalProgressPct}%)`
        : 'Sin meta fija',
      status: v.goalCompleted ? 'Meta lograda' : 'Activa',
      statusBg: v.goalCompleted ? C.lime : C.electricSoft,
      notes: v.description || 'Vasija personalizada',
    })),
  ];

  allVasijaRows.forEach((v, idx) => {
    const r = vasijaStartRow + idx;
    wsVas.getRow(r).height = 28;
    const rowBg = idx % 2 === 0 ? C.white : C.surface;
    fillRange(wsVas, r, 3, r, 9, rowBg);

    const cSwatch = wsVas.getCell(r, 2);
    cSwatch.value = '●';
    cSwatch.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: hexToArgb(v.color) } };
    cSwatch.font = { name: FONT_FAMILY, size: 10, color: { argb: isLightHex(v.color) ? C.black : C.white } };
    cSwatch.alignment = { vertical: 'middle', horizontal: 'center' };

    wsVas.getCell(r, 3).value = v.name;
    wsVas.getCell(r, 3).font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: C.black } };
    wsVas.getCell(r, 3).alignment = { vertical: 'middle', horizontal: 'left' };

    wsVas.getCell(r, 4).value = v.pctDecimal;
    wsVas.getCell(r, 4).numFmt = PCT_FORMAT;
    wsVas.getCell(r, 4).font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: C.black } };
    wsVas.getCell(r, 4).alignment = { vertical: 'middle', horizontal: 'center' };

    wsVas.getCell(r, 5).value = { formula: `ROUND($D$6*D${r},0)`, result: v.monthAmount };
    wsVas.getCell(r, 5).numFmt = COP_FORMAT;
    wsVas.getCell(r, 5).font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: C.black } };
    wsVas.getCell(r, 5).alignment = { vertical: 'middle', horizontal: 'right' };

    wsVas.getCell(r, 6).value = v.total12M;
    wsVas.getCell(r, 6).numFmt = COP_FORMAT;
    wsVas.getCell(r, 6).font = { name: FONT_FAMILY, size: 9.5, color: { argb: C.textSec } };
    wsVas.getCell(r, 6).alignment = { vertical: 'middle', horizontal: 'right' };

    wsVas.getCell(r, 7).value = v.goalText;
    wsVas.getCell(r, 7).font = { name: FONT_FAMILY, size: 9, color: { argb: C.textSec } };
    wsVas.getCell(r, 7).alignment = { vertical: 'middle', horizontal: 'center' };

    wsVas.getCell(r, 8).value = v.status;
    wsVas.getCell(r, 8).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: v.statusBg } };
    wsVas.getCell(r, 8).font = { name: FONT_FAMILY, size: 9, bold: true, color: { argb: C.black } };
    wsVas.getCell(r, 8).alignment = { vertical: 'middle', horizontal: 'center' };

    wsVas.getCell(r, 9).value = v.notes;
    wsVas.getCell(r, 9).font = { name: FONT_FAMILY, size: 9, color: { argb: C.textSec } };
    wsVas.getCell(r, 9).alignment = { vertical: 'middle', horizontal: 'left' };

    for (let col = 2; col <= 9; col++) {
      wsVas.getCell(r, col).border = { bottom: { style: 'thin', color: { argb: C.hairline } } };
    }
  });

  // Subtotal Diezmo + Vasijas
  wsVas.getRow(vasijaSubtotalRow).height = 28;
  fillRange(wsVas, vasijaSubtotalRow, 2, vasijaSubtotalRow, 9, C.lavenderSoft);
  wsVas.getCell(vasijaSubtotalRow, 3).value = 'Subtotal apartado (Diezmo + Vasijas)';
  wsVas.getCell(vasijaSubtotalRow, 3).font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: C.black } };
  wsVas.getCell(vasijaSubtotalRow, 4).value = {
    formula: `SUM(D${vasijaStartRow}:D${vasijaLastRow})`,
    result: input.totalAllocatedPct / 100,
  };
  wsVas.getCell(vasijaSubtotalRow, 4).numFmt = PCT_FORMAT;
  wsVas.getCell(vasijaSubtotalRow, 4).font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: C.black } };
  wsVas.getCell(vasijaSubtotalRow, 4).alignment = { vertical: 'middle', horizontal: 'center' };

  wsVas.getCell(vasijaSubtotalRow, 5).value = {
    formula: `SUM(E${vasijaStartRow}:E${vasijaLastRow})`,
    result: input.totalVasijasAllocatedCOP,
  };
  wsVas.getCell(vasijaSubtotalRow, 5).numFmt = COP_FORMAT;
  wsVas.getCell(vasijaSubtotalRow, 5).font = { name: FONT_FAMILY, size: 10.5, bold: true, color: { argb: C.black } };
  wsVas.getCell(vasijaSubtotalRow, 5).alignment = { vertical: 'middle', horizontal: 'right' };

  wsVas.getCell(vasijaSubtotalRow, 6).value = {
    formula: `SUM(F${vasijaStartRow}:F${vasijaLastRow})`,
    result: input.tithe12MTotal + input.vasijas.reduce((s, v) => s + v.total12M, 0),
  };
  wsVas.getCell(vasijaSubtotalRow, 6).numFmt = COP_FORMAT;
  wsVas.getCell(vasijaSubtotalRow, 6).font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: C.black } };
  wsVas.getCell(vasijaSubtotalRow, 6).alignment = { vertical: 'middle', horizontal: 'right' };

  // Valor neto libre en Verde Lima
  wsVas.getRow(vasijaFreeRow).height = 29;
  fillRange(wsVas, vasijaFreeRow, 2, vasijaFreeRow, 9, C.lime);
  wsVas.getCell(vasijaFreeRow, 3).value = 'Valor neto libre (sin asignar)';
  wsVas.getCell(vasijaFreeRow, 3).font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: C.black } };
  wsVas.getCell(vasijaFreeRow, 4).value = {
    formula: `MAX(0,1-D${vasijaSubtotalRow})`,
    result: input.unallocatedPct / 100,
  };
  wsVas.getCell(vasijaFreeRow, 4).numFmt = PCT_FORMAT;
  wsVas.getCell(vasijaFreeRow, 4).font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: C.black } };
  wsVas.getCell(vasijaFreeRow, 4).alignment = { vertical: 'middle', horizontal: 'center' };

  wsVas.getCell(vasijaFreeRow, 5).value = {
    formula: `MAX(0,$D$6-E${vasijaSubtotalRow})`,
    result: input.unallocatedAmount,
  };
  wsVas.getCell(vasijaFreeRow, 5).numFmt = COP_FORMAT;
  wsVas.getCell(vasijaFreeRow, 5).font = { name: FONT_FAMILY, size: 10.5, bold: true, color: { argb: C.black } };
  wsVas.getCell(vasijaFreeRow, 5).alignment = { vertical: 'middle', horizontal: 'right' };

  wsVas.getCell(vasijaFreeRow, 8).value = 'Disponible';
  wsVas.getCell(vasijaFreeRow, 8).font = { name: FONT_FAMILY, size: 9, bold: true, color: { argb: C.black } };
  wsVas.getCell(vasijaFreeRow, 8).alignment = { vertical: 'middle', horizontal: 'center' };
  wsVas.getCell(vasijaFreeRow, 9).value = 'Libre tras gastos, diezmo y vasijas';
  wsVas.getCell(vasijaFreeRow, 9).font = { name: FONT_FAMILY, size: 9, color: { argb: C.black } };

  // Total 100% en Negro
  wsVas.getRow(vasijaTotalRow).height = 30;
  fillRange(wsVas, vasijaTotalRow, 2, vasijaTotalRow, 9, C.black);
  wsVas.getCell(vasijaTotalRow, 3).value = 'TOTAL BASE OPERATIVA (100%)';
  wsVas.getCell(vasijaTotalRow, 3).font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: C.white } };
  wsVas.getCell(vasijaTotalRow, 4).value = { formula: `D${vasijaSubtotalRow}+D${vasijaFreeRow}`, result: 1 };
  wsVas.getCell(vasijaTotalRow, 4).numFmt = PCT_FORMAT;
  wsVas.getCell(vasijaTotalRow, 4).font = { name: FONT_FAMILY, size: 10.5, bold: true, color: { argb: C.lime } };
  wsVas.getCell(vasijaTotalRow, 4).alignment = { vertical: 'middle', horizontal: 'center' };
  wsVas.getCell(vasijaTotalRow, 5).value = {
    formula: `E${vasijaSubtotalRow}+E${vasijaFreeRow}`,
    result: Math.max(0, input.rawNetIncome),
  };
  wsVas.getCell(vasijaTotalRow, 5).numFmt = COP_FORMAT;
  wsVas.getCell(vasijaTotalRow, 5).font = { name: FONT_FAMILY, size: 11, bold: true, color: { argb: C.white } };
  wsVas.getCell(vasijaTotalRow, 5).alignment = { vertical: 'middle', horizontal: 'right' };

  applyBoxBorder(wsVas, 8, 2, vasijaTotalRow, 9, C.hairline);

  // ==========================================================================
  // HOJA 3: LIBRO DE GASTOS (100% FONDO BLANCO)
  // ==========================================================================
  const wsExp = wb.addWorksheet('Libro de Gastos', {
    properties: { tabColor: { argb: C.electric }, defaultRowHeight: 24 },
    views: [{ showGridLines: false }],
    pageSetup: { orientation: 'landscape', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 1 },
  });

  wsExp.columns = [
    { key: 'A', width: 3 },
    { key: 'B', width: 6 },
    { key: 'C', width: 15 },
    { key: 'D', width: 28 },
    { key: 'E', width: 24 },
    { key: 'F', width: 24 },
    { key: 'G', width: 20 },
    { key: 'H', width: 15 },
    { key: 'I', width: 32 },
    { key: 'J', width: 3 },
  ];

  const expSummaryStart = expTotalRow + 3;
  const catSummaryRows = EXPENSE_CATEGORIES.length;
  const payerNames = Array.from(
    new Set([
      ...input.profiles.map((p) => p.name),
      ...input.expenses.map((e) => e.payerName).filter(Boolean),
    ])
  );
  const payerHeaderRow = expSummaryStart + catSummaryRows + 3;
  const sheetExpLastRow = Math.max(expSummaryStart + 15, payerHeaderRow + payerNames.length + 2);

  fillRange(wsExp, 1, 1, sheetExpLastRow, 10, C.white);

  wsExp.getRow(1).height = 10;
  wsExp.getRow(2).height = 24;
  wsExp.getRow(3).height = 20;
  wsExp.getRow(4).height = 8;
  wsExp.getRow(5).height = 12;
  wsExp.getRow(6).height = 28;
  wsExp.getRow(7).height = 10;
  wsExp.getRow(8).height = 28;

  // Masthead limpio sobre blanco
  wsExp.mergeCells('B2:G2');
  wsExp.getCell('B2').value = 'LIBRO CONTABLE DE GASTOS OPERATIVOS';
  wsExp.getCell('B2').font = { name: FONT_FAMILY, size: 14, bold: true, color: { argb: C.black } };
  wsExp.getCell('B2').alignment = { vertical: 'bottom', horizontal: 'left' };

  wsExp.mergeCells('B3:G3');
  wsExp.getCell('B3').value = 'Registro con categorías, responsables de pago y totales automáticos SUM / SUMIF';
  wsExp.getCell('B3').font = { name: FONT_FAMILY, size: 9, color: { argb: C.textSec } };
  wsExp.getCell('B3').alignment = { vertical: 'top', horizontal: 'left' };

  wsExp.mergeCells('H2:I3');
  wsExp.getCell('H2').value = periodUpper;
  wsExp.getCell('H2').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.electric } };
  wsExp.getCell('H2').font = { name: FONT_FAMILY, size: 11, bold: true, color: { argb: C.white } };
  wsExp.getCell('H2').alignment = { vertical: 'middle', horizontal: 'center' };

  for (let col = 2; col <= 9; col++) {
    wsExp.getCell(4, col).border = { bottom: { style: 'thin', color: { argb: C.hairline } } };
  }

  fillRange(wsExp, 6, 2, 6, 9, C.surface);
  applyBoxBorder(wsExp, 6, 2, 6, 9, C.hairline);
  wsExp.mergeCells('B6:D6');
  wsExp.getCell('B6').value = `MOVIMIENTOS EN ${periodUpper}: ${input.expenses.length}`;
  wsExp.getCell('B6').font = { name: FONT_FAMILY, size: 9.5, bold: true, color: { argb: C.textSec } };
  wsExp.getCell('B6').alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  wsExp.mergeCells('E6:F6');
  wsExp.getCell('E6').value = 'TOTAL EGRESOS DEL MES:';
  wsExp.getCell('E6').font = { name: FONT_FAMILY, size: 9.5, bold: true, color: { argb: C.textSec } };
  wsExp.getCell('E6').alignment = { vertical: 'middle', horizontal: 'right' };

  wsExp.mergeCells('G6:I6');
  const topExpTotal = wsExp.getCell('G6');
  topExpTotal.value = { formula: `G${expTotalRow}`, result: input.totalExpenses };
  topExpTotal.numFmt = COP_FORMAT;
  topExpTotal.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.black } };
  topExpTotal.font = { name: FONT_FAMILY, size: 12, bold: true, color: { argb: C.lime } };
  topExpTotal.alignment = { vertical: 'middle', horizontal: 'center' };

  // Cabecera tabla gastos (Fila 8)
  fillRange(wsExp, 8, 2, 8, 9, C.black);
  const expHeaders: Array<[number, string, ExcelJS.Alignment['horizontal']]> = [
    [2, '#', 'center'],
    [3, 'FECHA', 'center'],
    [4, 'CONCEPTO', 'left'],
    [5, 'CATEGORÍA', 'left'],
    [6, 'RESPONSABLE DE PAGO', 'left'],
    [7, 'VALOR (COP)', 'right'],
    [8, 'FRECUENCIA', 'center'],
    [9, 'NOTAS / SOPORTE', 'left'],
  ];
  for (const [col, label, align] of expHeaders) {
    const cell = wsExp.getCell(8, col);
    cell.value = label;
    cell.font = { name: FONT_FAMILY, size: 9, bold: true, color: { argb: C.white } };
    cell.alignment = { vertical: 'middle', horizontal: align };
  }

  if (input.expenses.length === 0) {
    wsExp.getRow(expStartRow).height = 28;
    fillRange(wsExp, expStartRow, 2, expStartRow, 9, C.white);
    wsExp.getCell(expStartRow, 2).value = '—';
    wsExp.getCell(expStartRow, 2).alignment = { vertical: 'middle', horizontal: 'center' };
    wsExp.getCell(expStartRow, 4).value = `Sin gastos operativos registrados en ${input.monthLabel}`;
    wsExp.getCell(expStartRow, 4).font = { name: FONT_FAMILY, size: 9.5, italic: true, color: { argb: C.textMuted } };
    wsExp.getCell(expStartRow, 7).value = 0;
    wsExp.getCell(expStartRow, 7).numFmt = COP_FORMAT;
    wsExp.getCell(expStartRow, 7).alignment = { vertical: 'middle', horizontal: 'right' };
  } else {
    input.expenses.forEach((exp, idx) => {
      const r = expStartRow + idx;
      wsExp.getRow(r).height = 27;
      const rowBg = idx % 2 === 0 ? C.white : C.surface;
      fillRange(wsExp, r, 2, r, 9, rowBg);

      wsExp.getCell(r, 2).value = idx + 1;
      wsExp.getCell(r, 2).font = { name: FONT_FAMILY, size: 9, color: { argb: C.textMuted } };
      wsExp.getCell(r, 2).alignment = { vertical: 'middle', horizontal: 'center' };

      wsExp.getCell(r, 3).value = exp.date;
      wsExp.getCell(r, 3).font = { name: FONT_FAMILY, size: 9.5, color: { argb: C.textSec } };
      wsExp.getCell(r, 3).alignment = { vertical: 'middle', horizontal: 'center' };

      wsExp.getCell(r, 4).value = exp.title;
      wsExp.getCell(r, 4).font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: C.black } };
      wsExp.getCell(r, 4).alignment = { vertical: 'middle', horizontal: 'left' };

      wsExp.getCell(r, 5).value = exp.categoryLabel;
      wsExp.getCell(r, 5).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: idx % 2 === 0 ? C.lavenderSoft : C.electricSoft },
      };
      wsExp.getCell(r, 5).font = { name: FONT_FAMILY, size: 9, bold: true, color: { argb: C.black } };
      wsExp.getCell(r, 5).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

      wsExp.getCell(r, 6).value = exp.payerName || 'Sin asignar';
      wsExp.getCell(r, 6).font = { name: FONT_FAMILY, size: 9.5, color: { argb: C.black } };
      wsExp.getCell(r, 6).alignment = { vertical: 'middle', horizontal: 'left' };

      wsExp.getCell(r, 7).value = exp.amount;
      wsExp.getCell(r, 7).numFmt = COP_FORMAT;
      wsExp.getCell(r, 7).font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: C.black } };
      wsExp.getCell(r, 7).alignment = { vertical: 'middle', horizontal: 'right' };

      wsExp.getCell(r, 8).value = exp.membershipCancelled
        ? 'Membresía cancelada'
        : exp.isRecurring
        ? 'Fijo mensual'
        : 'Puntual';
      wsExp.getCell(r, 8).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: {
          argb: exp.membershipCancelled ? 'FFFFE4E6' : exp.isRecurring ? C.electricSoft : rowBg,
        },
      };
      wsExp.getCell(r, 8).font = {
        name: FONT_FAMILY,
        size: 8.5,
        bold: Boolean(exp.isRecurring || exp.membershipCancelled),
        color: {
          argb: exp.membershipCancelled ? 'FFE11D48' : exp.isRecurring ? C.electric : C.textMuted,
        },
      };
      wsExp.getCell(r, 8).alignment = { vertical: 'middle', horizontal: 'center' };

      const subRange =
        exp.isSubscription && (exp.subscriptionStartDate || exp.subscriptionEndDate)
          ? `Suscripción: ${exp.subscriptionStartDate || '—'} → ${exp.subscriptionEndDate || '—'}`
          : '';
      wsExp.getCell(r, 9).value = [subRange, exp.notes || ''].filter(Boolean).join(' · ');
      wsExp.getCell(r, 9).font = { name: FONT_FAMILY, size: 9, color: { argb: C.textSec } };
      wsExp.getCell(r, 9).alignment = { vertical: 'middle', horizontal: 'left' };

      for (let col = 2; col <= 9; col++) {
        wsExp.getCell(r, col).border = { bottom: { style: 'thin', color: { argb: C.hairline } } };
      }
    });
  }

  wsExp.getRow(expTotalRow).height = 29;
  fillRange(wsExp, expTotalRow, 2, expTotalRow, 9, C.black);
  wsExp.mergeCells(`B${expTotalRow}:F${expTotalRow}`);
  wsExp.getCell(`B${expTotalRow}`).value = `TOTAL GASTOS OPERATIVOS · ${periodUpper}`;
  wsExp.getCell(`B${expTotalRow}`).font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: C.white } };
  wsExp.getCell(`B${expTotalRow}`).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  wsExp.getCell(expTotalRow, 7).value = {
    formula: `SUM(G${expStartRow}:G${expLastRow})`,
    result: input.totalExpenses,
  };
  wsExp.getCell(expTotalRow, 7).numFmt = COP_FORMAT;
  wsExp.getCell(expTotalRow, 7).font = { name: FONT_FAMILY, size: 11, bold: true, color: { argb: C.lime } };
  wsExp.getCell(expTotalRow, 7).alignment = { vertical: 'middle', horizontal: 'right' };

  wsExp.autoFilter = `B8:I${expLastRow}`;
  applyBoxBorder(wsExp, 8, 2, expTotalRow, 9, C.hairline);

  // Resúmenes SUMIF por Categoría y Responsable + Gráfica 3
  wsExp.getRow(expSummaryStart).height = 26;
  fillRange(wsExp, expSummaryStart, 2, expSummaryStart, 5, C.black);
  wsExp.mergeCells(`B${expSummaryStart}:C${expSummaryStart}`);
  wsExp.getCell(`B${expSummaryStart}`).value = 'RESUMEN POR CATEGORÍA';
  wsExp.getCell(`B${expSummaryStart}`).font = { name: FONT_FAMILY, size: 9, bold: true, color: { argb: C.white } };
  wsExp.getCell(`B${expSummaryStart}`).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  wsExp.getCell(expSummaryStart, 4).value = 'TOTAL (COP)';
  wsExp.getCell(expSummaryStart, 4).font = { name: FONT_FAMILY, size: 9, bold: true, color: { argb: C.white } };
  wsExp.getCell(expSummaryStart, 4).alignment = { vertical: 'middle', horizontal: 'right' };
  wsExp.getCell(expSummaryStart, 5).value = '%';
  wsExp.getCell(expSummaryStart, 5).font = { name: FONT_FAMILY, size: 9, bold: true, color: { argb: C.white } };
  wsExp.getCell(expSummaryStart, 5).alignment = { vertical: 'middle', horizontal: 'center' };

  EXPENSE_CATEGORIES.forEach((cat, idx) => {
    const r = expSummaryStart + 1 + idx;
    wsExp.getRow(r).height = 23;
    fillRange(wsExp, r, 2, r, 5, idx % 2 === 0 ? C.white : C.surface);
    wsExp.mergeCells(`B${r}:C${r}`);
    wsExp.getCell(`B${r}`).value = cat.label;
    wsExp.getCell(`B${r}`).font = { name: FONT_FAMILY, size: 9, color: { argb: C.black } };
    wsExp.getCell(`B${r}`).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

    const catSum = input.expenses.filter((e) => e.category === cat.id).reduce((s, e) => s + e.amount, 0);
    wsExp.getCell(r, 4).value = {
      formula: `SUMIF($E$${expStartRow}:$E$${expLastRow},B${r},$G$${expStartRow}:$G$${expLastRow})`,
      result: catSum,
    };
    wsExp.getCell(r, 4).numFmt = COP_FORMAT;
    wsExp.getCell(r, 4).font = { name: FONT_FAMILY, size: 9.5, bold: catSum > 0, color: { argb: C.black } };
    wsExp.getCell(r, 4).alignment = { vertical: 'middle', horizontal: 'right' };

    wsExp.getCell(r, 5).value = {
      formula: `IF($G$${expTotalRow}>0,D${r}/$G$${expTotalRow},0)`,
      result: input.totalExpenses > 0 ? catSum / input.totalExpenses : 0,
    };
    wsExp.getCell(r, 5).numFmt = PCT_FORMAT;
    wsExp.getCell(r, 5).font = { name: FONT_FAMILY, size: 9, color: { argb: C.textSec } };
    wsExp.getCell(r, 5).alignment = { vertical: 'middle', horizontal: 'center' };
  });
  applyBoxBorder(wsExp, expSummaryStart, 2, expSummaryStart + catSummaryRows, 5, C.hairline);

  wsExp.getRow(payerHeaderRow).height = 26;
  fillRange(wsExp, payerHeaderRow, 2, payerHeaderRow, 5, C.black);
  wsExp.mergeCells(`B${payerHeaderRow}:C${payerHeaderRow}`);
  wsExp.getCell(`B${payerHeaderRow}`).value = 'RESUMEN POR RESPONSABLE';
  wsExp.getCell(`B${payerHeaderRow}`).font = { name: FONT_FAMILY, size: 9, bold: true, color: { argb: C.white } };
  wsExp.getCell(`B${payerHeaderRow}`).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  wsExp.getCell(payerHeaderRow, 4).value = 'TOTAL (COP)';
  wsExp.getCell(payerHeaderRow, 4).font = { name: FONT_FAMILY, size: 9, bold: true, color: { argb: C.white } };
  wsExp.getCell(payerHeaderRow, 4).alignment = { vertical: 'middle', horizontal: 'right' };
  wsExp.getCell(payerHeaderRow, 5).value = '%';
  wsExp.getCell(payerHeaderRow, 5).font = { name: FONT_FAMILY, size: 9, bold: true, color: { argb: C.white } };
  wsExp.getCell(payerHeaderRow, 5).alignment = { vertical: 'middle', horizontal: 'center' };

  payerNames.forEach((name, idx) => {
    const r = payerHeaderRow + 1 + idx;
    wsExp.getRow(r).height = 24;
    fillRange(wsExp, r, 2, r, 5, idx % 2 === 0 ? C.white : C.surface);
    wsExp.mergeCells(`B${r}:C${r}`);
    wsExp.getCell(`B${r}`).value = name;
    wsExp.getCell(`B${r}`).font = { name: FONT_FAMILY, size: 9.5, bold: true, color: { argb: C.black } };
    wsExp.getCell(`B${r}`).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

    const pSum = input.expenses.filter((e) => e.payerName === name).reduce((s, e) => s + e.amount, 0);
    wsExp.getCell(r, 4).value = {
      formula: `SUMIF($F$${expStartRow}:$F$${expLastRow},B${r},$G$${expStartRow}:$G$${expLastRow})`,
      result: pSum,
    };
    wsExp.getCell(r, 4).numFmt = COP_FORMAT;
    wsExp.getCell(r, 4).font = { name: FONT_FAMILY, size: 9.5, bold: pSum > 0, color: { argb: C.black } };
    wsExp.getCell(r, 4).alignment = { vertical: 'middle', horizontal: 'right' };

    wsExp.getCell(r, 5).value = {
      formula: `IF($G$${expTotalRow}>0,D${r}/$G$${expTotalRow},0)`,
      result: input.totalExpenses > 0 ? pSum / input.totalExpenses : 0,
    };
    wsExp.getCell(r, 5).numFmt = PCT_FORMAT;
    wsExp.getCell(r, 5).font = { name: FONT_FAMILY, size: 9, color: { argb: C.textSec } };
    wsExp.getCell(r, 5).alignment = { vertical: 'middle', horizontal: 'center' };
  });
  applyBoxBorder(wsExp, payerHeaderRow, 2, payerHeaderRow + Math.max(1, payerNames.length), 5, C.hairline);

  if (expensesChart) {
    const expChartId = wb.addImage({ base64: expensesChart, extension: 'png' });
    wsExp.addImage(expChartId, {
      tl: { col: 5.2, row: expSummaryStart - 1 },
      ext: { width: 580, height: 247 },
      editAs: 'oneCell',
    });
  }

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

export async function downloadSoulmarFinanceExcel(input: FinanceExcelExportInput): Promise<void> {
  const buffer = await buildSoulmarFinanceWorkbookBuffer(input);
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Soulmar-Informe-Finanzas-${input.monthKey}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
