'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { Asset } from '@/types/soulmar';
import {
  Image as ImageIcon,
  Upload,
  Search,
  Trash2,
  Eye,
  Check,
  X,
  Layers,
  ChevronDown,
  RotateCcw,
  Sparkles,
  Link2,
} from 'lucide-react';
import { formatShortDate } from '@/lib/date-utils';

const ASSET_TYPES: Array<{
  id: string;
  name: string;
  shortName: string;
  color: string;
}> = [
  {
    id: 'portada_principal',
    name: 'Portadas principales',
    shortName: 'Portadas',
    color: '#F59E0B',
  },
  {
    id: 'variante',
    name: 'Variantes de diseño',
    shortName: 'Variantes',
    color: '#3B82F6',
  },
  {
    id: 'imagen',
    name: 'Imágenes y fotos',
    shortName: 'Imágenes',
    color: '#10B981',
  },
];

const USAGE_OPTIONS = [
  { id: 'all', name: 'Todos los estados' },
  { id: 'used', name: 'Vinculados a fichas' },
  { id: 'unused', name: 'Sin vincular' },
];

export function BibliotecaView() {
  const { currentUser, assets, addAsset, deleteAsset, fichas, updateFicha, showToast } = useSoulmar();

  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [filterUsage, setFilterUsage] = useState<string>('all');
  const [previewAsset, setPreviewAsset] = useState<Asset | null>(null);
  const [associatingAsset, setAssociatingAsset] = useState<Asset | null>(null);
  const [selectedFichaForAssociation, setSelectedFichaForAssociation] = useState<string>('');

  // Apple Popover State
  const [openPopover, setOpenPopover] = useState<'type' | 'usage' | null>(null);
  const filterBarRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  // Filter assets
  const filteredAssets = assets.filter((a) => {
    if (filterType !== 'all' && a.type !== filterType) return false;
    if (filterUsage === 'used' && a.referencedFichaIds.length === 0) return false;
    if (filterUsage === 'unused' && a.referencedFichaIds.length > 0) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      if (!a.name.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const activeFiltersCount =
    (filterType !== 'all' ? 1 : 0) +
    (filterUsage !== 'all' ? 1 : 0) +
    (search.trim() !== '' ? 1 : 0);

  const hasActiveFilters = activeFiltersCount > 0;

  const clearFilters = () => {
    setFilterType('all');
    setFilterUsage('all');
    setSearch('');
    setOpenPopover(null);
  };

  const activeTypeConfig = filterType !== 'all' ? ASSET_TYPES.find((t) => t.id === filterType) : null;
  const activeUsageConfig = filterUsage !== 'all' ? USAGE_OPTIONS.find((u) => u.id === filterUsage) : null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      showToast('El archivo supera el límite de 10 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const url = reader.result as string;
      addAsset({
        name: file.name,
        url,
        type: 'imagen',
        fileSize: file.size,
        mimeType: file.type,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleDelete = (asset: Asset) => {
    const res = deleteAsset(asset.id);
    if (!res.success) {
      alert(res.error);
    }
  };

  const handleAssociateToFicha = () => {
    if (!associatingAsset || !selectedFichaForAssociation) return;
    const targetFicha = fichas.find((f) => f.id === selectedFichaForAssociation);
    if (!targetFicha) return;

    if (currentUser && targetFicha.assigneeId !== currentUser.id) {
      showToast(`Solo el responsable asignado puede modificar la portada de "${targetFicha.title}".`);
      return;
    }

    // Link asset
    const newVariantIds = [...targetFicha.variantAssetIds];
    if (!newVariantIds.includes(associatingAsset.id)) {
      newVariantIds.push(associatingAsset.id);
    }

    // Also update mainCoverUrl if none exists
    const updates: any = { variantAssetIds: newVariantIds };
    if (!targetFicha.mainCoverUrl) {
      updates.mainCoverUrl = associatingAsset.url;
      updates.mainCoverAssetId = associatingAsset.id;
    }

    const res = updateFicha(targetFicha.id, updates, targetFicha.version);
    if (!res.success) return;

    // Update referencedFichaIds in asset
    if (!associatingAsset.referencedFichaIds.includes(targetFicha.id)) {
      associatingAsset.referencedFichaIds.push(targetFicha.id);
    }

    showToast(`Activo vinculado a "${targetFicha.title}"`);
    setAssociatingAsset(null);
    setSelectedFichaForAssociation('');
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-2 border-b border-black/5 dark:border-white/10">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-white">
            Biblioteca de Activos
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
            {filteredAssets.length} de {assets.length} portadas maestras, variantes de diseño y archivos multimedia
          </p>
        </div>

        <div>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="btn-primary text-xs py-2.5 px-4 flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Upload className="w-4 h-4" />
            <span>Subir activo</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileUpload}
          />
        </div>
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
              placeholder="Buscar por nombre de archivo o portada..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-9 py-2 rounded-full bg-neutral-100/90 dark:bg-white/[0.06] hover:bg-neutral-200/80 dark:hover:bg-white/[0.1] focus:bg-white dark:focus:bg-[#20202c] border border-neutral-200/80 dark:border-white/10 text-xs text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 transition-all outline-none focus:ring-2 focus:ring-black/10 dark:focus:ring-white/20 font-medium"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-neutral-400 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                title="Limpiar búsqueda"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Apple Premium UX/UI Filter Pills */}
          <div ref={filterBarRef} className="flex flex-wrap items-center gap-2 shrink-0">
            {/* 1. Tipo de Activo Filter */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === 'type' ? null : 'type')}
                className={`group inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-all duration-200 select-none active:scale-95 ${
                  filterType !== 'all'
                    ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-semibold shadow-xs'
                    : 'bg-neutral-100/90 dark:bg-white/[0.06] hover:bg-neutral-200/80 dark:hover:bg-white/[0.1] text-neutral-800 dark:text-neutral-200 border border-neutral-200/80 dark:border-white/10'
                }`}
              >
                {activeTypeConfig ? (
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 shadow-2xs"
                    style={{ backgroundColor: activeTypeConfig.color }}
                  />
                ) : (
                  <Layers className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400" />
                )}
                <span className="truncate max-w-[140px] sm:max-w-[180px]">
                  {activeTypeConfig ? activeTypeConfig.name : 'Todos los tipos'}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 opacity-60 transition-transform duration-200 ${
                    openPopover === 'type' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {openPopover === 'type' && (
                <div className="absolute right-0 sm:left-0 sm:right-auto top-full mt-2 z-50 w-60 rounded-2xl p-1.5 bg-white/95 dark:bg-[#181822]/95 backdrop-blur-2xl border border-black/[0.08] dark:border-white/[0.12] shadow-2xl animate-in fade-in-0 zoom-in-95 duration-150">
                  <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                    Tipo de Activo
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFilterType('all');
                      setOpenPopover(null);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer text-left ${
                      filterType === 'all'
                        ? 'bg-neutral-100/90 dark:bg-white/[0.1] text-neutral-900 dark:text-white font-semibold'
                        : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100/60 dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-5 h-5 rounded-lg bg-neutral-100 dark:bg-white/10 flex items-center justify-center text-neutral-600 dark:text-neutral-300">
                        <Layers className="w-3.5 h-3.5" />
                      </div>
                      <span>Todos los tipos</span>
                    </div>
                    {filterType === 'all' && (
                      <Check className="w-4 h-4 text-neutral-900 dark:text-white shrink-0 stroke-[2.5]" />
                    )}
                  </button>

                  <div className="my-1 border-t border-black/[0.04] dark:border-white/[0.06]" />

                  {ASSET_TYPES.map((t) => {
                    const isSelected = filterType === t.id;
                    const count = assets.filter((a) => a.type === t.id).length;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setFilterType(t.id);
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
                            style={{ backgroundColor: t.color }}
                          />
                          <span className="truncate">{t.name}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-black/5 dark:bg-white/10 text-neutral-500 dark:text-neutral-400 font-mono">
                            {count}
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

            {/* 2. Estado de Vinculación Filter */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === 'usage' ? null : 'usage')}
                className={`group inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-all duration-200 select-none active:scale-95 ${
                  filterUsage !== 'all'
                    ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-semibold shadow-xs'
                    : 'bg-neutral-100/90 dark:bg-white/[0.06] hover:bg-neutral-200/80 dark:hover:bg-white/[0.1] text-neutral-800 dark:text-neutral-200 border border-neutral-200/80 dark:border-white/10'
                }`}
              >
                <Link2 className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400" />
                <span className="truncate max-w-[140px] sm:max-w-[180px]">
                  {activeUsageConfig ? activeUsageConfig.name : 'Todos los estados'}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 opacity-60 transition-transform duration-200 ${
                    openPopover === 'usage' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {openPopover === 'usage' && (
                <div className="absolute right-0 top-full mt-2 z-50 w-60 rounded-2xl p-1.5 bg-white/95 dark:bg-[#181822]/95 backdrop-blur-2xl border border-black/[0.08] dark:border-white/[0.12] shadow-2xl animate-in fade-in-0 zoom-in-95 duration-150">
                  <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                    Estado de Vinculación
                  </div>
                  {USAGE_OPTIONS.map((opt) => {
                    const isSelected = filterUsage === opt.id;
                    const count =
                      opt.id === 'all'
                        ? assets.length
                        : opt.id === 'used'
                        ? assets.filter((a) => a.referencedFichaIds.length > 0).length
                        : assets.filter((a) => a.referencedFichaIds.length === 0).length;

                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setFilterUsage(opt.id);
                          setOpenPopover(null);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer text-left ${
                          isSelected
                            ? 'bg-neutral-100/90 dark:bg-white/[0.1] text-neutral-900 dark:text-white font-semibold'
                            : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100/60 dark:hover:bg-white/[0.06]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`w-2.5 h-2.5 rounded-full ${
                              opt.id === 'used'
                                ? 'bg-emerald-500'
                                : opt.id === 'unused'
                                ? 'bg-neutral-400'
                                : 'bg-neutral-300 dark:bg-neutral-600'
                            }`}
                          />
                          <span>{opt.name}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-black/5 dark:bg-white/10 text-neutral-500 dark:text-neutral-400 font-mono">
                            {count}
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

            {/* 3. Limpiar Filtros Button */}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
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

        {/* Quick Segmented Asset Type Chips Row */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-black/[0.04] dark:border-white/[0.06] no-scrollbar">
          <button
            type="button"
            onClick={() => setFilterType('all')}
            className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all duration-200 cursor-pointer flex items-center gap-1.5 active:scale-95 ${
              filterType === 'all'
                ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-semibold shadow-xs'
                : 'bg-neutral-100/90 dark:bg-white/[0.06] hover:bg-neutral-200/80 dark:hover:bg-white/[0.1] text-neutral-700 dark:text-neutral-300 border border-neutral-200/80 dark:border-white/10'
            }`}
          >
            <span>Todos</span>
            <span
              className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                filterType === 'all'
                  ? 'bg-white/20 dark:bg-black/20 text-white dark:text-black font-semibold'
                  : 'bg-black/5 dark:bg-white/10 text-neutral-500 dark:text-neutral-400'
              }`}
            >
              {assets.length}
            </span>
          </button>

          {ASSET_TYPES.map((t) => {
            const count = assets.filter((a) => a.type === t.id).length;
            const isSelected = filterType === t.id;

            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilterType(t.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all duration-200 cursor-pointer flex items-center gap-1.5 active:scale-95 ${
                  isSelected
                    ? 'ring-1.5 ring-black/20 dark:ring-white/30 font-semibold shadow-xs'
                    : 'bg-neutral-100/90 dark:bg-white/[0.06] hover:bg-neutral-200/80 dark:hover:bg-white/[0.1] border border-neutral-200/80 dark:border-white/10'
                }`}
                style={{
                  backgroundColor: isSelected ? t.color : undefined,
                  color: isSelected ? '#000000' : undefined,
                }}
              >
                {!isSelected && (
                  <span
                    className="w-2 h-2 rounded-full shrink-0 shadow-2xs"
                    style={{ backgroundColor: t.color }}
                  />
                )}
                <span className={isSelected ? 'text-neutral-950 font-bold' : 'text-neutral-700 dark:text-neutral-300'}>
                  {t.shortName}
                </span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                    isSelected
                      ? 'bg-black/15 text-neutral-900 font-bold'
                      : 'bg-black/5 dark:bg-white/10 text-neutral-500 dark:text-neutral-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Asset Grid */}
      {filteredAssets.length === 0 ? (
        <div className="card-perla bg-white dark:bg-[#181822] border border-black/[0.06] dark:border-white/[0.08] p-12 text-center text-neutral-400 dark:text-neutral-500 space-y-2 rounded-3xl">
          <ImageIcon className="w-8 h-8 mx-auto text-neutral-300 dark:text-neutral-600" />
          <p className="text-xs">No se encontraron activos con el criterio de búsqueda o filtros actuales.</p>
          {hasActiveFilters && (
            <button onClick={clearFilters} className="btn-secondary text-xs mt-2">
              Restablecer filtros
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {filteredAssets.map((asset) => {
            const isUsed = asset.referencedFichaIds.length > 0;

            return (
              <div
                key={asset.id}
                className="card-perla bg-white dark:bg-[#181822] border border-black/[0.06] dark:border-white/[0.08] p-3 flex flex-col justify-between overflow-hidden group shadow-2xs hover:shadow-xs transition-shadow rounded-2xl"
              >
                <div>
                  {/* Thumbnail */}
                  <div
                    onClick={() => setPreviewAsset(asset)}
                    className="relative aspect-4/5 rounded-xl overflow-hidden bg-neutral-100 dark:bg-white/[0.05] mb-2.5 cursor-pointer flex items-center justify-center border border-black/5 dark:border-white/10"
                  >
                    <img
                      src={asset.url}
                      alt={asset.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                    <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white">
                      <Eye className="w-5 h-5" />
                    </div>
                  </div>

                  {/* Asset Info */}
                  <div className="space-y-1">
                    <span
                      className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full inline-block ${
                        asset.type === 'portada_principal'
                          ? 'bg-amber-100/90 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/40'
                          : asset.type === 'variante'
                          ? 'bg-blue-100/90 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800/40'
                          : 'bg-emerald-100/90 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/40'
                      }`}
                    >
                      {asset.type.replace('_', ' ')}
                    </span>
                    <h4 className="text-xs font-semibold text-neutral-900 dark:text-white truncate" title={asset.name}>
                      {asset.name}
                    </h4>

                    {/* Referenced in which fichas */}
                    <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      {isUsed ? (
                        <div className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                          <span>En uso en {asset.referencedFichaIds.length} ficha(s)</span>
                        </div>
                      ) : (
                        <span className="text-neutral-400 dark:text-neutral-500 italic">Sin vincular</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="pt-2.5 mt-2 border-t border-black/5 dark:border-white/10 flex items-center justify-between">
                  <button
                    onClick={() => setAssociatingAsset(asset)}
                    className="text-[11px] font-semibold text-neutral-700 dark:text-neutral-300 hover:text-black dark:hover:text-white underline cursor-pointer"
                  >
                    Vincular a ficha
                  </button>

                  <button
                    onClick={() => handleDelete(asset)}
                    className={`p-1.5 rounded-lg text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer ${
                      isUsed ? 'opacity-40 hover:opacity-100' : ''
                    }`}
                    title={isUsed ? 'En uso (protegido contra borrado accidental)' : 'Eliminar activo'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Asset Preview Modal */}
      {previewAsset && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#181822] border border-black/10 dark:border-white/10 rounded-3xl max-w-xl w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-black/5 dark:border-white/10">
              <h3 className="font-bold text-sm text-neutral-900 dark:text-white truncate max-w-sm">
                {previewAsset.name}
              </h3>
              <button
                onClick={() => setPreviewAsset(null)}
                className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-white/10 text-neutral-500 dark:text-neutral-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl overflow-hidden bg-neutral-100 dark:bg-white/[0.04] flex items-center justify-center max-h-[60vh]">
              <img
                src={previewAsset.url}
                alt={previewAsset.name}
                className="max-h-[60vh] object-contain"
              />
            </div>

            <div className="flex items-center justify-between pt-2 text-xs text-neutral-500 dark:text-neutral-400">
              <span>Tipo: {previewAsset.type}</span>
              {previewAsset.referencedFichaIds.length > 0 && (
                <span>Vinculado en: {previewAsset.referencedFichaIds.join(', ')}</span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Associate Asset to Ficha Modal */}
      {associatingAsset && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#181822] border border-black/10 dark:border-white/10 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-black/5 dark:border-white/10">
              <h3 className="font-bold text-sm text-neutral-900 dark:text-white">
                Vincular &ldquo;{associatingAsset.name}&rdquo;
              </h3>
              <button
                onClick={() => setAssociatingAsset(null)}
                className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-white/10 text-neutral-500 dark:text-neutral-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-neutral-600 dark:text-neutral-300">
              Selecciona a qué ficha editorial deseas vincular este activo como portada o variante reutilizable:
            </p>

            <select
              value={selectedFichaForAssociation}
              onChange={(e) => setSelectedFichaForAssociation(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-white/[0.06] border border-neutral-200 dark:border-white/10 text-xs text-neutral-900 dark:text-white cursor-pointer"
            >
              <option value="">Selecciona una ficha...</option>
              {fichas
                .filter((f) => !currentUser || f.assigneeId === currentUser.id)
                .map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.title} ({f.stage})
                  </option>
                ))}
            </select>

            <div className="flex justify-end gap-2 pt-3 border-t border-black/5 dark:border-white/10">
              <button
                onClick={() => setAssociatingAsset(null)}
                className="btn-secondary text-xs py-2 px-3.5 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={handleAssociateToFicha}
                disabled={!selectedFichaForAssociation}
                className="btn-primary text-xs py-2 px-4 cursor-pointer disabled:opacity-50"
              >
                Vincular activo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
