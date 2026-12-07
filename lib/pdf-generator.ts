import jsPDF from 'jspdf';
import {
  formatWeekRange,
  formatShortDate,
  parseBogotaDate,
  getBogotaDateString,
} from './date-utils';

export interface WeeklyReportPublication {
  fichaId: string;
  title: string;
  format?: string;
  channelId: string;
  publishedDate: string;
  assigneeId: string;
  assigneeName: string;
  url?: string;
  coverUrl?: string;
}

export interface WeeklyReportWorkItem {
  title: string;
  type: 'tarea' | 'hito';
  date: string;
  assigneeId: string;
  assigneeName: string;
  fichaTitle?: string;
}

export interface WeeklyReportIntervention {
  title: string;
  category: string;
  date: string;
  assigneeId: string;
  assigneeName: string;
  summary: string;
  evidenceUrl?: string;
}

export interface WeeklyReportMemberSummary {
  id: string;
  name: string;
  roleTitle: string;
  avatarUrl?: string;
  publicationsCount: number;
  completedTasksCount: number;
  totalTasksCount: number;
}

export interface WeeklyReportData {
  mondayStr: string;
  sundayStr: string;
  generatedAt: string;
  uniquePiecesCount: number;
  totalPublicationsCount: number;
  completedTasksCount: number;
  totalTasksInWeekCount?: number;
  interventionsCount: number;
  publications: WeeklyReportPublication[];
  completedWork: WeeklyReportWorkItem[];
  interventions: WeeklyReportIntervention[];
  teamSummary?: WeeklyReportMemberSummary[];
  activeFilterSummary?: string;
}

// ============================================================================
// SOULMAR BRAND PALETTE (Strict White + Jet Black + Official Brand Blue #8DA9C4)
// ============================================================================
const BRAND = {
  white: [255, 255, 255] as const,
  pearl: [245, 245, 247] as const,        // Apple Pearl #F5F5F7
  rowAlt: [247, 249, 252] as const,       // Subtle Ice Row #F7F9FC
  obsidian: [13, 14, 18] as const,        // Jet Black #0D0E12
  obsidianSoft: [24, 27, 35] as const,    // Dark Bento Inner #181B23
  obsidianBorder: [42, 47, 61] as const,  // Dark Hairline #2A2F3D
  blue: [141, 169, 196] as const,         // Official Soulmar Blue #8DA9C4
  blueMid: [107, 140, 174] as const,      // Mid Steel Blue #6B8CAE
  blueDeep: [35, 59, 84] as const,        // Deep Brand Navy #233B54
  blueIce: [238, 243, 248] as const,      // Soft Brand Tint #EEF3F8
  blueBorder: [201, 216, 230] as const,   // Soft Blue Hairline #C9D8E6
  border: [230, 232, 236] as const,       // Hairline #E6E8EC
  inkPrimary: [13, 14, 18] as const,
  inkSecondary: [90, 98, 112] as const,   // Slate #5A6270
  inkMuted: [142, 150, 164] as const,     // Muted #8E96A4
  darkMuted: [158, 168, 184] as const,
};

const CHANNEL_META: Record<
  string,
  { name: string; short: string; dot: readonly [number, number, number] }
> = {
  instagram: { name: 'Instagram', short: 'IG', dot: [228, 64, 95] },
  tiktok: { name: 'TikTok', short: 'TT', dot: [37, 99, 235] },
  youtube: { name: 'YouTube', short: 'YT', dot: [220, 38, 38] },
  linkedin: { name: 'LinkedIn', short: 'IN', dot: [10, 102, 194] },
  facebook: { name: 'Facebook', short: 'FB', dot: [24, 119, 242] },
  web: { name: 'Blog Web', short: 'WEB', dot: [35, 59, 84] },
};

// ============================================================================
// IMAGE PRELOADER WITH CANVAS CROP (Crisp Logos, Circular Avatars & Rounded Covers)
// ============================================================================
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

