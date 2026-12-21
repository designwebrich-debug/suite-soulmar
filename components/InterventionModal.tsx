'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { INTERVENTION_CATEGORIES } from '@/lib/constants';
import { getBogotaDateString, formatShortDate } from '@/lib/date-utils';
import {
  X,
  Building2,
  Globe,
  Megaphone,
  Palette,
  Briefcase,
  PenTool,
  Calendar,
  Link2,
  FileText,
  Check,
  ChevronDown,
  Search,
} from 'lucide-react';

const CATEGORY_META: Record<
  string,
  { color: string; darkText: boolean; icon: React.ReactNode }
> = {
  Web: { color: '#067EFC', darkText: false, icon: <Globe className="w-3.5 h-3.5" /> },
  Redes: { color: '#A78BF7', darkText: false, icon: <Megaphone className="w-3.5 h-3.5" /> },
  Diseño: { color: '#C1FF38', darkText: true, icon: <Palette className="w-3.5 h-3.5" /> },
  Corporativo: { color: '#FFC876', darkText: true, icon: <Briefcase className="w-3.5 h-3.5" /> },
  Contenido: { color: '#8DA9C4', darkText: false, icon: <PenTool className="w-3.5 h-3.5" /> },
};

function offsetBogotaDate(daysDelta: number): string {
  const base = getBogotaDateString();
  const [y, m, d] = base.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + daysDelta, 12, 0, 0));
  const yyyy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function InterventionModal() {
  const {
    isInterventionModalOpen,
    setIsInterventionModalOpen,
    createIntervention,
    profiles,
    fichas,
    currentUser,
  } = useSoulmar();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Web');
  const [date, setDate] = useState(getBogotaDateString());
  const [assigneeId, setAssigneeId] = useState(currentUser?.id || 'rich-moshe');
  const [summary, setSummary] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [fichaId, setFichaId] = useState('');
  const [fichaMenuOpen, setFichaMenuOpen] = useState(false);
  const [fichaSearch, setFichaSearch] = useState('');
  const fichaMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isInterventionModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (fichaMenuOpen) {
          setFichaMenuOpen(false);
        } else {
          setIsInterventionModalOpen(false);
        }
      }
    };
    const onOutside = (e: MouseEvent) => {
      if (
        fichaMenuOpen &&
        fichaMenuRef.current &&
        !fichaMenuRef.current.contains(e.target as Node)
      ) {
        setFichaMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onOutside);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onOutside);
    };
  }, [isInterventionModalOpen, fichaMenuOpen, setIsInterventionModalOpen]);

  const filteredFichas = useMemo(() => {
    const q = fichaSearch.trim().toLowerCase();
    const list = [...fichas].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    if (!q) return list.slice(0, 12);
    return list
      .filter(
        (f) =>
          f.title.toLowerCase().includes(q) || (f.topic || '').toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [fichas, fichaSearch]);

  if (!isInterventionModalOpen) return null;

  const selectedFicha = fichaId ? fichas.find((f) => f.id === fichaId) || null : null;
  const todayStr = getBogotaDateString();
  const yesterdayStr = offsetBogotaDate(-1);
  const twoDaysAgoStr = offsetBogotaDate(-2);
  const canSubmit = Boolean(title.trim() && summary.trim());

  const handleClose = () => {
    setFichaMenuOpen(false);
    setIsInterventionModalOpen(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    createIntervention({
      title: title.trim(),
      category,
      date,
      assigneeId,
      summary: summary.trim(),
      evidenceUrl: evidenceUrl.trim() || undefined,
      fichaId: fichaId || undefined,
    });

    setTitle('');
    setSummary('');
    setEvidenceUrl('');
    setFichaId('');
    setFichaSearch('');
    setFichaMenuOpen(false);
    setIsInterventionModalOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-150"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="intervention-modal-title"
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-[32px] p-6 bg-white/95 dark:bg-[#16161D]/95 backdrop-blur-2xl border border-[#DFDEDE] dark:border-white/15 shadow-[0_32px_80px_rgba(19,19,20,0.28)] dark:shadow-[0_32px_90px_rgba(0,0,0,0.78)] animate-in zoom-in-95 duration-150"
      >
        {/* Cabecera */}
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#DFDEDE]/80 dark:border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#FFC876] text-[#131314] flex items-center justify-center shadow-[0_6px_16px_rgba(255,200,118,0.38)] shrink-0">
              <Building2 className="w-5 h-5 stroke-[2.2]" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="intervention-modal-title"
                className="font-bold text-base text-[#131314] dark:text-white font-title leading-tight"
              >
                Registrar intervención
              </h2>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                Acción corporativa en web, redes, marca o procesos de Soulmar
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar ventana"
            className="w-8 h-8 rounded-full flex items-center justify-center bg-[#F5F5F7] dark:bg-white/[0.08] text-neutral-500 dark:text-neutral-300 hover:bg-[#ECEEF2] dark:hover:bg-white/15 hover:text-[#131314] dark:hover:text-white transition-all active:scale-95 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {/* 1. Título */}
          <div className="space-y-1.5">
            <label
              htmlFor="interv-title"
              className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block"
            >
              Título de la intervención
            </label>
            <input
              id="interv-title"
              type="text"
              autoFocus
              placeholder="Ej: Actualización de banner principal en soulmar.org"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] dark:bg-white/[0.06] focus:bg-white dark:focus:bg-[#20202C] border border-transparent focus:border-[#067EFC]/40 text-xs font-medium text-[#131314] dark:text-white placeholder:text-neutral-400 outline-none focus:ring-2 focus:ring-[#067EFC]/20 transition-all"
              required
            />
          </div>

          {/* 2. Categoría — Píldoras táctiles Soulmar (Cero <select>) */}
          <div className="space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block">
              Categoría
            </span>
            <div className="flex flex-wrap gap-2">
              {INTERVENTION_CATEGORIES.map((cat) => {
                const selected = category === cat;
                const meta = CATEGORY_META[cat] || CATEGORY_META.Corporativo;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer active:scale-95 border ${
                      selected
                        ? 'shadow-sm border-transparent'
                        : 'bg-[#F5F5F7] dark:bg-white/[0.05] text-[#131314] dark:text-neutral-300 border-[#DFDEDE]/80 dark:border-white/10 hover:bg-[#ECEEF2] dark:hover:bg-white/10'
                    }`}
                    style={
                      selected
                        ? {
                            backgroundColor: meta.color,
                            color: meta.darkText ? '#131314' : '#FFFFFF',
                          }
                        : undefined
                    }
                  >
                    {meta.icon}
                    <span>{cat}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Responsable — Tarjetas con Avatar (Cero <select>) */}
          <div className="space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block">
              Responsable
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {profiles.map((p) => {
                const selected = assigneeId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setAssigneeId(p.id)}
                    className={`flex items-center justify-between gap-2.5 p-2.5 rounded-2xl border transition-all cursor-pointer active:scale-[0.98] ${
                      selected
                        ? 'bg-[#131314] text-white border-[#131314] dark:bg-white dark:text-[#131314] dark:border-white shadow-sm'
                        : 'bg-[#F5F5F7] dark:bg-white/[0.05] text-[#131314] dark:text-neutral-200 border-[#DFDEDE]/80 dark:border-white/10 hover:bg-[#ECEEF2] dark:hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={p.avatarUrl}
                        alt={p.name}
                        className="w-8 h-8 rounded-full object-cover ring-2 ring-white/20 shrink-0"
                      />
                      <div className="text-left min-w-0">
                        <div className="text-xs font-bold truncate">{p.name}</div>
                        <div className="text-[10px] opacity-65 truncate">{p.roleTitle}</div>
                      </div>
                    </div>
                    {selected && (
                      <span className="w-5 h-5 rounded-full bg-[#C1FF38] text-[#131314] flex items-center justify-center shrink-0">
                        <Check className="w-3 h-3 stroke-[2.8]" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Fecha real + Vincular Ficha (Glassmorphic Popover) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block">
                Fecha real
              </span>
              <div className="flex items-center gap-1.5 mb-1.5">
                {[
                  { label: 'Hoy', val: todayStr },
                  { label: 'Ayer', val: yesterdayStr },
                  { label: '-2 días', val: twoDaysAgoStr },
                ].map((chip) => {
                  const active = date === chip.val;
                  return (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => setDate(chip.val)}
                      className={`px-2.5 py-1 rounded-full text-[10.5px] font-semibold transition-all cursor-pointer active:scale-95 ${
                        active
                          ? 'bg-[#067EFC] text-white'
                          : 'bg-[#F5F5F7] dark:bg-white/[0.06] text-neutral-600 dark:text-neutral-300 hover:bg-[#ECEEF2] dark:hover:bg-white/10'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
              <div className="relative">
                <Calendar
                  className="w-3.5 h-3.5 text-[#067EFC] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  aria-label="Fecha real de la intervención"
                  className="w-full pl-9 pr-3 py-2 rounded-2xl bg-[#F5F5F7] dark:bg-white/[0.06] focus:bg-white dark:focus:bg-[#20202C] border border-transparent focus:border-[#067EFC]/40 text-xs font-semibold text-[#131314] dark:text-white outline-none focus:ring-2 focus:ring-[#067EFC]/20 transition-all"
                  required
                />
              </div>
            </div>

            {/* Vincular Ficha — Custom Apple Popover (Cero <select>) */}
            <div ref={fichaMenuRef} className="space-y-1.5 relative">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block">
                Vincular ficha (opcional)
              </span>
              <div className="text-[10.5px] text-neutral-400 mb-1.5 h-[22px] flex items-center">
                {selectedFicha ? `Fecha: ${formatShortDate(date)}` : 'Relaciona con una pieza editorial'}
              </div>
              <button
                type="button"
                onClick={() => setFichaMenuOpen((o) => !o)}
                aria-expanded={fichaMenuOpen}
                aria-haspopup="listbox"
                className="w-full flex items-center justify-between gap-2 px-3.5 py-2 rounded-2xl bg-[#F5F5F7] dark:bg-white/[0.06] hover:bg-[#ECEEF2] dark:hover:bg-white/10 border border-transparent text-xs font-medium text-[#131314] dark:text-white transition-all cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-3.5 h-3.5 text-[#A78BF7] shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {selectedFicha ? selectedFicha.title : 'Sin ficha asociada'}
                  </span>
                </div>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-neutral-400 shrink-0 transition-transform duration-200 ${
                    fichaMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {fichaMenuOpen && (
                <div
                  role="listbox"
                  className="absolute right-0 bottom-full mb-2 z-50 w-full sm:w-72 rounded-[22px] p-2 bg-white/95 dark:bg-[#1E1E28]/95 backdrop-blur-2xl border border-[#DFDEDE] dark:border-white/15 shadow-[0_20px_50px_rgba(19,19,20,0.22)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.75)] space-y-1.5 animate-in fade-in-0 zoom-in-95 duration-150"
                >
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      placeholder="Buscar ficha..."
                      value={fichaSearch}
                      onChange={(e) => setFichaSearch(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.07] text-xs text-[#131314] dark:text-white outline-none"
                    />
                  </div>
                  <div className="max-h-44 overflow-y-auto space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setFichaId('');
                        setFichaMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs cursor-pointer ${
                        !fichaId
                          ? 'bg-[#131314] text-white dark:bg-white dark:text-[#131314] font-semibold'
                          : 'text-neutral-600 dark:text-neutral-300 hover:bg-[#F5F5F7] dark:hover:bg-white/[0.07]'
                      }`}
                    >
                      <span>Sin ficha asociada</span>
                      {!fichaId && <Check className="w-3.5 h-3.5" />}
                    </button>
                    {filteredFichas.map((f) => {
                      const active = fichaId === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => {
                            setFichaId(f.id);
                            setFichaMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs text-left cursor-pointer ${
                            active
                              ? 'bg-[#131314] text-white dark:bg-white dark:text-[#131314] font-semibold'
                              : 'text-[#131314] dark:text-neutral-200 hover:bg-[#F5F5F7] dark:hover:bg-white/[0.07]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {f.mainCoverUrl ? (
                              <img
                                src={f.mainCoverUrl}
                                alt=""
                                className="w-5 h-6 rounded object-cover shrink-0"
                              />
                            ) : (
                              <span className="w-5 h-6 rounded bg-[#A78BF7]/20 flex items-center justify-center shrink-0">
                                <FileText className="w-3 h-3 text-[#A78BF7]" />
                              </span>
                            )}
                            <span className="truncate">{f.title}</span>
                          </div>
                          {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 5. Resumen */}
          <div className="space-y-1.5">
            <label
              htmlFor="interv-summary"
              className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block"
            >
              Resumen y resultados ejecutados
            </label>
            <textarea
              id="interv-summary"
              rows={3}
              placeholder="Describe qué se ejecutó, por qué y el impacto esperado..."
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] dark:bg-white/[0.06] focus:bg-white dark:focus:bg-[#20202C] border border-transparent focus:border-[#067EFC]/40 text-xs text-[#131314] dark:text-white placeholder:text-neutral-400 outline-none focus:ring-2 focus:ring-[#067EFC]/20 resize-none transition-all leading-relaxed"
              required
            />
          </div>

          {/* 6. Evidencia */}
          <div className="space-y-1.5">
            <label
              htmlFor="interv-evidence"
              className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block"
            >
              Enlace de evidencia (opcional)
            </label>
            <div className="relative">
              <Link2
                className="w-3.5 h-3.5 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="interv-evidence"
                type="url"
                placeholder="https://www.soulmar.org/... o enlace a Drive / Canva"
                value={evidenceUrl}
                onChange={(e) => setEvidenceUrl(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 rounded-2xl bg-[#F5F5F7] dark:bg-white/[0.06] focus:bg-white dark:focus:bg-[#20202C] border border-transparent focus:border-[#067EFC]/40 text-xs text-[#131314] dark:text-white placeholder:text-neutral-400 outline-none focus:ring-2 focus:ring-[#067EFC]/20 transition-all"
              />
            </div>
          </div>

          {/* Botones finales Apple Pill */}
          <div className="pt-4 border-t border-[#DFDEDE]/80 dark:border-white/10 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 rounded-full text-xs font-semibold bg-[#F5F5F7] dark:bg-white/[0.08] hover:bg-[#ECEEF2] dark:hover:bg-white/15 text-[#131314] dark:text-neutral-200 transition-all active:scale-95 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold bg-[#131314] hover:bg-[#232328] text-white dark:bg-white dark:hover:bg-neutral-100 dark:text-[#131314] shadow-[0_6px_18px_rgba(19,19,20,0.18)] disabled:opacity-40 disabled:cursor-not-allowed transition-all active:scale-95 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
              <span>Guardar intervención</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
