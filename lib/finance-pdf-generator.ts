'use client';

import jsPDF from 'jspdf';
import type { FinanceExcelExportInput } from './finance-excel-exporter';
import {
  analyzeFinanceGrowth,
  generateExecutiveConclusion,
  type GrowthAnalysis,
} from './finance-insights';

// ============================================================================
// PALETA APPLE KEYNOTE FINANZAS (Fondos Blancos + Negro, Verde Lima, Lavanda, Azul Eléctrico)
// ============================================================================
const P = {
  white: [255, 255, 255] as const,
  surface: [248, 249, 251] as const,
  black: [19, 19, 20] as const,          // #131314
  blackCard: [28, 30, 36] as const,
  electric: [6, 126, 252] as const,      // #067EFC
  electricSoft: [236, 245, 255] as const,
  lavender: [167, 139, 247] as const,    // #A78BF7
  lavenderSoft: [244, 240, 255] as const,
  lime: [193, 255, 56] as const,         // #C1FF38
  limeSoft: [243, 255, 214] as const,
  border: [230, 233, 238] as const,
  inkSecondary: [92, 97, 108] as const,
  inkMuted: [142, 148, 160] as const,
  darkMuted: [176, 182, 194] as const,
};

interface TrimmedImage {
  dataUrl: string;
  aspectRatio: number; // width / height exacto tras recortar transparencia
}

function formatCOP(val: number): string {
  const rounded = Math.round(val);
  const abs = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return rounded < 0 ? `-$${abs} COP` : `$${abs} COP`;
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

function hexToRgb(hex: string): readonly [number, number, number] {
  const clean = (hex || '').replace('#', '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ] as const;
  }
  return P.electric;
}

function formatBogotaDate(): string {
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

function truncateToWidth(doc: jsPDF, text: string, maxW: number): string {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '—';
  if (doc.getTextWidth(clean) <= maxW) return clean;
  let lo = 0;
  let hi = clean.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (doc.getTextWidth(clean.slice(0, mid) + '…') <= maxW) lo = mid;
    else hi = mid - 1;
  }
  return clean.slice(0, Math.max(1, lo)).trimEnd() + '…';
}

function loadHtmlImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = setTimeout(() => resolve(null), 3500);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

/**
 * Carga un logo PNG y recorta ÚNICAMENTE los bordes transparentes sin alterar jamás
 * la relación de aspecto natural (0% estiramiento garantizado).
 */
async function loadTrimmedLogo(src: string): Promise<TrimmedImage | null> {
  const img = await loadHtmlImage(src);
  if (!img || !img.naturalWidth || !img.naturalHeight) return null;
  try {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const tmp = document.createElement('canvas');
    tmp.width = w;
    tmp.height = h;
    const ctx = tmp.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);
    const pixels = ctx.getImageData(0, 0, w, h).data;

    let minX = w;
    let minY = h;
    let maxX = 0;
    let maxY = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const alpha = pixels[(y * w + x) * 4 + 3];
        if (alpha > 12) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX <= minX || maxY <= minY) {
      return { dataUrl: tmp.toDataURL('image/png'), aspectRatio: w / h };
    }

    const pad = 4;
    const sx = Math.max(0, minX - pad);
    const sy = Math.max(0, minY - pad);
    const sw = Math.min(w - sx, maxX - minX + 1 + pad * 2);
    const sh = Math.min(h - sy, maxY - minY + 1 + pad * 2);

    const out = document.createElement('canvas');
    out.width = sw;
    out.height = sh;
    const octx = out.getContext('2d');
    if (!octx) return null;
    octx.drawImage(tmp, sx, sy, sw, sh, 0, 0, sw, sh);
    return { dataUrl: out.toDataURL('image/png'), aspectRatio: sw / sh };
  } catch {
    return null;
  }
}

// ============================================================================
// GRÁFICAS VECTORIALES 3X RETINA PARA PDF
// ============================================================================
function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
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

