import type React from 'react';
import type { FinanceExpenseCategory, FinanceVasijaIcon } from '@/types/soulmar';
import {
  PiggyBank,
  Shield,
  Sparkles,
  Briefcase,
  Heart,
  GraduationCap,
  Plane,
  Home,
  TrendingUp,
  Landmark,
} from 'lucide-react';

export const TITHE_PERCENT = 10;

export const SOULMAR_PALETTE = {
  azulNiebla: '#8DA9C3',
  salvia: '#C9CAA4',
  ambar: '#FFC876',
  grafito: '#131314',
  perla: '#DFDEDE',
  azulElectrico: '#067EFC',
  lavanda: '#A78BF7',
  lima: '#C1FF38',
} as const;

export const VASIJA_PRIMARY_COLORS: Array<{ hex: string; label: string; role: string }> = [
  { hex: '#8DA9C3', label: 'Azul Niebla', role: 'Confianza y acción' },
  { hex: '#C9CAA4', label: 'Salvia', role: 'Equilibrio' },
  { hex: '#FFC876', label: 'Ámbar', role: 'Calidez' },
  { hex: '#131314', label: 'Grafito', role: 'Profundidad' },
  { hex: '#DFDEDE', label: 'Perla', role: 'Base neutra' },
];

export const VASIJA_SECONDARY_COLORS: Array<{ hex: string; label: string; role: string }> = [
  { hex: '#067EFC', label: 'Azul Eléctrico', role: 'Acción' },
  { hex: '#A78BF7', label: 'Lavanda', role: 'Energía digital' },
  { hex: '#C1FF38', label: 'Lima', role: 'Vitalidad' },
];

export const ALL_SOULMAR_SWATCHES = [...VASIJA_PRIMARY_COLORS, ...VASIJA_SECONDARY_COLORS];

export const VASIJA_ICON_LIST: Array<{
  id: FinanceVasijaIcon;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'piggy', label: 'Ahorro', Icon: PiggyBank },
  { id: 'shield', label: 'Reserva', Icon: Shield },
  { id: 'sparkles', label: 'Propósito', Icon: Sparkles },
  { id: 'briefcase', label: 'Negocio', Icon: Briefcase },
  { id: 'heart', label: 'Bienestar', Icon: Heart },
  { id: 'graduation', label: 'Formación', Icon: GraduationCap },
  { id: 'plane', label: 'Viajes', Icon: Plane },
  { id: 'home', label: 'Hogar', Icon: Home },
  { id: 'trending', label: 'Inversión', Icon: TrendingUp },
  { id: 'landmark', label: 'Impuestos', Icon: Landmark },
];

export const VASIJA_PRESETS: Array<{
  name: string;
  percentage: number;
  color: string;
  icon: FinanceVasijaIcon;
  description: string;
}> = [
  {
    name: 'Ahorro & Reserva',
    percentage: 20,
    color: SOULMAR_PALETTE.azulNiebla,
    icon: 'piggy',
    description: 'Fondo de tranquilidad y liquidez',
  },
  {
    name: 'Inversión Soulmar',
    percentage: 15,
    color: SOULMAR_PALETTE.lavanda,
    icon: 'trending',
    description: 'Crecimiento, equipo y tecnología',
  },
  {
    name: 'Impuestos & Legal',
    percentage: 15,
    color: SOULMAR_PALETTE.ambar,
    icon: 'landmark',
    description: 'Provisión fiscal y contable',
  },
  {
    name: 'Bienestar Personal',
    percentage: 25,
    color: SOULMAR_PALETTE.salvia,
    icon: 'heart',
    description: 'Estilo de vida y calma financiera',
  },
  {
    name: 'Formación Clínica',
    percentage: 10,
    color: SOULMAR_PALETTE.azulElectrico,
    icon: 'graduation',
    description: 'Cursos, libros y especialización',
  },
];

export const EXPENSE_CATEGORIES: Array<{
  id: FinanceExpenseCategory;
  label: string;
  dot: string;
}> = [
  { id: 'operacion', label: 'Operación & Software', dot: SOULMAR_PALETTE.azulElectrico },
  { id: 'marketing', label: 'Marketing & Contenido', dot: SOULMAR_PALETTE.lavanda },
  { id: 'consultorio', label: 'Consultorio & Clínica', dot: SOULMAR_PALETTE.salvia },
  { id: 'impuestos', label: 'Impuestos & Legal', dot: SOULMAR_PALETTE.ambar },
  { id: 'formacion', label: 'Formación', dot: SOULMAR_PALETTE.azulNiebla },
  { id: 'otros', label: 'Otros', dot: SOULMAR_PALETTE.grafito },
];

export const APP_EXPENSE_LOGOS: Array<{
  id: string;
  name: string;
  url: string;
}> = [
  { id: 'claude', name: 'Claude', url: '/assets/app-logos/claude.png' },
  { id: 'chatgpt', name: 'ChatGPT', url: '/assets/app-logos/chatgpt.png' },
  { id: 'google', name: 'Google', url: '/assets/app-logos/google.png' },
  { id: 'antigravity', name: 'Antigravity', url: '/assets/app-logos/antigravity.png' },
  { id: 'capcut', name: 'CapCut', url: '/assets/app-logos/capcut.png' },
  { id: 'canva', name: 'Canva', url: '/assets/app-logos/canva.png' },
  { id: 'instagram', name: 'Instagram', url: '/assets/app-logos/instagram.png' },
  { id: 'meta', name: 'Meta', url: '/assets/app-logos/meta.png' },
  { id: 'whatsapp', name: 'WhatsApp', url: '/assets/app-logos/whatsapp.png' },
];

export const MONTH_NAMES_ES = [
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

export const WEEKDAYS_SHORT_ES = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];

export const GOAL_DURATION_PRESETS: Array<{ months: number; label: string }> = [
  { months: 3, label: '3 meses' },
  { months: 6, label: '6 meses' },
  { months: 12, label: '1 año' },
  { months: 24, label: '2 años' },
  { months: 36, label: '3 años' },
];

export const GOAL_AMOUNT_PRESETS: Array<{ amount: number; label: string }> = [
  { amount: 500000, label: '$500k' },
  { amount: 1000000, label: '$1M' },
  { amount: 2000000, label: '$2M' },
  { amount: 5000000, label: '$5M' },
];
