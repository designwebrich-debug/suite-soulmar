'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { CONTENT_FORMATS } from '@/lib/constants';
import {
  X,
  Calendar as CalendarIcon,
  Clock,
  Layers,
  Check,
  Plus,
  ArrowRight,
  Globe,
  ListTodo,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Search,
} from 'lucide-react';
import {
  getBogotaDateString,
  parseBogotaDate,
  formatLongDate,
  formatShortDate,
} from '@/lib/date-utils';

interface ScheduleDeliveryModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultDate?: string;
  defaultFichaId?: string;
}

// Authentic Vector SVG Brand Glyphs with official proportions
function InstagramIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
    </svg>
  );
}

function YouTubeIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
    </svg>
  );
}

function TikTokIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.24 1.07-.14 1.61.24 1.64 1.82 2.86 3.46 2.71 1.34-.04 2.53-.94 2.88-2.23.14-.53.18-1.08.18-1.63V.02z" />
    </svg>
  );
}

function LinkedInIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
    </svg>
  );
}

function FacebookIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
    </svg>
  );
}

// Brand channels configuration - Apple HIG: Clean uniform canvas with subtle brand accent
const CHANNELS_CONFIG = [
  {
    id: 'instagram',
    name: 'Instagram',
    icon: InstagramIcon,
    color: '#E4405F',
    activeRing: 'border-[#E4405F] shadow-[0_4px_16px_rgba(228,64,95,0.22)]',
    badgeBg: 'bg-[#E4405F]',
  },
  {
    id: 'youtube',
    name: 'YouTube',
    icon: YouTubeIcon,
    color: '#FF0000',
    activeRing: 'border-[#FF0000] shadow-[0_4px_16px_rgba(255,0,0,0.22)]',
    badgeBg: 'bg-[#FF0000]',
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    icon: TikTokIcon,
    color: '#2563EB',
    activeRing: 'border-[#2563EB] shadow-[0_4px_16px_rgba(37,99,235,0.22)]',
    badgeBg: 'bg-[#2563EB]',
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    icon: LinkedInIcon,
    color: '#0A66C2',
    activeRing: 'border-[#0A66C2] shadow-[0_4px_16px_rgba(10,102,194,0.22)]',
    badgeBg: 'bg-[#0A66C2]',
  },
  {
    id: 'facebook',
    name: 'Facebook',
    icon: FacebookIcon,
    color: '#1877F2',
    activeRing: 'border-[#1877F2] shadow-[0_4px_16px_rgba(24,119,242,0.22)]',
    badgeBg: 'bg-[#1877F2]',
  },
  {
    id: 'web',
    name: 'Blog Web',
    icon: Globe,
    color: '#10B981',
    activeRing: 'border-[#10B981] shadow-[0_4px_16px_rgba(16,185,129,0.22)]',
    badgeBg: 'bg-[#10B981]',
  },
];

// 12-hour converter helpers
function parse24to12(time24: string) {
  const [hStr, mStr] = (time24 || '18:00').split(':');
  let h = parseInt(hStr || '18', 10);
  const m = mStr ? mStr.slice(0, 2) : '00';
  const period: 'AM' | 'PM' = h >= 12 ? 'PM' : 'AM';
  if (h === 0) h = 12;
  else if (h > 12) h -= 12;
  return {
    hour: String(h).padStart(2, '0'),
    minute: m.padStart(2, '0'),
    period,
  };
}

