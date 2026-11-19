'use client';

import React from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { STAGES, INITIAL_CHANNELS } from '@/lib/constants';
import { StageId } from '@/types/soulmar';
import { FichaProgressMilestone } from './FichaProgressMilestone';
import {
  Search,
  Filter,
  Plus,
  ArrowRight,
  Calendar,
  X,
  Layers,
  Image as ImageIcon,
  Trash2,
} from 'lucide-react';
import { formatShortDate } from '@/lib/date-utils';

export function FichasListView() {
  const {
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
  } = useSoulmar();

  // Delete ficha permanently
  const handleDeleteFicha = (e: React.MouseEvent, ficha: (typeof fichas)[number]) => {
    e.stopPropagation();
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

  const hasActiveFilters =
    filterStage !== 'all' ||
    filterChannel !== 'all' ||
    filterAssignee !== 'all' ||
    searchQuery.trim() !== '';

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Header with Title & Quick Capture */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-2 border-b border-black/5">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-black">
            Fichas Editoriales
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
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

      {/* Filter Surface */}
      <div className="card-perla bg-white p-4 space-y-3">
        {/* Stage Filter Chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setFilterStage('all')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              filterStage === 'all'
                ? 'bg-black text-white'
                : 'bg-[#F9F9FB] text-neutral-600 hover:text-black hover:bg-neutral-100'
            }`}
          >
            Todas ({fichas.length})
          </button>
          {(Object.keys(STAGES) as StageId[]).map((stId) => {
            const st = STAGES[stId];
            const count = fichas.filter((f) => f.stage === stId).length;
            const isSelected = filterStage === stId;

            return (
              <button
                key={stId}
                onClick={() => setFilterStage(stId)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                  isSelected
                    ? 'ring-2 ring-black font-bold'
                    : 'hover:opacity-90'
                }`}
                style={{
                  backgroundColor: isSelected ? st.color : st.badgeBg,
                  color: isSelected ? '#000000' : st.textColor,
                }}
              >
                <span>{st.name}</span>
                <span className="opacity-75 font-mono text-[11px]">({count})</span>
              </button>
            );
          })}
        </div>

        {/* Search & Channel/Assignee Selectors */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2 border-t border-black/5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Buscar por título, tema, gancho o copy..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-xl bg-[#F9F9FB] border border-neutral-200 text-xs text-black placeholder:text-neutral-400"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={filterAssignee}
              onChange={(e) => setFilterAssignee(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#F9F9FB] border border-neutral-200 text-xs text-black cursor-pointer"
            >
              <option value="all">Cualquier responsable</option>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            <select
              value={filterChannel}
              onChange={(e) => setFilterChannel(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#F9F9FB] border border-neutral-200 text-xs text-black cursor-pointer"
            >
              <option value="all">Cualquier canal</option>
              {INITIAL_CHANNELS.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.name}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button
                onClick={clearFilters}
                className="px-3 py-2 rounded-xl bg-neutral-200 hover:bg-neutral-300 text-xs font-semibold text-black cursor-pointer flex items-center gap-1"
                title="Limpiar filtros"
              >
                <X className="w-3.5 h-3.5" />
                <span>Limpiar</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Grid of Ficha Cards */}
      {filteredFichas.length === 0 ? (
        <div className="card-perla bg-white p-12 text-center text-neutral-400 space-y-2">
          <Layers className="w-8 h-8 mx-auto text-neutral-300" />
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
                className="card-perla bg-white p-4 flex flex-col justify-between hover:scale-[1.01] active:scale-99 transition-all cursor-pointer group space-y-3"
              >
                <div>
                  {/* Top Header: Cover preview + Stage & Format */}
                  <div className="flex items-start gap-3 mb-3">
                    <div className="w-16 h-20 rounded-xl overflow-hidden bg-neutral-200 shrink-0 border border-black/5 flex items-center justify-center">
                      {ficha.mainCoverUrl ? (
                        <img
                          src={ficha.mainCoverUrl}
                          alt={ficha.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                      ) : (
                        <ImageIcon className="w-6 h-6 text-neutral-400" />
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
                          <span className="text-[10px] font-semibold text-neutral-400">
                            {ficha.format}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteFicha(e, ficha)}
                            className="p-1 -mr-1 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                            title="Eliminar ficha de forma definitiva"
                          >
                            <Trash2 className="w-3.5 h-3.5 stroke-[1.8]" />
                          </button>
                        </div>
                      </div>

                      <h3 className="font-bold text-sm text-black leading-snug truncate group-hover:underline">
                        {ficha.title}
                      </h3>

                      {ficha.subtitle && (
                        <p className="text-[11px] text-neutral-500 truncate mt-0.5 font-medium">
                          {ficha.subtitle}
                        </p>
                      )}

                      {!ficha.subtitle && ficha.topic && (
                        <p className="text-[11px] text-neutral-500 truncate mt-0.5">
                          {ficha.topic}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Hook preview */}
                  {ficha.hook && (
                    <p className="text-xs text-neutral-600 line-clamp-2 italic bg-white/70 p-2 rounded-lg border border-black/5 mb-3">
                      &ldquo;{ficha.hook}&rdquo;
                    </p>
                  )}

                  {/* Progress Milestone Bar */}
                  <FichaProgressMilestone ficha={ficha} showChannelDetails={true} />
                </div>

                {/* Card Footer: Assignee avatar, active channels, next date */}
                <div className="pt-2 border-t border-black/5 flex items-center justify-between text-xs text-neutral-500">
                  <div className="flex items-center gap-1.5">
                    {assignee && (
                      <img
                        src={assignee.avatarUrl}
                        alt={assignee.name}
                        title={`Responsable: ${assignee.name}`}
                        className="w-5 h-5 rounded-full object-cover border border-black/10"
                      />
                    )}
                    <span className="text-[11px] font-medium text-neutral-700 truncate max-w-[100px]">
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
                              : 'bg-neutral-300'
                          }`}
                        />
                      );
                    })}

                    {nextDate && (
                      <span className="text-[10px] font-mono text-neutral-500 ml-1">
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