/** Gráfica protagonista de Página 1: ¿ESTAMOS CRECIENDO O NO? (1520x780 @ 2x Retina) */
function renderGrowthChartPng(
  input: FinanceExcelExportInput,
  growth: GrowthAnalysis
): string | null {
  if (typeof document === 'undefined') return null;
  const W = 1520;
  const H = 780;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  // Últimos 6 meses en orden cronológico (más antiguo a la izquierda, más reciente a la derecha)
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

  // Leyenda superior limpia
  const legendItems = [
    { label: 'Ingresos confirmados', color: '#067EFC' },
    { label: 'Gastos operativos', color: '#131314' },
    { label: 'Curva de valor neto real', color: '#C1FF38', stroke: '#131314' },
  ];
  let lx = 24;
  ctx.font = '600 22px -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif';
  for (const item of legendItems) {
    ctx.beginPath();
    ctx.arc(lx + 10, 26, 9, 0, Math.PI * 2);
    ctx.fillStyle = item.color;
    ctx.fill();
    if (item.stroke) {
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = item.stroke;
      ctx.stroke();
    }
    ctx.fillStyle = '#131314';
    ctx.textAlign = 'left';
    ctx.fillText(item.label, lx + 28, 34);
    lx += ctx.measureText(item.label).width + 64;
  }

  const padLeft = 112;
  const padRight = 40;
  const padTop = 92;
  const padBottom = 88;
  const plotW = W - padLeft - padRight;
  const plotH = H - padTop - padBottom;

  const maxVal = Math.max(
    120_000,
    ...series.map((p) => Math.max(p.revenue, p.expenses, Math.abs(p.netAvailable)))
  );
  const stepUnit = maxVal >= 1_000_000 ? 250_000 : 60_000;
  const yMax = Math.ceil((maxVal * 1.18) / stepUnit) * stepUnit;
  const yOf = (v: number) => padTop + plotH - (Math.max(0, v) / yMax) * plotH;

  // Rejilla horizontal sutil
  const ticks = 4;
  ctx.font = '600 21px -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif';
  for (let i = 0; i <= ticks; i++) {
    const val = (yMax / ticks) * i;
    const y = yOf(val);
    ctx.beginPath();
    ctx.setLineDash(i === 0 ? [] : [8, 10]);
    ctx.moveTo(padLeft, y);
    ctx.lineTo(W - padRight, y);
    ctx.strokeStyle = i === 0 ? '#D8DCE3' : '#EEF0F4';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#8E96A4';
    ctx.textAlign = 'right';
    ctx.fillText(formatCompactCOP(val), padLeft - 18, y + 7);
  }

  const slotW = plotW / series.length;
  const barW = Math.min(54, slotW * 0.25);
  const barGap = 12;

  const revGrad = ctx.createLinearGradient(0, padTop, 0, padTop + plotH);
  revGrad.addColorStop(0, '#067EFC');
  revGrad.addColorStop(1, '#A78BF7');

  const netPts: Array<{ x: number; y: number; val: number; isActive: boolean }> = [];

  // Columnas y resaltado del mes activo
  series.forEach((pt, idx) => {
    const cx = padLeft + slotW * idx + slotW / 2;
    const isActive = pt.monthKey === input.monthKey;

    if (isActive) {
      drawRoundedRect(ctx, cx - slotW * 0.43, padTop - 22, slotW * 0.86, plotH + 74, 24);
      ctx.fillStyle = '#F4F7FC';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#DCE8FA';
      ctx.stroke();
    }

    // Barra Ingresos (Azul Eléctrico -> Lavanda)
    const revY = yOf(pt.revenue);
    const revH = Math.max(pt.revenue > 0 ? 14 : 0, padTop + plotH - revY);
    if (revH > 0) {
      drawRoundedRect(ctx, cx - barW - barGap / 2, revY, barW, revH, 14);
      ctx.fillStyle = revGrad;
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.fillStyle = isActive ? '#067EFC' : '#5C616C';
      ctx.font = '700 18px -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif';
      ctx.fillText(formatCompactCOP(pt.revenue), cx - barW / 2 - barGap / 2, revY - 12);
    }

    // Barra Gastos (Negro #131314)
    const expY = yOf(pt.expenses);
    const expH = Math.max(pt.expenses > 0 ? 14 : 0, padTop + plotH - expY);
    if (expH > 0) {
      drawRoundedRect(ctx, cx + barGap / 2, expY, barW, expH, 14);
      ctx.fillStyle = '#131314';
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#131314';
      ctx.font = '700 17px -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif';
      ctx.fillText(formatCompactCOP(pt.expenses), cx + barW / 2 + barGap / 2, expY - 12);
    }

    // Etiqueta de mes en eje X
    ctx.textAlign = 'center';
    ctx.fillStyle = isActive ? '#131314' : '#8E96A4';
    ctx.font = isActive
      ? '800 22px -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif'
      : '600 20px -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif';
    ctx.fillText(pt.shortLabel, cx, padTop + plotH + 38);

    netPts.push({
      x: cx,
      y: yOf(Math.max(0, pt.netAvailable)),
      val: pt.netAvailable,
      isActive,
    });
  });

  // Área suave Verde Lima debajo de la curva de Valor Neto Real
  if (netPts.length > 1) {
    ctx.beginPath();
    ctx.moveTo(netPts[0].x, padTop + plotH);
    ctx.lineTo(netPts[0].x, netPts[0].y);
    for (let i = 0; i < netPts.length - 1; i++) {
      const p0 = netPts[i];
      const p1 = netPts[i + 1];
      const mx = (p0.x + p1.x) / 2;
      ctx.bezierCurveTo(mx, p0.y, mx, p1.y, p1.x, p1.y);
    }
    ctx.lineTo(netPts[netPts.length - 1].x, padTop + plotH);
    ctx.closePath();
    const areaGrad = ctx.createLinearGradient(0, padTop, 0, padTop + plotH);
    areaGrad.addColorStop(0, 'rgba(193, 255, 56, 0.34)');
    areaGrad.addColorStop(1, 'rgba(193, 255, 56, 0.02)');
    ctx.fillStyle = areaGrad;
    ctx.fill();

    // Trazo fluido Negro sobre el área Lima
    ctx.beginPath();
    ctx.moveTo(netPts[0].x, netPts[0].y);
    for (let i = 0; i < netPts.length - 1; i++) {
      const p0 = netPts[i];
      const p1 = netPts[i + 1];
      const mx = (p0.x + p1.x) / 2;
      ctx.bezierCurveTo(mx, p0.y, mx, p1.y, p1.x, p1.y);
    }
    ctx.strokeStyle = '#131314';
    ctx.lineWidth = 5;
    ctx.stroke();
  }

  // Nodos de Valor Neto Real + pill de valor en mes activo
  for (const np of netPts) {
    ctx.beginPath();
    ctx.arc(np.x, np.y, np.isActive ? 13 : 9, 0, Math.PI * 2);
    ctx.fillStyle = '#C1FF38';
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#131314';
    ctx.stroke();

    if (np.isActive || np.val > 0) {
      const tag = `Neto ${formatCompactCOP(np.val)}`;
      ctx.font = '700 17px -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif';
      const tw = ctx.measureText(tag).width + 24;
      const pillY = Math.max(padTop + 6, np.y - 46);
      drawRoundedRect(ctx, np.x - tw / 2, pillY, tw, 30, 15);
      ctx.fillStyle = np.isActive ? '#C1FF38' : '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = '#131314';
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#131314';
      ctx.fillText(tag, np.x, pillY + 21);
    }
  }

  // Nota de veredicto inferior sutil dentro de la gráfica
  ctx.textAlign = 'left';
  ctx.fillStyle = '#5C616C';
  ctx.font = '600 18px -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif';
  ctx.fillText(growth.subtitleText, padLeft, H - 12);

  return canvas.toDataURL('image/png');
}