function format12to24(hourStr: string, minStr: string, period: 'AM' | 'PM') {
  let h = parseInt(hourStr || '12', 10);
  if (isNaN(h) || h < 1) h = 12;
  if (h > 12) h = 12;
  let m = parseInt(minStr || '00', 10);
  if (isNaN(m) || m < 0) m = 0;
  if (m > 59) m = 59;

  let h24 = h;
  if (period === 'AM') {
    if (h === 12) h24 = 0;
  } else {
    if (h !== 12) h24 = h + 12;
  }
  return `${String(h24).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function ScheduleDeliveryModal({
  isOpen,
  onClose,
  defaultDate,
  defaultFichaId,
}: ScheduleDeliveryModalProps) {
  const {
    fichas,
    profiles,
    currentUser,
    updateChannelSchedule,
    updateFicha,
    createQuickFicha,
    createTask,
    showToast,
  } = useSoulmar();

  const todayBogota = getBogotaDateString();

  // Mode: 'nueva' vs 'existente'
  const [mode, setMode] = useState<'nueva' | 'existente'>('nueva');

  // Existing ficha selection
  const [selectedFichaId, setSelectedFichaId] = useState<string>(
    defaultFichaId || (fichas.length > 0 ? fichas[0].id : '')
  );
  const [isFichaDropdownOpen, setIsFichaDropdownOpen] = useState(false);
  const [fichaSearchQuery, setFichaSearchQuery] = useState('');
  const fichaDropdownRef = useRef<HTMLDivElement>(null);

  // New piece fields (Title & Subtitle)
  const [newTitle, setNewTitle] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [newFormat, setNewFormat] = useState('Reel');

  // Channel, Date, Time & Assignee
  const [selectedChannel, setSelectedChannel] = useState('instagram');
  const [scheduledDate, setScheduledDate] = useState(defaultDate || todayBogota);
  const [scheduledTime, setScheduledTime] = useState('18:00');

  // Exact 12h Time State (Hour, Minute, AM/PM)
  const [timeHour, setTimeHour] = useState('06');
  const [timeMinute, setTimeMinute] = useState('00');
  const [timePeriod, setTimePeriod] = useState<'AM' | 'PM'>('PM');

  const [assigneeId, setAssigneeId] = useState(currentUser?.id || 'rich-moshe');
  const [createProductionTask, setCreateProductionTask] = useState(true);

  // Calendar navigation state (year & month)
  const initialDateObj = parseBogotaDate(defaultDate || todayBogota);
  const [currentYear, setCurrentYear] = useState(initialDateObj.getUTCFullYear());
  const [currentMonth, setCurrentMonth] = useState(initialDateObj.getUTCMonth());

  const prevIsOpenRef = useRef(false);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (fichaDropdownRef.current && !fichaDropdownRef.current.contains(e.target as Node)) {
        setIsFichaDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Sync state ONLY when modal transitions from closed to open
  useEffect(() => {
    if (isOpen && !prevIsOpenRef.current) {
      const activeDate = defaultDate || todayBogota;
      setScheduledDate(activeDate);
      const parsed = parseBogotaDate(activeDate);
      setCurrentYear(parsed.getUTCFullYear());
      setCurrentMonth(parsed.getUTCMonth());
      setAssigneeId(currentUser?.id || 'rich-moshe');
      setIsFichaDropdownOpen(false);
      setFichaSearchQuery('');
      setNewTitle('');
      setNewSubtitle('');

      // Default time: 06:00 PM
      setTimeHour('06');
      setTimeMinute('00');
      setTimePeriod('PM');
      setScheduledTime('18:00');

      if (defaultFichaId) {
        setSelectedFichaId(defaultFichaId);
        setMode('existente');
      } else if (fichas.length > 0) {
        setSelectedFichaId(fichas[0].id);
      }
    }
    prevIsOpenRef.current = isOpen;
  }, [isOpen, defaultDate, defaultFichaId, currentUser, fichas, todayBogota]);

  if (!isOpen) return null;

  // Quick date calculators
  const getOffsetDate = (days: number): string => {
    const d = parseBogotaDate(todayBogota);
    d.setUTCDate(d.getUTCDate() + days);
    return getBogotaDateString(d);
  };

  const getNextMonday = (): string => {
    const d = parseBogotaDate(todayBogota);
    const day = d.getUTCDay();
    const daysUntilNextMon = day === 0 ? 1 : 8 - day;
    d.setUTCDate(d.getUTCDate() + daysUntilNextMon);
    return getBogotaDateString(d);
  };

  const quickDates = [
    { label: 'Hoy', date: todayBogota },
    { label: 'Mañana', date: getOffsetDate(1) },
    { label: 'En 2 días', date: getOffsetDate(2) },
    { label: 'Próx. Lunes', date: getNextMonday() },
  ];

  // Calendar month navigation
  const prevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  // Generate days for custom Apple Calendar
  const monthName = new Intl.DateTimeFormat('es-CO', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(currentYear, currentMonth, 1)));

  const firstDayOfMonth = new Date(Date.UTC(currentYear, currentMonth, 1)).getUTCDay();
  const startingDayIndex = (firstDayOfMonth + 6) % 7;
  const daysInCurrentMonth = new Date(Date.UTC(currentYear, currentMonth + 1, 0)).getUTCDate();

  const calendarDays: Array<{
    dateStr: string;
    dayNum: number;
    isCurrentMonth: boolean;
  }> = [];

  const prevMonthTotalDays = new Date(Date.UTC(currentYear, currentMonth, 0)).getUTCDate();
  for (let i = startingDayIndex - 1; i >= 0; i--) {
    const day = prevMonthTotalDays - i;
    const m = currentMonth === 0 ? 12 : currentMonth;
    const y = currentMonth === 0 ? currentYear - 1 : currentYear;
    const dateStr = `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    calendarDays.push({ dateStr, dayNum: day, isCurrentMonth: false });
  }

  for (let d = 1; d <= daysInCurrentMonth; d++) {
    const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    calendarDays.push({ dateStr, dayNum: d, isCurrentMonth: true });
  }

  const remainingCells = (7 - (calendarDays.length % 7)) % 7;
  for (let n = 1; n <= remainingCells; n++) {
    const m = currentMonth === 11 ? 1 : currentMonth + 2;
    const y = currentMonth === 11 ? currentYear + 1 : currentYear;
    const dateStr = `${y}-${String(m).padStart(2, '0')}-${String(n).padStart(2, '0')}`;
    calendarDays.push({ dateStr, dayNum: n, isCurrentMonth: false });
  }

  const handleSelectDate = (dateStr: string) => {
    setScheduledDate(dateStr);
    const parsed = parseBogotaDate(dateStr);
    setCurrentYear(parsed.getUTCFullYear());
    setCurrentMonth(parsed.getUTCMonth());
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    let targetFichaId = selectedFichaId;
    let finalTitle = '';

    // Compute final 24h time from user selected 12h + AM/PM
    const final24 = format12to24(timeHour, timeMinute, timePeriod);

    if (mode === 'nueva') {
      const cleanTitle = newTitle.trim();
      if (!cleanTitle) {
        showToast('Escribe el título de la entrega');
        return;
      }
      finalTitle = cleanTitle;
      const createdFicha = createQuickFicha({
        title: cleanTitle,
        subtitle: newSubtitle.trim() || undefined,
        format: newFormat,
        assigneeId,
        channels: {
          [selectedChannel]: {
            channelId: selectedChannel,
            status: 'programada',
            scheduledDate,
            scheduledTime: final24,
          },
        },
      });
      targetFichaId = createdFicha.id;
    } else {
      const existing = fichas.find((f) => f.id === selectedFichaId);
      if (!existing) {
        showToast('Selecciona una pieza existente');
        return;
      }
      finalTitle = existing.title;
      if (newSubtitle.trim()) {
        updateFicha(targetFichaId, { subtitle: newSubtitle.trim() });
      }
      // Schedule channel in Ficha & Calendar
      updateChannelSchedule(targetFichaId, selectedChannel, {
        scheduledDate,
        scheduledTime: final24,
      });
    }

    // Linked production task in "Tareas pendientes"
    if (createProductionTask) {
      const channelObj = CHANNELS_CONFIG.find((ch) => ch.id === selectedChannel);
      const channelLabel = channelObj ? channelObj.name : selectedChannel;
      createTask({
        title: `Publicar en ${channelLabel}: ${finalTitle}`,
        assigneeId,
        dueDate: scheduledDate,
        fichaId: targetFichaId,
        isRolledOverToCurrentWeek: false,
      });
    }

    const channelObj = CHANNELS_CONFIG.find((ch) => ch.id === selectedChannel);
    const channelLabel = channelObj ? channelObj.name : selectedChannel;
    showToast(`Evento creado: ${channelLabel} · ${formatShortDate(scheduledDate)} ${timeHour}:${timeMinute} ${timePeriod}`);

    setNewTitle('');
    setNewSubtitle('');
    onClose();
  };

  const selectedFicha = fichas.find((f) => f.id === selectedFichaId);
  const filteredFichas = fichas.filter((f) =>
    f.title.toLowerCase().includes(fichaSearchQuery.toLowerCase()) ||
    f.format.toLowerCase().includes(fichaSearchQuery.toLowerCase())
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/50 dark:bg-black/75 backdrop-blur-md animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-[540px] bg-white/95 dark:bg-[#1C1C1E]/95 backdrop-blur-2xl rounded-[32px] border border-black/[0.08] dark:border-white/[0.12] shadow-[0_24px_70px_rgba(0,0,0,0.18)] dark:shadow-[0_24px_80px_rgba(0,0,0,0.65)] overflow-hidden flex flex-col max-h-[92vh]">

        {/* Apple Modal Header */}
        <div className="px-6 pt-5 pb-3 flex items-center justify-between shrink-0 border-b border-black/[0.03] dark:border-white/[0.04]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-white/[0.08] flex items-center justify-center text-neutral-900 dark:text-neutral-100 shadow-2xs">
              <CalendarIcon className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-[17px] font-semibold tracking-tight text-neutral-900 dark:text-neutral-100 leading-tight">
                Crear eventos
              </h2>
              <p className="text-[11px] font-medium text-neutral-400 dark:text-neutral-500">
                Agenda de eventos · Suite Soulmar
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-neutral-100 dark:bg-white/[0.08] text-neutral-500 hover:text-neutral-900 dark:hover:text-white flex items-center justify-center transition-all hover:scale-105 active:scale-95 cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Apple Segmented Switcher (Nueva vs Existente) */}
        <div className="px-6 pt-4 pb-2 shrink-0">
          <div className="p-1 rounded-full bg-neutral-100 dark:bg-white/[0.06] flex items-center border border-black/[0.03] dark:border-white/[0.04]">
            <button
              type="button"
              onClick={() => setMode('nueva')}
              className={`flex-1 py-1.5 rounded-full text-[12px] font-medium transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                mode === 'nueva'
                  ? 'bg-white dark:bg-[#2C2C2E] text-neutral-900 dark:text-white shadow-xs font-semibold'
                  : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nueva entrega</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('existente')}
              className={`flex-1 py-1.5 rounded-full text-[12px] font-medium transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                mode === 'existente'
                  ? 'bg-white dark:bg-[#2C2C2E] text-neutral-900 dark:text-white shadow-xs font-semibold'
                  : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Ficha existente ({fichas.length})</span>
            </button>
          </div>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="px-6 py-3 overflow-y-auto space-y-4 text-left flex-1 custom-scrollbar">

          {/* 1. TITLE INPUT & SUBTITLE / EXISTING SELECTOR (Apple Flat Minimal) */}
          <div className="bg-neutral-50/80 dark:bg-white/[0.03] rounded-2xl p-4 border border-black/[0.04] dark:border-white/[0.06]">
            {mode === 'nueva' ? (
              <div className="space-y-2.5">
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="¿Cuál es el título o tema del evento?"
                  autoFocus
                  style={{ outline: 'none', border: 'none', boxShadow: 'none', backgroundColor: 'transparent' }}
                  className="w-full text-[17px] font-semibold text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400/80 dark:placeholder:text-neutral-500 bg-transparent !bg-transparent border-0 !border-0 outline-none p-0 focus:outline-none focus:ring-0 focus:border-0 leading-snug"
                />

                <input
                  type="text"
                  value={newSubtitle}
                  onChange={(e) => setNewSubtitle(e.target.value)}
                  placeholder="Añadir subtítulo o descripción breve (opcional)..."
                  style={{ outline: 'none', border: 'none', boxShadow: 'none', backgroundColor: 'transparent' }}
                  className="w-full text-[13px] font-normal text-neutral-600 dark:text-neutral-300 placeholder:text-neutral-400/70 dark:placeholder:text-neutral-500 bg-transparent !bg-transparent border-0 !border-0 outline-none p-0 focus:outline-none focus:ring-0 focus:border-0 leading-relaxed"
                />

                {/* Formats Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto pt-1 pb-0.5 no-scrollbar">
                  {CONTENT_FORMATS.slice(0, 6).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setNewFormat(fmt)}
                      className={`px-3 py-1 rounded-full text-[11px] font-medium shrink-0 transition-all cursor-pointer ${
                        newFormat === fmt
                          ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-semibold shadow-2xs'
                          : 'bg-white dark:bg-white/[0.06] text-neutral-600 dark:text-neutral-400 border border-black/[0.04] dark:border-white/[0.04] hover:bg-neutral-100 dark:hover:bg-white/[0.1]'
                      }`}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              /* Custom Apple Popover Dropdown for Existing Pieces */
              <div className="relative" ref={fichaDropdownRef}>
                <span className="text-[11px] font-medium text-neutral-400 dark:text-neutral-500 block mb-1.5">
                  Pieza editorial de tu biblioteca
                </span>

                <button
                  type="button"
                  onClick={() => setIsFichaDropdownOpen(!isFichaDropdownOpen)}
                  className="w-full bg-white dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/[0.1] rounded-xl px-3.5 py-2.5 flex items-center justify-between text-left transition-all hover:border-black/20 dark:hover:border-white/20 shadow-2xs cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-neutral-100 dark:bg-white/10 text-neutral-700 dark:text-neutral-300 shrink-0">
                      {selectedFicha?.format || 'Ficha'}
                    </span>
                    <span className="text-[13px] font-semibold text-neutral-900 dark:text-white truncate">
                      {selectedFicha?.title || 'Seleccionar una pieza...'}
                    </span>
                  </div>
                  <ChevronDown className={`w-4 h-4 text-neutral-400 shrink-0 transition-transform ${isFichaDropdownOpen ? 'rotate-180' : ''}`} />
                </button>

                {/* Subtitle field for existing piece */}
                {selectedFicha && (
                  <div className="mt-2.5 pt-2 border-t border-black/[0.04] dark:border-white/[0.06]">
                    <input
                      type="text"
                      value={newSubtitle || selectedFicha.subtitle || ''}
                      onChange={(e) => setNewSubtitle(e.target.value)}
                      placeholder="Añadir subtítulo o nota breve..."
                      style={{ outline: 'none', border: 'none', boxShadow: 'none', backgroundColor: 'transparent' }}
                      className="w-full text-[13px] font-normal text-neutral-600 dark:text-neutral-300 placeholder:text-neutral-400/70 dark:placeholder:text-neutral-500 bg-transparent !bg-transparent border-0 !border-0 outline-none p-0 focus:outline-none focus:ring-0 focus:border-0 leading-relaxed"
                    />
                  </div>
                )}

                {isFichaDropdownOpen && (
                  <div className="absolute top-full left-0 right-0 mt-2 z-30 bg-white/95 dark:bg-[#2C2C2E]/95 backdrop-blur-2xl rounded-2xl border border-black/[0.08] dark:border-white/[0.12] shadow-xl p-2 space-y-1.5 animate-in fade-in zoom-in-95 duration-150">
                    <div className="flex items-center gap-2 px-2.5 py-1.5 bg-neutral-100/80 dark:bg-white/[0.06] rounded-xl">
                      <Search className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                      <input
                        type="text"
                        value={fichaSearchQuery}
                        onChange={(e) => setFichaSearchQuery(e.target.value)}
                        placeholder="Buscar por título o formato..."
                        autoFocus
                        style={{ outline: 'none', border: 'none', boxShadow: 'none', backgroundColor: 'transparent' }}
                        className="w-full bg-transparent !bg-transparent text-xs text-neutral-900 dark:text-white placeholder:text-neutral-400 outline-none p-0 border-0 focus:ring-0"
                      />
                    </div>

                    <div className="max-h-48 overflow-y-auto space-y-0.5 custom-scrollbar">
                      {filteredFichas.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => {
                            setSelectedFichaId(f.id);
                            setIsFichaDropdownOpen(false);
                          }}
                          className={`w-full px-3 py-2 rounded-xl text-left flex items-center justify-between text-xs transition-colors cursor-pointer ${
                            selectedFichaId === f.id
                              ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-semibold'
                              : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/[0.06]'
                          }`}
                        >
                          <div className="flex items-center gap-2 truncate">
                            <span className="opacity-70 text-[10px] font-mono">[{f.format}]</span>
                            <span className="truncate">{f.title}</span>
                          </div>
                          {selectedFichaId === f.id && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      ))}
                      {filteredFichas.length === 0 && (
                        <div className="py-3 text-center text-xs text-neutral-400">
                          No se encontraron piezas
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 2. CHANNELS: APPLE HIG - UNIFIED CALM CANVAS WITH REFINED BRAND ACCENT */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold tracking-wider uppercase text-neutral-400 dark:text-neutral-500 px-1">
              Canal de Salida
            </span>

            <div className="grid grid-cols-6 gap-2">
              {CHANNELS_CONFIG.map((ch) => {
                const isSelected = selectedChannel === ch.id;
                const IconComponent = ch.icon;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    title={ch.name}
                    onClick={() => setSelectedChannel(ch.id)}
                    className={`relative h-12 rounded-2xl flex items-center justify-center transition-all cursor-pointer group active:scale-95 ${
                      isSelected
                        ? 'bg-white dark:bg-[#2C2C2E] border-2 border-neutral-900 dark:border-white shadow-sm scale-[1.04]'
                        : 'bg-white dark:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.1] shadow-2xs hover:border-black/20 dark:hover:border-white/20 hover:scale-105'
                    }`}
                  >
                    {/* Official Brand Glyph */}
                    <div style={{ color: ch.color }}>
                      <IconComponent className="w-5 h-5 transition-transform group-hover:scale-110" />
                    </div>

                    {isSelected && (
                      <div className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 flex items-center justify-center shadow-xs">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. CUSTOM APPLE CALENDAR + INTUITIVE 12-HOUR TIME SELECTOR */}
          <div className="bg-neutral-50/80 dark:bg-white/[0.03] rounded-2xl p-4 border border-black/[0.04] dark:border-white/[0.06] space-y-3">
            
            {/* Header: Quick Date Chips */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold tracking-wider uppercase text-neutral-400 dark:text-neutral-500">
                Fecha de Salida
              </span>

              <div className="flex items-center gap-1">
                {quickDates.map((qd) => (
                  <button
                    key={qd.label}
                    type="button"
                    onClick={() => handleSelectDate(qd.date)}
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium transition-all cursor-pointer ${
                      scheduledDate === qd.date
                        ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-semibold shadow-2xs'
                        : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    {qd.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Interactive Apple Calendar */}
            <div className="bg-white dark:bg-[#2C2C2E] rounded-2xl p-3 border border-black/[0.04] dark:border-white/[0.06] shadow-2xs space-y-2.5">
              
              {/* Calendar Month & Navigation */}
              <div className="flex items-center justify-between px-1">
                <span className="text-[13px] font-semibold capitalize text-neutral-900 dark:text-white">
                  {monthName}
                </span>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={prevMonth}
                    className="w-7 h-7 rounded-full flex items-center justify-center text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                    aria-label="Mes anterior"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={nextMonth}
                    className="w-7 h-7 rounded-full flex items-center justify-center text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                    aria-label="Mes siguiente"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Days of week header */}
              <div className="grid grid-cols-7 text-center">
                {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, idx) => (
                  <span key={idx} className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 py-1">
                    {d}
                  </span>
                ))}
              </div>

              {/* Days grid */}
              <div className="grid grid-cols-7 gap-1 text-center">
                {calendarDays.map((cd, idx) => {
                  const isSelected = scheduledDate === cd.dateStr;
                  const isToday = todayBogota === cd.dateStr;

                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSelectDate(cd.dateStr)}
                      className={`h-7 rounded-full text-[11px] font-medium flex items-center justify-center relative transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-bold shadow-xs scale-105'
                          : cd.isCurrentMonth
                          ? 'text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/10'
                          : 'text-neutral-300 dark:text-neutral-600 hover:bg-neutral-50 dark:hover:bg-white/[0.04]'
                      }`}
                    >
                      <span>{cd.dayNum}</span>
                      {isToday && !isSelected && (
                        <span className="absolute bottom-0.5 w-1 h-1 rounded-full bg-emerald-500" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* INTUITIVE 12-HOUR TIME CONTROLS: [HH] : [MM] [AM|PM] + PRESETS */}
            <div className="p-3 rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/[0.06] shadow-2xs space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-white/[0.08] flex items-center justify-center text-neutral-600 dark:text-neutral-300 shrink-0">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[12px] font-semibold text-neutral-900 dark:text-white block leading-tight">
                      Hora de salida
                    </span>
                    <span className="text-[10px] text-neutral-400 dark:text-neutral-500">
                      Selecciona hora y minutos
                    </span>
                  </div>
                </div>

                {/* Time Pickers: Hour select : Minute select + AM/PM Toggle */}
                <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-neutral-100/80 dark:bg-white/[0.06] border border-black/[0.04] dark:border-white/[0.06] shrink-0">
                  {/* Hour dropdown */}
                  <select
                    value={timeHour}
                    onChange={(e) => {
                      const h = e.target.value;
                      setTimeHour(h);
                      setScheduledTime(format12to24(h, timeMinute, timePeriod));
                    }}
                    className="w-11 h-8 rounded-xl bg-white dark:bg-[#1C1C1E] text-center font-mono font-bold text-[13px] text-neutral-900 dark:text-white shadow-2xs border border-black/[0.04] dark:border-white/[0.08] outline-none cursor-pointer hover:border-black/20 dark:hover:border-white/20 transition-all text-center px-1"
                  >
                    {['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'].map((h) => (
                      <option key={h} value={h} className="bg-white dark:bg-[#1C1C1E] text-neutral-900 dark:text-white font-mono">
                        {h}
                      </option>
                    ))}
                  </select>

                  {/* Colon */}
                  <span className="font-mono font-bold text-sm text-neutral-400 dark:text-neutral-500 select-none">
                    :
                  </span>

                  {/* Minute dropdown */}
                  <select
                    value={timeMinute}
                    onChange={(e) => {
                      const m = e.target.value;
                      setTimeMinute(m);
                      setScheduledTime(format12to24(timeHour, m, timePeriod));
                    }}
                    className="w-11 h-8 rounded-xl bg-white dark:bg-[#1C1C1E] text-center font-mono font-bold text-[13px] text-neutral-900 dark:text-white shadow-2xs border border-black/[0.04] dark:border-white/[0.08] outline-none cursor-pointer hover:border-black/20 dark:hover:border-white/20 transition-all text-center px-1"
                  >
                    {Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0')).map((m) => (
                      <option key={m} value={m} className="bg-white dark:bg-[#1C1C1E] text-neutral-900 dark:text-white font-mono">
                        {m}
                      </option>
                    ))}
                  </select>

                  {/* AM / PM Toggle */}
                  <div className="flex items-center p-0.5 rounded-xl bg-white/70 dark:bg-[#1C1C1E]/70 border border-black/[0.04] dark:border-white/[0.06] ml-1">
                    <button
                      type="button"
                      onClick={() => {
                        setTimePeriod('AM');
                        setScheduledTime(format12to24(timeHour, timeMinute, 'AM'));
                      }}
                      className={`px-2 py-1 rounded-lg text-[11px] font-bold font-mono transition-all cursor-pointer ${
                        timePeriod === 'AM'
                          ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shadow-2xs'
                          : 'text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200'
                      }`}
                    >
                      AM
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTimePeriod('PM');
                        setScheduledTime(format12to24(timeHour, timeMinute, 'PM'));
                      }}
                      className={`px-2 py-1 rounded-lg text-[11px] font-bold font-mono transition-all cursor-pointer ${
                        timePeriod === 'PM'
                          ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shadow-2xs'
                          : 'text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200'
                      }`}
                    >
                      PM
                    </button>
                  </div>
                </div>
              </div>

              {/* Quick time presets for effortless 1-click scheduling */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1 border-t border-black/[0.03] dark:border-white/[0.04]">
                <span className="text-[10px] text-neutral-400 font-medium shrink-0 mr-1">Rápido:</span>
                {[
                  { label: '9:00 AM', h: '09', m: '00', p: 'AM' as const },
                  { label: '12:00 PM', h: '12', m: '00', p: 'PM' as const },
                  { label: '3:00 PM', h: '03', m: '00', p: 'PM' as const },
                  { label: '6:00 PM', h: '06', m: '00', p: 'PM' as const },
                  { label: '8:00 PM', h: '08', m: '00', p: 'PM' as const },
                ].map((preset) => {
                  const isCurrent = timeHour === preset.h && timeMinute === preset.m && timePeriod === preset.p;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setTimeHour(preset.h);
                        setTimeMinute(preset.m);
                        setTimePeriod(preset.p);
                        setScheduledTime(format12to24(preset.h, preset.m, preset.p));
                      }}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-medium transition-all cursor-pointer shrink-0 ${
                        isCurrent
                          ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-bold shadow-2xs'
                          : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white bg-black/[0.03] dark:bg-white/[0.04] hover:bg-black/[0.06]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Friendly confirmation banner */}
            <div className="text-[11px] font-medium text-neutral-400 dark:text-neutral-500 px-1 pt-0.5 flex items-center justify-between">
              <span>Entrega fijada para el:</span>
              <span className="font-semibold text-neutral-700 dark:text-neutral-300">
                {formatLongDate(scheduledDate)} · {timeHour}:{timeMinute} {timePeriod === 'PM' ? 'p.m.' : 'a.m.'}
              </span>
            </div>
          </div>

          {/* 4. RESPONSIBLE PERSONA */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold tracking-wider uppercase text-neutral-400 dark:text-neutral-500 px-1">
              Responsable de Producción
            </span>

            <div className="grid grid-cols-2 gap-2.5">
              {profiles.map((p) => {
                const isSelected = assigneeId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setAssigneeId(p.id)}
                    className={`p-2.5 rounded-2xl border flex items-center gap-3 transition-all cursor-pointer text-left ${
                      isSelected
                        ? 'border-neutral-900 dark:border-white bg-white dark:bg-[#2C2C2E] shadow-sm font-semibold'
                        : 'border-black/[0.04] dark:border-white/[0.06] bg-neutral-50/70 dark:bg-white/[0.02] hover:bg-white dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <img
                      src={p.avatarUrl}
                      alt={p.name}
                      className="w-8 h-8 rounded-full object-cover border border-black/10 dark:border-white/10 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-semibold text-neutral-900 dark:text-white truncate">
                        {p.name}
                      </div>
                      <div className="text-[10px] text-neutral-400 dark:text-neutral-500 truncate">
                        {p.id === 'rich-moshe' ? 'Admin / Productor' : 'Doctora / Clínica'}
                      </div>
                    </div>
                    {isSelected && (
                      <div className="w-5 h-5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 flex items-center justify-center shrink-0 shadow-2xs">
                        <Check className="w-3 h-3 stroke-[2.5]" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 5. CHECKLIST TASK (iOS Switch) */}
          <div className="pt-0.5">
            <div
              onClick={() => setCreateProductionTask(!createProductionTask)}
              className="flex items-center justify-between p-3.5 rounded-2xl bg-neutral-50/80 dark:bg-white/[0.03] border border-black/[0.04] dark:border-white/[0.06] cursor-pointer select-none transition-all hover:bg-neutral-100/70 dark:hover:bg-white/[0.05]"
            >
              <div className="space-y-0.5 pr-3">
                <div className="text-[13px] font-semibold text-neutral-900 dark:text-white flex items-center gap-1.5">
                  <ListTodo className="w-4 h-4 text-neutral-500" />
                  <span>Añadir a checklist existentes</span>
                </div>
                <p className="text-[11px] text-neutral-400 dark:text-neutral-500">
                  Crea la tarea en &quot;Tareas pendientes&quot; y sincroniza el evento en &quot;Agenda de eventos&quot; y Calendario.
                </p>
              </div>

              {/* iOS Switch */}
              <div
                className={`w-11 h-6 rounded-full transition-colors duration-200 relative shrink-0 p-0.5 ${
                  createProductionTask
                    ? 'bg-[#34C759]'
                    : 'bg-neutral-200 dark:bg-neutral-700'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow-md transform transition-transform duration-200 ${
                    createProductionTask ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </div>
            </div>
          </div>

          {/* Apple Modal Action Buttons */}
          <div className="pt-2 flex items-center justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-full text-[13px] font-medium text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-all cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-full bg-neutral-900 hover:bg-black dark:bg-white dark:hover:bg-neutral-100 text-white dark:text-neutral-900 text-[13px] font-semibold tracking-tight shadow-md hover:shadow-lg active:scale-95 transition-all flex items-center gap-2 cursor-pointer"
            >
              <span>Crear evento</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
