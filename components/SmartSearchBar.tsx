'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { INITIAL_CHANNELS, STAGES } from '@/lib/constants';
import {
  Search,
  Mic,
  X,
  SlidersHorizontal,
  Check,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  Circle,
} from 'lucide-react';

export function SmartSearchBar() {
  const {
    fichas,
    tasks,
    profiles,
    searchQuery,
    setSearchQuery,
    filterStage,
    setFilterStage,
    filterChannel,
    setFilterChannel,
    filterAssignee,
    setFilterAssignee,
    clearFilters,
    openFicha,
    showToast,
  } = useSoulmar();

  // Component UI State
  const [isFocused, setIsFocused] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [voiceSupported, setVoiceSupported] = useState(true);
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  // Check Web Speech API support
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SpeechRecognition) {
        setVoiceSupported(false);
      }
    }
  }, []);

  // Keyboard shortcut listener: Cmd+K / Ctrl+K or / to focus search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setIsFocused(true);
        setIsFilterOpen(false);
      } else if (
        e.key === '/' &&
        document.activeElement !== searchInputRef.current &&
        !(document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement)
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
        setIsFocused(true);
        setIsFilterOpen(false);
      } else if (e.key === 'Escape') {
        setIsFocused(false);
        setIsFilterOpen(false);
        if (isListening && recognitionRef.current) {
          recognitionRef.current.stop();
          setIsListening(false);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isListening]);

  // Click outside listener to close dropdowns and spotlight preview
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsFocused(false);
        setIsFilterOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Smart Voice Command Parser
  const parseVoiceCommand = (text: string) => {
    const raw = text.toLowerCase().trim();
    let handled = false;

    // Check for clear/reset command
    if (raw.includes('limpiar') || raw.includes('borrar') || raw.includes('reiniciar') || raw.includes('quitar filtros')) {
      clearFilters();
      setSearchQuery('');
      showToast('🎙️ Filtros restablecidos');
      return;
    }

    // Check for Assignee intent
    if (raw.includes('mariana') || raw.includes('doctora')) {
      setFilterAssignee('mariana-caicedo');
      showToast('🎙️ Filtrado por: Dra. Mariana Caicedo');
      handled = true;
    } else if (raw.includes('rich') || raw.includes('moshe')) {
      setFilterAssignee('rich-moshe');
      showToast('🎙️ Filtrado por: Rich Moshe');
      handled = true;
    }

    // Check for Channel intent
    if (raw.includes('tiktok') || raw.includes('tik tok')) {
      setFilterChannel('tiktok');
      showToast('🎙️ Canal: TikTok');
      handled = true;
    } else if (raw.includes('instagram') || raw.includes('reels') || raw.includes('reel')) {
      setFilterChannel('instagram');
      showToast('🎙️ Canal: Instagram');
      handled = true;
    } else if (raw.includes('youtube') || raw.includes('video')) {
      setFilterChannel('youtube');
      showToast('🎙️ Canal: YouTube');
      handled = true;
    } else if (raw.includes('linkedin')) {
      setFilterChannel('linkedin');
      showToast('🎙️ Canal: LinkedIn');
      handled = true;
    } else if (raw.includes('facebook')) {
      setFilterChannel('facebook');
      showToast('🎙️ Canal: Facebook');
      handled = true;
    }

    // Check for Stage intent
    if (raw.includes('revisión') || raw.includes('revision') || raw.includes('aprobar')) {
      setFilterStage('revision');
      showToast('🎙️ Etapa: Revisión');
      handled = true;
    } else if (raw.includes('producción') || raw.includes('produccion') || raw.includes('grabación')) {
      setFilterStage('produccion');
      showToast('🎙️ Etapa: Producción');
      handled = true;
    } else if (raw.includes('planificación') || raw.includes('planificacion') || raw.includes('ideas')) {
      setFilterStage('planificacion');
      showToast('🎙️ Etapa: Planificación');
      handled = true;
    } else if (raw.includes('publicada') || raw.includes('publicadas') || raw.includes('historial')) {
      setFilterStage('publicada');
      showToast('🎙️ Etapa: Publicadas');
      handled = true;
    }

    // Clean conversational prefix to extract keyword query
    const cleaned = raw
      .replace(/^(busca|buscar|muéstrame|muestrame|filtrar por|filtra por|quiero ver|ver|enséñame|enseñame)\s+/gi, '')
      .replace(/(de|en|para)\s+(mariana|rich|tiktok|instagram|youtube|linkedin|facebook)/gi, '')
      .trim();

    if (cleaned.length > 2 && !handled) {
      setSearchQuery(cleaned);
      showToast(`🎙️ Búsqueda: "${cleaned}"`);
    } else if (cleaned.length > 2 && handled) {
      setSearchQuery(cleaned);
    }
  };

  // Start / Stop Voice Recognition
  const toggleVoiceSearch = () => {
    if (isListening) {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      setIsListening(false);
      return;
    }

    if (!voiceSupported) {
      showToast('Tu navegador no soporta reconocimiento de voz nativo.');
      return;
    }

    try {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      const recognition = new SpeechRecognition();
      recognition.lang = 'es-CO';
      recognition.interimResults = true;
      recognition.continuous = false;

      recognition.onstart = () => {
        setIsListening(true);
        setVoiceTranscript('');
        setIsFocused(true);
        setIsFilterOpen(false);
      };

      recognition.onresult = (event: any) => {
        let currentTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          currentTranscript += event.results[i][0].transcript;
        }
        setVoiceTranscript(currentTranscript);
        setSearchQuery(currentTranscript);
      };

      recognition.onerror = (event: any) => {
        console.warn('Speech recognition error:', event.error);
        setIsListening(false);
        if (event.error === 'not-allowed') {
          showToast('Permiso de micrófono denegado en el navegador.');
        } else {
          showToast('No se detectó audio. Intenta de nuevo.');
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        if (voiceTranscript.trim()) {
          parseVoiceCommand(voiceTranscript);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      console.warn('Error starting speech recognition:', err);
      setIsListening(false);
      showToast('No se pudo activar el micrófono.');
    }
  };

  // Intelligent Search Matching for Results
  const matchingFichas = useMemo(() => {
    if (!searchQuery.trim() && !isFocused) return [];
    const q = searchQuery.toLowerCase().trim();
    if (!q) return fichas.slice(0, 4);

    const tokens = q.split(/\s+/).filter(Boolean);

    return fichas.filter((f) => {
      const assigneeName = profiles.find((p) => p.id === f.assigneeId)?.name.toLowerCase() || '';
      const channelsList = Object.keys(f.channels).join(' ').toLowerCase();
      const tagsList = (f.hashtags || []).join(' ').toLowerCase();
      const stageName = STAGES[f.stage]?.name.toLowerCase() || '';

      const searchable = `${f.title} ${f.topic} ${f.description} ${f.hook || ''} ${f.format || ''} ${assigneeName} ${channelsList} ${tagsList} ${stageName}`.toLowerCase();

      return tokens.every((token) => searchable.includes(token));
    }).slice(0, 5);
  }, [fichas, profiles, searchQuery, isFocused]);

  // Matching Tasks
  const matchingTasks = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase().trim();
    return tasks.filter((t) => t.title.toLowerCase().includes(q)).slice(0, 3);
  }, [tasks, searchQuery]);

  // Active filter count and summary
  const activeFilterCount =
    (filterAssignee !== 'all' ? 1 : 0) +
    (filterChannel !== 'all' ? 1 : 0) +
    (filterStage !== 'all' ? 1 : 0);

  const selectedAssignee = profiles.find((p) => p.id === filterAssignee);
  const selectedChannel = INITIAL_CHANNELS.find((ch) => ch.id === filterChannel);

  const activeLabel = useMemo(() => {
    const parts = [];
    if (selectedAssignee) parts.push(selectedAssignee.name.split(' ')[0]);
    if (selectedChannel) parts.push(selectedChannel.name);
    if (filterStage !== 'all') parts.push(STAGES[filterStage]?.name);
    return parts.join(' · ');
  }, [selectedAssignee, selectedChannel, filterStage]);

  return (
    <div ref={containerRef} className="relative z-30 select-none">
      {/* 1. Single Unified Apple Capsule (Clean, no nested borders) */}
      <div
        className={`w-full h-11 sm:h-12 px-3.5 sm:px-4 rounded-full bg-white/90 dark:bg-[#16161B]/90 backdrop-blur-2xl border transition-all duration-200 flex items-center justify-between gap-3 shadow-xs ${
          isFocused || isListening || isFilterOpen
            ? 'border-black/20 dark:border-white/30 shadow-[0_4px_24px_rgba(0,0,0,0.08),inset_0_1px_1px_rgba(255,255,255,0.15)]'
            : 'border-black/[0.08] dark:border-white/10 hover:border-black/15 dark:hover:border-white/20'
        }`}
      >
        {/* Left: Minimalist Spotlight Magnifying Glass */}
        <Search
          className={`w-4 h-4 shrink-0 transition-colors ${
            isFocused ? 'text-black dark:text-white' : 'text-neutral-400 dark:text-neutral-500'
          }`}
        />

        {/* Center: Clean Search Input */}
        <input
          ref={searchInputRef}
          type="text"
          placeholder={isListening ? 'Escuchando tu voz...' : 'Buscar...'}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onFocus={() => {
            setIsFocused(true);
            setIsFilterOpen(false);
          }}
          className="flex-1 bg-transparent border-none text-xs sm:text-sm text-black dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none font-body"
        />

        {/* Right Controls: Clear + Mic + Minimalist Filter Pill */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Clear search text */}
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="w-6 h-6 rounded-full flex items-center justify-center text-neutral-400 hover:text-black dark:hover:text-white transition-colors cursor-pointer"
              title="Borrar texto"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Minimal Voice Search (Siri Icon) */}
          <button
            type="button"
            onClick={toggleVoiceSearch}
            className={`w-7 h-7 rounded-full flex items-center justify-center transition-all cursor-pointer ${
              isListening
                ? 'bg-gradient-to-tr from-[#00C4CC] via-[#C1FF38] to-[#A78BF7] text-black shadow-[0_0_12px_rgba(193,255,56,0.5)] animate-pulse'
                : 'text-neutral-400 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10'
            }`}
            title={isListening ? 'Detener voz' : 'Búsqueda por voz'}
          >
            {isListening ? (
              <div className="flex items-center justify-center gap-0.5">
                <span className="w-0.5 h-2.5 bg-black rounded-full animate-[bounce_0.6s_infinite_100ms]" />
                <span className="w-0.5 h-3.5 bg-black rounded-full animate-[bounce_0.6s_infinite_200ms]" />
                <span className="w-0.5 h-2 bg-black rounded-full animate-[bounce_0.6s_infinite_300ms]" />
              </div>
            ) : (
              <Mic className="w-3.5 h-3.5" />
            )}
          </button>

          {/* Subtle Hairline Divider */}
          <div className="w-px h-3.5 bg-black/10 dark:bg-white/10 mx-0.5" />

          {/* Minimalist Filter Toggle Pill */}
          <button
            type="button"
            onClick={() => {
              setIsFilterOpen(!isFilterOpen);
              setIsFocused(false);
            }}
            className={`h-7 px-2.5 rounded-full text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
              activeFilterCount > 0
                ? 'bg-black text-white dark:bg-white dark:text-black shadow-2xs font-semibold'
                : isFilterOpen
                ? 'bg-black/5 dark:bg-white/10 text-black dark:text-white'
                : 'text-neutral-500 dark:text-neutral-400 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10'
            }`}
            title="Filtros"
          >
            <SlidersHorizontal className="w-3 h-3" />
            <span className="hidden sm:inline">
              {activeFilterCount > 0 ? activeLabel : 'Filtros'}
            </span>
            {activeFilterCount > 0 && (
              <span className="sm:hidden w-1.5 h-1.5 rounded-full bg-[#C1FF38]" />
            )}
          </button>

          {/* Reset button if filters or search are active */}
          {(activeFilterCount > 0 || searchQuery) && (
            <button
              type="button"
              onClick={clearFilters}
              className="w-7 h-7 rounded-full flex items-center justify-center text-neutral-400 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
              title="Restablecer todo"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* 2. Apple Minimalist Filter Popover (Appears only on user click) */}
      {isFilterOpen && (
        <div className="absolute top-full right-0 mt-2 w-72 sm:w-80 rounded-2xl bg-white/95 dark:bg-[#16161B]/95 backdrop-blur-2xl border border-black/10 dark:border-white/15 shadow-[0_16px_40px_rgba(0,0,0,0.25)] p-4 z-50 animate-in fade-in zoom-in-95 duration-150">
          <div className="flex items-center justify-between pb-3 border-b border-black/5 dark:border-white/10">
            <span className="text-xs font-semibold text-black dark:text-white font-title">
              Filtrar Contenido
            </span>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-[11px] text-neutral-400 hover:text-black dark:hover:text-white transition-colors cursor-pointer font-medium"
              >
                Limpiar todo
              </button>
            )}
          </div>

          {/* Filter Section: Responsable */}
          <div className="pt-3">
            <label className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 block mb-2 font-title">
              Responsable
            </label>
            <div className="grid grid-cols-3 gap-1 bg-black/[0.03] dark:bg-white/[0.04] p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setFilterAssignee('all')}
                className={`py-1.5 px-2 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  filterAssignee === 'all'
                    ? 'bg-white dark:bg-white/20 text-black dark:text-white shadow-2xs font-semibold'
                    : 'text-neutral-500 dark:text-neutral-400 hover:text-black dark:hover:text-white'
                }`}
              >
                Todos
              </button>
              {profiles.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setFilterAssignee(p.id)}
                  className={`py-1.5 px-2 rounded-lg text-xs font-medium transition-all cursor-pointer truncate flex items-center justify-center gap-1 ${
                    filterAssignee === p.id
                      ? 'bg-white dark:bg-white/20 text-black dark:text-white shadow-2xs font-semibold'
                      : 'text-neutral-500 dark:text-neutral-400 hover:text-black dark:hover:text-white'
                  }`}
                >
                  <img
                    src={p.avatarUrl}
                    alt={p.name}
                    className="w-3.5 h-3.5 rounded-full object-cover shrink-0"
                  />
                  <span className="truncate">{p.name.split(' ')[0]}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Filter Section: Canal */}
          <div className="pt-3.5">
            <label className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 block mb-2 font-title">
              Red Social / Canal
            </label>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setFilterChannel('all')}
                className={`py-1 px-2.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
                  filterChannel === 'all'
                    ? 'bg-black text-white dark:bg-white dark:text-black font-semibold'
                    : 'bg-black/[0.04] dark:bg-white/[0.06] text-neutral-600 dark:text-neutral-300 hover:bg-black/[0.08] dark:hover:bg-white/[0.1]'
                }`}
              >
                Todos
              </button>
              {INITIAL_CHANNELS.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setFilterChannel(ch.id)}
                  className={`py-1 px-2.5 rounded-full text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
                    filterChannel === ch.id
                      ? 'bg-black text-white dark:bg-white dark:text-black font-semibold'
                      : 'bg-black/[0.04] dark:bg-white/[0.06] text-neutral-600 dark:text-neutral-300 hover:bg-black/[0.08] dark:hover:bg-white/[0.1]'
                  }`}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: ch.id === 'tiktok' ? '#155DFC' : ch.color }}
                  />
                  <span>{ch.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 3. Apple Spotlight Live Search Panel (Opens smoothly on focus or search) */}
      {isFocused && !isFilterOpen && (
        <div className="absolute top-full left-0 right-0 mt-2 rounded-2xl bg-white/95 dark:bg-[#16161B]/95 backdrop-blur-2xl border border-black/10 dark:border-white/15 shadow-[0_16px_40px_rgba(0,0,0,0.25)] p-4 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
          {/* Active Voice Listening Banner */}
          {isListening && (
            <div className="p-3 mb-3 rounded-xl bg-gradient-to-r from-[#00C4CC]/10 via-[#C1FF38]/10 to-[#A78BF7]/10 border border-[#00C4CC]/30 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-full bg-black flex items-center justify-center relative shadow-sm">
                  <span className="absolute inset-0 rounded-full bg-cyan-400 animate-ping opacity-30" />
                  <Mic className="w-3.5 h-3.5 text-[#C1FF38]" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-black dark:text-white">
                    Escuchando con IA... Habla ahora
                  </div>
                  <div className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                    {voiceTranscript || 'Di: "Mariana", "TikTok de ansiedad" o "Limpiar"'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={toggleVoiceSearch}
                className="px-2.5 py-1 rounded-full bg-red-500 hover:bg-red-600 text-white text-[10px] font-semibold transition-colors cursor-pointer"
              >
                Detener
              </button>
            </div>
          )}

          {/* Quick suggestions when input is empty */}
          {!searchQuery.trim() && (
            <div className="mb-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 mb-2 font-title">
                Sugerencias Rápidas
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: 'Dra. Mariana', action: () => setFilterAssignee('mariana-caicedo') },
                  { label: 'Rich Moshe', action: () => setFilterAssignee('rich-moshe') },
                  { label: 'Ansiedad', action: () => setSearchQuery('Ansiedad') },
                  { label: 'TikTok / Reels', action: () => setFilterChannel('tiktok') },
                  { label: 'YouTube', action: () => setFilterChannel('youtube') },
                  { label: 'En Revisión', action: () => setFilterStage('revision') },
                ].map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => {
                      chip.action();
                      setIsFocused(false);
                    }}
                    className="px-2.5 py-1 rounded-full text-xs font-medium bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] dark:hover:bg-white/[0.12] text-neutral-700 dark:text-neutral-300 border border-black/[0.06] dark:border-white/10 transition-colors cursor-pointer flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3 text-neutral-400" />
                    <span>{chip.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Results: Fichas Editoriales */}
          <div>
            <div className="flex items-center justify-between pb-2 border-b border-black/5 dark:border-white/10 text-[10px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 font-title">
              <span>Fichas Editoriales {matchingFichas.length > 0 && `(${matchingFichas.length})`}</span>
              {searchQuery && (
                <span className="text-neutral-500 font-normal lowercase">coincidencias para &ldquo;{searchQuery}&rdquo;</span>
              )}
            </div>

            {matchingFichas.length === 0 ? (
              <div className="py-6 text-center text-xs text-neutral-400 dark:text-neutral-500">
                No se encontraron fichas editoriales con esos criterios.
              </div>
            ) : (
              <div className="divide-y divide-black/[0.04] dark:divide-white/[0.06] max-h-60 overflow-y-auto mt-1">
                {matchingFichas.map((f) => {
                  const stage = STAGES[f.stage];
                  const assignee = profiles.find((p) => p.id === f.assigneeId);
                  return (
                    <div
                      key={f.id}
                      onClick={() => {
                        openFicha(f.id);
                        setIsFocused(false);
                      }}
                      className="py-2.5 px-2 -mx-2 rounded-xl flex items-center justify-between gap-3 hover:bg-black/[0.03] dark:hover:bg-white/[0.05] transition-colors cursor-pointer group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: stage?.color || '#999' }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-black dark:text-white truncate group-hover:text-black dark:group-hover:text-white">
                            {f.title}
                          </div>
                          <div className="text-[11px] text-neutral-400 dark:text-neutral-500 truncate flex items-center gap-2 mt-0.5">
                            <span>{f.topic}</span>
                            <span>·</span>
                            <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-black/[0.04] dark:bg-white/[0.08] text-neutral-600 dark:text-neutral-300">
                              {f.format}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {assignee && (
                          <img
                            src={assignee.avatarUrl}
                            alt={assignee.name}
                            className="w-5 h-5 rounded-full object-cover border border-black/10 dark:border-white/10"
                            title={`Asignado a: ${assignee.name}`}
                          />
                        )}
                        <ArrowRight className="w-3.5 h-3.5 text-neutral-400 group-hover:translate-x-0.5 transition-transform" />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Results: Matching Tasks */}
          {searchQuery.trim() && matchingTasks.length > 0 && (
            <div className="mt-3 pt-3 border-t border-black/5 dark:border-white/10">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 mb-2 font-title">
                Tareas Relacionadas ({matchingTasks.length})
              </div>
              <div className="space-y-1.5">
                {matchingTasks.map((t) => (
                  <div
                    key={t.id}
                    className="p-2 rounded-xl bg-black/[0.02] dark:bg-white/[0.04] flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2 text-neutral-700 dark:text-neutral-200">
                      {t.status === 'completada' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Circle className="w-3.5 h-3.5 text-neutral-400" />
                      )}
                      <span className={t.status === 'completada' ? 'line-through opacity-60' : ''}>
                        {t.title}
                      </span>
                    </div>
                    <span className="text-[10px] text-neutral-400">{t.dueDate}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Minimalist Footer */}
          <div className="mt-3 pt-2 border-t border-black/5 dark:border-white/10 flex items-center justify-between text-[10px] text-neutral-400 dark:text-neutral-500">
            <span>Pulsa un resultado para abrir</span>
            <span><kbd className="font-mono bg-black/5 dark:bg-white/10 px-1 py-0.5 rounded">ESC</kbd> para cerrar</span>
          </div>
        </div>
      )}
    </div>
  );
}
