'use client';

import type ExcelJS from 'exceljs';
import type { FinanceExpense, FinanceExpenseCategory } from '@/types/soulmar';

const TITHE_PERCENT = 10;

const SOULMAR_PALETTE = {
  azulNiebla: '#8DA9C3',
  salvia: '#C9CAA4',
  ambar: '#FFC876',
  grafito: '#131314',
  perla: '#DFDEDE',
  azulElectrico: '#067EFC',
  lavanda: '#A78BF7',
  lima: '#C1FF38',
} as const;

const EXPENSE_CATEGORIES: Array<{ id: FinanceExpenseCategory; label: string; dot: string }> = [
  { id: 'operacion', label: 'Operación & Software', dot: SOULMAR_PALETTE.azulElectrico },
  { id: 'marketing', label: 'Marketing & Contenido', dot: SOULMAR_PALETTE.lavanda },
  { id: 'consultorio', label: 'Consultorio & Clínica', dot: SOULMAR_PALETTE.salvia },
  { id: 'impuestos', label: 'Impuestos & Legal', dot: SOULMAR_PALETTE.ambar },
  { id: 'formacion', label: 'Formación', dot: SOULMAR_PALETTE.azulNiebla },
  { id: 'otros', label: 'Otros', dot: SOULMAR_PALETTE.grafito },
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
  rawNetIncome: number; // Utilidad operativa (Ingresos - Gastos)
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

// ============================================================================
// UTILIDADES DE COLOR Y FORMATO PARA EXCELJS (ARGB)
// ============================================================================
const FONT_FAMILY = 'Poppins';
const COP_FORMAT = '"$"#,##0" COP"';
const PCT_FORMAT = '0.0%';

const C = {
  grafito: 'FF131314',
  grafitoSoft: 'FF1E1E24',
  blanco: 'FFFFFFFF',
  canvas: 'FFF4F5F7',
  perla: 'FFDFDEDE',
  perlaSoft: 'FFE8E8ED',
  azulNiebla: 'FF8DA9C3',
  azulNieblaSoft: 'FFEEF3F8',
  salvia: 'FFC9CAA4',
  salviaSoft: 'FFF4F5EC',
  ambar: 'FFFFC876',
  ambarSoft: 'FFFFF5E3',
  azulElectrico: 'FF067EFC',
  azulElectricoSoft: 'FFEBF4FF',
  lavanda: 'FFA78BF7',
  lavandaSoft: 'FFF3EEFF',
  lima: 'FFC1FF38',
  limaSoft: 'FFF3FFD6',
  textoSecundario: 'FF636366',
  textoMuted: 'FF8E8E93',
  emeraldText: 'FF15803D',
  roseText: 'FFBE123C',
  roseSoft: 'FFFFE4E6',
} as const;

function hexToArgb(hex: string, fallback = 'FF8DA9C3'): string {
  const clean = (hex || '').replace('#', '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `FF${clean.toUpperCase()}`;
  return fallback;
}

function tintHex(hex: string, mixWhite = 0.84): string {
  const clean = (hex || '').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return C.perlaSoft;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const mr = Math.round(r + (255 - r) * mixWhite);
  const mg = Math.round(g + (255 - g) * mixWhite);
  const mb = Math.round(b + (255 - b) * mixWhite);
  return `FF${[mr, mg, mb].map((n) => n.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

function formatCompactCOP(val: number): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    const m = abs / 1_000_000;
    return `${sign}$${m % 1 === 0 ? m.toFixed(0) : m.toFixed(1)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}$${Math.round(abs / 1_000)}k`;
  }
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

async function fetchPublicAssetBase64(path: string): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  try {
    const res = await fetch(path);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('No se pudo leer el logo'));
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

// ============================================================================
// MOTOR DE GRÁFICAS 2X/3X RETINA ESTILO APPLE × SOULMAR (CANVAS HTML5)
// Renderizado consistente al 100% en Google Sheets, Microsoft Excel y Numbers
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
  const spanDeg = endDeg - startDeg;
  if (spanDeg <= 0.15) return;

  const degToRad = (d: number) => ((d - 90) * Math.PI) / 180;
  const startRad = degToRad(startDeg);
  const endRad = degToRad(endDeg);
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

/** Gráfica 1: Anillo Comparativo de Distribución de Utilidad Operativa (1160x720) */
function renderDistributionDonutChart(input: FinanceExcelExportInput): string | null {
  if (typeof document === 'undefined') return null;
  const W = 1160;
  const H = 720;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Fondo tarjeta Apple blanca con borde perla sutil
  ctx.clearRect(0, 0, W, H);
  drawRoundedRect(ctx, 8, 8, W - 16, H - 16, 36);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#E5E5EA';
  ctx.stroke();

  // Encabezado
  ctx.fillStyle = '#131314';
  ctx.font = '700 28px -apple-system, BlinkMacSystemFont, "Poppins", "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Distribución de Utilidad Operativa', 48, 66);

  ctx.fillStyle = '#6E6E73';
  ctx.font = '500 18px -apple-system, BlinkMacSystemFont, "Poppins", "Segoe UI", sans-serif';
  ctx.fillText(
    `Base operativa: ${formatCOP(Math.max(0, input.rawNetIncome))}  ·  ${input.monthLabel}`,
    48,
    98
  );

  // Badge derecho: % apartado
  const badgeText = `${input.totalAllocatedPct}% en Vasijas`;
  ctx.font = '700 17px -apple-system, BlinkMacSystemFont, "Poppins", "Segoe UI", sans-serif';
  const badgeW = ctx.measureText(badgeText).width + 36;
  drawRoundedRect(ctx, W - 48 - badgeW, 38, badgeW, 40, 20);
  ctx.fillStyle = '#F3EEFF';
  ctx.fill();
  ctx.fillStyle = '#131314';
  ctx.textAlign = 'center';
  ctx.fillText(badgeText, W - 48 - badgeW / 2, 64);

  // Separador sutil
  ctx.beginPath();
  ctx.moveTo(48, 124);
  ctx.lineTo(W - 48, 124);
  ctx.strokeStyle = '#EFEFF4';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Segmentos
  const slices = [
    {
      name: 'Diezmo (Automático)',
      pct: TITHE_PERCENT,
      amount: input.titheAmount,
      color: SOULMAR_PALETTE.lavanda,
    },
    ...input.vasijas.map((v) => ({
      name: v.name,
      pct: v.percentage,
      amount: v.monthAmount,
      color: v.color,
    })),
  ];

  const cx = 290;
  const cy = 425;
  const outerR = 205;
  const innerR = 148;
  const totalSegments = slices.length + (input.unallocatedPct > 0 ? 1 : 0);
  const gapDeg = totalSegments > 1 ? 2.2 : 0;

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
    drawRoundedDonutSlice(ctx, cx, cy, innerR, outerR, start, end, 9, '#E4E4E8');
  }

  // Texto central del anillo
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8E8E93';
  ctx.font = '700 15px -apple-system, BlinkMacSystemFont, "Poppins", "Segoe UI", sans-serif';
  ctx.fillText('APARTADO EN VASIJAS', cx, cy - 36);

  ctx.fillStyle = '#131314';
  ctx.font = '800 66px -apple-system, BlinkMacSystemFont, "Poppins", "Segoe UI", sans-serif';
  ctx.fillText(`${input.totalAllocatedPct}%`, cx, cy + 28);

  ctx.fillStyle = '#6E6E73';
  ctx.font = '600 20px -apple-system, BlinkMacSystemFont, "Poppins", "Segoe UI", sans-serif';
  ctx.fillText(formatCOP(input.totalVasijasAllocatedCOP), cx, cy + 62);

  // Leyenda derecha perfectamente alineada
  const legendX = 560;
  const legendRight = W - 52;
  const maxRows = 7;
  const visibleSlices = slices.slice(0, maxRows);
  const rowHeight = 62;
  const totalItems = visibleSlices.length + (input.unallocatedPct > 0 ? 1 : 0);
  const startY = Math.max(166, cy - (totalItems * rowHeight) / 2 + 12);

  visibleSlices.forEach((s, idx) => {
    const ry = startY + idx * rowHeight;

    // Fondo sutil alterno
    drawRoundedRect(ctx, legendX - 16, ry - 26, legendRight - legendX + 28, 48, 16);
    ctx.fillStyle = idx % 2 === 0 ? '#F9F9FB' : '#FFFFFF';
    ctx.fill();

    // Punto de color
    ctx.beginPath();
    ctx.arc(legendX + 10, ry - 2, 10, 0, Math.PI * 2);
    ctx.fillStyle = s.color;
    ctx.fill();
    if (isLightHex(s.color)) {
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(19,19,20,0.16)';
      ctx.stroke();
    }

    // Nombre
    ctx.textAlign = 'left';
    ctx.fillStyle = '#131314';
    ctx.font = '600 20px -apple-system, BlinkMacSystemFont, "Poppins", "Segoe UI", sans-serif';
    ctx.fillText(truncateText(ctx, s.name, 250), legendX + 34, ry + 5);

    // Porcentaje
    ctx.textAlign = 'right';
    ctx.fillStyle = '#131314';
    ctx.font = '700 20px -apple-system, BlinkMacSystemFont, "Poppins", "Segoe UI", sans-serif';
    ctx.fillText(`${s.pct}%`, legendRight - 165, ry + 5);

    // Valor COP
    ctx.fillStyle = '#6E6E73';
    ctx.font = '600 19px -apple-system, BlinkMacSystemFont, "Poppins", "Segoe UI", sans-serif';
    ctx.fillText(formatCOP(s.amount), legendRight, ry + 5);
  });

  if (input.unallocatedPct > 0) {
    const fy = startY + visibleSlices.length * rowHeight + 8;

    drawRoundedRect(ctx, legendX - 16, fy - 28, legendRight - legendX + 28, 52, 16);
    ctx.fillStyle = '#F3FFD6';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(legendX + 10, fy - 2, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#C1FF38';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#131314';
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#131314';
    ctx.font = '700 20px -apple-system, BlinkMacSystemFont, "Poppins", "Segoe UI", sans-serif';
    ctx.fillText('Valor neto libre', legendX + 34, fy + 5);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#131314';
    ctx.font = '800 20px -apple-system, BlinkMacSystemFont, "Poppins", "Segoe UI", sans-serif';
    ctx.fillText(`${input.unallocatedPct}%`, legendRight - 165, fy + 5);

    ctx.fillStyle = '#15803D';
    ctx.font = '700 19px -apple-system, BlinkMacSystemFont, "Poppins", "Segoe UI", sans-serif';
    ctx.fillText(formatCOP(input.unallocatedAmount), legendRight, fy + 5);
  }

  return canvas.toDataURL('image/png');
}

/** Gráfica 2: Evolución Financiera Mensual (Barras Ingresos/Gastos + Curva Neto Real) (1320x720) */
function renderMonthlyTrendChart(input: FinanceExcelExportInput): string | null {
  if (typeof document === 'undefined') return null;
  const W = 1320;
  const H = 720;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Fondo tarjeta blanca Apple
  ctx.clearRect(0, 0, W, H);
  drawRoundedRect(ctx, 8, 8, W - 16, H - 16, 36);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#E5E5EA';
  ctx.stroke();

  // Encabezado
  ctx.fillStyle = '#131314';
  ctx.font = '700 28px -apple-system, BlinkMacSystemFont, "Poppins", "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Evolución Financiera Mensual', 48, 66);

  ctx.fillStyle = '#6E6E73';
  ctx.font = '500 18px -apple-system, BlinkMacSystemFont, "Poppins", "Segoe UI", sans-serif';
  ctx.fillText('Ingresos confirmados vs. Gastos operativos y Valor neto real', 48, 98);

  // Leyenda superior derecha
  const legendItems = [
    { label: 'Ingresos', color: SOULMAR_PALETTE.azulElectrico },
    { label: 'Gastos', color: SOULMAR_PALETTE.ambar },
    { label: 'Neto real', color: SOULMAR_PALETTE.lima, stroke: '#131314' },
  ];
  let lx = W - 48;
  ctx.font = '600 17px -apple-system, BlinkMacSystemFont, "Poppins", "Segoe UI", sans-serif';
  for (let i = legendItems.length - 1; i >= 0; i--) {
    const item = legendItems[i];
    const tw = ctx.measureText(item.label).width;
    lx -= tw;
    ctx.fillStyle = '#131314';
    ctx.textAlign = 'left';
    ctx.fillText(item.label, lx, 64);
    lx -= 20;
    ctx.beginPath();
    ctx.arc(lx + 6, 58, 7, 0, Math.PI * 2);
    ctx.fillStyle = item.color;
    ctx.fill();
    if (item.stroke) {
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = item.stroke;
      ctx.stroke();
    }
    lx -= 28;
  }

  // Separador
  ctx.beginPath();
  ctx.moveTo(48, 124);
  ctx.lineTo(W - 48, 124);
  ctx.strokeStyle = '#EFEFF4';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Tomar últimos 6 meses cronológicos (más reciente a la derecha)
  const rawSeries = [...input.monthlySeries].slice(0, 6).reverse();
  const series = rawSeries.length > 0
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
  const padRight = 56;
  const padTop = 174;
  const padBottom = 94;
  const plotW = W - padLeft - padRight;
  const plotH = H - padTop - padBottom;

  const maxVal = Math.max(
    120_000,
    ...series.map((p) => Math.max(p.revenue, p.expenses, Math.abs(p.netAvailable)))
  );
  // Redondeo limpio hacia arriba
  const stepUnit = maxVal >= 1_000_000 ? 250_000 : 60_000;
  const yMax = Math.ceil((maxVal * 1.15) / stepUnit) * stepUnit;
  const yOf = (v: number) => padTop + plotH - (Math.max(0, v) / yMax) * plotH;

  // Líneas guía horizontales
  const ticks = 4;
  ctx.font = '600 16px -apple-system, BlinkMacSystemFont, "Poppins", "Segoe UI", sans-serif';
  for (let i = 0; i <= ticks; i++) {
    const val = (yMax / ticks) * i;
    const y = yOf(val);
    ctx.beginPath();
    ctx.setLineDash(i === 0 ? [] : [6, 8]);
    ctx.moveTo(padLeft, y);
    ctx.lineTo(W - padRight, y);
    ctx.strokeStyle = i === 0 ? '#DFDEDE' : '#EFEFF4';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#8E8E93';
    ctx.textAlign = 'right';
    ctx.fillText(formatCompactCOP(val), padLeft - 16, y + 6);
  }

  const slotW = plotW / series.length;
  const barW = Math.min(44, slotW * 0.24);
  const gapBars = 10;

  // Gradiente vertical oficial Azul Eléctrico -> Lavanda para ingresos
  const revGrad = ctx.createLinearGradient(0, padTop, 0, padTop + plotH);
  revGrad.addColorStop(0, SOULMAR_PALETTE.azulElectrico);
  revGrad.addColorStop(1, SOULMAR_PALETTE.lavanda);

  const netPoints: Array<{ x: number; y: number; val: number; isActive: boolean }> = [];

  series.forEach((pt, idx) => {
    const cx = padLeft + slotW * idx + slotW / 2;
    const isActive = pt.monthKey === input.monthKey;

    // Resaltado sutil de la columna del mes seleccionado
    if (isActive) {
      drawRoundedRect(ctx, cx - slotW * 0.42, padTop - 16, slotW * 0.84, plotH + 56, 22);
      ctx.fillStyle = '#F5F7FA';
      ctx.fill();
    }

    // Barra Ingresos
    const revY = yOf(pt.revenue);
    const revH = Math.max(pt.revenue > 0 ? 12 : 0, padTop + plotH - revY);
    if (revH > 0) {
      drawRoundedRect(ctx, cx - barW - gapBars / 2, revY, barW, revH, 12);
      ctx.fillStyle = revGrad;
      ctx.fill();
    }

    // Barra Gastos
    const expY = yOf(pt.expenses);
    const expH = Math.max(pt.expenses > 0 ? 12 : 0, padTop + plotH - expY);
    if (expH > 0) {
      drawRoundedRect(ctx, cx + gapBars / 2, expY, barW, expH, 12);
      ctx.fillStyle = SOULMAR_PALETTE.ambar;
      ctx.fill();
    }

    // Etiqueta del mes en eje X
    ctx.textAlign = 'center';
    ctx.fillStyle = isActive ? '#131314' : '#8E8E93';
    ctx.font = isActive
      ? '700 18px -apple-system, BlinkMacSystemFont, "Poppins", "Segoe UI", sans-serif'
      : '600 17px -apple-system, BlinkMacSystemFont, "Poppins", "Segoe UI", sans-serif';
    ctx.fillText(pt.shortLabel, cx, padTop + plotH + 34);

    // Monto de ingresos debajo si es el mes activo o tiene valor
    if (pt.revenue > 0) {
      ctx.fillStyle = isActive ? '#067EFC' : '#6E6E73';
      ctx.font = '600 14px -apple-system, BlinkMacSystemFont, "Poppins", "Segoe UI", sans-serif';
      ctx.fillText(formatCompactCOP(pt.revenue), cx, revY - 10);
    }

    netPoints.push({
      x: cx,
      y: yOf(Math.max(0, pt.netAvailable)),
      val: pt.netAvailable,
      isActive,
    });
  });

  // Curva fluida de Valor Neto Real
  if (netPoints.length > 1) {
    ctx.beginPath();
    ctx.moveTo(netPoints[0].x, netPoints[0].y);
    for (let i = 0; i < netPoints.length - 1; i++) {
      const p0 = netPoints[i];
      const p1 = netPoints[i + 1];
      const midX = (p0.x + p1.x) / 2;
      ctx.bezierCurveTo(midX, p0.y, midX, p1.y, p1.x, p1.y);
    }
    ctx.strokeStyle = '#131314';
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  // Nodos de Valor Neto Real
  for (const np of netPoints) {
    ctx.beginPath();
    ctx.arc(np.x, np.y, np.isActive ? 10 : 7.5, 0, Math.PI * 2);
    ctx.fillStyle = SOULMAR_PALETTE.lima;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#131314';
    ctx.stroke();
  }

  return canvas.toDataURL('image/png');
}

/** Gráfica 3: Desglose de Gastos por Categoría y Responsable (1220x540) */
function renderExpensesBreakdownChart(input: FinanceExcelExportInput): string | null {
  if (typeof document === 'undefined') return null;
  const W = 1220;
  const H = 540;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, W, H);
  drawRoundedRect(ctx, 8, 8, W - 16, H - 16, 32);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#E5E5EA';
  ctx.stroke();

  ctx.fillStyle = '#131314';
  ctx.font = '700 26px -apple-system, BlinkMacSystemFont, "Poppins", "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Análisis de Egresos · ${input.monthLabel}`, 44, 60);

  ctx.fillStyle = '#6E6E73';
  ctx.font = '500 17px -apple-system, BlinkMacSystemFont, "Poppins", "Segoe UI", sans-serif';
  ctx.fillText(
    `Total egresos: ${formatCOP(input.totalExpenses)} (${input.expenses.length} ${
      input.expenses.length === 1 ? 'movimiento' : 'movimientos'
    })`,
    44,
    88
  );

  ctx.beginPath();
  ctx.moveTo(44, 112);
  ctx.lineTo(W - 44, 112);
  ctx.strokeStyle = '#EFEFF4';
  ctx.lineWidth = 2;
  ctx.stroke();

  if (input.totalExpenses <= 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#131314';
    ctx.font = '700 24px -apple-system, BlinkMacSystemFont, "Poppins", "Segoe UI", sans-serif';
    ctx.fillText(`Sin gastos operativos en ${input.monthLabel}`, W / 2, H / 2 + 10);
    ctx.fillStyle = '#6E6E73';
    ctx.font = '500 18px -apple-system, BlinkMacSystemFont, "Poppins", "Segoe UI", sans-serif';
    ctx.fillText(
      'El 100% de los ingresos confirmados ingresa como utilidad operativa.',
      W / 2,
      H / 2 + 46
    );
    return canvas.toDataURL('image/png');
  }

  // Izquierda: Por categoría
  const catMap = new Map<string, { label: string; color: string; amount: number }>();
  for (const exp of input.expenses) {
    const prev = catMap.get(exp.category);
    catMap.set(exp.category, {
      label: exp.categoryLabel,
      color: exp.categoryColor,
      amount: (prev?.amount || 0) + exp.amount,
    });
  }
  const catList = Array.from(catMap.values()).sort((a, b) => b.amount - a.amount).slice(0, 5);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#8E8E93';
  ctx.font = '700 15px -apple-system, BlinkMacSystemFont, "Poppins", "Segoe UI", sans-serif';
  ctx.fillText('POR CATEGORÍA CONTABLE', 44, 152);

  const leftBarMaxW = 515;
  catList.forEach((cat, idx) => {
    const y = 192 + idx * 66;
    const pct = Math.round((cat.amount / input.totalExpenses) * 100);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#131314';
    ctx.font = '600 18px -apple-system, BlinkMacSystemFont, "Poppins", "Segoe UI", sans-serif';
    ctx.fillText(truncateText(ctx, cat.label, 290), 44, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#131314';
    ctx.font = '700 18px -apple-system, BlinkMacSystemFont, "Poppins", "Segoe UI", sans-serif';
    ctx.fillText(`${formatCOP(cat.amount)}  (${pct}%)`, 44 + leftBarMaxW, y);

    // Track
    drawRoundedRect(ctx, 44, y + 12, leftBarMaxW, 14, 7);
    ctx.fillStyle = '#F0F0F4';
    ctx.fill();

    // Fill
    const fw = Math.max(16, (cat.amount / input.totalExpenses) * leftBarMaxW);
    drawRoundedRect(ctx, 44, y + 12, fw, 14, 7);
    ctx.fillStyle = cat.color;
    ctx.fill();
  });

  // Separador vertical central
  ctx.beginPath();
  ctx.moveTo(W / 2 + 6, 134);
  ctx.lineTo(W / 2 + 6, H - 44);
  ctx.strokeStyle = '#EFEFF4';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Derecha: Por responsable de pago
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
  const payerColors = [SOULMAR_PALETTE.azulNiebla, SOULMAR_PALETTE.lavanda, SOULMAR_PALETTE.salvia, SOULMAR_PALETTE.ambar];

  ctx.textAlign = 'left';
  ctx.fillStyle = '#8E8E93';
  ctx.font = '700 15px -apple-system, BlinkMacSystemFont, "Poppins", "Segoe UI", sans-serif';
  ctx.fillText('POR RESPONSABLE DE PAGO', rightX, 152);

  payerList.forEach((p, idx) => {
    const y = 192 + idx * 78;
    const pct = Math.round((p.amount / input.totalExpenses) * 100);
    const barColor = payerColors[idx % payerColors.length];

    ctx.textAlign = 'left';
    ctx.fillStyle = '#131314';
    ctx.font = '600 18px -apple-system, BlinkMacSystemFont, "Poppins", "Segoe UI", sans-serif';
    ctx.fillText(truncateText(ctx, p.name, 260), rightX, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#131314';
    ctx.font = '700 18px -apple-system, BlinkMacSystemFont, "Poppins", "Segoe UI", sans-serif';
    ctx.fillText(`${formatCOP(p.amount)}  (${pct}%)`, rightX + rightBarMaxW, y);

    drawRoundedRect(ctx, rightX, y + 14, rightBarMaxW, 16, 8);
    ctx.fillStyle = '#F0F0F4';
    ctx.fill();

    const fw = Math.max(16, (p.amount / input.totalExpenses) * rightBarMaxW);
    drawRoundedRect(ctx, rightX, y + 14, fw, 16, 8);
    ctx.fillStyle = barColor;
    ctx.fill();
  });

  return canvas.toDataURL('image/png');
}

// ============================================================================
// HELPERS DE ESTILADO EXCELJS (TARJETAS APPLE BENTO + BORDES + BANNER)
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
      ws.getCell(r, c).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb },
      };
    }
  }
}