async function loadRawPngDataUrl(src: string): Promise<string | null> {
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

async function loadCroppedCoverDataUrl(
  src: string,
  targetW = 240,
  targetH = 285,
  radius = 28
): Promise<string | null> {
  const img = await loadHtmlImage(src);
  if (!img || !img.naturalWidth || !img.naturalHeight) return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Rounded rectangle clip
    ctx.beginPath();
    ctx.moveTo(radius, 0);
    ctx.lineTo(targetW - radius, 0);
    ctx.quadraticCurveTo(targetW, 0, targetW, radius);
    ctx.lineTo(targetW, targetH - radius);
    ctx.quadraticCurveTo(targetW, targetH, targetW - radius, targetH);
    ctx.lineTo(radius, targetH);
    ctx.quadraticCurveTo(0, targetH, 0, targetH - radius);
    ctx.lineTo(0, radius);
    ctx.quadraticCurveTo(0, 0, radius, 0);
    ctx.closePath();
    ctx.clip();

    // Object-fit: cover math
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const targetRatio = targetW / targetH;
    let sx = 0;
    let sy = 0;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;

    if (imgRatio > targetRatio) {
      sw = img.naturalHeight * targetRatio;
      sx = (img.naturalWidth - sw) / 2;
    } else {
      sh = img.naturalWidth / targetRatio;
      sy = (img.naturalHeight - sh) / 2;
    }

    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

async function loadCircularAvatarDataUrl(
  src: string,
  size = 160,
  bgFill?: string
): Promise<string | null> {
  const img = await loadHtmlImage(src);
  if (!img || !img.naturalWidth || !img.naturalHeight) return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    if (bgFill) {
      ctx.fillStyle = bgFill;
      ctx.fillRect(0, 0, size, size);
    }

    const imgRatio = img.naturalWidth / img.naturalHeight;
    let sx = 0;
    let sy = 0;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;
    if (imgRatio > 1) {
      sw = img.naturalHeight;
      sx = (img.naturalWidth - sw) / 2;
    } else {
      sh = img.naturalWidth;
      sy = (img.naturalHeight - sh) / 2;
    }

    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, size, size);
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

// ============================================================================
// SAFE TEXT TRUNCATION HELPER
// ============================================================================
function truncateToWidth(doc: jsPDF, text: string, maxWidthMm: number): string {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '—';
  if (doc.getTextWidth(clean) <= maxWidthMm) return clean;
  let lo = 0;
  let hi = clean.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (doc.getTextWidth(clean.slice(0, mid) + '…') <= maxWidthMm) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return clean.slice(0, Math.max(1, lo)).trimEnd() + '…';
}

function getShortPersonName(name: string): string {
  const trimmed = (name || '').trim();
  const parts = trimmed.split(/\s+/);
  if (parts.length >= 2 && /^dra?\.$/i.test(parts[0])) {
    return `${parts[0]} ${parts[1]}`;
  }
  return trimmed;
}

// ============================================================================
// SHARED SLIDE CHROME (Top Masthead & Footer)
// ============================================================================
function drawMasthead(
  doc: jsPDF,
  logoBlack: string | null,
  weekLabel: string,
  sectionLabel: string,
  pageWidth: number,
  margin: number
) {
  // Brand Logo on left
  if (logoBlack) {
    doc.addImage(logoBlack, 'PNG', margin, 9.8, 25, 5.05);
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(...BRAND.obsidian);
    doc.text('SOULMAR', margin, 14);
  }

  // Vertical hairline divider
  doc.setDrawColor(...BRAND.border);
  doc.setLineWidth(0.3);
  doc.line(margin + 28.5, 9.8, margin + 28.5, 15.2);

  // Subtitle
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...BRAND.inkSecondary);
  doc.text(sectionLabel.toUpperCase(), margin + 32, 13.4);

  // Right-side Soulmar Blue Week Pill
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  const pillText = `SEMANA · ${weekLabel.toUpperCase()}`;
  const pillW = doc.getTextWidth(pillText) + 10;
  const pillX = pageWidth - margin - pillW;

  doc.setFillColor(...BRAND.blueIce);
  doc.setDrawColor(...BRAND.blueBorder);
  doc.setLineWidth(0.3);
  doc.roundedRect(pillX, 9.2, pillW, 6.4, 3.2, 3.2, 'FD');

  doc.setTextColor(...BRAND.blueDeep);
  doc.text(pillText, pillX + pillW / 2, 13.3, { align: 'center' });

  // Bottom separator rule
  doc.setDrawColor(...BRAND.border);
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
  doc.setDrawColor(...BRAND.border);
  doc.setLineWidth(0.25);
  doc.line(margin, pageHeight - 11.5, pageWidth - margin, pageHeight - 11.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...BRAND.inkMuted);
  doc.text(
    `Suite Soulmar · Centro Operativo Editorial · América/Bogotá · Generado el ${generatedAt}`,
    margin,
    pageHeight - 6.8
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...BRAND.blueDeep);
  const pageLabel = `${String(pageNum).padStart(2, '0')} / ${String(totalPages).padStart(2, '0')}`;
  doc.text(pageLabel, pageWidth - margin, pageHeight - 6.8, { align: 'right' });
}

// ============================================================================
// MAIN GENERATOR: APPLE KEYNOTE BENTO GRID PRESENTATION PDF (A4 LANDSCAPE)
// ============================================================================
export async function generateWeeklyReportPDF(data: WeeklyReportData): Promise<void> {
  // Preload official Soulmar logos, team avatars, and featured piece covers in parallel
  const uniquePiecesMap = new Map<
    string,
    {
      fichaId: string;
      title: string;
      format: string;
      channels: string[];
      date: string;
      assigneeName: string;
      coverUrl?: string;
    }
  >();

  data.publications.forEach((pub) => {
    const existing = uniquePiecesMap.get(pub.fichaId);
    if (existing) {
      if (!existing.channels.includes(pub.channelId)) {
        existing.channels.push(pub.channelId);
      }
    } else {
      uniquePiecesMap.set(pub.fichaId, {
        fichaId: pub.fichaId,
        title: pub.title,
        format: pub.format || 'Contenido',
        channels: [pub.channelId],
        date: pub.publishedDate,
        assigneeName: pub.assigneeName,
        coverUrl: pub.coverUrl,
      });
    }
  });

  const featuredPieces = Array.from(uniquePiecesMap.values()).slice(0, 3);
  const teamList = (data.teamSummary && data.teamSummary.length > 0
    ? data.teamSummary
    : [
        {
          id: 'rich-moshe',
          name: 'Rich Moshe',
          roleTitle: 'Administrador',
          avatarUrl: '/assets/avatar-rich-moshe.png',
          publicationsCount: data.publications.filter((p) => p.assigneeId === 'rich-moshe').length,
          completedTasksCount: data.completedWork.filter((t) => t.assigneeId === 'rich-moshe').length,
          totalTasksCount: data.completedWork.filter((t) => t.assigneeId === 'rich-moshe').length,
        },
        {
          id: 'mariana-caicedo',
          name: 'Dra. Mariana Caicedo',
          roleTitle: 'Doctora',
          avatarUrl: '/assets/avatar-dra-mariana.jpg',
          publicationsCount: data.publications.filter((p) => p.assigneeId === 'mariana-caicedo').length,
          completedTasksCount: data.completedWork.filter((t) => t.assigneeId === 'mariana-caicedo').length,
          totalTasksCount: data.completedWork.filter((t) => t.assigneeId === 'mariana-caicedo').length,
        },
      ]
  ).slice(0, 2);

  const [logoBlack, logoWhite, featuredCovers, teamAvatars] = await Promise.all([
    loadRawPngDataUrl('/assets/logo-negro-crop.png'),
    loadRawPngDataUrl('/assets/logo-blanco-crop.png'),
    Promise.all(
      featuredPieces.map((fp) =>
        fp.coverUrl ? loadCroppedCoverDataUrl(fp.coverUrl, 220, 260, 26) : Promise.resolve(null)
      )
    ),
    Promise.all(
      teamList.map((m) =>
        m.avatarUrl
          ? loadCircularAvatarDataUrl(
              m.avatarUrl,
              140,
              m.id === 'rich-moshe' ? '#FFFFFF' : '#1B1E27'
            )
          : Promise.resolve(null)
      )
    ),
  ]);

  // A4 Landscape: 297 x 210 mm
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
  const weekLabel = formatWeekRange(data.mondayStr);

  // ==========================================================================
  // SLIDE 1: PORTADA EJECUTIVA · APPLE KEYNOTE BENTO GRID
  // ==========================================================================
  doc.setFillColor(...BRAND.white);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  drawMasthead(doc, logoBlack, weekLabel, 'Informe Ejecutivo Semanal', pageWidth, margin);

  // ---- BENTO ROW 1 (y = 22.5, h = 68, widths: 112 + 4 + 80 + 4 + 73 = 273 mm) ----
  const row1Y = 22.5;
  const row1H = 68;

  // TILE 1A: HERO OBSIDIAN CARD (w = 112)
  const t1aX = margin;
  const t1aW = 112;
  doc.setFillColor(...BRAND.obsidian);
  doc.roundedRect(t1aX, row1Y, t1aW, row1H, radius, radius, 'F');

  // Subtle decorative Soulmar Blue top-left accent line inside hero
  doc.setFillColor(...BRAND.blue);
  doc.roundedRect(t1aX + 7.5, row1Y + 7.5, 31, 5.2, 2.6, 2.6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(...BRAND.obsidian);
  doc.text('RESUMEN OPERATIVO', t1aX + 23, row1Y + 11, { align: 'center' });

  // White Soulmar logo on top-right of hero
  if (logoWhite) {
    doc.addImage(logoWhite, 'PNG', t1aX + t1aW - 30, row1Y + 7.6, 22.5, 4.55);
  }

  // Hero Keynote Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(...BRAND.white);
  doc.text('Resultados', t1aX + 7.5, row1Y + 25.5);
  doc.text('de la Semana', t1aX + 7.5, row1Y + 34.2);

  // Period subtitle in Brand Blue
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...BRAND.blue);
  doc.text(
    `${formatShortDate(data.mondayStr)} — ${formatShortDate(data.sundayStr)}`,
    t1aX + 7.5,
    row1Y + 42.5
  );

  // Active filter line or crisp brand descriptor
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...BRAND.darkMuted);
  const heroNote = data.activeFilterSummary
    ? truncateToWidth(doc, `Filtro: ${data.activeFilterSummary}`, t1aW - 15)
    : 'Consolidado oficial de salidas, hitos e intervenciones.';
  doc.text(heroNote, t1aX + 7.5, row1Y + 48.2);

  // Bottom Global Execution Rate Progress Bar inside Hero
  const totalTasksScope = Math.max(data.totalTasksInWeekCount ?? data.completedTasksCount, data.completedTasksCount);
  const completionPct =
    totalTasksScope > 0
      ? Math.round((data.completedTasksCount / totalTasksScope) * 100)
      : data.totalPublicationsCount > 0 || data.interventionsCount > 0
      ? 100
      : 0;

  const barX = t1aX + 7.5;
  const barW = t1aW - 15;
  const barY = row1Y + 59.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(...BRAND.darkMuted);
  doc.text('CUMPLIMIENTO OPERATIVO', barX, barY - 2.6);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...BRAND.white);
  doc.text(`${completionPct}%`, barX + barW, barY - 2.4, { align: 'right' });

  doc.setFillColor(34, 38, 48);
  doc.roundedRect(barX, barY, barW, 2.8, 1.4, 1.4, 'F');

  if (completionPct > 0) {
    const fillW = Math.max(3, (barW * completionPct) / 100);
    doc.setFillColor(...BRAND.blue);
    doc.roundedRect(barX, barY, fillW, 2.8, 1.4, 1.4, 'F');
  }

  // TILE 1B: SOULMAR BRAND BLUE FEATURE TILE (w = 80)
  const t1bX = t1aX + t1aW + gap;
  const t1bW = 80;
  doc.setFillColor(...BRAND.blue);
  doc.roundedRect(t1bX, row1Y, t1bW, row1H, radius, radius, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(...BRAND.blueIce);
  doc.text('PUBLICACIONES EFECTIVAS', t1bX + 7, row1Y + 9);

  // Giant Metric
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(36);
  doc.setTextColor(...BRAND.white);
  doc.text(String(data.totalPublicationsCount), t1bX + 7, row1Y + 25.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...BRAND.white);
  doc.text('Salidas en canales', t1bX + 7, row1Y + 31.8);

  // Crisp White Pill Badge for Unique Pieces
  const uniqueBadgeTxt = `${data.uniquePiecesCount} ${data.uniquePiecesCount === 1 ? 'pieza única' : 'piezas únicas'}`;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  const ubW = doc.getTextWidth(uniqueBadgeTxt) + 9;
  doc.setFillColor(...BRAND.white);
  doc.roundedRect(t1bX + 7, row1Y + 35, ubW, 5.8, 2.9, 2.9, 'F');
  doc.setTextColor(...BRAND.blueDeep);
  doc.text(uniqueBadgeTxt, t1bX + 7 + ubW / 2, row1Y + 38.9, { align: 'center' });

  // Mini 7-Day Sparkline Bar Chart (LUN..DOM) inside Soulmar Blue Tile
  const dayLabels = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  const mondayDate = parseBogotaDate(data.mondayStr);
  const dailyCounts = dayLabels.map((_, idx) => {
    const d = new Date(mondayDate);
    d.setUTCDate(mondayDate.getUTCDate() + idx);
    const key = getBogotaDateString(d);
    return data.publications.filter((p) => p.publishedDate === key).length;
  });
  const maxDaily = Math.max(1, ...dailyCounts);

  const chartX = t1bX + 7;
  const chartW = t1bW - 14;
  const chartBottomY = row1Y + 59.5;
  const maxBarH = 14;
  const colSlot = chartW / 7;
  const colBarW = 5.4;

  // Baseline
  doc.setDrawColor(168, 192, 214);
  doc.setLineWidth(0.25);
  doc.line(chartX, chartBottomY + 0.6, chartX + chartW, chartBottomY + 0.6);

  dailyCounts.forEach((cnt, idx) => {
    const cx = chartX + idx * colSlot + (colSlot - colBarW) / 2;
    const h = cnt > 0 ? Math.max(3, (cnt / maxDaily) * maxBarH) : 1.8;
    if (cnt > 0) {
      doc.setFillColor(...BRAND.white);
    } else {
      doc.setFillColor(118, 148, 177);
    }
    doc.roundedRect(cx, chartBottomY - h, colBarW, h, 1.2, 1.2, 'F');

    doc.setFont('helvetica', cnt > 0 ? 'bold' : 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(...BRAND.white);
    doc.text(dayLabels[idx], cx + colBarW / 2, chartBottomY + 4.4, { align: 'center' });
  });

  // TILE 1C: STACKED DUAL METRIC CARDS (w = 73, two 32mm tiles + 4mm gap)
  const t1cX = t1bX + t1bW + gap;
  const t1cW = 73;
  const subH = (row1H - gap) / 2; // 32 mm

  // 1C-Top: Trabajo Realizado (Apple Pearl)
  doc.setFillColor(...BRAND.pearl);
  doc.setDrawColor(...BRAND.border);
  doc.setLineWidth(0.3);
  doc.roundedRect(t1cX, row1Y, t1cW, subH, radius, radius, 'FD');

  // Obsidian left accent strip
  doc.setFillColor(...BRAND.obsidian);
  doc.roundedRect(t1cX + 4.5, row1Y + 6, 1.6, subH - 12, 0.8, 0.8, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(...BRAND.inkSecondary);
  doc.text('TRABAJO REALIZADO', t1cX + 10, row1Y + 9.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  doc.setTextColor(...BRAND.obsidian);
  doc.text(String(data.completedTasksCount), t1cX + 10, row1Y + 21);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...BRAND.inkSecondary);
  doc.text('Tareas e hitos cerrados', t1cX + 10, row1Y + 27);

  if (totalTasksScope > 0) {
    const scopeText = `${data.completedTasksCount}/${totalTasksScope}`;
    doc.setFillColor(...BRAND.white);
    doc.setDrawColor(...BRAND.border);
    doc.roundedRect(t1cX + t1cW - 18, row1Y + 7, 13, 5.5, 2.7, 2.7, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...BRAND.obsidian);
    doc.text(scopeText, t1cX + t1cW - 11.5, row1Y + 10.7, { align: 'center' });
  }

  // 1C-Bottom: Intervenciones Empresa (Soulmar Ice Blue)
  const t1cBotY = row1Y + subH + gap;
  doc.setFillColor(...BRAND.blueIce);
  doc.setDrawColor(...BRAND.blueBorder);
  doc.setLineWidth(0.3);
  doc.roundedRect(t1cX, t1cBotY, t1cW, subH, radius, radius, 'FD');

  // Soulmar Blue left accent strip
  doc.setFillColor(...BRAND.blue);
  doc.roundedRect(t1cX + 4.5, t1cBotY + 6, 1.6, subH - 12, 0.8, 0.8, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(...BRAND.blueDeep);
  doc.text('INTERVENCIONES EMPRESA', t1cX + 10, t1cBotY + 9.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  doc.setTextColor(...BRAND.blueDeep);
  doc.text(String(data.interventionsCount), t1cX + 10, t1cBotY + 21);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...BRAND.blueMid);
  doc.text('Web · Redes · Corporativo', t1cX + 10, t1cBotY + 27);

  // ---- BENTO ROW 2 (y = 94.5, h = 100.5, widths: 84 + 4 + 112 + 4 + 69 = 273 mm) ----
  const row2Y = row1Y + row1H + gap; // 94.5
  const row2H = pageHeight - 14 - row2Y; // 101.5 mm

  // TILE 2A: MIX DE CANALES (w = 84, Apple Pearl)
  const t2aX = margin;
  const t2aW = 84;
  doc.setFillColor(...BRAND.pearl);
  doc.setDrawColor(...BRAND.border);
  doc.setLineWidth(0.3);
  doc.roundedRect(t2aX, row2Y, t2aW, row2H, radius, radius, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(...BRAND.blueMid);
  doc.text('DISTRIBUCIÓN POR CANAL', t2aX + 7, row2Y + 8.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(...BRAND.obsidian);
  doc.text('Presencia Multicanal', t2aX + 7, row2Y + 14.8);

  const channelKeys = ['instagram', 'tiktok', 'youtube', 'linkedin', 'facebook', 'web'];
  const channelCounts = channelKeys.map((k) => ({
    key: k,
    meta: CHANNEL_META[k],
    count: data.publications.filter((p) => p.channelId === k).length,
  }));
  const maxChCount = Math.max(1, ...channelCounts.map((c) => c.count));

  let chY = row2Y + 23.5;
  const chRowStep = 12.2;
  const chBarW = t2aW - 14;

  channelCounts.forEach(({ meta, count }) => {
    // Dot
    doc.setFillColor(...meta.dot);
    doc.circle(t2aX + 8.5, chY - 1, 1.35, 'F');

    // Channel Name
    doc.setFont('helvetica', count > 0 ? 'bold' : 'normal');
    doc.setFontSize(8);
    if (count > 0) {
      doc.setTextColor(...BRAND.obsidian);
    } else {
      doc.setTextColor(...BRAND.inkSecondary);
    }
    doc.text(meta.name, t2aX + 12.2, chY);

    // Count right-aligned
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    if (count > 0) {
      doc.setTextColor(...BRAND.blueDeep);
    } else {
      doc.setTextColor(...BRAND.inkMuted);
    }
    doc.text(String(count), t2aX + t2aW - 7, chY, { align: 'right' });

    // Proportional Track + Fill
    const trackY = chY + 2.4;
    doc.setFillColor(229, 233, 240);
    doc.roundedRect(t2aX + 7, trackY, chBarW, 2.3, 1.15, 1.15, 'F');

    if (count > 0) {
      const fillW = Math.max(4, (count / maxChCount) * chBarW);
      doc.setFillColor(...BRAND.blue);
      doc.roundedRect(t2aX + 7, trackY, fillW, 2.3, 1.15, 1.15, 'F');
    }

    chY += chRowStep;
  });

  // TILE 2B: VITRINA DE PIEZAS PUBLICADAS (w = 112, Crisp White)
  const t2bX = t2aX + t2aW + gap;
  const t2bW = 112;
  doc.setFillColor(...BRAND.white);
  doc.setDrawColor(...BRAND.blueBorder);
  doc.setLineWidth(0.35);
  doc.roundedRect(t2bX, row2Y, t2bW, row2H, radius, radius, 'FD');

  // Top subtle Soulmar Blue accent strip
  doc.setFillColor(...BRAND.blue);
  doc.roundedRect(t2bX + 7, row2Y + 3.2, 18, 1.3, 0.65, 0.65, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(...BRAND.blueMid);
  doc.text('VITRINA EDITORIAL', t2bX + 7, row2Y + 9.2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(...BRAND.obsidian);
  doc.text('Piezas Publicadas', t2bX + 7, row2Y + 15.2);

  // Right count pill
  const totalUnique = uniquePiecesMap.size;
  const pillCountTxt = `${totalUnique} ${totalUnique === 1 ? 'pieza' : 'piezas'}`;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  const pcW = doc.getTextWidth(pillCountTxt) + 7;
  doc.setFillColor(...BRAND.blueIce);
  doc.roundedRect(t2bX + t2bW - 7 - pcW, row2Y + 10.2, pcW, 5.2, 2.6, 2.6, 'F');
  doc.setTextColor(...BRAND.blueDeep);
  doc.text(pillCountTxt, t2bX + t2bW - 7 - pcW / 2, row2Y + 13.7, { align: 'center' });

  if (featuredPieces.length === 0) {
    // Minimalist Apple empty showcase card
    doc.setFillColor(...BRAND.pearl);
    doc.roundedRect(t2bX + 7, row2Y + 23, t2bW - 14, row2H - 31, 3.5, 3.5, 'F');

    doc.setFillColor(...BRAND.blueIce);
    doc.circle(t2bX + t2bW / 2, row2Y + 50, 8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...BRAND.blueMid);
    doc.text('S', t2bX + t2bW / 2, row2Y + 52.5, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...BRAND.obsidian);
    doc.text('Sin publicaciones en esta semana', t2bX + t2bW / 2, row2Y + 65, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...BRAND.inkMuted);
    doc.text(
      'Puedes seleccionar cualquier semana anterior desde el exportador.',
      t2bX + t2bW / 2,
      row2Y + 71,
      { align: 'center' }
    );
  } else {
    const cardW = t2bW - 14;
    const cardH = 22.5;
    let cardY = row2Y + 21;

    featuredPieces.forEach((fp, idx) => {
      doc.setFillColor(...BRAND.pearl);
      doc.setDrawColor(...BRAND.border);
      doc.setLineWidth(0.25);
      doc.roundedRect(t2bX + 7, cardY, cardW, cardH, 3.2, 3.2, 'FD');

      // Cover Thumbnail (15.5 x 18.5 mm)
      const thumbX = t2bX + 9.2;
      const thumbY = cardY + 2;
      const thumbW = 15.2;
      const thumbH = 18.5;
      const coverImg = featuredCovers[idx];
      if (coverImg) {
        doc.addImage(coverImg, 'PNG', thumbX, thumbY, thumbW, thumbH);
      } else {
        doc.setFillColor(...BRAND.blueIce);
        doc.roundedRect(thumbX, thumbY, thumbW, thumbH, 2.2, 2.2, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(...BRAND.blueDeep);
        doc.text('SM', thumbX + thumbW / 2, thumbY + 11.2, { align: 'center' });
      }

      const textX = thumbX + thumbW + 4;
      const textMaxW = cardW - thumbW - 10;

      // Piece Title
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.8);
      doc.setTextColor(...BRAND.obsidian);
      doc.text(truncateToWidth(doc, fp.title, textMaxW), textX, cardY + 7.2);

      // Metadata line (Format · Date · Assignee)
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(...BRAND.inkSecondary);
      const metaStr = `${fp.format} · ${formatShortDate(fp.date)} · ${getShortPersonName(fp.assigneeName)}`;
      doc.text(truncateToWidth(doc, metaStr, textMaxW), textX, cardY + 12.2);

      // Channel Micro-Pills
      let chipX = textX;
      fp.channels.slice(0, 5).forEach((chId) => {
        const cm = CHANNEL_META[chId] || { short: chId.toUpperCase().slice(0, 3), dot: BRAND.blue };
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6);
        const cw = doc.getTextWidth(cm.short) + 4.5;
        doc.setFillColor(...BRAND.white);
        doc.setDrawColor(...BRAND.blueBorder);
        doc.setLineWidth(0.2);
        doc.roundedRect(chipX, cardY + 14.8, cw, 4.4, 2.2, 2.2, 'FD');
        doc.setTextColor(...BRAND.blueDeep);
        doc.text(cm.short, chipX + cw / 2, cardY + 17.8, { align: 'center' });
        chipX += cw + 1.6;
      });

      cardY += cardH + 2.8;
    });

    if (totalUnique > 3) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(...BRAND.blueMid);
      doc.text(
        `+${totalUnique - 3} ${totalUnique - 3 === 1 ? 'pieza adicional' : 'piezas adicionales'} en el detalle completo (Pág. 02)`,
        t2bX + t2bW / 2,
        row2Y + row2H - 3.5,
        { align: 'center' }
      );
    }
  }

  // TILE 2C: EQUIPO OPERATIVO (w = 69, Obsidian Dark Card)
  const t2cX = t2bX + t2bW + gap;
  const t2cW = 69;
  doc.setFillColor(...BRAND.obsidian);
  doc.roundedRect(t2cX, row2Y, t2cW, row2H, radius, radius, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(...BRAND.blue);
  doc.text('EQUIPO OPERATIVO', t2cX + 6.5, row2Y + 8.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(...BRAND.white);
  doc.text('Aporte Semanal', t2cX + 6.5, row2Y + 14.8);

  const memberCardW = t2cW - 13;
  const memberCardH = 37;
  let memberY = row2Y + 20.5;

  teamList.forEach((member, idx) => {
    doc.setFillColor(...BRAND.obsidianSoft);
    doc.setDrawColor(...BRAND.obsidianBorder);
    doc.setLineWidth(0.3);
    doc.roundedRect(t2cX + 6.5, memberY, memberCardW, memberCardH, 3.5, 3.5, 'FD');

    // Circular Avatar
    const avX = t2cX + 10;
    const avY = memberY + 4.5;
    const avSize = 10.5;
    const avImg = teamAvatars[idx];
    if (avImg) {
      doc.addImage(avImg, 'PNG', avX, avY, avSize, avSize);
      // Subtle ring around avatar
      doc.setDrawColor(...BRAND.blue);
      doc.setLineWidth(0.35);
      doc.circle(avX + avSize / 2, avY + avSize / 2, avSize / 2 + 0.3, 'S');
    } else {
      doc.setFillColor(...BRAND.blueDeep);
      doc.circle(avX + avSize / 2, avY + avSize / 2, avSize / 2, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...BRAND.white);
      doc.text(member.name.slice(0, 2).toUpperCase(), avX + avSize / 2, avY + 6.6, {
        align: 'center',
      });
    }

    // Name & Role
    const nameX = avX + avSize + 3.2;
    const nameMaxW = memberCardW - avSize - 10;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...BRAND.white);
    doc.text(truncateToWidth(doc, getShortPersonName(member.name), nameMaxW), nameX, avY + 4.2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(...BRAND.blue);
    doc.text(truncateToWidth(doc, member.roleTitle, nameMaxW), nameX, avY + 8.6);

    // Individual Completion Bar
    const mPct =
      member.totalTasksCount > 0
        ? Math.round((member.completedTasksCount / member.totalTasksCount) * 100)
        : member.publicationsCount > 0
        ? 100
        : 0;

    const mBarX = t2cX + 10;
    const mBarW = memberCardW - 7;
    const mBarY = memberY + 21.8;

    doc.setFillColor(36, 41, 54);
    doc.roundedRect(mBarX, mBarY, mBarW, 2.2, 1.1, 1.1, 'F');
    if (mPct > 0) {
      doc.setFillColor(...BRAND.blue);
      doc.roundedRect(mBarX, mBarY, Math.max(3, (mBarW * mPct) / 100), 2.2, 1.1, 1.1, 'F');
    }

    // Mini Stats Row
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(...BRAND.white);
    doc.text(`${member.publicationsCount} pub`, mBarX, memberY + 31.5);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...BRAND.darkMuted);
    doc.text('·', mBarX + 13.5, memberY + 31.5);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...BRAND.blue);
    doc.text(
      `${member.completedTasksCount}/${Math.max(member.totalTasksCount, member.completedTasksCount)} tareas`,
      mBarX + 16,
      memberY + 31.5
    );

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...BRAND.white);
    doc.text(`${mPct}%`, mBarX + mBarW, memberY + 31.5, { align: 'right' });

    memberY += memberCardH + 3.5;
  });

  // ==========================================================================
  // SLIDE 2+: DETALLE OPERATIVO & TRAZABILIDAD COMPLETA
  // ==========================================================================
  doc.addPage('a4', 'landscape');
  doc.setFillColor(...BRAND.white);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');
  drawMasthead(doc, logoBlack, weekLabel, 'Detalle Operativo y Trazabilidad', pageWidth, margin);

  let curY = 23.5;

  const ensureSpace = (neededMm: number) => {
    if (curY + neededMm > pageHeight - 15) {
      doc.addPage('a4', 'landscape');
      doc.setFillColor(...BRAND.white);
      doc.rect(0, 0, pageWidth, pageHeight, 'F');
      drawMasthead(doc, logoBlack, weekLabel, 'Detalle Operativo · Continuación', pageWidth, margin);
      curY = 23.5;
    }
  };

  // ---- SECTION 01: PUBLICACIONES EFECTIVAS POR CANAL ----
  const drawSectionHeading = (num: string, title: string, countText: string, x: number, y: number, w: number) => {
    // Brand Blue numbered badge
    doc.setFillColor(...BRAND.blue);
    doc.roundedRect(x, y - 3.8, 7.5, 5.2, 2.6, 2.6, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...BRAND.white);
    doc.text(num, x + 3.75, y - 0.2, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...BRAND.obsidian);
    doc.text(title, x + 10, y);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...BRAND.blueMid);
    doc.text(countText, x + w, y, { align: 'right' });
  };

  drawSectionHeading(
    '01',
    'Publicaciones Efectivas por Canal',
    `${data.publications.length} ${data.publications.length === 1 ? 'salida registrada' : 'salidas registradas'}`,
    margin,
    curY + 3,
    contentW
  );
  curY += 7.5;

  if (data.publications.length === 0) {
    doc.setFillColor(...BRAND.pearl);
    doc.setDrawColor(...BRAND.border);
    doc.setLineWidth(0.25);
    doc.roundedRect(margin, curY, contentW, 14, 3.5, 3.5, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...BRAND.inkSecondary);
    doc.text(
      'No se registraron publicaciones efectivas durante el periodo seleccionado.',
      margin + contentW / 2,
      curY + 8.5,
      { align: 'center' }
    );
    curY += 20;
  } else {
    const drawPubTableHeader = () => {
      doc.setFillColor(...BRAND.obsidian);
      doc.roundedRect(margin, curY, contentW, 7.5, 2.2, 2.2, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.8);
      doc.setTextColor(...BRAND.white);
      doc.text('PIEZA EDITORIAL', margin + 4, curY + 5);
      doc.text('FORMATO', margin + 108, curY + 5);
      doc.text('CANAL', margin + 138, curY + 5);
      doc.text('FECHA REAL', margin + 178, curY + 5);
      doc.text('RESPONSABLE', margin + 210, curY + 5);
      doc.text('ENLACE', margin + 252, curY + 5);
      curY += 8.2;
    };

    drawPubTableHeader();

    data.publications.forEach((pub, idx) => {
      if (curY + 8.5 > pageHeight - 16) {
        doc.addPage('a4', 'landscape');
        doc.setFillColor(...BRAND.white);
        doc.rect(0, 0, pageWidth, pageHeight, 'F');
        drawMasthead(doc, logoBlack, weekLabel, 'Detalle Operativo · Publicaciones', pageWidth, margin);
        curY = 24;
        drawPubTableHeader();
      }

      const rowH = 8.2;
      if (idx % 2 === 1) {
        doc.setFillColor(...BRAND.rowAlt);
        doc.rect(margin, curY, contentW, rowH, 'F');
      }

      // Piece Title
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...BRAND.obsidian);
      doc.text(truncateToWidth(doc, pub.title, 100), margin + 4, curY + 5.4);

      // Format pill
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.3);
      doc.setTextColor(...BRAND.inkSecondary);
      doc.text(truncateToWidth(doc, pub.format || 'Contenido', 26), margin + 108, curY + 5.4);

      // Channel dot + label
      const cm = CHANNEL_META[pub.channelId] || {
        name: pub.channelId.toUpperCase(),
        dot: BRAND.blue,
      };
      doc.setFillColor(...cm.dot);
      doc.circle(margin + 139.5, curY + 4.3, 1.15, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...BRAND.blueDeep);
      doc.text(cm.name, margin + 142.5, curY + 5.4);

      // Published Date
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(...BRAND.inkPrimary);
      doc.text(formatShortDate(pub.publishedDate), margin + 178, curY + 5.4);

      // Assignee
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(...BRAND.inkSecondary);
      doc.text(truncateToWidth(doc, getShortPersonName(pub.assigneeName), 38), margin + 210, curY + 5.4);

      // Link
      if (pub.url) {
        const linkText = 'Abrir post';
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.3);
        doc.setTextColor(...BRAND.blueDeep);
        const linkW = doc.getTextWidth(linkText);
        doc.textWithLink(linkText, margin + 252, curY + 5.4, { url: pub.url });
        doc.setDrawColor(...BRAND.blue);
        doc.setLineWidth(0.22);
        doc.line(margin + 252, curY + 6.0, margin + 252 + linkW, curY + 6.0);
      } else {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.3);
        doc.setTextColor(...BRAND.inkMuted);
        doc.text('Publicado', margin + 252, curY + 5.4);
      }

      // Row hairline
      doc.setDrawColor(...BRAND.border);
      doc.setLineWidth(0.2);
      doc.line(margin, curY + rowH, margin + contentW, curY + rowH);

      curY += rowH;
    });

    curY += 7.5;
  }

  // ---- SECTIONS 02 & 03: SIDE-BY-SIDE BENTO CARDS (Tasks Left | Interventions Right) ----
  ensureSpace(48);

  const colGap = 5;
  const colW = (contentW - colGap) / 2; // 134 mm each
  const leftX = margin;
  const rightX = margin + colW + colGap;
  const splitStartY = curY;

  // Render Left Column: 02. Trabajo Realizado y Tareas Completadas
  drawSectionHeading(
    '02',
    'Trabajo Realizado y Tareas',
    `${data.completedWork.length} completadas`,
    leftX,
    splitStartY + 3,
    colW
  );

  // Render Right Column: 03. Intervenciones de Empresa
  drawSectionHeading(
    '03',
    'Intervenciones de Empresa',
    `${data.interventions.length} registradas`,
    rightX,
    splitStartY + 3,
    colW
  );

  let leftY = splitStartY + 8;
  let rightY = splitStartY + 8;

  // Left Items (Tasks)
  if (data.completedWork.length === 0) {
    doc.setFillColor(...BRAND.pearl);
    doc.setDrawColor(...BRAND.border);
    doc.setLineWidth(0.25);
    doc.roundedRect(leftX, leftY, colW, 18, 3.5, 3.5, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...BRAND.inkSecondary);
    doc.text('Sin tareas cerradas en esta semana.', leftX + colW / 2, leftY + 10.5, {
      align: 'center',
    });
    leftY += 20;
  } else {
    data.completedWork.forEach((w) => {
      if (leftY + 14 > pageHeight - 15) {
        doc.addPage('a4', 'landscape');
        doc.setFillColor(...BRAND.white);
        doc.rect(0, 0, pageWidth, pageHeight, 'F');
        drawMasthead(doc, logoBlack, weekLabel, 'Detalle Operativo · Trabajo Realizado', pageWidth, margin);
        leftY = 24;
        rightY = 24;
      }

      const itemH = 12.5;
      doc.setFillColor(...BRAND.pearl);
      doc.setDrawColor(...BRAND.border);
      doc.setLineWidth(0.25);
      doc.roundedRect(leftX, leftY, colW, itemH, 3, 3, 'FD');

      // Soulmar Blue Check Circle
      doc.setFillColor(...BRAND.blue);
      doc.circle(leftX + 5.8, leftY + itemH / 2, 2.2, 'F');
      doc.setDrawColor(...BRAND.white);
      doc.setLineWidth(0.45);
      doc.line(leftX + 4.9, leftY + itemH / 2, leftX + 5.6, leftY + itemH / 2 + 0.8);
      doc.line(leftX + 5.6, leftY + itemH / 2 + 0.8, leftX + 6.9, leftY + itemH / 2 - 0.8);

      // Title
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(...BRAND.obsidian);
      doc.text(truncateToWidth(doc, w.title, colW - 14), leftX + 10.5, leftY + 5.3);

      // Sub-info
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(...BRAND.inkSecondary);
      const subText = `${getShortPersonName(w.assigneeName)} · ${formatShortDate(w.date)}${w.fichaTitle ? ` · Ficha: ${w.fichaTitle}` : ''}`;
      doc.text(truncateToWidth(doc, subText, colW - 14), leftX + 10.5, leftY + 9.8);

      leftY += itemH + 2.4;
    });
  }

  // Right Items (Interventions)
  if (data.interventions.length === 0) {
    doc.setFillColor(...BRAND.blueIce);
    doc.setDrawColor(...BRAND.blueBorder);
    doc.setLineWidth(0.25);
    doc.roundedRect(rightX, rightY, colW, 18, 3.5, 3.5, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...BRAND.blueDeep);
    doc.text('Sin intervenciones corporativas en esta semana.', rightX + colW / 2, rightY + 10.5, {
      align: 'center',
    });
  } else {
    data.interventions.forEach((item) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.4);
      const cleanSummary = (item.summary || '').replace(/\s+/g, ' ').trim();
      const summaryLines: string[] = cleanSummary
        ? doc.splitTextToSize(cleanSummary, colW - 9.5).slice(0, 3)
        : [];
      const lineStep = 3.7;
      const summaryStartOffset = 16.0;
      const dividerOffset =
        summaryLines.length > 0
          ? summaryStartOffset + (summaryLines.length - 1) * lineStep + 3.4
          : 14.4;
      const footerTextOffset = dividerOffset + 4.3;
      const cardH = footerTextOffset + 3.0;

      if (rightY + cardH > pageHeight - 15) {
        doc.addPage('a4', 'landscape');
        doc.setFillColor(...BRAND.white);
        doc.rect(0, 0, pageWidth, pageHeight, 'F');
        drawMasthead(doc, logoBlack, weekLabel, 'Detalle Operativo · Intervenciones', pageWidth, margin);
        rightY = 24;
      }

      doc.setFillColor(...BRAND.blueIce);
      doc.setDrawColor(...BRAND.blueBorder);
      doc.setLineWidth(0.25);
      doc.roundedRect(rightX, rightY, colW, cardH, 3.2, 3.2, 'FD');

      // Category dark blue pill
      const catText = (item.category || 'GENERAL').toUpperCase();
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6);
      const catW = doc.getTextWidth(catText) + 5;
      doc.setFillColor(...BRAND.blueDeep);
      doc.roundedRect(rightX + 4.5, rightY + 3.4, catW, 4.2, 2.1, 2.1, 'F');
      doc.setTextColor(...BRAND.white);
      doc.text(catText, rightX + 4.5 + catW / 2, rightY + 6.3, { align: 'center' });

      // Date right aligned
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.8);
      doc.setTextColor(...BRAND.blueMid);
      doc.text(formatShortDate(item.date), rightX + colW - 4.5, rightY + 6.3, { align: 'right' });

      // Title
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.4);
      doc.setTextColor(...BRAND.obsidian);
      doc.text(truncateToWidth(doc, item.title, colW - 9), rightX + 4.5, rightY + 11.6);

      // Summary lines (explicit per-line spacing so baseline math is 100% deterministic)
      if (summaryLines.length > 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.4);
        doc.setTextColor(...BRAND.inkSecondary);
        summaryLines.forEach((line, lineIdx) => {
          doc.text(line, rightX + 4.5, rightY + summaryStartOffset + lineIdx * lineStep);
        });
      }

      // Subtle card footer divider
      doc.setDrawColor(...BRAND.blueBorder);
      doc.setLineWidth(0.2);
      doc.line(rightX + 4.5, rightY + dividerOffset, rightX + colW - 4.5, rightY + dividerOffset);

      // Assignee bottom line
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.8);
      doc.setTextColor(...BRAND.blueDeep);
      doc.text(
        `Ejecutado por ${getShortPersonName(item.assigneeName)}`,
        rightX + 4.5,
        rightY + footerTextOffset
      );

      if (item.evidenceUrl) {
        const evText = 'Ver evidencia';
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.8);
        doc.setTextColor(...BRAND.blueDeep);
        const evW = doc.getTextWidth(evText);
        const evX = rightX + colW - 4.5 - evW;
        doc.textWithLink(evText, evX, rightY + footerTextOffset, {
          url: item.evidenceUrl,
        });
        doc.setDrawColor(...BRAND.blue);
        doc.setLineWidth(0.22);
        doc.line(evX, rightY + footerTextOffset + 0.6, evX + evW, rightY + footerTextOffset + 0.6);
      }

      rightY += cardH + 2.8;
    });
  }

  // ==========================================================================
  // FOOTERS ON EVERY PAGE
  // ==========================================================================
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    drawFooter(doc, data.generatedAt, i, totalPages, pageWidth, pageHeight, margin);
  }

  const filename = `Soulmar_Informe_Semanal_${data.mondayStr}.pdf`;
  doc.save(filename);
}
