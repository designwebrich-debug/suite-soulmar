import React from 'react';
import {
  PiggyBank,
  GraduationCap,
  ShieldCheck,
  HeartHandshake,
  Sparkles,
  Briefcase,
  Cpu,
  Landmark,
  Wallet,
  TrendingUp,
  Layers,
  Plane,
  Home,
} from 'lucide-react';
import type { FinanceVasijaIcon } from '@/types/soulmar';
import type {
  AgendaStatus,
  PaymentFinancialStatus,
  PeriodStatus,
  MaaserDeliveryStatus,
  ExpenseClassificationCode,
} from '@/types/finance';

export function formatCOP(amount: number): string {
  const safe = Math.round(Number(amount) || 0);
  const abs = Math.abs(safe);
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return safe < 0 ? `-$${formatted} COP` : `$${formatted} COP`;
}

export function formatCOPCompact(amount: number): string {
  const safe = Math.round(Number(amount) || 0);
  const abs = Math.abs(safe);
  const sign = safe < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}$${(abs / 1_000_000).toFixed(1).replace('.', ',')}M`;
  }
  if (abs >= 1_000) {
    return `${sign}$${Math.round(abs / 1_000)}k`;
  }
  return `${sign}$${abs}`;
}

export function formatUSDFromCents(cents: number): string {
  const safe = Math.round(Number(cents) || 0);
  const abs = Math.abs(safe);
  const whole = Math.floor(abs / 100);
  const rem = String(abs % 100).padStart(2, '0');
  const formatted = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return safe < 0 ? `-USD $${formatted}.${rem}` : `USD $${formatted}.${rem}`;
}

export function formatPercent(value: number, decimals = 2): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe.toFixed(decimals).replace('.', ',')}%`;
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const names = [
    'Enero',
    'Febrero',
    'Marzo',
    'Abril',
    'Mayo',
    'Junio',
    'Julio',
    'Agosto',
    'Septiembre',
    'Octubre',
    'Noviembre',
    'Diciembre',
  ];
  if (!y || !m || m < 1 || m > 12) return monthKey;
  return `${names[m - 1]} de ${y}`;
}

export function formatShortMonth(monthKey: string): string {
  const [, m] = monthKey.split('-').map(Number);
  const names = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  if (!m || m < 1 || m > 12) return monthKey;
  return names[m - 1];
}

export function formatShortDate(isoDate?: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const m = Number(parts[1]);
  const d = Number(parts[2]);
  if (!m || m < 1 || m > 12) return isoDate;
  return `${d} ${months[m - 1]} ${parts[0]}`;
}

export const VESSEL_ICON_OPTIONS: Array<{
  id: FinanceVasijaIcon;
  label: string;
}> = [
  { id: 'piggy', label: 'Ahorro' },
  { id: 'graduation', label: 'Formación' },
  { id: 'trending', label: 'Crecimiento' },
  { id: 'shield', label: 'Emergencia' },
  { id: 'briefcase', label: 'Operación' },
  { id: 'sparkles', label: 'Tecnología' },
  { id: 'heart', label: 'Propósito' },
  { id: 'landmark', label: 'Patrimonio' },
];

export const VESSEL_COLOR_PALETTE = [
  '#8DA9C4', // Azul oficial Soulmar
  '#067EFC', // Apple Blue
  '#10B981', // Esmeralda
  '#6366F1', // Índigo
  '#D4A853', // Dorado sobrio
  '#A855F7', // Violeta
  '#F59E0B', // Ámbar
  '#14B8A6', // Teal
];

export function renderVesselIcon(icon: FinanceVasijaIcon | string, className = 'w-4 h-4') {
  switch (icon) {
    case 'graduation':
      return <GraduationCap className={className} />;
    case 'trending':
      return <TrendingUp className={className} />;
    case 'shield':
      return <ShieldCheck className={className} />;
    case 'heart':
      return <HeartHandshake className={className} />;
    case 'sparkles':
      return <Cpu className={className} />;
    case 'briefcase':
      return <Briefcase className={className} />;
    case 'landmark':
      return <Landmark className={className} />;
    case 'home':
      return <Home className={className} />;
    case 'plane':
      return <Plane className={className} />;
    case 'piggy':
      return <PiggyBank className={className} />;
    case 'wallet':
      return <Wallet className={className} />;
    case 'layers':
      return <Layers className={className} />;
    default:
      return <Sparkles className={className} />;
  }
}

export const AGENDA_STATUS_LABELS: Record<AgendaStatus, string> = {
  agendada: 'Agendada',
  confirmada: 'Confirmada',
  realizada: 'Realizada',
  cancelada: 'Cancelada',
  inasistencia: 'Inasistencia',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentFinancialStatus, string> = {
  pendiente_pago: 'Pendiente de pago',
  pago_parcial: 'Pago parcial',
  pagada: 'Pagada',
  reembolsada_parcial: 'Reembolso parcial',
  reembolsada: 'Reembolsada',
  contracargo: 'Contracargo',
};

export const PERIOD_STATUS_LABELS: Record<PeriodStatus, string> = {
  abierto: 'Abierto',
  en_revision: 'En revisión',
  cerrado: 'Cerrado',
};

export const MAASER_STATUS_LABELS: Record<MaaserDeliveryStatus, string> = {
  pendiente: 'Pendiente',
  parcialmente_entregado: 'Parcialmente entregado',
  entregado: 'Entregado',
  entregado_en_exceso: 'Entregado en exceso',
  en_revision: 'En revisión',
};

export const EXPENSE_CLASSIFICATION_SHORT: Record<ExpenseClassificationCode, string> = {
  A: 'Costo del servicio',
  B: 'Gasto operativo',
  C: 'Marketing y pauta',
  D: 'Tecnología y software',
  E: 'Honorarios profesionales',
  F: 'Comisiones financieras',
  G: 'Obligaciones tributarias',
  H: 'Activos e inversiones',
  I: 'Reserva interna',
  J: 'Distribución utilidades',
  K: 'Retiro personal',
  L: 'Diezmo',
  M: 'Ofrenda voluntaria',
};

export const EXPENSE_CLASSIFICATION_FULL: Record<ExpenseClassificationCode, string> = {
  A: 'Costos de prestación del servicio',
  B: 'Gastos operativos',
  C: 'Marketing y publicidad ejecutada',
  D: 'Tecnología y software',
  E: 'Honorarios profesionales reales',
  F: 'Comisiones financieras',
  G: 'Obligaciones tributarias verificadas',
  H: 'Activos e inversiones',
  I: 'Reservas internas',
  J: 'Distribución de utilidades',
  K: 'Retiros personales',
  L: 'Diezmos',
  M: 'Ofrendas voluntarias',
};