function applyBoxBorder(
  ws: ExcelJS.Worksheet,
  r1: number,
  c1: number,
  r2: number,
  c2: number,
  color: string = C.perlaSoft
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
// GENERADOR PRINCIPAL DEL WORKBOOK .XLSX ("MODO DIOS")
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
  wb.lastModifiedBy = 'Suite Soulmar · Finanzas Inteligentes';
  wb.created = new Date();
  wb.modified = new Date();
  wb.calcProperties.fullCalcOnLoad = true;

  const logoBase64 =
    options?.logoBase64 !== undefined
      ? options.logoBase64
      : await fetchPublicAssetBase64('/assets/logo-blanco-crop.png');

  const donutChart =
    options?.donutChartBase64 !== undefined
      ? options.donutChartBase64
      : renderDistributionDonutChart(input);

  const trendChart =
    options?.trendChartBase64 !== undefined
      ? options.trendChartBase64
      : renderMonthlyTrendChart(input);

  const expensesChart =
    options?.expensesChartBase64 !== undefined
      ? options.expensesChartBase64
      : renderExpensesBreakdownChart(input);

  const emittedAt = formatBogotaTimestamp();
  const periodUpper = input.monthLabel.toUpperCase();

  // Pre-calcular índices de filas dinámicas para vincular fórmulas entre las 3 hojas
  const vasijaStartRow = 10;
  const vasijaCount = 1 + input.vasijas.length; // Diezmo + personalizadas
  const vasijaLastRow = vasijaStartRow + vasijaCount - 1;
  const vasijaSubtotalRow = vasijaLastRow + 1;
  const vasijaFreeRow = vasijaSubtotalRow + 1;
  const vasijaTotalRow = vasijaFreeRow + 1;

  const expStartRow = 9;
  const expRowCount = Math.max(1, input.expenses.length);
  const expLastRow = expStartRow + expRowCount - 1;
  const expTotalRow = expLastRow + 1;

  // ==========================================================================
  // HOJA 1: DASHBOARD EJECUTIVO
  // ==========================================================================
  const wsDash = wb.addWorksheet('Dashboard Ejecutivo', {
    properties: { tabColor: { argb: C.grafito }, defaultRowHeight: 20 },
    views: [{ showGridLines: false }],
    pageSetup: {
      orientation: 'landscape',
      paperSize: 9, // A4
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 1,
      margins: { left: 0.3, right: 0.3, top: 0.3, bottom: 0.3, header: 0.15, footer: 0.15 },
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

  // Lienzo Apple Perla suave (#F4F5F7) en todo el dashboard
  fillRange(wsDash, 1, 1, 39, 13, C.canvas);

  // Alturas de filas
  wsDash.getRow(1).height = 12;
  wsDash.getRow(2).height = 24;
  wsDash.getRow(3).height = 22;
  wsDash.getRow(4).height = 20;
  wsDash.getRow(5).height = 5;
  wsDash.getRow(6).height = 14;
  wsDash.getRow(7).height = 5;
  wsDash.getRow(8).height = 22;
  wsDash.getRow(9).height = 36;
  wsDash.getRow(10).height = 20;
  wsDash.getRow(11).height = 8;
  wsDash.getRow(12).height = 14;
  for (let r = 13; r <= 27; r++) wsDash.getRow(r).height = 21;
  wsDash.getRow(28).height = 14;
  wsDash.getRow(29).height = 28;
  wsDash.getRow(30).height = 24;
  wsDash.getRow(31).height = 25;
  wsDash.getRow(32).height = 25;
  wsDash.getRow(33).height = 27;
  wsDash.getRow(34).height = 25;
  wsDash.getRow(35).height = 30;
  wsDash.getRow(36).height = 12;
  wsDash.getRow(37).height = 18;
  wsDash.getRow(38).height = 10;

  // --- HERO BANNER EN GRAFITO #131314 (B2:L4) ---
  fillRange(wsDash, 2, 2, 4, 12, C.grafito);

  if (logoBase64) {
    const logoId = wb.addImage({ base64: logoBase64, extension: 'png' });
    wsDash.addImage(logoId, {
      tl: { col: 1.25, row: 1.45 },
      ext: { width: 178, height: 36 },
      editAs: 'oneCell',
    });
  } else {
    wsDash.mergeCells('B2:D4');
    const brandCell = wsDash.getCell('B2');
    brandCell.value = 'SOULMAR';
    brandCell.font = { name: FONT_FAMILY, size: 18, bold: true, color: { argb: C.blanco } };
    brandCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  }

  wsDash.mergeCells('E2:I3');
  const titleCell = wsDash.getCell('E2');
  titleCell.value = 'ESTADO FINANCIERO EJECUTIVO';
  titleCell.font = { name: FONT_FAMILY, size: 16, bold: true, color: { argb: C.blanco } };
  titleCell.alignment = { vertical: 'bottom', horizontal: 'left' };

  wsDash.mergeCells('E4:I4');
  const subCell = wsDash.getCell('E4');
  subCell.value = 'Suite Soulmar · Contabilidad Inteligente, Diezmo Automático y Vasijas';
  subCell.font = { name: FONT_FAMILY, size: 9.5, color: { argb: C.azulNiebla } };
  subCell.alignment = { vertical: 'top', horizontal: 'left' };

  // Badge del periodo en Lima #C1FF38 + Grafito #131314
  wsDash.mergeCells('J2:L3');
  const periodCell = wsDash.getCell('J2');
  periodCell.value = periodUpper;
  periodCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.lima } };
  periodCell.font = { name: FONT_FAMILY, size: 12, bold: true, color: { argb: C.grafito } };
  periodCell.alignment = { vertical: 'middle', horizontal: 'center' };

  wsDash.mergeCells('J4:L4');
  const dateCell = wsDash.getCell('J4');
  dateCell.value = `Emitido: ${emittedAt}`;
  dateCell.font = { name: FONT_FAMILY, size: 8.5, color: { argb: C.textoMuted } };
  dateCell.alignment = { vertical: 'middle', horizontal: 'center' };

  // Franja tricolor oficial Soulmar debajo del banner (Fila 5)
  fillRange(wsDash, 5, 2, 5, 5, C.azulElectrico);
  fillRange(wsDash, 5, 6, 5, 9, C.lavanda);
  fillRange(wsDash, 5, 10, 5, 12, C.lima);

  // --- 4 TARJETAS KPI APPLE BENTO (Filas 7-11) ---
  const kpiCards: Array<{
    c1: number;
    c2: number;
    accent: string;
    label: string;
    formula: string;
    result: number;
    detail: string;
    valueColor?: string;
    bgColor?: string;
  }> = [
    {
      c1: 2,
      c2: 3,
      accent: C.azulElectrico,
      label: '●  INGRESOS CONFIRMADOS',
      formula: 'E31',
      result: input.grossIncome,
      detail: `${input.sessionsCount} ${
        input.sessionsCount === 1 ? 'sesión' : 'sesiones'
      } · ${formatCOP(input.sessionPrice)} c/u`,
    },
    {
      c1: 5,
      c2: 6,
      accent: C.ambar,
      label: '●  GASTOS OPERATIVOS',
      formula: 'E32',
      result: input.totalExpenses,
      detail: `${input.expenses.length} ${
        input.expenses.length === 1 ? 'movimiento' : 'movimientos'
      } · ${input.expenseRatioPct}% de ingresos`,
    },
    {
      c1: 8,
      c2: 9,
      accent: C.lavanda,
      label: '●  DIEZMO Y VASIJAS',
      formula: 'E34',
      result: input.totalVasijasAllocatedCOP,
      detail: `${input.totalAllocatedPct}% apartado · Diezmo ${formatCOP(input.titheAmount)}`,
    },
    {
      c1: 11,
      c2: 12,
      accent: C.lima,
      label: '●  VALOR NETO REAL',
      formula: 'E35',
      result: input.finalNetAvailable,
      detail: `${input.finalNetMarginPct}% neto libre · Tras gastos y vasijas`,
      valueColor: input.finalNetAvailable < 0 ? C.roseText : C.emeraldText,
      bgColor: C.blanco,
    },
  ];

  for (const card of kpiCards) {
    fillRange(wsDash, 8, card.c1, 11, card.c2, card.bgColor || C.blanco);
    fillRange(wsDash, 7, card.c1, 7, card.c2, card.accent);
    applyBoxBorder(wsDash, 7, card.c1, 11, card.c2, C.perlaSoft);

    wsDash.mergeCells(8, card.c1, 8, card.c2);
    const lbl = wsDash.getCell(8, card.c1);
    lbl.value = card.label;
    lbl.font = { name: FONT_FAMILY, size: 8.5, bold: true, color: { argb: C.textoSecundario } };
    lbl.alignment = { vertical: 'bottom', horizontal: 'left', indent: 1 };

    wsDash.mergeCells(9, card.c1, 9, card.c2);
    const val = wsDash.getCell(9, card.c1);
    val.value = { formula: card.formula, result: card.result };
    val.numFmt = COP_FORMAT;
    val.font = {
      name: FONT_FAMILY,
      size: 18,
      bold: true,
      color: { argb: card.valueColor || C.grafito },
    };
    val.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

    wsDash.mergeCells(10, card.c1, 10, card.c2);
    const det = wsDash.getCell(10, card.c1);
    det.value = card.detail;
    det.font = { name: FONT_FAMILY, size: 8.5, color: { argb: C.textoMuted } };
    det.alignment = { vertical: 'top', horizontal: 'left', indent: 1 };
  }

  // --- ZONA DE GRÁFICAS 2X RETINA (Filas 13-27, proporción exacta 1:1 sin deformación) ---
  if (donutChart) {
    const donutId = wb.addImage({ base64: donutChart, extension: 'png' });
    wsDash.addImage(donutId, {
      tl: { col: 1.0, row: 12.15 },
      ext: { width: 516, height: 320 },
      editAs: 'oneCell',
    });
  }

  if (trendChart) {
    const trendId = wb.addImage({ base64: trendChart, extension: 'png' });
    wsDash.addImage(trendId, {
      tl: { col: 7.0, row: 12.15 },
      ext: { width: 586, height: 320 },
      editAs: 'oneCell',
    });
  }

  // --- ESTADO DE RESULTADOS Y CONCILIACIÓN P&G (Filas 29-35) ---
  wsDash.mergeCells('B29:L29');
  const pgBanner = wsDash.getCell('B29');
  pgBanner.value = `ESTADO DE RESULTADOS Y CONCILIACIÓN CONTABLE  ·  ${periodUpper}`;
  pgBanner.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.grafito } };
  pgBanner.font = { name: FONT_FAMILY, size: 10.5, bold: true, color: { argb: C.blanco } };
  pgBanner.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  // Encabezados de tabla P&G (Fila 30)
  fillRange(wsDash, 30, 2, 30, 12, C.azulNieblaSoft);
  wsDash.mergeCells('B30:D30');
  wsDash.mergeCells('E30:F30');
  wsDash.mergeCells('H30:L30');

  const pgHeaders: Array<[string, string, ExcelJS.Alignment['horizontal']]> = [
    ['B30', 'CONCEPTO CONTABLE', 'left'],
    ['E30', 'VALOR (COP)', 'right'],
    ['G30', '% INGR.', 'center'],
    ['H30', 'DETALLE / CONCILIACIÓN EN VIVO', 'left'],
  ];
  for (const [ref, text, align] of pgHeaders) {
    const cell = wsDash.getCell(ref);
    cell.value = text;
    cell.font = { name: FONT_FAMILY, size: 9, bold: true, color: { argb: C.grafito } };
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
    valueColor?: string;
  }> = [
    {
      row: 31,
      concept: '(+) Ingresos brutos confirmados',
      value: input.grossIncome,
      pctFormula: 'IF(E31>0,1,0)',
      pctResult: input.grossIncome > 0 ? 1 : 0,
      detail: `${input.sessionsCount} sesiones de Terapia Online confirmadas en Analytics x ${formatCOP(
        input.sessionPrice
      )}`,
      bg: C.blanco,
    },
    {
      row: 32,
      concept: '(-) Gastos operativos del mes',
      value: { formula: `'Libro de Gastos'!G${expTotalRow}`, result: input.totalExpenses },
      pctFormula: 'IF(E31>0,E32/E31,0)',
      pctResult: input.grossIncome > 0 ? input.totalExpenses / input.grossIncome : 0,
      detail: `${input.expenses.length} movimientos registrados en la hoja Libro de Gastos`,
      bg: C.blanco,
    },
    {
      row: 33,
      concept: '(=) Utilidad operativa (Base de cálculo)',
      value: { formula: 'E31-E32', result: input.rawNetIncome },
      pctFormula: 'IF(E31>0,E33/E31,0)',
      pctResult: input.grossIncome > 0 ? input.rawNetIncome / input.grossIncome : 0,
      detail: 'Ingresos - Gastos · Base exacta para Diezmo (10%) y Vasijas',
      bg: C.azulNieblaSoft,
      bold: true,
    },
    {
      row: 34,
      concept: '(-) Total apartado en Diezmo y Vasijas',
      value: {
        formula: `'Vasijas y Diezmo'!E${vasijaSubtotalRow}`,
        result: input.totalVasijasAllocatedCOP,
      },
      pctFormula: 'IF(E31>0,E34/E31,0)',
      pctResult: input.grossIncome > 0 ? input.totalVasijasAllocatedCOP / input.grossIncome : 0,
      detail: `${input.totalAllocatedPct}% de la utilidad operativa (Diezmo 10% + ${input.vasijas.length} vasijas activas)`,
      bg: C.blanco,
    },
    {
      row: 35,
      concept: '(=) VALOR NETO REAL DISPONIBLE',
      value: { formula: 'E33-E34', result: input.finalNetAvailable },
      pctFormula: 'IF(E31>0,E35/E31,0)',
      pctResult: input.grossIncome > 0 ? input.finalNetAvailable / input.grossIncome : 0,
      detail: 'Saldo neto libre final tras cubrir gastos operativos, diezmo y vasijas',
      bg: input.finalNetAvailable < 0 ? C.ambar : C.lima,
      bold: true,
      valueColor: C.grafito,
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
      size: r.row === 35 ? 10.5 : 9.5,
      bold: Boolean(r.bold),
      color: { argb: C.grafito },
    };
    cConcept.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

    const cVal = wsDash.getCell(`E${r.row}`);
    cVal.value = r.value;
    cVal.numFmt = COP_FORMAT;
    cVal.font = {
      name: FONT_FAMILY,
      size: r.row === 35 ? 11.5 : 10,
      bold: Boolean(r.bold) || r.row === 31,
      color: { argb: r.valueColor || C.grafito },
    };
    cVal.alignment = { vertical: 'middle', horizontal: 'right' };

    const cPct = wsDash.getCell(`G${r.row}`);
    cPct.value = { formula: r.pctFormula, result: r.pctResult };
    cPct.numFmt = PCT_FORMAT;
    cPct.font = {
      name: FONT_FAMILY,
      size: 9.5,
      bold: Boolean(r.bold),
      color: { argb: r.row === 35 ? C.grafito : C.textoSecundario },
    };
    cPct.alignment = { vertical: 'middle', horizontal: 'center' };

    const cDet = wsDash.getCell(`H${r.row}`);
    cDet.value = r.detail;
    cDet.font = {
      name: FONT_FAMILY,
      size: 9,
      color: { argb: r.row === 35 ? C.grafito : C.textoSecundario },
    };
    cDet.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

    for (let col = 2; col <= 12; col++) {
      wsDash.getCell(r.row, col).border = {
        bottom: { style: 'thin', color: { argb: C.perlaSoft } },
      };
    }
  }
  applyBoxBorder(wsDash, 29, 2, 35, 12, C.perla);

  // Pie de página corporativo
  wsDash.mergeCells('B37:L37');
  const foot = wsDash.getCell('B37');
  foot.value = `SOULMAR · Reporte financiero confidencial generado automáticamente desde Suite Soulmar (${emittedAt}) · Todas las fórmulas son dinámicas en Excel y Google Sheets.`;
  foot.font = { name: FONT_FAMILY, size: 8.5, italic: true, color: { argb: C.textoMuted } };
  foot.alignment = { vertical: 'middle', horizontal: 'center' };

  // ==========================================================================
  // HOJA 2: VASIJAS Y DIEZMO
  // ==========================================================================
  const wsVas = wb.addWorksheet('Vasijas y Diezmo', {
    properties: { tabColor: { argb: C.lavanda }, defaultRowHeight: 22 },
    views: [{ showGridLines: false }],
    pageSetup: {
      orientation: 'landscape',
      paperSize: 9,
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 1,
    },
  });

  wsVas.columns = [
    { key: 'A', width: 3 },
    { key: 'B', width: 4.5 }, // Swatch color
    { key: 'C', width: 28 },  // Vasija
    { key: 'D', width: 14 },  // % Asignado
    { key: 'E', width: 22 },  // Asignación Mensual
    { key: 'F', width: 22 },  // Acumulado 12M
    { key: 'G', width: 28 },  // Meta / Ahorro Real
    { key: 'H', width: 16 },  // Estado
    { key: 'I', width: 34 },  // Propósito / Notas
    { key: 'J', width: 3 },
  ];

  fillRange(wsVas, 1, 1, vasijaTotalRow + 4, 10, C.canvas);

  wsVas.getRow(1).height = 12;
  wsVas.getRow(2).height = 24;
  wsVas.getRow(3).height = 20;
  wsVas.getRow(4).height = 5;
  wsVas.getRow(5).height = 12;
  wsVas.getRow(6).height = 26;
  wsVas.getRow(7).height = 12;
  wsVas.getRow(8).height = 26;
  wsVas.getRow(9).height = 4;

  // Banner superior
  fillRange(wsVas, 2, 2, 3, 9, C.grafito);
  wsVas.mergeCells('B2:G2');
  const vTitle = wsVas.getCell('B2');
  vTitle.value = 'VASIJAS DE DISTRIBUCIÓN Y DIEZMO AUTOMÁTICO (10%)';
  vTitle.font = { name: FONT_FAMILY, size: 14, bold: true, color: { argb: C.blanco } };
  vTitle.alignment = { vertical: 'bottom', horizontal: 'left', indent: 1 };

  wsVas.mergeCells('B3:G3');
  const vSub = wsVas.getCell('B3');
  vSub.value = 'Fórmulas vinculadas automáticamente a la Utilidad Operativa del Dashboard Ejecutivo';
  vSub.font = { name: FONT_FAMILY, size: 9, color: { argb: C.azulNiebla } };
  vSub.alignment = { vertical: 'top', horizontal: 'left', indent: 1 };

  wsVas.mergeCells('H2:I3');
  const vPeriod = wsVas.getCell('H2');
  vPeriod.value = periodUpper;
  vPeriod.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.lavanda } };
  vPeriod.font = { name: FONT_FAMILY, size: 11, bold: true, color: { argb: C.blanco } };
  vPeriod.alignment = { vertical: 'middle', horizontal: 'center' };

  fillRange(wsVas, 4, 2, 4, 5, C.lavanda);
  fillRange(wsVas, 4, 6, 4, 9, C.azulElectrico);

  // Barra de resumen rápido (Fila 6)
  fillRange(wsVas, 6, 2, 6, 9, C.blanco);
  applyBoxBorder(wsVas, 6, 2, 6, 9, C.perlaSoft);

  wsVas.mergeCells('B6:C6');
  const bBaseLbl = wsVas.getCell('B6');
  bBaseLbl.value = 'BASE OPERATIVA DEL MES (INGRESOS - GASTOS):';
  bBaseLbl.font = { name: FONT_FAMILY, size: 9, bold: true, color: { argb: C.textoSecundario } };
  bBaseLbl.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  wsVas.mergeCells('D6:E6');
  const bBaseVal = wsVas.getCell('D6');
  bBaseVal.value = {
    formula: `MAX(0,'Dashboard Ejecutivo'!E33)`,
    result: Math.max(0, input.rawNetIncome),
  };
  bBaseVal.numFmt = COP_FORMAT;
  bBaseVal.font = { name: FONT_FAMILY, size: 12, bold: true, color: { argb: C.grafito } };
  bBaseVal.alignment = { vertical: 'middle', horizontal: 'left' };

  wsVas.mergeCells('F6:G6');
  const bAllocLbl = wsVas.getCell('F6');
  bAllocLbl.value = 'TOTAL APARTADO EN DIEZMO + VASIJAS:';
  bAllocLbl.font = { name: FONT_FAMILY, size: 9, bold: true, color: { argb: C.textoSecundario } };
  bAllocLbl.alignment = { vertical: 'middle', horizontal: 'right' };

  wsVas.mergeCells('H6:I6');
  const bAllocVal = wsVas.getCell('H6');
  bAllocVal.value = {
    formula: `E${vasijaSubtotalRow}`,
    result: input.totalVasijasAllocatedCOP,
  };
  bAllocVal.numFmt = COP_FORMAT;
  bAllocVal.font = { name: FONT_FAMILY, size: 12, bold: true, color: { argb: C.grafito } };
  bAllocVal.alignment = { vertical: 'middle', horizontal: 'center' };
  bAllocVal.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.lavandaSoft } };

  // Cabecera de tabla (Fila 8)
  fillRange(wsVas, 8, 2, 8, 9, C.grafito);
  const vasHeaders: Array<[number, string, ExcelJS.Alignment['horizontal']]> = [
    [2, '', 'center'],
    [3, 'VASIJA', 'left'],
    [4, '% ASIGNADO', 'center'],
    [5, 'ASIGNACIÓN MENSUAL', 'right'],
    [6, 'ACUMULADO 12M', 'right'],
    [7, 'META / AHORRO REAL', 'center'],
    [8, 'ESTADO', 'center'],
    [9, 'PROPÓSITO / NOTAS', 'left'],
  ];
  for (const [col, label, align] of vasHeaders) {
    const cell = wsVas.getCell(8, col);
    cell.value = label;
    cell.font = { name: FONT_FAMILY, size: 9, bold: true, color: { argb: C.blanco } };
    cell.alignment = { vertical: 'middle', horizontal: align };
  }

  // Filas: Diezmo (fila 10) + Vasijas personalizadas
  const allVasijaRows = [
    {
      name: 'Diezmo (Automático 10%)',
      pctDecimal: TITHE_PERCENT / 100,
      monthAmount: input.titheAmount,
      total12M: input.tithe12MTotal,
      color: SOULMAR_PALETTE.lavanda,
      goalText: 'Separación fija mensual',
      status: input.isTithePaid ? 'Entregado' : 'Pendiente',
      statusBg: input.isTithePaid ? C.lima : C.ambarSoft,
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
      statusBg: v.goalCompleted ? C.lima : C.salviaSoft,
      notes: v.description || 'Vasija personalizada',
    })),
  ];

  allVasijaRows.forEach((v, idx) => {
    const r = vasijaStartRow + idx;
    wsVas.getRow(r).height = 26;
    const rowBg = idx % 2 === 0 ? C.blanco : 'FFFAFAFC';
    fillRange(wsVas, r, 3, r, 9, rowBg);

    // Swatch de color real de la Vasija
    const cSwatch = wsVas.getCell(r, 2);
    cSwatch.value = '●';
    cSwatch.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: hexToArgb(v.color) } };
    cSwatch.font = {
      name: FONT_FAMILY,
      size: 10,
      color: { argb: isLightHex(v.color) ? C.grafito : C.blanco },
    };
    cSwatch.alignment = { vertical: 'middle', horizontal: 'center' };

    const cName = wsVas.getCell(r, 3);
    cName.value = v.name;
    cName.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: C.grafito } };
    cName.alignment = { vertical: 'middle', horizontal: 'left' };

    const cPct = wsVas.getCell(r, 4);
    cPct.value = v.pctDecimal;
    cPct.numFmt = PCT_FORMAT;
    cPct.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: C.grafito } };
    cPct.alignment = { vertical: 'middle', horizontal: 'center' };

    const cMonth = wsVas.getCell(r, 5);
    cMonth.value = { formula: `ROUND($D$6*D${r},0)`, result: v.monthAmount };
    cMonth.numFmt = COP_FORMAT;
    cMonth.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: C.grafito } };
    cMonth.alignment = { vertical: 'middle', horizontal: 'right' };

    const c12m = wsVas.getCell(r, 6);
    c12m.value = v.total12M;
    c12m.numFmt = COP_FORMAT;
    c12m.font = { name: FONT_FAMILY, size: 9.5, color: { argb: C.textoSecundario } };
    c12m.alignment = { vertical: 'middle', horizontal: 'right' };

    const cGoal = wsVas.getCell(r, 7);
    cGoal.value = v.goalText;
    cGoal.font = { name: FONT_FAMILY, size: 9, color: { argb: C.textoSecundario } };
    cGoal.alignment = { vertical: 'middle', horizontal: 'center' };

    const cStatus = wsVas.getCell(r, 8);
    cStatus.value = v.status;
    cStatus.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: v.statusBg } };
    cStatus.font = { name: FONT_FAMILY, size: 9, bold: true, color: { argb: C.grafito } };
    cStatus.alignment = { vertical: 'middle', horizontal: 'center' };

    const cNotes = wsVas.getCell(r, 9);
    cNotes.value = v.notes;
    cNotes.font = { name: FONT_FAMILY, size: 9, color: { argb: C.textoSecundario } };
    cNotes.alignment = { vertical: 'middle', horizontal: 'left' };

    for (let col = 2; col <= 9; col++) {
      wsVas.getCell(r, col).border = {
        bottom: { style: 'thin', color: { argb: C.perlaSoft } },
      };
    }
  });

  // Fila Subtotal Diezmo + Vasijas
  wsVas.getRow(vasijaSubtotalRow).height = 27;
  fillRange(wsVas, vasijaSubtotalRow, 2, vasijaSubtotalRow, 9, C.lavandaSoft);
  wsVas.getCell(vasijaSubtotalRow, 3).value = 'Subtotal apartado (Diezmo + Vasijas)';
  wsVas.getCell(vasijaSubtotalRow, 3).font = {
    name: FONT_FAMILY,
    size: 10,
    bold: true,
    color: { argb: C.grafito },
  };
  wsVas.getCell(vasijaSubtotalRow, 4).value = {
    formula: `SUM(D${vasijaStartRow}:D${vasijaLastRow})`,
    result: input.totalAllocatedPct / 100,
  };
  wsVas.getCell(vasijaSubtotalRow, 4).numFmt = PCT_FORMAT;
  wsVas.getCell(vasijaSubtotalRow, 4).font = {
    name: FONT_FAMILY,
    size: 10,
    bold: true,
    color: { argb: C.grafito },
  };
  wsVas.getCell(vasijaSubtotalRow, 4).alignment = { vertical: 'middle', horizontal: 'center' };

  wsVas.getCell(vasijaSubtotalRow, 5).value = {
    formula: `SUM(E${vasijaStartRow}:E${vasijaLastRow})`,
    result: input.totalVasijasAllocatedCOP,
  };
  wsVas.getCell(vasijaSubtotalRow, 5).numFmt = COP_FORMAT;
  wsVas.getCell(vasijaSubtotalRow, 5).font = {
    name: FONT_FAMILY,
    size: 10.5,
    bold: true,
    color: { argb: C.grafito },
  };
  wsVas.getCell(vasijaSubtotalRow, 5).alignment = { vertical: 'middle', horizontal: 'right' };

  wsVas.getCell(vasijaSubtotalRow, 6).value = {
    formula: `SUM(F${vasijaStartRow}:F${vasijaLastRow})`,
    result: input.tithe12MTotal + input.vasijas.reduce((s, v) => s + v.total12M, 0),
  };
  wsVas.getCell(vasijaSubtotalRow, 6).numFmt = COP_FORMAT;
  wsVas.getCell(vasijaSubtotalRow, 6).font = {
    name: FONT_FAMILY,
    size: 10,
    bold: true,
    color: { argb: C.grafito },
  };
  wsVas.getCell(vasijaSubtotalRow, 6).alignment = { vertical: 'middle', horizontal: 'right' };

  // Fila Valor neto libre (sin asignar)
  wsVas.getRow(vasijaFreeRow).height = 27;
  fillRange(wsVas, vasijaFreeRow, 2, vasijaFreeRow, 9, C.limaSoft);
  wsVas.getCell(vasijaFreeRow, 2).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: C.lima },
  };
  wsVas.getCell(vasijaFreeRow, 3).value = 'Valor neto libre (sin asignar)';
  wsVas.getCell(vasijaFreeRow, 3).font = {
    name: FONT_FAMILY,
    size: 10,
    bold: true,
    color: { argb: C.grafito },
  };
  wsVas.getCell(vasijaFreeRow, 4).value = {
    formula: `MAX(0,1-D${vasijaSubtotalRow})`,
    result: input.unallocatedPct / 100,
  };
  wsVas.getCell(vasijaFreeRow, 4).numFmt = PCT_FORMAT;
  wsVas.getCell(vasijaFreeRow, 4).font = {
    name: FONT_FAMILY,
    size: 10,
    bold: true,
    color: { argb: C.emeraldText },
  };
  wsVas.getCell(vasijaFreeRow, 4).alignment = { vertical: 'middle', horizontal: 'center' };

  wsVas.getCell(vasijaFreeRow, 5).value = {
    formula: `MAX(0,$D$6-E${vasijaSubtotalRow})`,
    result: input.unallocatedAmount,
  };
  wsVas.getCell(vasijaFreeRow, 5).numFmt = COP_FORMAT;
  wsVas.getCell(vasijaFreeRow, 5).font = {
    name: FONT_FAMILY,
    size: 10.5,
    bold: true,
    color: { argb: C.emeraldText },
  };
  wsVas.getCell(vasijaFreeRow, 5).alignment = { vertical: 'middle', horizontal: 'right' };

  wsVas.getCell(vasijaFreeRow, 8).value = 'Disponible';
  wsVas.getCell(vasijaFreeRow, 8).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: C.lima },
  };
  wsVas.getCell(vasijaFreeRow, 8).font = {
    name: FONT_FAMILY,
    size: 9,
    bold: true,
    color: { argb: C.grafito },
  };
  wsVas.getCell(vasijaFreeRow, 8).alignment = { vertical: 'middle', horizontal: 'center' };
  wsVas.getCell(vasijaFreeRow, 9).value = 'Libre para uso personal o nuevas vasijas';
  wsVas.getCell(vasijaFreeRow, 9).font = {
    name: FONT_FAMILY,
    size: 9,
    color: { argb: C.textoSecundario },
  };

  // Fila Total 100% Verificado
  wsVas.getRow(vasijaTotalRow).height = 29;
  fillRange(wsVas, vasijaTotalRow, 2, vasijaTotalRow, 9, C.grafito);
  wsVas.getCell(vasijaTotalRow, 3).value = 'TOTAL BASE OPERATIVA VERIFICADA (100%)';
  wsVas.getCell(vasijaTotalRow, 3).font = {
    name: FONT_FAMILY,
    size: 10,
    bold: true,
    color: { argb: C.blanco },
  };
  wsVas.getCell(vasijaTotalRow, 4).value = {
    formula: `D${vasijaSubtotalRow}+D${vasijaFreeRow}`,
    result: 1,
  };
  wsVas.getCell(vasijaTotalRow, 4).numFmt = PCT_FORMAT;
  wsVas.getCell(vasijaTotalRow, 4).font = {
    name: FONT_FAMILY,
    size: 10.5,
    bold: true,
    color: { argb: C.lima },
  };
  wsVas.getCell(vasijaTotalRow, 4).alignment = { vertical: 'middle', horizontal: 'center' };

  wsVas.getCell(vasijaTotalRow, 5).value = {
    formula: `E${vasijaSubtotalRow}+E${vasijaFreeRow}`,
    result: Math.max(0, input.rawNetIncome),
  };
  wsVas.getCell(vasijaTotalRow, 5).numFmt = COP_FORMAT;
  wsVas.getCell(vasijaTotalRow, 5).font = {
    name: FONT_FAMILY,
    size: 11,
    bold: true,
    color: { argb: C.blanco },
  };
  wsVas.getCell(vasijaTotalRow, 5).alignment = { vertical: 'middle', horizontal: 'right' };

  applyBoxBorder(wsVas, 8, 2, vasijaTotalRow, 9, C.perla);

  // ==========================================================================
  // HOJA 3: LIBRO DE GASTOS
  // ==========================================================================
  const wsExp = wb.addWorksheet('Libro de Gastos', {
    properties: { tabColor: { argb: C.ambar }, defaultRowHeight: 22 },
    views: [{ showGridLines: false }],
    pageSetup: {
      orientation: 'landscape',
      paperSize: 9,
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 1,
    },
  });

  wsExp.columns = [
    { key: 'A', width: 3 },
    { key: 'B', width: 6 },   // #
    { key: 'C', width: 15 },  // Fecha
    { key: 'D', width: 28 },  // Concepto
    { key: 'E', width: 24 },  // Categoría
    { key: 'F', width: 24 },  // Responsable de Pago
    { key: 'G', width: 20 },  // Valor COP
    { key: 'H', width: 15 },  // Frecuencia
    { key: 'I', width: 32 },  // Notas / Soporte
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

  fillRange(wsExp, 1, 1, sheetExpLastRow, 10, C.canvas);

  wsExp.getRow(1).height = 12;
  wsExp.getRow(2).height = 24;
  wsExp.getRow(3).height = 20;
  wsExp.getRow(4).height = 5;
  wsExp.getRow(5).height = 12;
  wsExp.getRow(6).height = 26;
  wsExp.getRow(7).height = 10;
  wsExp.getRow(8).height = 26;

  // Banner Libro de Gastos
  fillRange(wsExp, 2, 2, 3, 9, C.grafito);
  wsExp.mergeCells('B2:G2');
  const eTitle = wsExp.getCell('B2');
  eTitle.value = 'LIBRO CONTABLE DE GASTOS OPERATIVOS';
  eTitle.font = { name: FONT_FAMILY, size: 14, bold: true, color: { argb: C.blanco } };
  eTitle.alignment = { vertical: 'bottom', horizontal: 'left', indent: 1 };

  wsExp.mergeCells('B3:G3');
  const eSub = wsExp.getCell('B3');
  eSub.value = 'Registro detallado con categorías, responsables de pago y totales automáticos SUM / SUMIF';
  eSub.font = { name: FONT_FAMILY, size: 9, color: { argb: C.azulNiebla } };
  eSub.alignment = { vertical: 'top', horizontal: 'left', indent: 1 };

  wsExp.mergeCells('H2:I3');
  const ePeriod = wsExp.getCell('H2');
  ePeriod.value = periodUpper;
  ePeriod.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.ambar } };
  ePeriod.font = { name: FONT_FAMILY, size: 11, bold: true, color: { argb: C.grafito } };
  ePeriod.alignment = { vertical: 'middle', horizontal: 'center' };

  fillRange(wsExp, 4, 2, 4, 5, C.ambar);
  fillRange(wsExp, 4, 6, 4, 9, C.azulNiebla);

  // Barra resumen total egresos (Fila 6)
  fillRange(wsExp, 6, 2, 6, 9, C.blanco);
  applyBoxBorder(wsExp, 6, 2, 6, 9, C.perlaSoft);
  wsExp.mergeCells('B6:D6');
  wsExp.getCell('B6').value = `MOVIMIENTOS REGISTRADOS EN ${periodUpper}: ${input.expenses.length}`;
  wsExp.getCell('B6').font = {
    name: FONT_FAMILY,
    size: 9.5,
    bold: true,
    color: { argb: C.textoSecundario },
  };
  wsExp.getCell('B6').alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  wsExp.mergeCells('E6:F6');
  wsExp.getCell('E6').value = 'TOTAL EGRESOS DEL MES:';
  wsExp.getCell('E6').font = {
    name: FONT_FAMILY,
    size: 9.5,
    bold: true,
    color: { argb: C.textoSecundario },
  };
  wsExp.getCell('E6').alignment = { vertical: 'middle', horizontal: 'right' };

  wsExp.mergeCells('G6:I6');
  const topExpTotal = wsExp.getCell('G6');
  topExpTotal.value = { formula: `G${expTotalRow}`, result: input.totalExpenses };
  topExpTotal.numFmt = COP_FORMAT;
  topExpTotal.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.ambarSoft } };
  topExpTotal.font = { name: FONT_FAMILY, size: 12, bold: true, color: { argb: C.grafito } };
  topExpTotal.alignment = { vertical: 'middle', horizontal: 'center' };

  // Cabecera de tabla de gastos (Fila 8)
  fillRange(wsExp, 8, 2, 8, 9, C.grafito);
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
    cell.font = { name: FONT_FAMILY, size: 9, bold: true, color: { argb: C.blanco } };
    cell.alignment = { vertical: 'middle', horizontal: align };
  }

  if (input.expenses.length === 0) {
    wsExp.getRow(expStartRow).height = 26;
    fillRange(wsExp, expStartRow, 2, expStartRow, 9, C.blanco);
    wsExp.getCell(expStartRow, 2).value = '—';
    wsExp.getCell(expStartRow, 2).alignment = { vertical: 'middle', horizontal: 'center' };
    wsExp.getCell(expStartRow, 4).value = `Sin gastos operativos registrados en ${input.monthLabel}`;
    wsExp.getCell(expStartRow, 4).font = {
      name: FONT_FAMILY,
      size: 9.5,
      italic: true,
      color: { argb: C.textoMuted },
    };
    wsExp.getCell(expStartRow, 7).value = 0;
    wsExp.getCell(expStartRow, 7).numFmt = COP_FORMAT;
    wsExp.getCell(expStartRow, 7).alignment = { vertical: 'middle', horizontal: 'right' };
  } else {
    input.expenses.forEach((exp, idx) => {
      const r = expStartRow + idx;
      wsExp.getRow(r).height = 25;
      const rowBg = idx % 2 === 0 ? C.blanco : 'FFFAFAFC';
      fillRange(wsExp, r, 2, r, 9, rowBg);

      const cNum = wsExp.getCell(r, 2);
      cNum.value = idx + 1;
      cNum.font = { name: FONT_FAMILY, size: 9, color: { argb: C.textoMuted } };
      cNum.alignment = { vertical: 'middle', horizontal: 'center' };

      const cDate = wsExp.getCell(r, 3);
      cDate.value = exp.date;
      cDate.font = { name: FONT_FAMILY, size: 9.5, color: { argb: C.textoSecundario } };
      cDate.alignment = { vertical: 'middle', horizontal: 'center' };

      const cTitle = wsExp.getCell(r, 4);
      cTitle.value = exp.title;
      cTitle.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: C.grafito } };
      cTitle.alignment = { vertical: 'middle', horizontal: 'left' };

      const cCat = wsExp.getCell(r, 5);
      cCat.value = exp.categoryLabel;
      cCat.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: tintHex(exp.categoryColor, 0.85) },
      };
      cCat.font = { name: FONT_FAMILY, size: 9, bold: true, color: { argb: C.grafito } };
      cCat.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

      const cPayer = wsExp.getCell(r, 6);
      cPayer.value = exp.payerName || 'Sin asignar';
      cPayer.font = { name: FONT_FAMILY, size: 9.5, color: { argb: C.grafito } };
      cPayer.alignment = { vertical: 'middle', horizontal: 'left' };

      const cAmt = wsExp.getCell(r, 7);
      cAmt.value = exp.amount;
      cAmt.numFmt = COP_FORMAT;
      cAmt.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: C.grafito } };
      cAmt.alignment = { vertical: 'middle', horizontal: 'right' };

      const cRec = wsExp.getCell(r, 8);
      cRec.value = exp.isRecurring ? 'Fijo mensual' : 'Puntual';
      cRec.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: exp.isRecurring ? C.azulNieblaSoft : rowBg },
      };
      cRec.font = {
        name: FONT_FAMILY,
        size: 8.5,
        bold: Boolean(exp.isRecurring),
        color: { argb: exp.isRecurring ? C.grafito : C.textoMuted },
      };
      cRec.alignment = { vertical: 'middle', horizontal: 'center' };

      const cNotes = wsExp.getCell(r, 9);
      cNotes.value = exp.notes || '';
      cNotes.font = { name: FONT_FAMILY, size: 9, color: { argb: C.textoSecundario } };
      cNotes.alignment = { vertical: 'middle', horizontal: 'left' };

      for (let col = 2; col <= 9; col++) {
        wsExp.getCell(r, col).border = {
          bottom: { style: 'thin', color: { argb: C.perlaSoft } },
        };
      }
    });
  }

  // Fila Total de Gastos
  wsExp.getRow(expTotalRow).height = 28;
  fillRange(wsExp, expTotalRow, 2, expTotalRow, 9, C.grafito);
  wsExp.mergeCells(`B${expTotalRow}:F${expTotalRow}`);
  const expTotLbl = wsExp.getCell(`B${expTotalRow}`);
  expTotLbl.value = `TOTAL GASTOS OPERATIVOS  ·  ${periodUpper}`;
  expTotLbl.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: C.blanco } };
  expTotLbl.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  const expTotVal = wsExp.getCell(expTotalRow, 7);
  expTotVal.value = {
    formula: `SUM(G${expStartRow}:G${expLastRow})`,
    result: input.totalExpenses,
  };
  expTotVal.numFmt = COP_FORMAT;
  expTotVal.font = { name: FONT_FAMILY, size: 11, bold: true, color: { argb: C.ambar } };
  expTotVal.alignment = { vertical: 'middle', horizontal: 'right' };

  wsExp.autoFilter = `B8:I${expLastRow}`;
  applyBoxBorder(wsExp, 8, 2, expTotalRow, 9, C.perla);

  // --- BLOQUE ANALÍTICO INFERIOR EN HOJA 3 (SUMIF por Categoría & Responsable + Gráfica 3) ---
  wsExp.getRow(expSummaryStart).height = 25;
  fillRange(wsExp, expSummaryStart, 2, expSummaryStart, 5, C.grafito);
  wsExp.mergeCells(`B${expSummaryStart}:C${expSummaryStart}`);
  wsExp.getCell(`B${expSummaryStart}`).value = 'RESUMEN POR CATEGORÍA';
  wsExp.getCell(`B${expSummaryStart}`).font = {
    name: FONT_FAMILY,
    size: 9.5,
    bold: true,
    color: { argb: C.blanco },
  };
  wsExp.getCell(`B${expSummaryStart}`).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  wsExp.getCell(expSummaryStart, 4).value = 'TOTAL (COP)';
  wsExp.getCell(expSummaryStart, 4).font = {
    name: FONT_FAMILY,
    size: 9,
    bold: true,
    color: { argb: C.blanco },
  };
  wsExp.getCell(expSummaryStart, 4).alignment = { vertical: 'middle', horizontal: 'right' };
  wsExp.getCell(expSummaryStart, 5).value = '%';
  wsExp.getCell(expSummaryStart, 5).font = {
    name: FONT_FAMILY,
    size: 9,
    bold: true,
    color: { argb: C.blanco },
  };
  wsExp.getCell(expSummaryStart, 5).alignment = { vertical: 'middle', horizontal: 'center' };

  EXPENSE_CATEGORIES.forEach((cat, idx) => {
    const r = expSummaryStart + 1 + idx;
    wsExp.getRow(r).height = 22;
    fillRange(wsExp, r, 2, r, 5, idx % 2 === 0 ? C.blanco : 'FFFAFAFC');
    wsExp.mergeCells(`B${r}:C${r}`);
    wsExp.getCell(`B${r}`).value = cat.label;
    wsExp.getCell(`B${r}`).font = { name: FONT_FAMILY, size: 9, color: { argb: C.grafito } };
    wsExp.getCell(`B${r}`).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

    const catSum = input.expenses
      .filter((e) => e.category === cat.id)
      .reduce((s, e) => s + e.amount, 0);
    const cVal = wsExp.getCell(r, 4);
    cVal.value = {
      formula: `SUMIF($E$${expStartRow}:$E$${expLastRow},B${r},$G$${expStartRow}:$G$${expLastRow})`,
      result: catSum,
    };
    cVal.numFmt = COP_FORMAT;
    cVal.font = { name: FONT_FAMILY, size: 9.5, bold: catSum > 0, color: { argb: C.grafito } };
    cVal.alignment = { vertical: 'middle', horizontal: 'right' };

    const cPct = wsExp.getCell(r, 5);
    cPct.value = {
      formula: `IF($G$${expTotalRow}>0,D${r}/$G$${expTotalRow},0)`,
      result: input.totalExpenses > 0 ? catSum / input.totalExpenses : 0,
    };
    cPct.numFmt = PCT_FORMAT;
    cPct.font = { name: FONT_FAMILY, size: 9, color: { argb: C.textoSecundario } };
    cPct.alignment = { vertical: 'middle', horizontal: 'center' };
  });
  applyBoxBorder(wsExp, expSummaryStart, 2, expSummaryStart + catSummaryRows, 5, C.perla);

  // Resumen por Responsable de Pago (debajo de categorías)
  wsExp.getRow(payerHeaderRow).height = 25;
  fillRange(wsExp, payerHeaderRow, 2, payerHeaderRow, 5, C.grafito);
  wsExp.mergeCells(`B${payerHeaderRow}:C${payerHeaderRow}`);
  wsExp.getCell(`B${payerHeaderRow}`).value = 'RESUMEN POR RESPONSABLE DE PAGO';
  wsExp.getCell(`B${payerHeaderRow}`).font = {
    name: FONT_FAMILY,
    size: 9.5,
    bold: true,
    color: { argb: C.blanco },
  };
  wsExp.getCell(`B${payerHeaderRow}`).alignment = {
    vertical: 'middle',
    horizontal: 'left',
    indent: 1,
  };
  wsExp.getCell(payerHeaderRow, 4).value = 'TOTAL (COP)';
  wsExp.getCell(payerHeaderRow, 4).font = {
    name: FONT_FAMILY,
    size: 9,
    bold: true,
    color: { argb: C.blanco },
  };
  wsExp.getCell(payerHeaderRow, 4).alignment = { vertical: 'middle', horizontal: 'right' };
  wsExp.getCell(payerHeaderRow, 5).value = '%';
  wsExp.getCell(payerHeaderRow, 5).font = {
    name: FONT_FAMILY,
    size: 9,
    bold: true,
    color: { argb: C.blanco },
  };
  wsExp.getCell(payerHeaderRow, 5).alignment = { vertical: 'middle', horizontal: 'center' };

  payerNames.forEach((name, idx) => {
    const r = payerHeaderRow + 1 + idx;
    wsExp.getRow(r).height = 23;
    fillRange(wsExp, r, 2, r, 5, idx % 2 === 0 ? C.blanco : 'FFFAFAFC');
    wsExp.mergeCells(`B${r}:C${r}`);
    wsExp.getCell(`B${r}`).value = name;
    wsExp.getCell(`B${r}`).font = {
      name: FONT_FAMILY,
      size: 9.5,
      bold: true,
      color: { argb: C.grafito },
    };
    wsExp.getCell(`B${r}`).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

    const pSum = input.expenses
      .filter((e) => e.payerName === name)
      .reduce((s, e) => s + e.amount, 0);
    const cVal = wsExp.getCell(r, 4);
    cVal.value = {
      formula: `SUMIF($F$${expStartRow}:$F$${expLastRow},B${r},$G$${expStartRow}:$G$${expLastRow})`,
      result: pSum,
    };
    cVal.numFmt = COP_FORMAT;
    cVal.font = { name: FONT_FAMILY, size: 9.5, bold: pSum > 0, color: { argb: C.grafito } };
    cVal.alignment = { vertical: 'middle', horizontal: 'right' };

    const cPct = wsExp.getCell(r, 5);
    cPct.value = {
      formula: `IF($G$${expTotalRow}>0,D${r}/$G$${expTotalRow},0)`,
      result: input.totalExpenses > 0 ? pSum / input.totalExpenses : 0,
    };
    cPct.numFmt = PCT_FORMAT;
    cPct.font = { name: FONT_FAMILY, size: 9, color: { argb: C.textoSecundario } };
    cPct.alignment = { vertical: 'middle', horizontal: 'center' };
  });
  applyBoxBorder(
    wsExp,
    payerHeaderRow,
    2,
    payerHeaderRow + Math.max(1, payerNames.length),
    5,
    C.perla
  );

  // Gráfica 3 (Análisis visual de egresos) al costado derecho (proporción exacta)
  if (expensesChart) {
    const expChartId = wb.addImage({ base64: expensesChart, extension: 'png' });
    wsExp.addImage(expChartId, {
      tl: { col: 5.2, row: expSummaryStart - 1 },
      ext: { width: 580, height: 257 },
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
  a.download = `Soulmar-Dashboard-Finanzas-${input.monthKey}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
