'use client';

import React from 'react';
import { PiggyBank } from 'lucide-react';
import type { FinanceVasijaIcon } from '@/types/soulmar';
import { VASIJA_ICON_LIST } from './constants';

export const formatCOP = (val: number): string => {
  const rounded = Math.round(val);
  const abs = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return rounded < 0 ? `-$${abs} COP` : `$${abs} COP`;
};

export const formatThousands = (digits: string): string => {
  const clean = digits.replace(/\D/g, '');
  if (!clean) return '';
  return clean.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};

export const formatShortDate = (ymd: string): string => {
  if (!ymd) return '';
  const parts = ymd.split('-');
  if (parts.length !== 3) return ymd;
  const d = new Date(
    Date.UTC(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10), 12, 0, 0)
  );
  return new Intl.DateTimeFormat('es-CO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d);
};

export const formatCompactDate = (ymd: string, includeYear = false): string => {
  if (!ymd) return '';
  const parts = ymd.split('-');
  if (parts.length !== 3) return ymd;
  const year = parseInt(parts[0], 10);
  const monthIdx = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  const d = new Date(Date.UTC(year, monthIdx, day, 12, 0, 0));
  const monthLabel = new Intl.DateTimeFormat('es-CO', {
    month: 'short',
    timeZone: 'UTC',
  })
    .format(d)
    .replace(/\.$/, '');
  return includeYear ? `${day} ${monthLabel} '${String(year).slice(-2)}` : `${day} ${monthLabel}`;
};

export const addMonthsYmd = (ymd: string, months: number): string => {
  const parts = (ymd || '').split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return ymd;
  const [y, m, d] = parts;
  const targetMonthIndex = m - 1 + months;
  const targetYear = y + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
  const safeDay = Math.min(d, lastDay);
  return `${targetYear}-${String(normalizedMonth + 1).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
};

export const diffDaysYmd = (fromYmd: string, toYmd: string): number => {
  const p1 = (fromYmd || '').split('-').map(Number);
  const p2 = (toYmd || '').split('-').map(Number);
  if (p1.length !== 3 || p2.length !== 3) return 0;
  const t1 = Date.UTC(p1[0], (p1[1] || 1) - 1, p1[2] || 1);
  const t2 = Date.UTC(p2[0], (p2[1] || 1) - 1, p2[2] || 1);
  return Math.round((t2 - t1) / 86400000);
};

export function renderVasijaIcon(iconId: FinanceVasijaIcon, className = 'w-5 h-5') {
  const found = VASIJA_ICON_LIST.find((i) => i.id === iconId);
  const Comp = found?.Icon || PiggyBank;
  return <Comp className={className} />;
}

export function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '').toLowerCase();
  if (clean === 'a78bf7') return false;
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.58;
}

export function formatGoalDuration(months: number): string {
  const safe = Math.max(1, Math.round(months));
  if (safe < 12) return `${safe} ${safe === 1 ? 'mes' : 'meses'}`;
  const years = Math.floor(safe / 12);
  const rem = safe % 12;
  const yearsLabel = `${years} ${years === 1 ? 'año' : 'años'}`;
  if (rem === 0) return yearsLabel;
  return `${yearsLabel} y ${rem} ${rem === 1 ? 'mes' : 'meses'}`;
}

export function buildRoundedDonutArcPath(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startDeg: number,
  endDeg: number,
  cornerRadius = 6
): string {
  const spanDeg = endDeg - startDeg;
  if (spanDeg <= 0.1) return '';

  const degToRad = (d: number) => ((d - 90) * Math.PI) / 180;
  const pt = (r: number, rad: number) =>
    `${(cx + r * Math.cos(rad)).toFixed(2)} ${(cy + r * Math.sin(rad)).toFixed(2)}`;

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

  const largeArcOut = outEnd - outStart > Math.PI ? 1 : 0;
  const largeArcIn = inEnd - inStart > Math.PI ? 1 : 0;

  return [
    `M ${pt(outerR, outStart)}`,
    `A ${outerR} ${outerR} 0 ${largeArcOut} 1 ${pt(outerR, outEnd)}`,
    `Q ${pt(outerR, endRad)} ${pt(outerR - cr, endRad)}`,
    `L ${pt(innerR + cr, endRad)}`,
    `Q ${pt(innerR, endRad)} ${pt(innerR, inEnd)}`,
    `A ${innerR} ${innerR} 0 ${largeArcIn} 0 ${pt(innerR, inStart)}`,
    `Q ${pt(innerR, startRad)} ${pt(innerR + cr, startRad)}`,
    `L ${pt(outerR - cr, startRad)}`,
    `Q ${pt(outerR, startRad)} ${pt(outerR, outStart)}`,
    'Z',
  ].join(' ');
}
