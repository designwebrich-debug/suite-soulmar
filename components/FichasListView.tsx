'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { STAGES, INITIAL_CHANNELS } from '@/lib/constants';
import { StageId } from '@/types/soulmar';
import { FichaProgressMilestone } from './FichaProgressMilestone';
import {
  Search,
  Plus,
  ArrowRight,
  X,
  Layers,
  Image as ImageIcon,
  Trash2,
  ChevronDown,
  Share2,
  Users,
  Check,
  RotateCcw,
  Globe,
  MessageSquare,
} from 'lucide-react';
import { formatShortDate } from '@/lib/date-utils';
import { renderMiniChannelIcon } from './MiniSocialIcons';

export function FichasListView() {
  const {
    currentUser,
    fichas,
    profiles,
    openFicha,
    deleteFicha,
    filterStage,
    setFilterStage,
    filterChannel,
    setFilterChannel,
    filterAssignee,
    setFilterAssignee,
    searchQuery,
    setSearchQuery,
    clearFilters,
    setIsQuickCaptureOpen,
    getUnreadCommentsCount,
  } = useSoulmar();

  // Apple Filter Popover State
  const [openPopover, setOpenPopover] = useState<'stage' | 'channel' | 'assignee' | null>(null);
  const filterBarRef = useRef<HTMLDivElement>(null);

  // Close popovers on click outside or escape key
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (filterBarRef.current && !filterBarRef.current.contains(event.target as Node)) {
        setOpenPopover(null);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpenPopover(null);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Delete ficha permanently (owner only)
  const handleDeleteFicha = (e: React.MouseEvent, ficha: (typeof fichas)[number]) => {
    e.stopPropagation();
    if (currentUser && ficha.assigneeId !== currentUser.id) return;
    if (
      window.confirm(
        `¿Eliminar definitivamente la ficha "${ficha.title}"?\n\nEsta acción borrará la ficha, sus tareas y su programación en todas las redes de forma permanente en Supabase.`
      )
    ) {
      deleteFicha(ficha.id);
    }
  };

  // Filter fichas
  const filteredFichas = fichas.filter((f) => {
    if (filterStage !== 'all' && f.stage !== filterStage) return false;
    if (filterChannel !== 'all' && !f.channels[filterChannel]) return false;
    if (filterAssignee !== 'all' && f.assigneeId !== filterAssignee) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = f.title.toLowerCase().includes(q);
      const matchTopic = (f.topic || '').toLowerCase().includes(q);
      const matchHook = (f.hook || '').toLowerCase().includes(q);
      const matchDesc = (f.description || '').toLowerCase().includes(q);
      if (!matchTitle && !matchTopic && !matchHook && !matchDesc) return false;
    }
    return true;
  });

  const activeFiltersCount =
    (filterStage !== 'all' ? 1 : 0) +
    (filterChannel !== 'all' ? 1 : 0) +
    (filterAssignee !== 'all' ? 1 : 0) +
    (searchQuery.trim() !== '' ? 1 : 0);

  const hasActiveFilters = activeFiltersCount > 0;

  // Selected stage details
  const activeStageConfig = filterStage !== 'all' ? STAGES[filterStage as StageId] : null;

  // Selected channel details
  const activeChannel = filterChannel !== 'all' ? INITIAL_CHANNELS.find((c) => c.id === filterChannel) : null;

  // Selected assignee details
  const activeProfile = filterAssignee !== 'all' ? profiles.find((p) => p.id === filterAssignee) : null;

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Header with Title & Quick Capture */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-2 border-b border-black/5 dark:border-white/10">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-white">
            Fichas Editoriales
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
            {filteredFichas.length} de {fichas.length} piezas en producción y catálogo
          </p>
        </div>

        <button
          onClick={() => setIsQuickCaptureOpen(true)}
          className="btn-primary text-xs py-2.5 px-4 flex items-center gap-1.5 cursor-pointer shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>Nueva idea</span>
        </button>
      </div>

      {/* Apple Silicon Valley Glassmorphic Filter & Search Bar */}
      <div className="bg-white/80 dark:bg-[#181822]/80 backdrop-blur-xl p-3.5 sm:p-4 rounded-3xl border border-black/[0.06] dark:border-white/[0.08] shadow-2xs space-y-3">
        {/* Main Row: Search Input + Apple Pill Filters */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          {/* Apple Pill Search Input */}
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 text-neutral-400 dark:text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition-colors" />
            <input
              type="text"
              placeholder="Buscar por título, tema, gancho o copy..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-9 py-2 rounded-full bg-neutral-100/90 dark:bg-white/[0.06] hover:bg-neutral-200/80 dark:hover:bg-white/[0.1] focus:bg-white dark:focus:bg-[#20202c] border border-neutral-200/80 dark:border-white/10 text-xs text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 transition-all outline-none focus:ring-2 focus:ring-black/10 dark:focus:ring-white/20 font-medium"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-neutral-400 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                title="Limpiar búsqueda"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Apple Premium UX/UI Filter Pills */}
          <div ref={filterBarRef} className="flex flex-wrap items-center gap-2 shrink-0">
            {/* 1. Etapa (Stage) Filter */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === 'stage' ? null : 'stage')}
                className={`group inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-all duration-200 select-none active:scale-95 ${
                  filterStage !== 'all'
                    ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-semibold shadow-xs'
                    : 'bg-neutral-100/90 dark:bg-white/[0.06] hover:bg-neutral-200/80 dark:hover:bg-white/[0.1] text-neutral-800 dark:text-neutral-200 border border-neutral-200/80 dark:border-white/10'
                }`}
              >
                {activeStageConfig ? (
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 shadow-2xs"
                    style={{ backgroundColor: activeStageConfig.color }}
                  />
                ) : (
                  <Layers className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400" />
                )}
                <span className="truncate max-w-[130px]">
                  {activeStageConfig ? activeStageConfig.name : 'Todas las etapas'}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 opacity-60 transition-transform duration-200 ${
                    openPopover === 'stage' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {openPopover === 'stage' && (
                <div className="absolute right-0 sm:left-0 sm:right-auto top-full mt-2 z-50 w-60 rounded-2xl p-1.5 bg-white/95 dark:bg-[#181822]/95 backdrop-blur-2xl border border-black/[0.08] dark:border-white/[0.12] shadow-2xl animate-in fade-in-0 zoom-in-95 duration-150">
                  <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                    Etapa de Entrega
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFilterStage('all');
                      setOpenPopover(null);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer text-left ${
                      filterStage === 'all'
                        ? 'bg-neutral-100/90 dark:bg-white/[0.1] text-neutral-900 dark:text-white font-semibold'
                        : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100/60 dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-5 h-5 rounded-lg bg-neutral-100 dark:bg-white/10 flex items-center justify-center text-neutral-600 dark:text-neutral-300">
                        <Layers className="w-3.5 h-3.5" />
                      </div>
                      <span>Todas las etapas</span>
                    </div>
                    {filterStage === 'all' && (
                      <Check className="w-4 h-4 text-neutral-900 dark:text-white shrink-0 stroke-[2.5]" />
                    )}
                  </button>

                  <div className="my-1 border-t border-black/[0.04] dark:border-white/[0.06]" />

                  {(Object.keys(STAGES) as StageId[]).map((stId) => {
                    const cfg = STAGES[stId];
                    const isSelected = filterStage === stId;
                    const stageCount = fichas.filter((f) => f.stage === stId).length;
                    return (
                      <button
                        key={stId}
                        type="button"
                        onClick={() => {
                          setFilterStage(stId);
                          setOpenPopover(null);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer text-left ${
                          isSelected
                            ? 'bg-neutral-100/90 dark:bg-white/[0.1] text-neutral-900 dark:text-white font-semibold'
                            : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100/60 dark:hover:bg-white/[0.06]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-3 h-3 rounded-full shrink-0 shadow-2xs"
                            style={{ backgroundColor: cfg.color }}
                          />
                          <span className="truncate">{cfg.name}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-black/5 dark:bg-white/10 text-neutral-500 dark:text-neutral-400 font-mono">
                            {stageCount}
                          </span>
                          {isSelected && (
                            <Check className="w-4 h-4 text-neutral-900 dark:text-white shrink-0 stroke-[2.5]" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 2. Canal (Channel) Filter */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === 'channel' ? null : 'channel')}
                className={`group inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-all duration-200 select-none active:scale-95 ${
                  filterChannel !== 'all'
                    ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-semibold shadow-xs'
                    : 'bg-neutral-100/90 dark:bg-white/[0.06] hover:bg-neutral-200/80 dark:hover:bg-white/[0.1] text-neutral-800 dark:text-neutral-200 border border-neutral-200/80 dark:border-white/10'
                }`}
              >
                {activeChannel ? (
                  <span className="flex items-center justify-center">
                    {renderMiniChannelIcon(activeChannel.id, 'w-3.5 h-3.5')}
                  </span>
                ) : (
                  <Share2 className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400" />
                )}
                <span className="truncate max-w-[130px]">
                  {activeChannel ? activeChannel.name : 'Todos los canales'}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 opacity-60 transition-transform duration-200 ${
                    openPopover === 'channel' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {openPopover === 'channel' && (
                <div className="absolute right-0 sm:left-0 sm:right-auto top-full mt-2 z-50 w-60 rounded-2xl p-1.5 bg-white/95 dark:bg-[#181822]/95 backdrop-blur-2xl border border-black/[0.08] dark:border-white/[0.12] shadow-2xl animate-in fade-in-0 zoom-in-95 duration-150">
                  <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                    Canal de Salida
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFilterChannel('all');
                      setOpenPopover(null);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer text-left ${
                      filterChannel === 'all'
                        ? 'bg-neutral-100/90 dark:bg-white/[0.1] text-neutral-900 dark:text-white font-semibold'
                        : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100/60 dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-5 h-5 rounded-lg bg-neutral-100 dark:bg-white/10 flex items-center justify-center text-neutral-600 dark:text-neutral-300">
                        <Globe className="w-3.5 h-3.5" />
                      </div>
                      <span>Todos los canales</span>
                    </div>
                    {filterChannel === 'all' && (
                      <Check className="w-4 h-4 text-neutral-900 dark:text-white shrink-0 stroke-[2.5]" />
                    )}
                  </button>

                  <div className="my-1 border-t border-black/[0.04] dark:border-white/[0.06]" />

                  {INITIAL_CHANNELS.map((ch) => {
                    const isSelected = filterChannel === ch.id;
                    const channelCount = fichas.filter((f) => !!f.channels[ch.id]).length;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => {
                          setFilterChannel(ch.id);
                          setOpenPopover(null);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer text-left ${
                          isSelected
                            ? 'bg-neutral-100/90 dark:bg-white/[0.1] text-neutral-900 dark:text-white font-semibold'
                            : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100/60 dark:hover:bg-white/[0.06]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className="w-5 h-5 rounded-lg flex items-center justify-center text-white shrink-0 shadow-2xs"
                            style={{ backgroundColor: ch.color }}
                          >
                            {renderMiniChannelIcon(ch.id, 'w-3 h-3 text-white')}
                          </div>
                          <span className="truncate">{ch.name}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-black/5 dark:bg-white/10 text-neutral-500 dark:text-neutral-400 font-mono">
                            {channelCount}
                          </span>
                          {isSelected && (
                            <Check className="w-4 h-4 text-neutral-900 dark:text-white shrink-0 stroke-[2.5]" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 3. Responsable (Assignee) Filter */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === 'assignee' ? null : 'assignee')}
                className={`group inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-all duration-200 select-none active:scale-95 ${
                  filterAssignee !== 'all'
                    ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-semibold shadow-xs'
                    : 'bg-neutral-100/90 dark:bg-white/[0.06] hover:bg-neutral-200/80 dark:hover:bg-white/[0.1] text-neutral-800 dark:text-neutral-200 border border-neutral-200/80 dark:border-white/10'
                }`}
              >
                {activeProfile ? (
                  <img
                    src={activeProfile.avatarUrl}
                    alt={activeProfile.name}
                    className="w-4 h-4 rounded-full object-cover border border-white/20 dark:border-black/20 shrink-0"
                  />
                ) : (
                  <Users className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400" />
                )}
                <span className="truncate max-w-[140px] sm:max-w-[180px]">
                  {activeProfile ? activeProfile.name : 'Todos los responsables'}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 opacity-60 transition-transform duration-200 ${
                    openPopover === 'assignee' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {openPopover === 'assignee' && (
                <div className="absolute right-0 top-full mt-2 z-50 w-64 rounded-2xl p-1.5 bg-white/95 dark:bg-[#181822]/95 backdrop-blur-2xl border border-black/[0.08] dark:border-white/[0.12] shadow-2xl animate-in fade-in-0 zoom-in-95 duration-150">
                  <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                    Responsable Asignado
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFilterAssignee('all');
                      setOpenPopover(null);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer text-left ${
                      filterAssignee === 'all'
                        ? 'bg-neutral-100/90 dark:bg-white/[0.1] text-neutral-900 dark:text-white font-semibold'
                        : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100/60 dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-neutral-100 dark:bg-white/10 flex items-center justify-center text-neutral-600 dark:text-neutral-300">
                        <Users className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-medium text-neutral-900 dark:text-white">
                          Todos los responsables
                        </div>
                        <div className="text-[10px] text-neutral-400 dark:text-neutral-500">
                          Equipo Soulmar
                        </div>
                      </div>
                    </div>
                    {filterAssignee === 'all' && (
                      <Check className="w-4 h-4 text-neutral-900 dark:text-white shrink-0 stroke-[2.5]" />
                    )}
                  </button>

                  <div className="my-1 border-t border-black/[0.04] dark:border-white/[0.06]" />

                  {profiles.map((p) => {
                    const isSelected = filterAssignee === p.id;
                    const assigneeCount = fichas.filter((f) => f.assigneeId === p.id).length;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setFilterAssignee(p.id);
                          setOpenPopover(null);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer text-left ${
                          isSelected
                            ? 'bg-neutral-100/90 dark:bg-white/[0.1] text-neutral-900 dark:text-white font-semibold'
                            : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100/60 dark:hover:bg-white/[0.06]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={p.avatarUrl}
                            alt={p.name}
                            className="w-7 h-7 rounded-full object-cover border border-black/10 dark:border-white/10 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-neutral-900 dark:text-white truncate">
                              {p.name}
                            </div>
                            <div className="text-[10px] text-neutral-400 dark:text-neutral-500 truncate">
                              {p.id === 'rich-moshe' ? 'Admin / Productor' : 'Doctora / Clínica'}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-black/5 dark:bg-white/10 text-neutral-500 dark:text-neutral-400 font-mono">
                            {assigneeCount}
                          </span>
                          {isSelected && (
                            <Check className="w-4 h-4 text-neutral-900 dark:text-white shrink-0 stroke-[2.5]" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 4. Limpiar Filtros Button */}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  clearFilters();
                  setOpenPopover(null);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-200/60 dark:border-rose-800/40 transition-all cursor-pointer shadow-2xs active:scale-95"
                title="Restablecer todos los filtros"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Limpiar</span>
                <span className="w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {activeFiltersCount}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Quick Segmented Stage Pills Row */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-black/[0.04] dark:border-white/[0.06] no-scrollbar">
          <button
            type="button"
            onClick={() => setFilterStage('all')}
            className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all duration-200 cursor-pointer flex items-center gap-1.5 active:scale-95 ${
              filterStage === 'all'
                ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-semibold shadow-xs'
                : 'bg-neutral-100/90 dark:bg-white/[0.06] hover:bg-neutral-200/80 dark:hover:bg-white/[0.1] text-neutral-700 dark:text-neutral-300 border border-neutral-200/80 dark:border-white/10'
            }`}
          >
            <span>Todas</span>
            <span
              className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                filterStage === 'all'
                  ? 'bg-white/20 dark:bg-black/20 text-white dark:text-black font-semibold'
                  : 'bg-black/5 dark:bg-white/10 text-neutral-500 dark:text-neutral-400'
              }`}
            >
              {fichas.length}
            </span>
          </button>

          {(Object.keys(STAGES) as StageId[]).map((stId) => {
            const st = STAGES[stId];
            const count = fichas.filter((f) => f.stage === stId).length;
            const isSelected = filterStage === stId;
            const hasWhiteTextOnSelect = ['planificacion', 'aprobada', 'publicada'].includes(stId);
            const isWhiteText = isSelected && hasWhiteTextOnSelect;

            return (
              <button
                key={stId}
                type="button"
                onClick={() => setFilterStage(stId)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all duration-200 cursor-pointer flex items-center gap-1.5 active:scale-95 ${
                  isSelected
                    ? 'ring-1.5 ring-black/20 dark:ring-white/30 font-semibold shadow-xs'
                    : 'bg-neutral-100/90 dark:bg-white/[0.06] hover:bg-neutral-200/80 dark:hover:bg-white/[0.1] border border-neutral-200/80 dark:border-white/10'
                }`}
                style={{
                  backgroundColor: isSelected ? st.color : undefined,
                  color: isSelected ? (isWhiteText ? '#FFFFFF' : '#000000') : undefined,
                }}
              >
                {!isSelected && (
                  <span
                    className="w-2 h-2 rounded-full shrink-0 shadow-2xs"
                    style={{ backgroundColor: st.color }}
                  />
                )}
                <span
                  className={
                    isSelected
                      ? isWhiteText
                        ? 'text-white font-bold'
                        : 'text-neutral-950 font-bold'
                      : 'text-neutral-700 dark:text-neutral-300'
                  }
                  style={{
                    color: isWhiteText ? '#FFFFFF' : undefined,
                  }}
                >
                  {st.name}
                </span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                    isSelected
                      ? isWhiteText
                        ? 'bg-white/25 text-white font-bold'
                        : 'bg-black/15 text-neutral-900 font-bold'
                      : 'bg-black/5 dark:bg-white/10 text-neutral-500 dark:text-neutral-400'
                  }`}
                  style={{
                    color: isWhiteText ? '#FFFFFF' : undefined,
                  }}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Grid of Ficha Cards */}
      {filteredFichas.length === 0 ? (
        <div className="card-perla bg-white dark:bg-[#181822] border border-black/[0.06] dark:border-white/[0.08] p-12 text-center text-neutral-400 dark:text-neutral-500 space-y-2 rounded-3xl">
          <Layers className="w-8 h-8 mx-auto text-neutral-300 dark:text-neutral-600" />
          <p className="text-xs">No se encontraron fichas con los filtros actuales.</p>
          <button onClick={clearFilters} className="btn-secondary text-xs mt-2">
            Restablecer filtros
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredFichas.map((ficha) => {
            const stageConfig = STAGES[ficha.stage];
            const assignee = profiles.find((p) => p.id === ficha.assigneeId);
            const unreadComments = getUnreadCommentsCount(ficha.id);

            // Find next upcoming scheduled date or published date
            const scheduledDates = Object.values(ficha.channels)
              .map((c) => c.scheduledDate)
              .filter(Boolean) as string[];
            scheduledDates.sort();
            const nextDate = scheduledDates[0];

            return (
              <div
                key={ficha.id}
                onClick={() => openFicha(ficha.id)}
                className="card-perla bg-white dark:bg-[#181822] border border-black/[0.06] dark:border-white/[0.08] p-4 flex flex-col justify-between hover:scale-[1.01] active:scale-99 transition-all cursor-pointer group space-y-3 rounded-2xl shadow-2xs hover:shadow-md"
              >
                <div>
                  {/* Top Header: Cover preview + Stage & Format */}
                  <div className="flex items-start gap-3 mb-3">
                    <div className="w-16 h-20 rounded-xl overflow-hidden bg-neutral-100 dark:bg-white/[0.05] shrink-0 border border-black/5 dark:border-white/10 flex items-center justify-center">
                      {ficha.mainCoverUrl ? (
                        <img
                          src={ficha.mainCoverUrl}
                          alt={ficha.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                      ) : (
                        <ImageIcon className="w-6 h-6 text-neutral-400 dark:text-neutral-600" />
                      )}
                    </div>

                    <div className="overflow-hidden flex-1">
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider"
                          style={{
                            backgroundColor: stageConfig.badgeBg,
                            color: stageConfig.textColor,
                          }}
                        >
                          {stageConfig.name}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {unreadComments > 0 && (
                            <span
                              title={`${unreadComments} ${unreadComments === 1 ? 'comentario no visto' : 'comentarios no vistos'}`}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#FF3B30] text-white text-[10px] font-bold leading-none shadow-[0_2px_6px_rgba(255,59,48,0.45)]"
                            >
                              <MessageSquare className="w-2.5 h-2.5 fill-current" />
                              <span>{unreadComments > 99 ? '99+' : unreadComments}</span>
                            </span>
                          )}
                          <span className="text-[10px] font-semibold text-neutral-400 dark:text-neutral-500">
                            {ficha.format}
                          </span>
                          {(!currentUser || ficha.assigneeId === currentUser.id) && (
                            <button
                              type="button"
                              onClick={(e) => handleDeleteFicha(e, ficha)}
                              className="p-1 -mr-1 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                              title="Eliminar ficha de forma definitiva"
                            >
                              <Trash2 className="w-3.5 h-3.5 stroke-[1.8]" />
                            </button>
                          )}
                        </div>
                      </div>

                      <h3 className="font-bold text-sm text-neutral-900 dark:text-white leading-snug truncate group-hover:underline">
                        {ficha.title}
                      </h3>

                      {ficha.subtitle && (
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate mt-0.5 font-medium">
                          {ficha.subtitle}
                        </p>
                      )}

                      {!ficha.subtitle && ficha.topic && (
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate mt-0.5">
                          {ficha.topic}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Hook preview */}
                  {ficha.hook && (
                    <p className="text-xs text-neutral-600 dark:text-neutral-300 line-clamp-2 italic bg-neutral-50/80 dark:bg-white/[0.04] p-2 rounded-lg border border-black/5 dark:border-white/5 mb-3">
                      &ldquo;{ficha.hook}&rdquo;
                    </p>
                  )}

                  {/* Progress Milestone Bar */}
                  <FichaProgressMilestone ficha={ficha} showChannelDetails={true} />
                </div>

                {/* Card Footer: Assignee avatar, active channels, next date */}
                <div className="pt-2 border-t border-black/5 dark:border-white/10 flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
                  <div className="flex items-center gap-1.5">
                    {assignee && (
                      <img
                        src={assignee.avatarUrl}
                        alt={assignee.name}
                        title={`Responsable: ${assignee.name}`}
                        className="w-5 h-5 rounded-full object-cover border border-black/10 dark:border-white/10"
                      />
                    )}
                    <span className="text-[11px] font-medium text-neutral-700 dark:text-neutral-300 truncate max-w-[100px]">
                      {assignee?.name}
                    </span>
                  </div>

                  {/* Channel Chips */}
                  <div className="flex items-center gap-1">
                    {Object.keys(ficha.channels).map((chId) => {
                      const chMeta = INITIAL_CHANNELS.find((c) => c.id === chId);
                      const chData = ficha.channels[chId];
                      return (
                        <span
                          key={chId}
                          title={`${chMeta?.name || chId}: ${chData.status}`}
                          className={`w-2 h-2 rounded-full ${
                            chData.status === 'publicada'
                              ? 'bg-purple-600'
                              : chData.status === 'programada'
                              ? 'bg-blue-600'
                              : 'bg-neutral-300 dark:bg-neutral-600'
                          }`}
                        />
                      );
                    })}

                    {nextDate && (
                      <span className="text-[10px] font-mono text-neutral-500 dark:text-neutral-400 ml-1">
                        {formatShortDate(nextDate)}
                      </span>
                    )}

                    <ArrowRight className="w-3.5 h-3.5 text-neutral-400 group-hover:translate-x-0.5 transition-transform ml-1" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
