'use client';

import jsPDF from 'jspdf';
import type { FinanceExcelExportInput } from './finance-excel-exporter';

// ============================================================================
// PALETA FINANZAS APPLE KEYNOTE (Fondos Blancos + Negro, Lima, Lavanda, Azul Eléctrico)
// ============================================================================
const P = {
  white: [255, 255, 255] as const,
  surface: [248, 249, 251] as const,
  black: [19, 19, 20] as const,          // #131314
  blackSoft: [30, 31, 36] as const,
  electric: [6, 126, 252] as const,      // #067EFC
  electricSoft: [236, 245, 255] as const,
  lavender: [167, 139, 247] as const,    // #A78BF7
  lavenderSoft: [244, 240, 255] as const,
  lime: [193, 255, 56] as const,         // #C1FF38
  limeSoft: [244, 255, 214] as const,
  border: [232, 234, 238] as const,
  inkSecondary: [92, 97, 108] as const,
  inkMuted: [144, 150, 162] as const,
  darkMuted: [164, 170, 182] as const,
};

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

async function loadPngDataUrl(src: string): Promise<string | null> {
  const img = await loadHtmlImage(src);
  if (!img || !img.naturalWidth || !img.naturalHeight) return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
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

/** Renderiza únicamente el anillo limpio (3x Retina, fondo transparente) para incrustar en Slide 1 */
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
  const outerR = 266;
  const innerR = 196;

  // Paleta de marca limpia para los segmentos del anillo
  const brandCycle = ['#A78BF7', '#C1FF38', '#067EFC', '#131314'];
  const slices = [
    { pct: 10, color: '#A78BF7' },
    ...input.vasijas.map((v, i) => ({
      pct: v.percentage,
      color: v.color || brandCycle[(i + 1) % brandCycle.length],
    })),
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

  // Texto central ultra limpio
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

function drawMasthead(
  doc: jsPDF,
  logoBlack: string | null,
  monthLabel: string,
  sectionLabel: string,
  pageWidth: number,
  margin: number
) {
  if (logoBlack) {
    doc.addImage(logoBlack, 'PNG', margin, 9.8, 25, 5.05);
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(...P.black);
    doc.text('SOULMAR', margin, 14);
  }

  doc.setDrawColor(...P.border);
  doc.setLineWidth(0.3);
  doc.line(margin + 28.5, 9.8, margin + 28.5, 15.2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...P.inkSecondary);
  doc.text(sectionLabel.toUpperCase(), margin + 32, 13.4);

  // Píldora derecha en Negro con texto Verde Lima o Blanco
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
    `Suite Soulmar · Finanzas Inteligentes · América/Bogotá · Generado el ${generatedAt}`,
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
// GENERADOR PRINCIPAL: PDF EJECUTIVO FINANCIERO APPLE KEYNOTE BENTO (A4 HORIZONTAL)
// ============================================================================
export async function generateFinanceReportPDF(input: FinanceExcelExportInput): Promise<void> {
  const [logoBlack, logoWhite] = await Promise.all([
    loadPngDataUrl('/assets/logo-negro-crop.png'),
    loadPngDataUrl('/assets/logo-blanco-crop.png'),
  ]);
  const donutPng = renderCleanDonutPng(input);
  const generatedAt = formatBogotaDate();

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 297;
  const pageHeight = 210;
  const margin = 12;
  const contentW = pageWidth - margin * 2; // 273 mm
  const gap = 4;
  const radius = 4.5;

  // ==========================================================================
  // SLIDE 1: PORTADA EJECUTIVA FINANCIERA · APPLE KEYNOTE BENTO GRID
  // ==========================================================================
  doc.setFillColor(...P.white);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  drawMasthead(doc, logoBlack, input.monthLabel, 'Informe Financiero Mensual', pageWidth, margin);

  // ---- BENTO ROW 1 (y = 22.5, h = 68, widths: 112 + 4 + 80 + 4 + 73 = 273 mm) ----
  const row1Y = 22.5;
  const row1H = 68;

  // TILE 1A: HERO NEGRO OBSIDIANA (#131314) + ACENTO VERDE LIMA (#C1FF38)
  const t1aX = margin;
  const t1aW = 112;
  doc.setFillColor(...P.black);
  doc.roundedRect(t1aX, row1Y, t1aW, row1H, radius, radius, 'F');

  // Badge superior Verde Lima
  doc.setFillColor(...P.lime);
  doc.roundedRect(t1aX + 7.5, row1Y + 7.5, 34, 5.4, 2.7, 2.7, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(...P.black);
  doc.text('VALOR NETO REAL', t1aX + 24.5, row1Y + 11.1, { align: 'center' });

  if (logoWhite) {
    doc.addImage(logoWhite, 'PNG', t1aX + t1aW - 30, row1Y + 7.6, 22.5, 4.55);
  }

  // Cifra protagonista (Valor neto real disponible)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(26);
  doc.setTextColor(...P.white);
  const netDisplay =
    input.finalNetAvailable >= 0
      ? `+${formatCOP(input.finalNetAvailable)}`
      : formatCOP(input.finalNetAvailable);
  doc.text(netDisplay, t1aX + 7.5, row1Y + 29.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...P.lime);
  doc.text(`${input.monthLabel}  ·  ${input.finalNetMarginPct}% neto libre final`, t1aX + 7.5, row1Y + 37.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...P.darkMuted);
  doc.text(
    'Disponible real tras cubrir gastos operativos, Diezmo (10%) y Vasijas.',
    t1aX + 7.5,
    row1Y + 43.5
  );

  // Barra inferior dentro del Hero: Margen Operativo
  const barX = t1aX + 7.5;
  const barW = t1aW - 15;
  const barY = row1Y + 59.5;
  const opPct = Math.max(0, Math.min(100, input.netMarginPct));

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(...P.darkMuted);
  doc.text('UTILIDAD OPERATIVA SOBRE INGRESOS', barX, barY - 2.6);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...P.white);
  doc.text(`${opPct}%`, barX + barW, barY - 2.4, { align: 'right' });

  doc.setFillColor(...P.blackSoft);
  doc.roundedRect(barX, barY, barW, 2.8, 1.4, 1.4, 'F');
  if (opPct > 0) {
    doc.setFillColor(...P.lime);
    doc.roundedRect(barX, barY, Math.max(3, (barW * opPct) / 100), 2.8, 1.4, 1.4, 'F');
  }

  // TILE 1B: FEATURE TILE AZUL ELÉCTRICO (#067EFC) — INGRESOS + MINI GRÁFICA 6M
  const t1bX = t1aX + t1aW + gap;
  const t1bW = 80;
  doc.setFillColor(...P.electric);
  doc.roundedRect(t1bX, row1Y, t1bW, row1H, radius, radius, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(214, 232, 255);
  doc.text('INGRESOS CONFIRMADOS', t1bX + 7, row1Y + 9);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(...P.white);
  doc.text(formatCOP(input.grossIncome), t1bX + 7, row1Y + 22.5);

  // Píldora blanca sesiones
  const sessTxt = `${input.sessionsCount} ${
    input.sessionsCount === 1 ? 'sesión' : 'sesiones'
  } · ${formatCOP(input.sessionPrice)} c/u`;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  const sbW = Math.min(t1bW - 14, doc.getTextWidth(sessTxt) + 9);
  doc.setFillColor(...P.white);
  doc.roundedRect(t1bX + 7, row1Y + 26.8, sbW, 5.8, 2.9, 2.9, 'F');
  doc.setTextColor(...P.black);
  doc.text(truncateToWidth(doc, sessTxt, sbW - 4), t1bX + 7 + sbW / 2, row1Y + 30.7, {
    align: 'center',
  });

  // Mini gráfica de barras 6M dentro del Tile Azul Eléctrico (igual que el informe semanal!)
  const miniSeries = [...input.monthlySeries].slice(0, 6).reverse();
  const displaySeries =
    miniSeries.length > 0
      ? miniSeries
      : [{ shortLabel: input.monthLabel.slice(0, 3).toUpperCase(), revenue: input.grossIncome, monthKey: input.monthKey }];
  const maxMini = Math.max(1, ...displaySeries.map((s) => s.revenue));

  const chX = t1bX + 7;
  const chW = t1bW - 14;
  const chBottomY = row1Y + 59.5;
  const maxBarH = 17;
  const colSlot = chW / displaySeries.length;
  const colBarW = Math.min(7.2, colSlot * 0.56);

  doc.setDrawColor(102, 178, 255);
  doc.setLineWidth(0.25);
  doc.line(chX, chBottomY + 0.6, chX + chW, chBottomY + 0.6);

  displaySeries.forEach((pt, idx) => {
    const cx = chX + idx * colSlot + (colSlot - colBarW) / 2;
    const h = pt.revenue > 0 ? Math.max(3, (pt.revenue / maxMini) * maxBarH) : 1.8;
    const isCurrent = pt.monthKey === input.monthKey;
    if (isCurrent) {
      doc.setFillColor(...P.lime);
    } else if (pt.revenue > 0) {
      doc.setFillColor(...P.white);
    } else {
      doc.setFillColor(74, 160, 255);
    }
    doc.roundedRect(cx, chBottomY - h, colBarW, h, 1.3, 1.3, 'F');

    doc.setFont('helvetica', isCurrent ? 'bold' : 'normal');
    doc.setFontSize(6.2);
    const lblRgb = isCurrent ? P.lime : P.white;
    doc.setTextColor(lblRgb[0], lblRgb[1], lblRgb[2]);
    doc.text(pt.shortLabel.slice(0, 3), cx + colBarW / 2, chBottomY + 4.4, { align: 'center' });
  });

  // TILE 1C: DOS TARJETAS APILADAS (w = 73 mm, h = 32 mm c/u)
  const t1cX = t1bX + t1bW + gap;
  const t1cW = 73;
  const subH = (row1H - gap) / 2; // 32 mm

  // 1C-Top: Gastos Operativos (Fondo Blanco + acento Negro)
  doc.setFillColor(...P.white);
  doc.setDrawColor(...P.border);
  doc.setLineWidth(0.3);
  doc.roundedRect(t1cX, row1Y, t1cW, subH, radius, radius, 'FD');

  doc.setFillColor(...P.black);
  doc.roundedRect(t1cX + 4.5, row1Y + 6, 1.6, subH - 12, 0.8, 0.8, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(...P.inkSecondary);
  doc.text('GASTOS OPERATIVOS', t1cX + 10, row1Y + 9.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17.5);
  doc.setTextColor(...P.black);
  doc.text(formatCOP(input.totalExpenses), t1cX + 10, row1Y + 19.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(...P.inkSecondary);
  doc.text(
    `${input.expenses.length} ${input.expenses.length === 1 ? 'movimiento' : 'movimientos'} · ${input.expenseRatioPct}% de ingresos`,
    t1cX + 10,
    row1Y + 26.2
  );

  // 1C-Bottom: Diezmo y Vasijas (Fondo Lavanda suave + acento Lavanda #A78BF7)
  const t1cBotY = row1Y + subH + gap;
  doc.setFillColor(...P.lavenderSoft);
  doc.setDrawColor(...P.lavender);
  doc.setLineWidth(0.3);
  doc.roundedRect(t1cX, t1cBotY, t1cW, subH, radius, radius, 'FD');

  doc.setFillColor(...P.lavender);
  doc.roundedRect(t1cX + 4.5, t1cBotY + 6, 1.6, subH - 12, 0.8, 0.8, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(...P.black);
  doc.text('DIEZMO Y VASIJAS', t1cX + 10, t1cBotY + 9.5);

  // Badge % apartado
  const allocBadge = `${input.totalAllocatedPct}%`;
  doc.setFillColor(...P.lavender);
  doc.roundedRect(t1cX + t1cW - 18, t1cBotY + 6.4, 13, 5.2, 2.6, 2.6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(...P.white);
  doc.text(allocBadge, t1cX + t1cW - 11.5, t1cBotY + 9.9, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17.5);
  doc.setTextColor(...P.black);
  doc.text(formatCOP(input.totalVasijasAllocatedCOP), t1cX + 10, t1cBotY + 19.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(...P.inkSecondary);
  doc.text(`Diezmo (10%): ${formatCOP(input.titheAmount)}`, t1cX + 10, t1cBotY + 26.2);

  // ---- BENTO ROW 2 (y = 94.5, h = 99, 2 tarjetas blancas lado a lado) ----
  const row2Y = row1Y + row1H + gap;
  const row2H = pageHeight - 16 - row2Y; // ~99.5 mm
  const leftW = 136;
  const rightW = contentW - leftW - gap; // 133 mm

  // TILE 2A: ANILLO DE DISTRIBUCIÓN + LEYENDA (Fondo 100% Blanco)
  doc.setFillColor(...P.white);
  doc.setDrawColor(...P.border);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, row2Y, leftW, row2H, radius, radius, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...P.black);
  doc.text('Distribución de Utilidad Operativa', margin + 7, row2Y + 9);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(...P.inkSecondary);
  doc.text(
    `Base operativa: ${formatCOP(Math.max(0, input.rawNetIncome))} · ${input.monthLabel}`,
    margin + 7,
    row2Y + 14
  );

  if (donutPng) {
    doc.addImage(donutPng, 'PNG', margin + 6, row2Y + 21, 58, 58);
  }

  // Lista derecha dentro del Tile 2A
  const legX = margin + 68;
  const legRight = margin + leftW - 6.5;
  const legItems = [
    { name: 'Diezmo (10%)', pct: '10%', amount: formatCOP(input.titheAmount), color: P.lavender },
    ...input.vasijas.slice(0, 5).map((v) => ({
      name: v.name,
      pct: `${v.percentage}%`,
      amount: formatCOP(v.monthAmount),
      color: hexToRgb(v.color),
    })),
    ...(input.unallocatedPct > 0
      ? [
          {
            name: 'Valor neto libre',
            pct: `${input.unallocatedPct}%`,
            amount: formatCOP(input.unallocatedAmount),
            color: P.lime,
            highlight: true,
          },
        ]
      : []),
  ];

  const legStartY = row2Y + 24;
  const legStep = Math.min(10.5, (row2H - 30) / Math.max(1, legItems.length));

  legItems.forEach((it, idx) => {
    const y = legStartY + idx * legStep;
    if ('highlight' in it && it.highlight) {
      doc.setFillColor(...P.limeSoft);
      doc.roundedRect(legX - 2, y - 4.3, legRight - legX + 4, 7.2, 2, 2, 'F');
    }
    doc.setFillColor(it.color[0], it.color[1], it.color[2]);
    doc.circle(legX + 1.5, y - 0.8, 1.5, 'F');

    doc.setFont('helvetica', 'highlight' in it && it.highlight ? 'bold' : 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...P.black);
    doc.text(truncateToWidth(doc, it.name, 30), legX + 5, y);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text(it.pct, legRight - 22, y, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.3);
    doc.setTextColor(...P.inkSecondary);
    doc.text(it.amount, legRight, y, { align: 'right' });
  });

  // TILE 2B: CONCILIACIÓN CONTABLE P&G (Fondo 100% Blanco)
  const t2bX = margin + leftW + gap;
  doc.setFillColor(...P.white);
  doc.setDrawColor(...P.border);
  doc.setLineWidth(0.3);
  doc.roundedRect(t2bX, row2Y, rightW, row2H, radius, radius, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...P.black);
  doc.text('Conciliación Contable (P&G)', t2bX + 7, row2Y + 9);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(...P.inkSecondary);
  doc.text('Flujo exacto al peso COP sincronizado con Analytics', t2bX + 7, row2Y + 14);

  const pgItems = [
    {
      label: '(+) Ingresos brutos confirmados',
      sub: `${input.sessionsCount} sesiones confirmadas`,
      val: formatCOP(input.grossIncome),
      pct: input.grossIncome > 0 ? '100%' : '0%',
      accent: P.electric,
      bg: P.white,
    },
    {
      label: '(-) Gastos operativos del mes',
      sub: `${input.expenses.length} movimientos registrados`,
      val: `-${formatCOP(input.totalExpenses)}`,
      pct: `${input.expenseRatioPct}%`,
      accent: P.black,
      bg: P.surface,
    },
    {
      label: '(=) Utilidad operativa',
      sub: 'Base de cálculo para Diezmo y Vasijas',
      val: formatCOP(input.rawNetIncome),
      pct: `${input.netMarginPct}%`,
      accent: P.electric,
      bg: P.electricSoft,
      bold: true,
    },
    {
      label: '(-) Apartado en Diezmo y Vasijas',
      sub: `${input.totalAllocatedPct}% de la utilidad operativa`,
      val: `-${formatCOP(input.totalVasijasAllocatedCOP)}`,
      pct: `${input.totalAllocatedPct}%`,
      accent: P.lavender,
      bg: P.lavenderSoft,
    },
    {
      label: '(=) Valor neto real disponible',
      sub: 'Saldo neto libre final del mes',
      val: formatCOP(input.finalNetAvailable),
      pct: `${input.finalNetMarginPct}%`,
      accent: P.black,
      bg: P.lime,
      bold: true,
    },
  ];

  let pgY = row2Y + 20;
  const pgRowH = 13.5;
  pgItems.forEach((item) => {
    doc.setFillColor(item.bg[0], item.bg[1], item.bg[2]);
    doc.roundedRect(t2bX + 6, pgY, rightW - 12, pgRowH, 2.6, 2.6, 'F');

    // Indicador izquierdo fino
    doc.setFillColor(item.accent[0], item.accent[1], item.accent[2]);
    doc.roundedRect(t2bX + 8, pgY + 3, 1.3, pgRowH - 6, 0.65, 0.65, 'F');

    doc.setFont('helvetica', item.bold ? 'bold' : 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...P.black);
    doc.text(item.label, t2bX + 12, pgY + 5.7);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    const subRgb = item.bg === P.lime ? P.black : P.inkSecondary;
    doc.setTextColor(subRgb[0], subRgb[1], subRgb[2]);
    doc.text(item.sub, t2bX + 12, pgY + 10.3);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...P.black);
    doc.text(item.val, t2bX + rightW - 10, pgY + 6.2, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    const pctRgb = item.bg === P.lime ? P.black : P.inkMuted;
    doc.setTextColor(pctRgb[0], pctRgb[1], pctRgb[2]);
    doc.text(item.pct, t2bX + rightW - 10, pgY + 10.5, { align: 'right' });

    pgY += pgRowH + 2;
  });

  // ==========================================================================
  // SLIDE 2: DETALLE DE VASIJAS Y LIBRO DE GASTOS (Fondo 100% Blanco)
  // ==========================================================================
  doc.addPage('a4', 'landscape');
  doc.setFillColor(...P.white);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  drawMasthead(doc, logoBlack, input.monthLabel, 'Detalle de Vasijas y Gastos', pageWidth, margin);

  const s2Y = 23;
  const s2H = pageHeight - 16 - s2Y;
  const colLeftW = 132;
  const colRightW = contentW - colLeftW - gap; // 137 mm

  // --- BLOQUE IZQUIERDO: TABLA DE VASIJAS Y DIEZMO ---
  doc.setFillColor(...P.white);
  doc.setDrawColor(...P.border);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, s2Y, colLeftW, s2H, radius, radius, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...P.black);
  doc.text('Vasijas y Diezmo Automático', margin + 7, s2Y + 9);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(...P.inkSecondary);
  doc.text(
    `Distribución sobre utilidad operativa (${formatCOP(Math.max(0, input.rawNetIncome))})`,
    margin + 7,
    s2Y + 14
  );

  // Encabezado tabla Vasijas (Negro #131314)
  const vTblY = s2Y + 18;
  doc.setFillColor(...P.black);
  doc.roundedRect(margin + 6, vTblY, colLeftW - 12, 7.5, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.6);
  doc.setTextColor(...P.white);
  doc.text('VASIJA', margin + 10, vTblY + 4.9);
  doc.text('%', margin + 62, vTblY + 4.9, { align: 'right' });
  doc.text('MES', margin + 91, vTblY + 4.9, { align: 'right' });
  doc.text('ACUM. 12M', margin + colLeftW - 10, vTblY + 4.9, { align: 'right' });

  const vasijaRows = [
    {
      name: 'Diezmo (Automático)',
      pct: '10%',
      month: formatCOP(input.titheAmount),
      total12m: formatCOP(input.tithe12MTotal),
      color: P.lavender,
      tag: input.isTithePaid ? 'Entregado' : 'Pendiente',
    },
    ...input.vasijas.map((v) => ({
      name: v.name,
      pct: `${v.percentage}%`,
      month: formatCOP(v.monthAmount),
      total12m: formatCOP(v.total12M),
      color: hexToRgb(v.color),
      tag: v.hasGoal ? `Meta ${v.goalProgressPct}%` : '',
    })),
  ];

  let vy = vTblY + 10.5;
  vasijaRows.slice(0, 11).forEach((vr, idx) => {
    if (idx % 2 === 1) {
      doc.setFillColor(...P.surface);
      doc.roundedRect(margin + 6, vy - 4.2, colLeftW - 12, 9.5, 1.5, 1.5, 'F');
    }
    doc.setFillColor(...vr.color);
    doc.circle(margin + 10, vy + 0.4, 1.6, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(...P.black);
    doc.text(truncateToWidth(doc, vr.name, 42), margin + 13.5, vy + 1.4);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.text(vr.pct, margin + 62, vy + 1.4, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.text(vr.month, margin + 91, vy + 1.4, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(...P.inkSecondary);
    doc.text(vr.total12m, margin + colLeftW - 10, vy + 1.4, { align: 'right' });

    vy += 10.5;
  });

  // Fila final Saldo libre en Verde Lima dentro de la tabla de Vasijas
  const freeRowY = Math.min(s2Y + s2H - 16, vy + 2);
  doc.setFillColor(...P.lime);
  doc.roundedRect(margin + 6, freeRowY, colLeftW - 12, 9.5, 2.2, 2.2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(...P.black);
  doc.text('Valor neto libre (sin asignar)', margin + 10, freeRowY + 6);
  doc.text(`${input.unallocatedPct}%`, margin + 62, freeRowY + 6, { align: 'right' });
  doc.text(formatCOP(input.unallocatedAmount), margin + 91, freeRowY + 6, { align: 'right' });
  doc.setFontSize(6.8);
  doc.text('DISPONIBLE', margin + colLeftW - 10, freeRowY + 6, { align: 'right' });

  // --- BLOQUE DERECHO: LIBRO DE GASTOS OPERATIVOS ---
  const expX = margin + colLeftW + gap;
  doc.setFillColor(...P.white);
  doc.setDrawColor(...P.border);
  doc.setLineWidth(0.3);
  doc.roundedRect(expX, s2Y, colRightW, s2H, radius, radius, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...P.black);
  doc.text('Libro de Gastos Operativos', expX + 7, s2Y + 9);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(...P.inkSecondary);
  doc.text(
    `${input.expenses.length} ${input.expenses.length === 1 ? 'movimiento' : 'movimientos'} · Total ${formatCOP(
      input.totalExpenses
    )}`,
    expX + 7,
    s2Y + 14
  );

  // Encabezado tabla Gastos (Negro #131314)
  doc.setFillColor(...P.black);
  doc.roundedRect(expX + 6, vTblY, colRightW - 12, 7.5, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.6);
  doc.setTextColor(...P.white);
  doc.text('CONCEPTO Y NOTA', expX + 10, vTblY + 4.9);
  doc.text('RESPONSABLE', expX + 70, vTblY + 4.9);
  doc.text('FECHA', expX + 102, vTblY + 4.9, { align: 'center' });
  doc.text('VALOR', expX + colRightW - 10, vTblY + 4.9, { align: 'right' });

  if (input.expenses.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...P.inkSecondary);
    doc.text(
      `Sin gastos operativos registrados en ${input.monthLabel}.`,
      expX + colRightW / 2,
      vTblY + 26,
      { align: 'center' }
    );
  } else {
    let ey = vTblY + 11;
    input.expenses.slice(0, 10).forEach((exp, idx) => {
      if (idx % 2 === 1) {
        doc.setFillColor(...P.surface);
        doc.roundedRect(expX + 6, ey - 4.2, colRightW - 12, 11, 1.5, 1.5, 'F');
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.6);
      doc.setTextColor(...P.black);
      doc.text(truncateToWidth(doc, exp.title, 54), expX + 10, ey + 0.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.4);
      doc.setTextColor(...P.inkMuted);
      const metaLine = [exp.categoryLabel, exp.notes].filter(Boolean).join(' · ');
      doc.text(truncateToWidth(doc, metaLine, 54), expX + 10, ey + 4.7);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      doc.setTextColor(...P.inkSecondary);
      doc.text(truncateToWidth(doc, exp.payerName, 26), expX + 70, ey + 1.8);

      doc.setFontSize(7);
      doc.text(exp.date, expX + 102, ey + 1.8, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.6);
      doc.setTextColor(...P.black);
      doc.text(formatCompactCOP(exp.amount), expX + colRightW - 10, ey + 1.8, { align: 'right' });

      ey += 11.8;
    });
  }

  // Bloque inferior de totales por responsable + Total Gastos
  const totBoxY = s2Y + s2H - 16;
  doc.setFillColor(...P.black);
  doc.roundedRect(expX + 6, totBoxY, colRightW - 12, 9.5, 2.2, 2.2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(...P.white);
  doc.text(`TOTAL GASTOS · ${input.monthLabel.toUpperCase()}`, expX + 10, totBoxY + 6);
  doc.setTextColor(...P.lime);
  doc.text(formatCOP(input.totalExpenses), expX + colRightW - 10, totBoxY + 6, { align: 'right' });

  // Footers en todas las páginas
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    drawFooter(doc, generatedAt, i, totalPages, pageWidth, pageHeight, margin);
  }

  doc.save(`Soulmar-Informe-Finanzas-${input.monthKey}.pdf`);
}