/** Anillo Comparativo limpio para Página 2 (600x600 @ 3x Retina) */
function renderCleanDonutPng(input: FinanceExcelExportInput): string | null {
  if (typeof document === 'undefined') return null;
  const size = 600;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cx = size / 2;
  const cy = size / 2;
  const outerR = 264;
  const innerR = 194;

  const slices = [
    { pct: 10, color: '#A78BF7' },
    ...input.vasijas.map((v) => ({ pct: v.percentage, color: v.color || '#067EFC' })),
  ];

  const count = slices.length + (input.unallocatedPct > 0 ? 1 : 0);
  const gapDeg = count > 1 ? 2.4 : 0;
  let cur = 0;

  for (const s of slices) {
    const sweep = (s.pct / 100) * 360;
    const start = cur + gapDeg / 2;
    const end = Math.max(start + 0.8, cur + sweep - gapDeg / 2);
    drawRoundedDonutSlice(ctx, cx, cy, innerR, outerR, start, end, 11, s.color);
    cur += sweep;
  }

  if (input.unallocatedPct > 0) {
    const sweep = (input.unallocatedPct / 100) * 360;
    const start = cur + gapDeg / 2;
    const end = Math.max(start + 0.8, cur + sweep - gapDeg / 2);
    drawRoundedDonutSlice(ctx, cx, cy, innerR, outerR, start, end, 11, '#E9EBEF');
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#8E96A4';
  ctx.font = '700 22px -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif';
  ctx.fillText('APARTADO', cx, cy - 48);

  ctx.fillStyle = '#131314';
  ctx.font = '800 96px -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif';
  ctx.fillText(`${input.totalAllocatedPct}%`, cx, cy + 36);

  ctx.fillStyle = '#5C616C';
  ctx.font = '600 26px -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif';
  ctx.fillText(formatCOP(input.totalVasijasAllocatedCOP), cx, cy + 82);

  return canvas.toDataURL('image/png');
}

// ============================================================================
// CHROME COMPARTIDO (Masthead con logo 0% estiramiento + Footer)
// ============================================================================
function drawMasthead(
  doc: jsPDF,
  logoBlack: TrimmedImage | null,
  monthLabel: string,
  sectionLabel: string,
  pageWidth: number,
  margin: number
) {
  let dividerX = margin + 28;
  if (logoBlack) {
    const logoH = 5.4;
    const logoW = logoH * logoBlack.aspectRatio; // Proporción matemática 100% fiel
    doc.addImage(logoBlack.dataUrl, 'PNG', margin, 9.6, logoW, logoH);
    dividerX = margin + logoW + 4;
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(...P.black);
    doc.text('SOULMAR', margin, 14);
  }

  doc.setDrawColor(...P.border);
  doc.setLineWidth(0.3);
  doc.line(dividerX, 9.8, dividerX, 15.2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...P.inkSecondary);
  doc.text(sectionLabel.toUpperCase(), dividerX + 4, 13.4);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  const pillText = `PERIODO · ${monthLabel.toUpperCase()}`;
  const pillW = doc.getTextWidth(pillText) + 11;
  const pillX = pageWidth - margin - pillW;

  doc.setFillColor(...P.black);
  doc.roundedRect(pillX, 9.2, pillW, 6.4, 3.2, 3.2, 'F');
  doc.setTextColor(...P.lime);
  doc.text(pillText, pillX + pillW / 2, 13.3, { align: 'center' });

  doc.setDrawColor(...P.border);
  doc.setLineWidth(0.25);
  doc.line(margin, 18.8, pageWidth - margin, 18.8);
}

function drawFooter(
  doc: jsPDF,
  generatedAt: string,
  pageNum: number,
  totalPages: number,
  pageWidth: number,
  pageHeight: number,
  margin: number
) {
  doc.setDrawColor(...P.border);
  doc.setLineWidth(0.25);
  doc.line(margin, pageHeight - 11.5, pageWidth - margin, pageHeight - 11.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...P.inkMuted);
  doc.text(
    `Suite Soulmar · Informe Financiero Ejecutivo · América/Bogotá · Generado el ${generatedAt}`,
    margin,
    pageHeight - 6.8
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...P.black);
  doc.text(
    `${String(pageNum).padStart(2, '0')} / ${String(totalPages).padStart(2, '0')}`,
    pageWidth - margin,
    pageHeight - 6.8,
    { align: 'right' }
  );
}

// ============================================================================
// GENERADOR PRINCIPAL: PRESENTACIÓN FINANCIERA APPLE KEYNOTE (3 PÁGINAS A4 HORIZONTAL)
// ============================================================================
export async function generateFinanceReportPDF(input: FinanceExcelExportInput): Promise<void> {
  // Cargamos los logos máster sin deformar y recortamos únicamente transparencia
  const [logoBlack, logoWhite] = await Promise.all([
    loadTrimmedLogo('/assets/logo-negro.png'),
    loadTrimmedLogo('/assets/logo-blanco.png'),
  ]);

  const growth = analyzeFinanceGrowth(input);
  const conclusion = generateExecutiveConclusion(input, growth);
  const growthChartPng = renderGrowthChartPng(input, growth);
  const donutPng = renderCleanDonutPng(input);
  const generatedAt = formatBogotaDate();

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = 297;
  const pageHeight = 210;
  const margin = 12;
  const contentW = pageWidth - margin * 2; // 273 mm
  const gap = 4;
  const radius = 4.5;

  // ==========================================================================
  // PÁGINA 1: RESUMEN EJECUTIVO & GRÁFICA DE CRECIMIENTO ("¿ESTAMOS CRECIENDO?")
  // ==========================================================================
  doc.setFillColor(...P.white);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');
  drawMasthead(doc, logoBlack, input.monthLabel, 'Informe Financiero Mensual', pageWidth, margin);

  // ---- FILA 1: 4 TARJETAS KPI EQUILIBRADAS (y = 22.5, h = 44 mm) ----
  const kpiY = 22.5;
  const kpiH = 44;
  const kpiW = (contentW - gap * 3) / 4; // 65.25 mm c/u

  const formatDeltaTag = (delta: number, pct: number | null) => {
    if (!growth.hasPreviousMonth) return 'Primer mes';
    if (delta === 0) return 'Igual vs mes ant.';
    if (pct !== null) return `${pct > 0 ? '+' : ''}${pct}% vs mes ant.`;
    return `${delta > 0 ? '+' : ''}${formatCompactCOP(delta)}`;
  };

  // KPI 1: INGRESOS CONFIRMADOS (Azul Eléctrico #067EFC)
  const k1X = margin;
  doc.setFillColor(...P.electric);
  doc.roundedRect(k1X, kpiY, kpiW, kpiH, radius, radius, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(214, 232, 255);
  doc.text('INGRESOS CONFIRMADOS', k1X + 6, kpiY + 8.5);
  doc.setFontSize(18.5);
  doc.setTextColor(...P.white);
  doc.text(formatCOP(input.grossIncome), k1X + 6, kpiY + 21.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(232, 244, 255);
  doc.text(
    `${input.sessionsCount} ${input.sessionsCount === 1 ? 'sesión' : 'sesiones'} · ${formatCOP(input.sessionPrice)} c/u`,
    k1X + 6,
    kpiY + 28.5
  );
  // Pill comparativa
  const k1Tag = formatDeltaTag(growth.deltaRevenue, growth.deltaRevenuePct);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.6);
  const k1Tw = doc.getTextWidth(k1Tag) + 7;
  doc.setFillColor(...P.white);
  doc.roundedRect(k1X + 6, kpiY + 33, k1Tw, 5.6, 2.8, 2.8, 'F');
  doc.setTextColor(...P.black);
  doc.text(k1Tag, k1X + 6 + k1Tw / 2, kpiY + 36.8, { align: 'center' });

  // KPI 2: GASTOS OPERATIVOS (Fondo Blanco + acento Negro)
  const k2X = k1X + kpiW + gap;
  doc.setFillColor(...P.white);
  doc.setDrawColor(...P.border);
  doc.setLineWidth(0.3);
  doc.roundedRect(k2X, kpiY, kpiW, kpiH, radius, radius, 'FD');
  doc.setFillColor(...P.black);
  doc.roundedRect(k2X + 4.5, kpiY + 6.5, 1.5, kpiH - 13, 0.75, 0.75, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(...P.inkSecondary);
  doc.text('GASTOS OPERATIVOS', k2X + 9.5, kpiY + 8.5);
  doc.setFontSize(18.5);
  doc.setTextColor(...P.black);
  doc.text(formatCOP(input.totalExpenses), k2X + 9.5, kpiY + 21.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(...P.inkSecondary);
  doc.text(
    `${input.expenses.length} ${input.expenses.length === 1 ? 'movimiento' : 'movimientos'} · ${input.expenseRatioPct}% de ingresos`,
    k2X + 9.5,
    kpiY + 28.5
  );
  const k2Tag = growth.hasPreviousMonth
    ? growth.deltaExpenses === 0
      ? 'Sin cambio vs mes ant.'
      : `${growth.deltaExpenses > 0 ? '+' : ''}${formatCompactCOP(growth.deltaExpenses)} vs mes ant.`
    : 'Base mensual';
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.6);
  const k2Tw = doc.getTextWidth(k2Tag) + 7;
  doc.setFillColor(...P.surface);
  doc.roundedRect(k2X + 9.5, kpiY + 33, k2Tw, 5.6, 2.8, 2.8, 'F');
  doc.setTextColor(...P.black);
  doc.text(k2Tag, k2X + 9.5 + k2Tw / 2, kpiY + 36.8, { align: 'center' });

  // KPI 3: DIEZMO Y VASIJAS (Lavanda suave + acento Lavanda #A78BF7)
  const k3X = k2X + kpiW + gap;
  doc.setFillColor(...P.lavenderSoft);
  doc.setDrawColor(...P.lavender);
  doc.setLineWidth(0.3);
  doc.roundedRect(k3X, kpiY, kpiW, kpiH, radius, radius, 'FD');
  doc.setFillColor(...P.lavender);
  doc.roundedRect(k3X + 4.5, kpiY + 6.5, 1.5, kpiH - 13, 0.75, 0.75, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(...P.black);
  doc.text('DIEZMO Y VASIJAS', k3X + 9.5, kpiY + 8.5);
  doc.setFontSize(18.5);
  doc.text(formatCOP(input.totalVasijasAllocatedCOP), k3X + 9.5, kpiY + 21.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(...P.inkSecondary);
  doc.text(`Diezmo (10%): ${formatCOP(input.titheAmount)}`, k3X + 9.5, kpiY + 28.5);
  const k3Tag = `${input.totalAllocatedPct}% protegido · ${input.vasijas.length} vasijas`;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.6);
  const k3Tw = doc.getTextWidth(k3Tag) + 7;
  doc.setFillColor(...P.lavender);
  doc.roundedRect(k3X + 9.5, kpiY + 33, k3Tw, 5.6, 2.8, 2.8, 'F');
  doc.setTextColor(...P.white);
  doc.text(k3Tag, k3X + 9.5 + k3Tw / 2, kpiY + 36.8, { align: 'center' });

  // KPI 4: VALOR NETO REAL (Hero Negro #131314 + Verde Lima #C1FF38)
  const k4X = k3X + kpiW + gap;
  doc.setFillColor(...P.black);
  doc.roundedRect(k4X, kpiY, kpiW, kpiH, radius, radius, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(...P.lime);
  doc.text('VALOR NETO REAL', k4X + 6, kpiY + 8.5);
  doc.setFontSize(18.5);
  doc.setTextColor(...P.white);
  const netStr =
    input.finalNetAvailable >= 0
      ? `+${formatCOP(input.finalNetAvailable)}`
      : formatCOP(input.finalNetAvailable);
  doc.text(netStr, k4X + 6, kpiY + 21.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(...P.darkMuted);
  doc.text(`${input.finalNetMarginPct}% neto libre final`, k4X + 6, kpiY + 28.5);
  const k4Tag = formatDeltaTag(growth.deltaFinalNet, growth.deltaFinalNetPct);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.6);
  const k4Tw = doc.getTextWidth(k4Tag) + 7;
  doc.setFillColor(...P.lime);
  doc.roundedRect(k4X + 6, kpiY + 33, k4Tw, 5.6, 2.8, 2.8, 'F');
  doc.setTextColor(...P.black);
  doc.text(k4Tag, k4X + 6 + k4Tw / 2, kpiY + 36.8, { align: 'center' });

  // ---- FILA 2: GRAN GRÁFICA DE CRECIMIENTO + COMPARATIVA MES A MES (y = 71, h = 123 mm) ----
  const p1Row2Y = kpiY + kpiH + gap; // 70.5 mm
  const p1Row2H = pageHeight - 16 - p1Row2Y; // 123.5 mm
  const chartCardW = 176;
  const compCardW = contentW - chartCardW - gap; // 93 mm

  // TARJETA IZQUIERDA: GRÁFICA DE CRECIMIENTO MES A MES
  doc.setFillColor(...P.white);
  doc.setDrawColor(...P.border);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, p1Row2Y, chartCardW, p1Row2H, radius, radius, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...P.black);
  doc.text('Evolución y Crecimiento Mensual', margin + 7, p1Row2Y + 10);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...P.inkSecondary);
  doc.text(
    'Tendencia de ingresos, gastos y valor neto real durante los últimos meses',
    margin + 7,
    p1Row2Y + 15.2
  );

  // Badge gigante de Veredicto de Crecimiento (responde en 1 segundo si estamos creciendo)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.4);
  const vBadgeW = Math.min(72, doc.getTextWidth(growth.badgeText) + 10);
  const vBadgeX = margin + chartCardW - 7 - vBadgeW;
  const badgeBg =
    growth.status === 'growing'
      ? P.lime
      : growth.status === 'stable'
      ? P.electric
      : P.black;
  const badgeFg =
    growth.status === 'growing'
      ? P.black
      : growth.status === 'stable'
      ? P.white
      : P.lavender;

  doc.setFillColor(badgeBg[0], badgeBg[1], badgeBg[2]);
  doc.roundedRect(vBadgeX, p1Row2Y + 6.4, vBadgeW, 6.8, 3.4, 3.4, 'F');
  doc.setTextColor(badgeFg[0], badgeFg[1], badgeFg[2]);
  doc.text(truncateToWidth(doc, growth.badgeText, vBadgeW - 4), vBadgeX + vBadgeW / 2, p1Row2Y + 10.9, {
    align: 'center',
  });

  if (growthChartPng) {
    // Aspect ratio 1520 / 780 = 1.9487 -> 164 x 84.16 mm (0% estiramiento)
    doc.addImage(growthChartPng, 'PNG', margin + 6, p1Row2Y + 24, 164, 84.2);
  }

  // TARJETA DERECHA: COMPARATIVA VS MES ANTERIOR + ACUMULADO 12M
  const compX = margin + chartCardW + gap;
  doc.setFillColor(...P.white);
  doc.setDrawColor(...P.border);
  doc.setLineWidth(0.3);
  doc.roundedRect(compX, p1Row2Y, compCardW, p1Row2H, radius, radius, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...P.black);
  doc.text('Comparativa Mensual', compX + 7, p1Row2Y + 10);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.3);
  doc.setTextColor(...P.inkSecondary);
  doc.text(
    growth.hasPreviousMonth
      ? `${input.monthLabel} vs. ${growth.prevMonthLabel}`
      : `Línea base · ${input.monthLabel}`,
    compX + 7,
    p1Row2Y + 15
  );

  // Tabla comparativa de 4 métricas
  const compRows = [
    {
      label: 'Ingresos',
      prev: formatCOP(growth.prevRevenue),
      curr: formatCOP(input.grossIncome),
      delta: formatDeltaTag(growth.deltaRevenue, growth.deltaRevenuePct),
      accent: P.electric,
    },
    {
      label: 'Gastos',
      prev: formatCOP(growth.prevExpenses),
      curr: formatCOP(input.totalExpenses),
      delta:
        growth.deltaExpenses === 0
          ? '0%'
          : `${growth.deltaExpenses > 0 ? '+' : ''}${formatCompactCOP(growth.deltaExpenses)}`,
      accent: P.black,
    },
    {
      label: 'Utilidad Oper.',
      prev: formatCOP(growth.prevOperatingNet),
      curr: formatCOP(input.rawNetIncome),
      delta: formatDeltaTag(growth.deltaOperatingNet, growth.deltaOperatingPct),
      accent: P.lavender,
    },
    {
      label: 'Valor Neto Real',
      prev: formatCOP(growth.prevFinalNet),
      curr: formatCOP(input.finalNetAvailable),
      delta: formatDeltaTag(growth.deltaFinalNet, growth.deltaFinalNetPct),
      accent: P.lime,
      highlight: true,
    },
  ];

  let cy = p1Row2Y + 21;
  compRows.forEach((cr) => {
    const crBg = cr.highlight ? P.limeSoft : P.surface;
    doc.setFillColor(crBg[0], crBg[1], crBg[2]);
    doc.roundedRect(compX + 6, cy, compCardW - 12, 16, 2.6, 2.6, 'F');

    doc.setFillColor(cr.accent[0], cr.accent[1], cr.accent[2]);
    doc.roundedRect(compX + 8, cy + 3.2, 1.4, 9.6, 0.7, 0.7, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(...P.black);
    doc.text(cr.label, compX + 12, cy + 6.4);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.6);
    doc.setTextColor(...P.inkMuted);
    doc.text(`Ant: ${cr.prev}`, compX + 12, cy + 12.2);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.4);
    doc.setTextColor(...P.black);
    doc.text(cr.curr, compX + compCardW - 9, cy + 6.4, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(...P.inkSecondary);
    doc.text(cr.delta, compX + compCardW - 9, cy + 12.2, { align: 'right' });

    cy += 18.2;
  });

  // Mini tarjeta inferior de contexto 12M dentro de Comparativa
  const y12m = p1Row2Y + p1Row2H - 27;
  doc.setFillColor(...P.black);
  doc.roundedRect(compX + 6, y12m, compCardW - 12, 21.5, 3, 3, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(...P.lime);
  doc.text('RESUMEN ACUMULADO 12 MESES', compX + 10, y12m + 5.8);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...P.white);
  doc.text(formatCOP(growth.totalRevenue12M), compX + 10, y12m + 12.4);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.7);
  doc.setTextColor(...P.darkMuted);
  doc.text(
    `Prom. activo: ${formatCOP(growth.avgActiveRevenue)}/mes · Mejor: ${truncateToWidth(
      doc,
      growth.bestMonthLabel,
      26
    )}`,
    compX + 10,
    y12m + 17.8
  );

  // ==========================================================================
  // PÁGINA 2: DISTRIBUCIÓN, CONCILIACIÓN P&G, DIEZMO Y VASIJAS
  // ==========================================================================
  doc.addPage('a4', 'landscape');
  doc.setFillColor(...P.white);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');
  drawMasthead(doc, logoBlack, input.monthLabel, 'Distribución, P&G y Vasijas', pageWidth, margin);

  const p2Y = 23;
  const p2H = pageHeight - 16 - p2Y; // 171 mm
  const p2LeftW = 122;
  const p2RightW = contentW - p2LeftW - gap; // 147 mm

  // IZQUIERDA SUPERIOR: ANILLO COMPARATIVO (h = 78 mm)
  const ringCardH = 78;
  doc.setFillColor(...P.white);
  doc.setDrawColor(...P.border);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, p2Y, p2LeftW, ringCardH, radius, radius, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.8);
  doc.setTextColor(...P.black);
  doc.text('Distribución de Utilidad Operativa', margin + 7, p2Y + 9);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(...P.inkSecondary);
  doc.text(`Base operativa: ${formatCOP(Math.max(0, input.rawNetIncome))}`, margin + 7, p2Y + 14);

  if (donutPng) {
    doc.addImage(donutPng, 'PNG', margin + 8, p2Y + 18, 54, 54);
  }

  // Mini leyenda al lado del anillo
  const mlX = margin + 67;
  const mlR = margin + p2LeftW - 6;
  const miniLeg = [
    { name: 'Diezmo', pct: '10%', color: P.lavender },
    ...input.vasijas.slice(0, 4).map((v) => ({
      name: v.name,
      pct: `${v.percentage}%`,
      color: hexToRgb(v.color),
    })),
    ...(input.unallocatedPct > 0
      ? [{ name: 'Neto libre', pct: `${input.unallocatedPct}%`, color: P.lime }]
      : []),
  ];
  miniLeg.forEach((m, idx) => {
    const my = p2Y + 24 + idx * 8.6;
    doc.setFillColor(m.color[0], m.color[1], m.color[2]);
    doc.circle(mlX + 1.5, my - 0.8, 1.5, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(...P.black);
    doc.text(truncateToWidth(doc, m.name, 33), mlX + 5, my);
    doc.setFont('helvetica', 'bold');
    doc.text(m.pct, mlR, my, { align: 'right' });
  });

  // IZQUIERDA INFERIOR: CONCILIACIÓN CONTABLE P&G (h = 89 mm)
  const pgCardY = p2Y + ringCardH + gap;
  const pgCardH = p2H - ringCardH - gap; // 89 mm
  doc.setFillColor(...P.white);
  doc.setDrawColor(...P.border);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, pgCardY, p2LeftW, pgCardH, radius, radius, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.8);
  doc.setTextColor(...P.black);
  doc.text('Conciliación Contable (P&G)', margin + 7, pgCardY + 9);

  const pgLines = [
    { label: '(+) Ingresos brutos confirmados', val: formatCOP(input.grossIncome), pct: '100%', bg: P.white, accent: P.electric },
    { label: '(-) Gastos operativos', val: `-${formatCOP(input.totalExpenses)}`, pct: `${input.expenseRatioPct}%`, bg: P.surface, accent: P.black },
    { label: '(=) Utilidad operativa', val: formatCOP(input.rawNetIncome), pct: `${input.netMarginPct}%`, bg: P.electricSoft, accent: P.electric, bold: true },
    { label: '(-) Diezmo y Vasijas', val: `-${formatCOP(input.totalVasijasAllocatedCOP)}`, pct: `${input.totalAllocatedPct}%`, bg: P.lavenderSoft, accent: P.lavender },
    { label: '(=) Valor neto real disponible', val: formatCOP(input.finalNetAvailable), pct: `${input.finalNetMarginPct}%`, bg: P.lime, accent: P.black, bold: true },
  ];

  let pgy = pgCardY + 14;
  pgLines.forEach((pl) => {
    doc.setFillColor(pl.bg[0], pl.bg[1], pl.bg[2]);
    doc.roundedRect(margin + 6, pgy, p2LeftW - 12, 12.2, 2.2, 2.2, 'F');
    doc.setFillColor(pl.accent[0], pl.accent[1], pl.accent[2]);
    doc.roundedRect(margin + 8, pgy + 2.8, 1.3, 6.6, 0.65, 0.65, 'F');
    doc.setFont('helvetica', pl.bold ? 'bold' : 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(...P.black);
    doc.text(pl.label, margin + 11.5, pgy + 7.4);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.text(pl.val, margin + p2LeftW - 22, pgy + 7.4, { align: 'right' });
    doc.setFontSize(6.8);
    const pctRgb = pl.bg === P.lime ? P.black : P.inkSecondary;
    doc.setTextColor(pctRgb[0], pctRgb[1], pctRgb[2]);
    doc.text(pl.pct, margin + p2LeftW - 9, pgy + 7.4, { align: 'right' });
    pgy += 14;
  });

  // DERECHA COMPLETA: TABLA DETALLADA DE DIEZMO Y VASIJAS
  const vX = margin + p2LeftW + gap;
  doc.setFillColor(...P.white);
  doc.setDrawColor(...P.border);
  doc.setLineWidth(0.3);
  doc.roundedRect(vX, p2Y, p2RightW, p2H, radius, radius, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...P.black);
  doc.text('Detalle de Diezmo y Vasijas', vX + 7, p2Y + 9.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(...P.inkSecondary);
  doc.text(
    `Distribución mensual y acumulado 12M · ${input.vasijas.length + 1} conceptos activos`,
    vX + 7,
    p2Y + 14.8
  );

  const vtY = p2Y + 19.5;
  doc.setFillColor(...P.black);
  doc.roundedRect(vX + 6, vtY, p2RightW - 12, 8, 2.2, 2.2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(...P.white);
  doc.text('VASIJA / PROPÓSITO', vX + 11, vtY + 5.2);
  doc.text('%', vX + 69, vtY + 5.2, { align: 'right' });
  doc.text('ASIGNACIÓN MES', vX + 98, vtY + 5.2, { align: 'right' });
  doc.text('ACUMULADO 12M', vX + 125, vtY + 5.2, { align: 'right' });
  doc.text('ESTADO', vX + p2RightW - 10, vtY + 5.2, { align: 'right' });

  const detailedVasijas = [
    {
      name: 'Diezmo (Automático 10%)',
      desc: 'Separación fija mensual',
      pct: '10%',
      month: formatCOP(input.titheAmount),
      acum: formatCOP(input.tithe12MTotal),
      status: input.isTithePaid ? 'Entregado' : 'Pendiente',
      color: P.lavender,
    },
    ...input.vasijas.map((v) => ({
      name: v.name,
      desc: v.hasGoal
        ? `Meta: ${formatCOP(v.savedTotal)} / ${formatCOP(v.goalAmount)} (${v.goalProgressPct}%)`
        : v.description || 'Vasija personalizada',
      pct: `${v.percentage}%`,
      month: formatCOP(v.monthAmount),
      acum: formatCOP(v.total12M),
      status: v.goalCompleted ? 'Lograda' : 'Activa',
      color: hexToRgb(v.color),
    })),
  ];

  let vy = vtY + 12;
  detailedVasijas.slice(0, 10).forEach((vr, idx) => {
    if (idx % 2 === 1) {
      doc.setFillColor(...P.surface);
      doc.roundedRect(vX + 6, vy - 4.5, p2RightW - 12, 11.5, 1.8, 1.8, 'F');
    }

    doc.setFillColor(vr.color[0], vr.color[1], vr.color[2]);
    doc.circle(vX + 10.5, vy + 0.6, 1.8, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...P.black);
    doc.text(truncateToWidth(doc, vr.name, 45), vX + 14.5, vy + 0.4);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.4);
    doc.setTextColor(...P.inkMuted);
    doc.text(truncateToWidth(doc, vr.desc, 48), vX + 14.5, vy + 4.8);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...P.black);
    doc.text(vr.pct, vX + 69, vy + 1.8, { align: 'right' });
    doc.text(vr.month, vX + 98, vy + 1.8, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(...P.inkSecondary);
    doc.text(vr.acum, vX + 125, vy + 1.8, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(...P.black);
    doc.text(vr.status, vX + p2RightW - 10, vy + 1.8, { align: 'right' });

    vy += 12.2;
  });

  // Fila Saldo Libre (Verde Lima) + Fila Total 100% (Negro)
  const freeY = p2Y + p2H - 27;
  doc.setFillColor(...P.lime);
  doc.roundedRect(vX + 6, freeY, p2RightW - 12, 9.5, 2.2, 2.2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...P.black);
  doc.text('Valor neto libre (sin asignar)', vX + 11, freeY + 6.2);
  doc.text(`${input.unallocatedPct}%`, vX + 69, freeY + 6.2, { align: 'right' });
  doc.text(formatCOP(input.unallocatedAmount), vX + 98, freeY + 6.2, { align: 'right' });
  doc.setFontSize(6.8);
  doc.text('DISPONIBLE', vX + p2RightW - 10, freeY + 6.2, { align: 'right' });

  const totVY = p2Y + p2H - 15.5;
  doc.setFillColor(...P.black);
  doc.roundedRect(vX + 6, totVY, p2RightW - 12, 9.5, 2.2, 2.2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...P.white);
  doc.text('TOTAL BASE OPERATIVA VERIFICADA', vX + 11, totVY + 6.2);
  doc.setTextColor(...P.lime);
  doc.text('100%', vX + 69, totVY + 6.2, { align: 'right' });
  doc.setTextColor(...P.white);
  doc.text(formatCOP(Math.max(0, input.rawNetIncome)), vX + 98, totVY + 6.2, { align: 'right' });
  doc.text(
    formatCOP(input.tithe12MTotal + input.vasijas.reduce((s, v) => s + v.total12M, 0)),
    vX + 125,
    totVY + 6.2,
    { align: 'right' }
  );

  // ==========================================================================
  // PÁGINA 3: LIBRO DE GASTOS, ANÁLISIS POR EQUIPO Y CONCLUSIÓN EJECUTIVA ESCRITA
  // ==========================================================================
  doc.addPage('a4', 'landscape');
  doc.setFillColor(...P.white);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');
  drawMasthead(
    doc,
    logoBlack,
    input.monthLabel,
    'Libro de Gastos y Conclusión Ejecutiva',
    pageWidth,
    margin
  );

  const p3Y = 23;
  const topRowH = 90;
  const expColW = 176;
  const sideColW = contentW - expColW - gap; // 93 mm

  // IZQUIERDA SUPERIOR: LIBRO DE GASTOS (Columnas holgadas, CERO choques, valores exactos COP)
  doc.setFillColor(...P.white);
  doc.setDrawColor(...P.border);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, p3Y, expColW, topRowH, radius, radius, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...P.black);
  doc.text('Libro de Gastos Operativos', margin + 7, p3Y + 9.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(...P.inkSecondary);
  doc.text(
    `${input.expenses.length} ${input.expenses.length === 1 ? 'movimiento' : 'movimientos'} · Total ${formatCOP(
      input.totalExpenses
    )}`,
    margin + 7,
    p3Y + 14.6
  );

  const etY = p3Y + 19;
  doc.setFillColor(...P.black);
  doc.roundedRect(margin + 6, etY, expColW - 12, 7.8, 2.2, 2.2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.7);
  doc.setTextColor(...P.white);
  doc.text('CONCEPTO Y SOPORTE', margin + 10, etY + 5);
  doc.text('RESPONSABLE', margin + 78, etY + 5);
  doc.text('FECHA', margin + 128, etY + 5, { align: 'center' });
  doc.text('VALOR (COP)', margin + expColW - 10, etY + 5, { align: 'right' });

  if (input.expenses.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...P.inkSecondary);
    doc.text(
      `Sin gastos operativos registrados en ${input.monthLabel}. El 100% de ingresos pasó a utilidad operativa.`,
      margin + expColW / 2,
      etY + 34,
      { align: 'center' }
    );
  } else {
    let ey = etY + 10.8;
    input.expenses.slice(0, 5).forEach((exp, idx) => {
      if (idx % 2 === 1) {
        doc.setFillColor(...P.surface);
        doc.roundedRect(margin + 6, ey - 3.9, expColW - 12, 10.4, 1.8, 1.8, 'F');
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.9);
      doc.setTextColor(...P.black);
      doc.text(truncateToWidth(doc, exp.title, 62), margin + 10, ey + 0.3);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.3);
      doc.setTextColor(...P.inkMuted);
      const sub = [exp.categoryLabel, exp.notes].filter(Boolean).join(' · ');
      doc.text(truncateToWidth(doc, sub, 62), margin + 10, ey + 4.4);

      // Responsable con espacio amplio (78..115 = 37 mm!) -> cero solape con Fecha (128)
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.4);
      doc.setTextColor(...P.inkSecondary);
      doc.text(truncateToWidth(doc, exp.payerName, 36), margin + 78, ey + 1.8);

      doc.setFontSize(7.2);
      doc.text(exp.date, margin + 128, ey + 1.8, { align: 'center' });

      // Valor EXACTO en COP (nunca abreviado!)
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.9);
      doc.setTextColor(...P.black);
      doc.text(formatCOP(exp.amount), margin + expColW - 10, ey + 1.8, { align: 'right' });

      ey += 10.8;
    });
  }

  const totEY = p3Y + topRowH - 12.8;
  doc.setFillColor(...P.black);
  doc.roundedRect(margin + 6, totEY, expColW - 12, 8.6, 2.2, 2.2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(...P.white);
  doc.text(`TOTAL GASTOS OPERATIVOS · ${input.monthLabel.toUpperCase()}`, margin + 10, totEY + 5.6);
  doc.setTextColor(...P.lime);
  doc.text(formatCOP(input.totalExpenses), margin + expColW - 10, totEY + 5.6, { align: 'right' });

  // DERECHA SUPERIOR: DESGLOSE POR RESPONSABLE Y CATEGORÍA
  const sX = margin + expColW + gap;
  doc.setFillColor(...P.white);
  doc.setDrawColor(...P.border);
  doc.setLineWidth(0.3);
  doc.roundedRect(sX, p3Y, sideColW, topRowH, radius, radius, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...P.black);
  doc.text('Desglose de Egresos', sX + 7, p3Y + 9.5);

  // Por Responsable de Pago
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.6);
  doc.setTextColor(...P.inkMuted);
  doc.text('POR RESPONSABLE DE PAGO', sX + 7, p3Y + 17);

  const payerTotals = new Map<string, number>();
  for (const exp of input.expenses) {
    const nm = exp.payerName || 'Sin asignar';
    payerTotals.set(nm, (payerTotals.get(nm) || 0) + exp.amount);
  }
  const payerList = Array.from(payerTotals.entries())
    .map(([name, amount]) => ({ name, amount }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 3);

  let py = p3Y + 23;
  if (payerList.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...P.inkMuted);
    doc.text('Sin desembolsos en el periodo', sX + 7, py);
  } else {
    payerList.forEach((p, idx) => {
      const pct = input.totalExpenses > 0 ? Math.round((p.amount / input.totalExpenses) * 100) : 0;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...P.black);
      doc.text(truncateToWidth(doc, p.name, 42), sX + 7, py);
      doc.text(`${formatCOP(p.amount)} (${pct}%)`, sX + sideColW - 7, py, { align: 'right' });

      const bw = sideColW - 14;
      doc.setFillColor(...P.surface);
      doc.roundedRect(sX + 7, py + 2.2, bw, 2.8, 1.4, 1.4, 'F');
      const col = idx === 0 ? P.lavender : P.electric;
      doc.setFillColor(col[0], col[1], col[2]);
      doc.roundedRect(sX + 7, py + 2.2, Math.max(3, (bw * pct) / 100), 2.8, 1.4, 1.4, 'F');
      py += 10.2;
    });
  }

  // Por Categoría Contable
  const catStartY = p3Y + 53;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.6);
  doc.setTextColor(...P.inkMuted);
  doc.text('POR CATEGORÍA CONTABLE', sX + 7, catStartY);

  const catTotals = new Map<string, number>();
  for (const exp of input.expenses) {
    catTotals.set(exp.categoryLabel, (catTotals.get(exp.categoryLabel) || 0) + exp.amount);
  }
  const catList = Array.from(catTotals.entries())
    .map(([label, amount]) => ({ label, amount }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 3);

  let catY = catStartY + 6;
  if (catList.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...P.inkMuted);
    doc.text('Sin categorías activas', sX + 7, catY);
  } else {
    catList.forEach((c, idx) => {
      const pct = input.totalExpenses > 0 ? Math.round((c.amount / input.totalExpenses) * 100) : 0;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...P.black);
      doc.text(truncateToWidth(doc, c.label, 42), sX + 7, catY);
      doc.text(`${formatCOP(c.amount)} (${pct}%)`, sX + sideColW - 7, catY, { align: 'right' });

      const bw = sideColW - 14;
      doc.setFillColor(...P.surface);
      doc.roundedRect(sX + 7, catY + 2.2, bw, 2.8, 1.4, 1.4, 'F');
      const col = idx === 0 ? P.electric : idx === 1 ? P.black : P.lavender;
      doc.setFillColor(col[0], col[1], col[2]);
      doc.roundedRect(sX + 7, catY + 2.2, Math.max(3, (bw * pct) / 100), 2.8, 1.4, 1.4, 'F');
      catY += 10.2;
    });
  }

  // ---- FILA INFERIOR: CONCLUSIÓN EJECUTIVA ESCRITA (Tarjeta Hero Negro + Verde Lima) ----
  const concY = p3Y + topRowH + gap; // 117 mm
  const concH = pageHeight - 16 - concY; // 77 mm
  doc.setFillColor(...P.black);
  doc.roundedRect(margin, concY, contentW, concH, radius, radius, 'F');

  // Badge Verde Lima + Logo blanco sin deformación a la derecha
  doc.setFillColor(...P.lime);
  doc.roundedRect(margin + 8, concY + 7, 42, 5.8, 2.9, 2.9, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(...P.black);
  doc.text('CONCLUSIÓN EJECUTIVA', margin + 29, concY + 10.9, { align: 'center' });

  if (logoWhite) {
    const lwH = 4.6;
    const lwW = lwH * logoWhite.aspectRatio;
    doc.addImage(logoWhite.dataUrl, 'PNG', margin + contentW - 8 - lwW, concY + 7.4, lwW, lwH);
  }

  // Titular escrito claro
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...P.white);
  const headLines = doc.splitTextToSize(conclusion.headline, contentW - 16).slice(0, 2);
  doc.text(headLines, margin + 8, concY + 19.5);

  // 3 columnas limpias con explicación textual (1. Crecimiento · 2. Eficiencia y Vasijas · 3. Acción recomendada)
  const colY = concY + (headLines.length > 1 ? 30 : 26.5);
  const colH = concY + concH - colY - 6;
  const colW = (contentW - 16 - gap * 2) / 3;

  const blocks: Array<{
    title: string;
    accent: readonly [number, number, number];
    body: string;
  }> = [
    { title: '1. CRECIMIENTO Y TENDENCIA', accent: P.electric, body: conclusion.growthParagraph },
    { title: '2. GASTOS Y VASIJAS', accent: P.lavender, body: conclusion.efficiencyParagraph },
    { title: '3. SIGUIENTE PASO RECOMENDADO', accent: P.lime, body: conclusion.actionParagraph },
  ];

  blocks.forEach((b, idx) => {
    const bx = margin + 8 + idx * (colW + gap);
    doc.setFillColor(...P.blackCard);
    doc.roundedRect(bx, colY, colW, colH, 3, 3, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.6);
    doc.setTextColor(b.accent[0], b.accent[1], b.accent[2]);
    doc.text(b.title, bx + 5, colY + 6.2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.1);
    doc.setTextColor(232, 235, 242);
    const wrapped = doc.splitTextToSize(b.body, colW - 10).slice(0, 7);
    doc.text(wrapped, bx + 5, colY + 11.2, { lineHeightFactor: 1.32 });
  });

  // Footers numerados en las 3 páginas
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    drawFooter(doc, generatedAt, i, totalPages, pageWidth, pageHeight, margin);
  }

  doc.save(`Soulmar-Informe-Finanzas-${input.monthKey}.pdf`);
}
