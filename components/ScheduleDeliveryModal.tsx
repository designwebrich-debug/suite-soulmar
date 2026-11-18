'use client';

import React, { useState, useEffect } from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { INITIAL_CHANNELS, CONTENT_FORMATS } from '@/lib/constants';
import {
  X,
  Calendar,
  Clock,
  Sparkles,
  CheckCircle2,
  Layers,
  Check,
  Plus,
  Send,
  User,
  ListTodo,
} from 'lucide-react';
import {
  getBogotaDateString,
  parseBogotaDate,
  formatShortDate,
} from '@/lib/date-utils';

interface ScheduleDeliveryModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultDate?: string;
  defaultFichaId?: string;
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
    createQuickFicha,
    createTask,
    showToast,
    openFicha,
  } = useSoulmar();

  const todayBogota = getBogotaDateString();

  // Mode: 'existente' (seleccionar una ficha actual) vs 'nueva' (crear nueva entrega)
  const [mode, setMode] = useState<'existente' | 'nueva'>('nueva');

  // Existing ficha selection
  const [selectedFichaId, setSelectedFichaId] = useState<string>(
    defaultFichaId || (fichas.length > 0 ? fichas[0].id : '')
  );

  // New piece fields
  const [newTitle, setNewTitle] = useState('');
  const [newFormat, setNewFormat] = useState('Reel');

  // Channel, Date, Time & Assignee
  const [selectedChannel, setSelectedChannel] = useState('instagram');
  const [scheduledDate, setScheduledDate] = useState(defaultDate || todayBogota);
  const [scheduledTime, setScheduledTime] = useState('18:00');
  const [assigneeId, setAssigneeId] = useState(currentUser?.id || 'rich-moshe');
  const [createProductionTask, setCreateProductionTask] = useState(true);

  // Sync state when modal opens or defaults change
  useEffect(() => {
    if (isOpen) {
      setScheduledDate(defaultDate || todayBogota);
      setAssigneeId(currentUser?.id || 'rich-moshe');
      if (defaultFichaId) {
        setSelectedFichaId(defaultFichaId);
        setMode('existente');
      } else if (fichas.length > 0 && mode === 'existente') {
        setSelectedFichaId(fichas[0].id);
      }
    }
  }, [isOpen, defaultDate, defaultFichaId, currentUser, fichas]);

  if (!isOpen) return null;

  // Quick date calculators
  const getOffsetDate = (days: number): string => {
    const d = parseBogotaDate(todayBogota);
    d.setUTCDate(d.getUTCDate() + days);
    return getBogotaDateString(d);
  };

  const getNextMonday = (): string => {
    const d = parseBogotaDate(todayBogota);
    const day = d.getUTCDay(); // 0 is Sun, 1 is Mon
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

  const timePresets = ['08:00', '12:00', '18:00', '20:00'];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    let targetFichaId = selectedFichaId;
    let finalTitle = '';

    if (mode === 'nueva') {
      const cleanTitle = newTitle.trim();
      if (!cleanTitle) {
        showToast('Por favor escribe el título o tema de la entrega');
        return;
      }
      finalTitle = cleanTitle;
      const createdFicha = createQuickFicha({
        title: cleanTitle,
        format: newFormat,
      });
      targetFichaId = createdFicha.id;
    } else {
      const existing = fichas.find((f) => f.id === selectedFichaId);
      if (!existing) {
        showToast('Por favor selecciona una pieza existente');
        return;
      }
      finalTitle = existing.title;
    }

    // Schedule the channel delivery in the Ficha & Calendar
    updateChannelSchedule(targetFichaId, selectedChannel, {
      scheduledDate,
      scheduledTime,
    });

    // Optionally create task in checklist
    if (createProductionTask) {
      const channelName =
        INITIAL_CHANNELS.find((ch) => ch.id === selectedChannel)?.name ||
        selectedChannel;
      createTask({
        title: `Entrega en ${channelName}: ${finalTitle}`,
        assigneeId,
        dueDate: scheduledDate,
        fichaId: targetFichaId,
        isRolledOverToCurrentWeek: false,
      });
    }

    const channelName =
      INITIAL_CHANNELS.find((ch) => ch.id === selectedChannel)?.name ||
      selectedChannel;
    showToast(
      `Entrega programada para ${formatShortDate(scheduledDate)} en ${channelName}`
    );

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 dark:bg-black/70 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
      <div
        className="bg-white dark:bg-[#15151A] rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-[0_24px_64px_rgba(0,0,0,0.2)] dark:shadow-[0_24px_64px_rgba(0,0,0,0.7)] border border-black/[0.06] dark:border-white/10 animate-in zoom-in-95 duration-200 flex flex-col max-h-[92vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-black/[0.05] dark:border-white/[0.08] shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-black/[0.04] dark:bg-white/[0.08] flex items-center justify-center text-black dark:text-white shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-black dark:text-white font-title leading-tight">
                Programar Entrega en Calendario
              </h3>
              <p className="text-xs text-neutral-400 dark:text-neutral-500">
                Salida oficial en agenda editorial y checklist de tareas
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 hover:text-black dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
            aria-label="Cerrar modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto py-4 space-y-5 pr-1">
          {/* Step 1: Mode Selector (Apple Segmented Control) */}
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 block mb-2">
              1. Pieza Editorial
            </label>
            <div className="grid grid-cols-2 p-1 bg-black/[0.04] dark:bg-white/[0.06] rounded-2xl border border-black/[0.04] dark:border-white/10">
              <button
                type="button"
                onClick={() => setMode('nueva')}
                className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  mode === 'nueva'
                    ? 'bg-white text-black dark:bg-white/[0.2] dark:text-white shadow-2xs font-bold'
                    : 'text-neutral-500 hover:text-black dark:text-neutral-400 dark:hover:text-white'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nueva entrega / idea</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('existente')}
                className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  mode === 'existente'
                    ? 'bg-white text-black dark:bg-white/[0.2] dark:text-white shadow-2xs font-bold'
                    : 'text-neutral-500 hover:text-black dark:text-neutral-400 dark:hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Pieza ya existente ({fichas.length})</span>
              </button>
            </div>

            {/* Mode Conditional Inputs */}
            {mode === 'nueva' ? (
              <div className="mt-3 space-y-2.5">
                <div>
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Ej: Di que no con amor y límites claros..."
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-black/[0.02] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/10 text-xs text-black dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-black dark:focus:border-white/30 transition-colors"
                    required={mode === 'nueva'}
                    autoFocus
                  />
                </div>

                {/* Formats Pills */}
                <div className="flex flex-wrap gap-1.5">
                  {CONTENT_FORMATS.slice(0, 6).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setNewFormat(fmt)}
                      className={`px-3 py-1 rounded-full text-[11px] font-medium transition-all cursor-pointer ${
                        newFormat === fmt
                          ? 'bg-black text-white dark:bg-white dark:text-black font-semibold shadow-2xs'
                          : 'bg-black/[0.03] dark:bg-white/[0.06] text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white'
                      }`}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="mt-3">
                <select
                  value={selectedFichaId}
                  onChange={(e) => setSelectedFichaId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-black/[0.02] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/10 text-xs text-black dark:text-white focus:outline-none focus:border-black dark:focus:border-white/30 transition-colors"
                >
                  {fichas.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.title} ({f.format} · {f.stage})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Step 2: Channel Selector */}
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 block mb-2">
              2. Canal de Publicación
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {INITIAL_CHANNELS.map((ch) => {
                const isSelected = selectedChannel === ch.id;
                const dotColor =
                  ch.id === 'tiktok' ? '#155DFC' : ch.color || '#888';

                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setSelectedChannel(ch.id)}
                    className={`p-2.5 rounded-2xl border text-center flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      isSelected
                        ? 'border-black dark:border-white bg-black/[0.04] dark:bg-white/[0.08] shadow-2xs'
                        : 'border-black/[0.06] dark:border-white/10 bg-black/[0.01] dark:bg-white/[0.02] hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full shrink-0 shadow-2xs"
                      style={{ backgroundColor: dotColor }}
                    />
                    <span
                      className={`text-[11px] leading-tight ${
                        isSelected
                          ? 'font-bold text-black dark:text-white'
                          : 'text-neutral-600 dark:text-neutral-400'
                      }`}
                    >
                      {ch.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 3: Date & Time Picker */}
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 block mb-2">
              3. Fecha y Hora de Salida
            </label>

            {/* Quick date shortcuts */}
            <div className="flex flex-wrap gap-1.5 mb-2.5">
              {quickDates.map((qd) => (
                <button
                  key={qd.label}
                  type="button"
                  onClick={() => setScheduledDate(qd.date)}
                  className={`px-3 py-1 rounded-full text-[11px] font-medium transition-all cursor-pointer ${
                    scheduledDate === qd.date
                      ? 'bg-black text-white dark:bg-white dark:text-black font-semibold'
                      : 'bg-black/[0.03] dark:bg-white/[0.06] text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white'
                  }`}
                >
                  {qd.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="text-[10px] text-neutral-400 block mb-1">
                  Fecha (Bogotá UTC-5)
                </label>
                <input
                  type="date"
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-2xl bg-black/[0.02] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/10 text-xs text-black dark:text-white focus:outline-none focus:border-black dark:focus:border-white/30"
                  required
                />
              </div>

              <div>
                <label className="text-[10px] text-neutral-400 block mb-1">
                  Hora de publicación
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="time"
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-2xl bg-black/[0.02] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/10 text-xs text-black dark:text-white focus:outline-none focus:border-black dark:focus:border-white/30"
                    required
                  />
                  {timePresets.map((tp) => (
                    <button
                      key={tp}
                      type="button"
                      onClick={() => setScheduledTime(tp)}
                      className={`px-2 py-1.5 rounded-xl text-[10px] font-mono shrink-0 transition-all cursor-pointer ${
                        scheduledTime === tp
                          ? 'bg-black text-white dark:bg-white dark:text-black font-bold'
                          : 'bg-black/[0.03] dark:bg-white/[0.06] text-neutral-500 hover:text-black dark:hover:text-white'
                      }`}
                    >
                      {tp}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Step 4: Responsible Assignee */}
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 block mb-2">
              4. Responsable de la Entrega
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {profiles.map((p) => {
                const isSelected = assigneeId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setAssigneeId(p.id)}
                    className={`p-3 rounded-2xl border flex items-center gap-3 transition-all cursor-pointer text-left ${
                      isSelected
                        ? 'border-black dark:border-white bg-black/[0.04] dark:bg-white/[0.08] shadow-2xs font-bold'
                        : 'border-black/[0.06] dark:border-white/10 bg-black/[0.01] dark:bg-white/[0.02] hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <img
                      src={p.avatarUrl}
                      alt={p.name}
                      className="w-8 h-8 rounded-full object-cover border border-black/10 dark:border-white/10 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-black dark:text-white truncate">
                        {p.name}
                      </div>
                      <div className="text-[10px] text-neutral-400 truncate">
                        {p.roleTitle.split('&')[0]}
                      </div>
                    </div>
                    {isSelected && (
                      <Check className="w-4 h-4 text-black dark:text-white shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 5: Linked Task Checkbox */}
          <div className="pt-2">
            <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.05] dark:border-white/10 cursor-pointer select-none group">
              <input
                type="checkbox"
                checked={createProductionTask}
                onChange={(e) => setCreateProductionTask(e.target.checked)}
                className="mt-0.5 rounded border-neutral-300 dark:border-neutral-600 text-black dark:text-white focus:ring-0 cursor-pointer"
              />
              <div className="text-xs">
                <span className="font-semibold text-black dark:text-white flex items-center gap-1.5">
                  <ListTodo className="w-3.5 h-3.5 text-neutral-500" />
                  Crear tarea en Checklist de Producción
                </span>
                <p className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-0.5">
                  Aparecerá en el checklist del responsable con su fecha más cercana y enlace directo a la pieza.
                </p>
              </div>
            </label>
          </div>

          {/* Action Buttons */}
          <div className="pt-3 border-t border-black/[0.05] dark:border-white/[0.08] flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-full text-xs font-semibold text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-full bg-black text-white dark:bg-white dark:text-black text-xs font-bold hover:opacity-90 active:scale-95 transition-all shadow-sm flex items-center gap-2 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Programar entrega</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
