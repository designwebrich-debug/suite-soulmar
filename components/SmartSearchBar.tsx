'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { INITIAL_CHANNELS, STAGES } from '@/lib/constants';
import { StageId } from '@/types/soulmar';
import {
  Search,
  Mic,
  MicOff,
  X,
  ChevronDown,
  Check,
  Sparkles,
  User,
  Share2,
  Calendar,
  CheckCircle2,
  Circle,
  FileText,
  Command,
  ArrowRight,
  SlidersHorizontal,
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
  const [openDropdown, setOpenDropdown] = useState<'assignee' | 'channel' | null>(null);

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
      } else if (e.key === '/' && document.activeElement !== searchInputRef.current && !(document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement)) {
        e.preventDefault();
        searchInputRef.current?.focus();
        setIsFocused(true);
      } else if (e.key === 'Escape') {
        setIsFocused(false);
        setOpenDropdown(null);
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
        setOpenDropdown(null);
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
    let cleaned = raw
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
    if (!q) return fichas.slice(0, 4); // Quick suggestions when empty and focused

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

  // Selected labels
  const selectedAssignee = profiles.find((p) => p.id === filterAssignee);
  const selectedChannel = INITIAL_CHANNELS.find((ch) => ch.id === filterChannel);

  const hasActiveFilters =
    filterStage !== 'all' || filterChannel !== 'all' || filterAssignee !== 'all' || searchQuery.trim() !== '';

  return (
    <div ref={containerRef} className="relative z-30 select-none">
      {/* Apple Liquid Glass Floating Capsule */}
      <div
        className={`w-full rounded-2xl sm:rounded-full bg-white/90 dark:bg-[#16161B]/90 backdrop-blur-2xl border transition-all duration-200 p-1.5 sm:p-2 shadow-sm ${
          isFocused || isListening
            ? 'border-black/20 dark:border-white/30 shadow-[0_8px_30px_rgba(0,0,0,0.12),inset_0_1px_1px_rgba(255,255,255,0.2)]'
            : 'border-black/[0.08] dark:border-white/10 shadow-[0_4px_20px_rgba(0,0,0,0.04),inset_0_1px_1px_rgba(255,255,255,0.05)]'
        }`}
      >
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          {/* 1. Intelligent Search Input */}
          <div className="relative flex-1 flex items-center">
            {/* Spotlight Search Icon */}
            <div className="absolute left-3.5 flex items-center pointer-events-none text-neutral-400 dark:text-neutral-500">
              <Search
                className={`w-4 h-4 transition-colors ${
                  isFocused ? 'text-black dark:text-white' : ''
                }`}
              />
            </div>

            <input
              ref={searchInputRef}
              type="text"
              placeholder={isListening ? 'Escuchando tu voz...' : 'Buscar por título, tema, hook, formato o responsable...'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => {
                setIsFocused(true);
                setOpenDropdown(null);
              }}
              className="w-full pl-10 pr-24 py-2 sm:py-2.5 rounded-full bg-black/[0.03] dark:bg-white/[0.05] border border-transparent focus:border-black/10 dark:focus:border-white/20 text-xs sm:text-sm text-black dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none transition-all font-body"
            />

            {/* Right Action Controls: Clear + Voice Search + Keyboard Shortcut */}
            <div className="absolute right-2 flex items-center gap-1.5">
              {/* Clear button if has text */}
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="w-6 h-6 rounded-full flex items-center justify-center text-neutral-400 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  title="Borrar búsqueda"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {/* Apple Siri Voice Search Button */}
              <button
                type="button"
                onClick={toggleVoiceSearch}
                className={`relative w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                  isListening
                    ? 'bg-gradient-to-tr from-[#00C4CC] via-[#C1FF38] to-[#A78BF7] text-black shadow-[0_0_16px_rgba(193,255,56,0.6)] animate-pulse'
                    : 'bg-black/[0.04] dark:bg-white/[0.08] hover:bg-black/[0.08] dark:hover:bg-white/15 text-neutral-600 dark:text-neutral-300'
                }`}
                title={isListening ? 'Detener búsqueda por voz' : 'Búsqueda por voz inteligente (Siri Style)'}
              >
                {isListening ? (
                  <div className="flex items-center justify-center gap-0.5">
                    <span className="w-0.5 h-3 bg-black rounded-full animate-[bounce_0.6s_infinite_100ms]" />
                    <span className="w-0.5 h-4 bg-black rounded-full animate-[bounce_0.6s_infinite_200ms]" />
                    <span className="w-0.5 h-2.5 bg-black rounded-full animate-[bounce_0.6s_infinite_300ms]" />
                  </div>
                ) : (
                  <Mic className="w-3.5 h-3.5" />
                )}
              </button>

              {/* Keyboard Shortcut Badge ⌘K */}
              <div className="hidden lg:flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-black/[0.04] dark:bg-white/[0.08] border border-black/[0.06] dark:border-white/10 text-[10px] font-mono text-neutral-400 dark:text-neutral-500">
                <Command className="w-2.5 h-2.5" />
                <span>K</span>
              </div>
            </div>
          </div>

          {/* 2. Apple Glass Custom Selects (Responsable & Canal) */}
          <div className="flex items-center gap-2">
            {/* Responsable Custom Select */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setIsFocused(false);
                  setOpenDropdown(openDropdown === 'assignee' ? null : 'assignee');
                }}
                className={`h-9 px-3.5 rounded-full text-xs font-semibold flex items-center gap-2 border transition-all cursor-pointer ${
                  filterAssignee !== 'all'
                    ? 'bg-black text-white dark:bg-white dark:text-black border-transparent shadow-xs'
                    : 'bg-black/[0.03] dark:bg-white/[0.05] border-black/[0.06] dark:border-white/10 text-neutral-700 dark:text-neutral-200 hover:bg-black/[0.06] dark:hover:bg-white/[0.1]'
                }`}
              >
                {selectedAssignee ? (
                  <>
                    <img
                      src={selectedAssignee.avatarUrl}
                      alt={selectedAssignee.name}
                      className="w-4 h-4 rounded-full object-cover border border-white/20"
                    />
                    <span className="truncate max-w-[120px]">{selectedAssignee.name.split(' ')[0]}</span>
                  </>
                ) : (
                  <>
                    <User className="w-3.5 h-3.5 text-neutral-400" />
                    <span>Responsables</span>
                  </>
                )}
                <ChevronDown className="w-3 h-3 opacity-60" />
              </button>

              {/* Responsable Glass Dropdown Menu */}
              {openDropdown === 'assignee' && (
                <div className="absolute top-full mt-2 left-0 sm:right-0 sm:left-auto w-56 rounded-2xl bg-white/95 dark:bg-[#1A1A22]/95 backdrop-blur-2xl border border-black/10 dark:border-white/15 shadow-xl p-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                  <div className="px-3 py-1.5 text-[10px] font-semibold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
                    Filtrar por Responsable
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFilterAssignee('all');
                      setOpenDropdown(null);
                    }}
                    className={`w-full px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-between transition-colors cursor-pointer ${
                      filterAssignee === 'all'
                        ? 'bg-black/[0.05] dark:bg-white/10 text-black dark:text-white font-semibold'
                        : 'text-neutral-600 dark:text-neutral-300 hover:bg-black/[0.03] dark:hover:bg-white/[0.05]'
                    }`}
                  >
                    <span>Todos los responsables</span>
                    {filterAssignee === 'all' && <Check className="w-3.5 h-3.5" />}
                  </button>

                  {profiles.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setFilterAssignee(p.id);
                        setOpenDropdown(null);
                      }}
                      className={`w-full px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-between transition-colors cursor-pointer ${
                        filterAssignee === p.id
                          ? 'bg-black/[0.05] dark:bg-white/10 text-black dark:text-white font-semibold'
                          : 'text-neutral-600 dark:text-neutral-300 hover:bg-black/[0.03] dark:hover:bg-white/[0.05]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <img
                          src={p.avatarUrl}
                          alt={p.name}
                          className="w-5 h-5 rounded-full object-cover border border-black/10 dark:border-white/10"
                        />
                        <div className="text-left">
                          <div className="text-xs font-medium text-black dark:text-white">{p.name}</div>
                          <div className="text-[10px] text-neutral-400">{p.roleTitle}</div>
                        </div>
                      </div>
                      {filterAssignee === p.id && <Check className="w-3.5 h-3.5" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Canal Custom Select */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setIsFocused(false);
                  setOpenDropdown(openDropdown === 'channel' ? null : 'channel');
                }}
                className={`h-9 px-3.5 rounded-full text-xs font-semibold flex items-center gap-2 border transition-all cursor-pointer ${
                  filterChannel !== 'all'
                    ? 'bg-black text-white dark:bg-white dark:text-black border-transparent shadow-xs'
                    : 'bg-black/[0.03] dark:bg-white/[0.05] border-black/[0.06] dark:border-white/10 text-neutral-700 dark:text-neutral-200 hover:bg-black/[0.06] dark:hover:bg-white/[0.1]'
                }`}
              >
                {selectedChannel ? (
                  <>
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: selectedChannel.id === 'tiktok' ? '#155DFC' : selectedChannel.color }}
                    />
                    <span>{selectedChannel.name}</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-3.5 h-3.5 text-neutral-400" />
                    <span>Canales</span>
                  </>
                )}
                <ChevronDown className="w-3 h-3 opacity-60" />
              </button>

              {/* Canal Glass Dropdown Menu */}
              {openDropdown === 'channel' && (
                <div className="absolute top-full mt-2 right-0 w-48 rounded-2xl bg-white/95 dark:bg-[#1A1A22]/95 backdrop-blur-2xl border border-black/10 dark:border-white/15 shadow-xl p-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                  <div className="px-3 py-1.5 text-[10px] font-semibold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
                    Filtrar por Red Social
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFilterChannel('all');
                      setOpenDropdown(null);
                    }}
                    className={`w-full px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-between transition-colors cursor-pointer ${
                      filterChannel === 'all'
                        ? 'bg-black/[0.05] dark:bg-white/10 text-black dark:text-white font-semibold'
                        : 'text-neutral-600 dark:text-neutral-300 hover:bg-black/[0.03] dark:hover:bg-white/[0.05]'
                    }`}
                  >
                    <span>Todos los canales</span>
                    {filterChannel === 'all' && <Check className="w-3.5 h-3.5" />}
                  </button>

                  {INITIAL_CHANNELS.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => {
                        setFilterChannel(ch.id);
                        setOpenDropdown(null);
                      }}
                      className={`w-full px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-between transition-colors cursor-pointer ${
                        filterChannel === ch.id
                          ? 'bg-black/[0.05] dark:bg-white/10 text-black dark:text-white font-semibold'
                          : 'text-neutral-600 dark:text-neutral-300 hover:bg-black/[0.03] dark:hover:bg-white/[0.05]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: ch.id === 'tiktok' ? '#155DFC' : ch.color }}
                        />
                        <span className="text-black dark:text-white">{ch.name}</span>
                      </div>
                      {filterChannel === ch.id && <Check className="w-3.5 h-3.5" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Clear Filters Reset Pill */}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="h-9 px-3 rounded-full bg-neutral-200/80 dark:bg-white/10 hover:bg-neutral-300 dark:hover:bg-white/20 text-neutral-700 dark:text-neutral-200 hover:text-black dark:hover:text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors"
                title="Restablecer filtros"
              >
                <X className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Limpiar</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 3. Apple Spotlight Live Search & Voice Dropdown Panel */}
      {isFocused && openDropdown === null && (
        <div className="absolute top-full left-0 right-0 mt-2 rounded-2xl bg-white/95 dark:bg-[#16161B]/95 backdrop-blur-2xl border border-black/10 dark:border-white/15 shadow-[0_16px_40px_rgba(0,0,0,0.25)] p-4 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
          {/* Active Voice Listening Banner */}
          {isListening && (
            <div className="p-3 mb-3 rounded-xl bg-gradient-to-r from-[#00C4CC]/10 via-[#C1FF38]/10 to-[#A78BF7]/10 border border-[#00C4CC]/30 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-black flex items-center justify-center relative shadow-sm">
                  <span className="absolute inset-0 rounded-full bg-cyan-400 animate-ping opacity-30" />
                  <Mic className="w-4 h-4 text-[#C1FF38]" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-black dark:text-white flex items-center gap-1.5">
                    <span>Escuchando con IA... Habla ahora</span>
                  </div>
                  <div className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                    {voiceTranscript || 'Prueba decir: "Piezas de Mariana", "TikTok de ansiedad" o "Limpiar filtros"'}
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

          {/* Smart Quick Filter Chips (When search is empty or discovering) */}
          {!searchQuery.trim() && (
            <div className="mb-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 mb-2 font-title">
                Sugerencias de búsqueda inteligente
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: 'Dra. Mariana', action: () => setFilterAssignee('mariana-caicedo') },
                  { label: 'Rich Moshe', action: () => setFilterAssignee('rich-moshe') },
                  { label: 'Ansiedad', action: () => setSearchQuery('Ansiedad') },
                  { label: 'Salud Mental', action: () => setSearchQuery('Salud Mental') },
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
            <div className="flex items-center justify-between pb-2 border-b border-black/5 dark:border-white/10 text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 font-title">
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
              <div className="divide-y divide-black/[0.04] dark:divide-white/[0.06] max-h-64 overflow-y-auto mt-1">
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

          {/* Results: Matching Tasks if query is present */}
          {searchQuery.trim() && matchingTasks.length > 0 && (
            <div className="mt-3 pt-3 border-t border-black/5 dark:border-white/10">
              <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 mb-2 font-title">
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

          {/* Footer Shortcuts Info */}
          <div className="mt-3 pt-2.5 border-t border-black/5 dark:border-white/10 flex items-center justify-between text-[10px] text-neutral-400 dark:text-neutral-500">
            <div className="flex items-center gap-2">
              <span>Pulsa en cualquier resultado para abrirlo</span>
            </div>
            <div className="flex items-center gap-3">
              <span><kbd className="font-mono bg-black/5 dark:bg-white/10 px-1 py-0.5 rounded">ESC</kbd> para cerrar</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
