'use client';

import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { Asset, EditorialFicha } from '@/types/soulmar';
import { STAGES } from '@/lib/constants';
import { optimizeImageFile } from '@/lib/media-storage';
import { SoulmarImage } from '@/components/SoulmarImage';
import { logError } from '@/lib/logger';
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
  Link2,
  Unlink,
  Lock,
  Sparkles,
  ImagePlus,
  ExternalLink,
  AlertTriangle,
} from 'lucide-react';

type AssetCategory = 'portada_principal' | 'variante' | 'imagen';

const ASSET_TYPES: Array<{
  id: AssetCategory;
  name: string;
  shortName: string;
  singularLabel: string;
  description: string;
  color: string;
  activeTextWhite: boolean;
  badgeClass: string;
}> = [
  {
    id: 'portada_principal',
    name: 'Portadas principales',
    shortName: 'Portadas',
    singularLabel: 'Portada',
    description: 'Portada principal para fichas y publicaciones',
    color: '#F59E0B',
    activeTextWhite: false,
    badgeClass:
      'bg-amber-100/90 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/40',
  },
  {
    id: 'variante',
    name: 'Variantes de diseño',
    shortName: 'Variantes',
    singularLabel: 'Variante',
    description: 'Adaptación visual o versión alternativa por canal',
    color: '#3B82F6',
    activeTextWhite: true,
    badgeClass:
      'bg-blue-100/90 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/40',
  },
  {
    id: 'imagen',
    name: 'Imágenes y fotos',
    shortName: 'Imágenes',
    singularLabel: 'Imagen',
    description: 'Fotografía, recurso visual o apoyo multimedia',
    color: '#10B981',
    activeTextWhite: true,
    badgeClass:
      'bg-emerald-100/90 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/40',
  },
];

const USAGE_OPTIONS = [
  { id: 'all', name: 'Todos los estados' },
  { id: 'used', name: 'Vinculados a fichas' },
  { id: 'unused', name: 'Sin vincular' },
] as const;

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function getAssetTypeMeta(type: Asset['type']) {
  return ASSET_TYPES.find((t) => t.id === type) || ASSET_TYPES[2];
}

function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function BibliotecaView() {
  const {
    currentUser,
    profiles,
    assets,
    addAsset,
    updateAsset,
    linkAssetToFicha,
    unlinkAssetFromFicha,
    deleteAsset,
    fichas,
    openFicha,
    showToast,
  } = useSoulmar();

  // Filter & Search State (100% single source of truth across all controls)
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | AssetCategory>('all');
  const [filterUsage, setFilterUsage] = useState<'all' | 'used' | 'unused'>('all');

  // Popovers State
  const [openPopover, setOpenPopover] = useState<'type' | 'usage' | null>(null);
  const [categoryMenuAssetId, setCategoryMenuAssetId] = useState<string | null>(null);
  const filterBarRef = useRef<HTMLDivElement>(null);

  // Preview Modal State
  const [previewAssetId, setPreviewAssetId] = useState<string | null>(null);

  // Delete Confirmation Modal State
  const [deletingAssetId, setDeletingAssetId] = useState<string | null>(null);

  // Upload Asset Modal State (allows clarifying Portadas / Variantes / Imágenes + optional Ficha link)
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [uploadPreviewUrl, setUploadPreviewUrl] = useState<string | null>(null);
  const [uploadThumbnailUrl, setUploadThumbnailUrl] = useState<string | undefined>(undefined);
  const [uploadFileName, setUploadFileName] = useState('');
  const [uploadFileMeta, setUploadFileMeta] = useState<{ fileSize?: number; mimeType?: string }>({});
  const [uploadCategory, setUploadCategory] = useState<AssetCategory>('portada_principal');
  const [uploadTargetFichaId, setUploadTargetFichaId] = useState<string>('');
  const [isUploadFichaPickerOpen, setIsUploadFichaPickerOpen] = useState(false);
  const [uploadFichaSearch, setUploadFichaSearch] = useState('');
  const [isProcessingUpload, setIsProcessingUpload] = useState(false);
  const [isDraggingUpload, setIsDraggingUpload] = useState(false);
  const uploadFileInputRef = useRef<HTMLInputElement>(null);
  const uploadFichaPickerRef = useRef<HTMLDivElement>(null);

  // Associate Asset to Ficha Modal State (Custom Soulmar UI - NO native <select>)
  const [associatingAssetId, setAssociatingAssetId] = useState<string | null>(null);
  const [selectedFichaForAssociation, setSelectedFichaForAssociation] = useState<string>('');
  const [associationRole, setAssociationRole] = useState<AssetCategory>('portada_principal');
  const [associationFichaSearch, setAssociationFichaSearch] = useState('');

  // Live resolved modal targets (always reflect latest state, never stale snapshots)
  const previewAsset = useMemo(
    () => (previewAssetId ? assets.find((a) => a.id === previewAssetId) || null : null),
    [assets, previewAssetId]
  );

  const associatingAsset = useMemo(
    () => (associatingAssetId ? assets.find((a) => a.id === associatingAssetId) || null : null),
    [assets, associatingAssetId]
  );

  const deletingAsset = useMemo(
    () => (deletingAssetId ? assets.find((a) => a.id === deletingAssetId) || null : null),
    [assets, deletingAssetId]
  );

  // Close popovers & modals on click outside / Escape
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (filterBarRef.current && !filterBarRef.current.contains(target)) {
        setOpenPopover(null);
      }
      if (uploadFichaPickerRef.current && !uploadFichaPickerRef.current.contains(target)) {
        setIsUploadFichaPickerOpen(false);
      }
      const el = event.target as HTMLElement | null;
      if (!el?.closest?.('[data-category-menu]')) {
        setCategoryMenuAssetId(null);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpenPopover(null);
        setCategoryMenuAssetId(null);
        setIsUploadFichaPickerOpen(false);
        setDeletingAssetId(null);
        setAssociatingAssetId(null);
        setPreviewAssetId(null);
        setIsUploadModalOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Bidirectional map: asset.id -> live linked fichas (never drifts out of sync)
  const linkedFichasByAssetId = useMemo(() => {
    const map = new Map<string, EditorialFicha[]>();
    assets.forEach((asset) => {
      const linked = fichas.filter(
        (f) =>
          asset.referencedFichaIds.includes(f.id) ||
          f.mainCoverAssetId === asset.id ||
          (Boolean(asset.url) && f.mainCoverUrl === asset.url) ||
          (f.variantAssetIds || []).includes(asset.id) ||
          (f.attachedAssetIds || []).includes(asset.id)
      );
      map.set(asset.id, linked);
    });
    return map;
  }, [assets, fichas]);

  // Search matcher (accent-insensitive across filename, linked ficha titles/topics/stages, category & usage)
  const matchesSearch = useCallback(
    (asset: Asset, query: string): boolean => {
      const q = normalizeText(query);
      if (!q) return true;

      const linkedFichas = linkedFichasByAssetId.get(asset.id) || [];
      const typeMeta = getAssetTypeMeta(asset.type);
      const usageText = linkedFichas.length > 0 ? 'vinculado en uso' : 'sin vincular libre';

      const haystack = [
        asset.name,
        typeMeta.name,
        typeMeta.shortName,
        typeMeta.singularLabel,
        usageText,
        ...linkedFichas.flatMap((f) => [
          f.title,
          f.subtitle || '',
          f.topic || '',
          f.format || '',
          STAGES[f.stage]?.name || f.stage,
        ]),
      ]
        .map(normalizeText)
        .join(' ');

      return haystack.includes(q);
    },
    [linkedFichasByAssetId]
  );

  // Cross-filtered lists so every filter button & dropdown counter is 100% synchronized
  const assetsMatchingSearchAndUsage = useMemo(() => {
    return assets.filter((a) => {
      const linkedCount = (linkedFichasByAssetId.get(a.id) || []).length;
      if (filterUsage === 'used' && linkedCount === 0) return false;
      if (filterUsage === 'unused' && linkedCount > 0) return false;
      return matchesSearch(a, search);
    });
  }, [assets, linkedFichasByAssetId, filterUsage, search, matchesSearch]);

  const assetsMatchingSearchAndType = useMemo(() => {
    return assets.filter((a) => {
      if (filterType !== 'all' && a.type !== filterType) return false;
      return matchesSearch(a, search);
    });
  }, [assets, filterType, search, matchesSearch]);

  const filteredAssets = useMemo(() => {
    return assetsMatchingSearchAndUsage.filter((a) => {
      if (filterType !== 'all' && a.type !== filterType) return false;
      return true;
    });
  }, [assetsMatchingSearchAndUsage, filterType]);

  // Synchronized dynamic counts for Type chips & Type dropdown
  const typeCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: assetsMatchingSearchAndUsage.length,
      portada_principal: 0,
      variante: 0,
      imagen: 0,
    };
    assetsMatchingSearchAndUsage.forEach((a) => {
      if (a.type in counts) counts[a.type] += 1;
      else counts.imagen += 1;
    });
    return counts;
  }, [assetsMatchingSearchAndUsage]);

  // Synchronized dynamic counts for Usage dropdown
  const usageCounts = useMemo(() => {
    let used = 0;
    let unused = 0;
    assetsMatchingSearchAndType.forEach((a) => {
      const linkedCount = (linkedFichasByAssetId.get(a.id) || []).length;
      if (linkedCount > 0) used += 1;
      else unused += 1;
    });
    return {
      all: assetsMatchingSearchAndType.length,
      used,
      unused,
    };
  }, [assetsMatchingSearchAndType, linkedFichasByAssetId]);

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

  // Open Upload Modal with smart category default matching active filter tab
  const openUploadModal = () => {
    setUploadPreviewUrl(null);
    setUploadFileName('');
    setUploadFileMeta({});
    setUploadCategory(filterType !== 'all' ? filterType : 'portada_principal');
    setUploadTargetFichaId('');
    setUploadFichaSearch('');
    setIsUploadFichaPickerOpen(false);
    setIsUploadModalOpen(true);
  };

  const processUploadFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      showToast('Por favor selecciona una imagen válida (PNG, JPG, WebP).');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      showToast('El archivo supera el límite de 25 MB.');
      return;
    }
    setIsProcessingUpload(true);
    try {
      const optimized = await optimizeImageFile(file);
      setUploadPreviewUrl(optimized.dataUrl);
      setUploadThumbnailUrl(optimized.thumbnailDataUrl);
      setUploadFileName(file.name);
      setUploadFileMeta({ fileSize: optimized.fileSize, mimeType: optimized.mimeType });
    } catch (err) {
      logError('BibliotecaView', 'Error al optimizar imagen', err);
      showToast('No se pudo procesar la imagen seleccionada.');
    } finally {
      setIsProcessingUpload(false);
    }
  };

  const handleConfirmUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadPreviewUrl) {
      showToast('Selecciona primero una imagen para subir.');
      return;
    }

    const cleanName = uploadFileName.trim() || 'activo-soulmar.webp';
    const created = addAsset({
      name: cleanName,
      url: uploadPreviewUrl,
      thumbnailUrl: uploadThumbnailUrl,
      type: uploadCategory,
      fileSize: uploadFileMeta.fileSize,
      mimeType: uploadFileMeta.mimeType,
      referencedFichaIds: [],
    });
    setUploadThumbnailUrl(undefined);

    // If user also selected a ficha to link right away, perform full bidirectional sync
    if (uploadTargetFichaId) {
      // Because `addAsset` queues state update, defer link on microtask? No — linkAssetToFicha reads `assets` from closure.
      // Instead, let's update both cleanly right now by handling target ficha directly if needed!
      const targetFicha = fichas.find((f) => f.id === uploadTargetFichaId);
      if (targetFicha && (!currentUser || targetFicha.assigneeId === currentUser.id)) {
        // Trigger link via timeout(0) would still see stale closure; so we instead rely on a pendingLink state!
        setPendingAutoLink({
          assetId: created.id,
          fichaId: targetFicha.id,
          role: uploadCategory,
        });
      }
    }

    setIsUploadModalOpen(false);
    setUploadPreviewUrl(null);
    setUploadFileName('');
    setUploadTargetFichaId('');
  };

  // Pending auto-link right after creating an asset so it runs against fresh `assets` state
  const [pendingAutoLink, setPendingAutoLink] = useState<{
    assetId: string;
    fichaId: string;
    role: AssetCategory;
  } | null>(null);

  useEffect(() => {
    if (!pendingAutoLink) return;
    const exists = assets.some((a) => a.id === pendingAutoLink.assetId);
    if (!exists) return;
    linkAssetToFicha(pendingAutoLink.assetId, pendingAutoLink.fichaId, pendingAutoLink.role);
    setPendingAutoLink(null);
  }, [pendingAutoLink, assets, linkAssetToFicha]);

  // Open Associate Modal with smart defaults
  const openAssociateModal = (asset: Asset) => {
    const defaultRole: AssetCategory =
      asset.type === 'portada_principal' || asset.type === 'variante' || asset.type === 'imagen'
        ? asset.type
        : 'portada_principal';
    setAssociatingAssetId(asset.id);
    setAssociationRole(defaultRole);
    setAssociationFichaSearch('');

    // Pre-select first owned ficha without cover, or first owned ficha
    const ownedFichas = fichas.filter((f) => !currentUser || f.assigneeId === currentUser.id);
    const withoutCover = ownedFichas.find((f) => !f.mainCoverUrl);
    setSelectedFichaForAssociation(withoutCover?.id || ownedFichas[0]?.id || '');
  };

  const handleConfirmAssociation = () => {
    if (!associatingAsset || !selectedFichaForAssociation) return;
    const res = linkAssetToFicha(associatingAsset.id, selectedFichaForAssociation, associationRole);
    if (res.success) {
      setAssociatingAssetId(null);
      setSelectedFichaForAssociation('');
      setAssociationFichaSearch('');
    }
  };

  // Sort fichas cleanly for selectors: owned first (missing cover first), then other profiles (read-only)
  const sortFichasForPicker = useCallback(
    (query: string) => {
      const q = normalizeText(query);
      return [...fichas]
        .filter((f) => {
          if (!q) return true;
          const stageName = STAGES[f.stage]?.name || f.stage;
          const ownerName = profiles.find((p) => p.id === f.assigneeId)?.name || '';
          const text = normalizeText(`${f.title} ${f.subtitle || ''} ${f.format} ${stageName} ${ownerName}`);
          return text.includes(q);
        })
        .sort((a, b) => {
          const aOwned = !currentUser || a.assigneeId === currentUser.id ? 0 : 1;
          const bOwned = !currentUser || b.assigneeId === currentUser.id ? 0 : 1;
          if (aOwned !== bOwned) return aOwned - bOwned;
          const aMissingCover = !a.mainCoverUrl ? 0 : 1;
          const bMissingCover = !b.mainCoverUrl ? 0 : 1;
          return aMissingCover - bMissingCover;
        });
    },
    [fichas, profiles, currentUser]
  );

  const associationFichasList = useMemo(
    () => sortFichasForPicker(associationFichaSearch),
    [sortFichasForPicker, associationFichaSearch]
  );

  const uploadFichasList = useMemo(
    () => sortFichasForPicker(uploadFichaSearch),
    [sortFichasForPicker, uploadFichaSearch]
  );

  const selectedUploadFicha = fichas.find((f) => f.id === uploadTargetFichaId) || null;
  const selectedAssociationFicha = fichas.find((f) => f.id === selectedFichaForAssociation) || null;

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
            type="button"
            onClick={openUploadModal}
            className="btn-primary text-xs py-2.5 px-4 flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Upload className="w-4 h-4" />
            <span>Subir activo</span>
          </button>
        </div>
      </div>

      {/* Apple Silicon Valley Glassmorphic Filter & Search Bar */}
      <div className="relative z-30 bg-white/80 dark:bg-[#181822]/80 backdrop-blur-xl p-3.5 sm:p-4 rounded-3xl border border-black/[0.06] dark:border-white/[0.08] shadow-2xs space-y-3">
        {/* Main Row: Search Input + Apple Pill Filters */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          {/* Apple Pill Search Input */}
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 text-neutral-400 dark:text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition-colors" />
            <input
              type="text"
              placeholder="Buscar por nombre de archivo, ficha o categoría..."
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
                <div className="absolute right-0 sm:left-0 sm:right-auto top-full mt-2 z-50 w-64 rounded-2xl p-1.5 bg-white/98 dark:bg-[#1C1C24]/98 backdrop-blur-2xl border border-black/[0.08] dark:border-white/[0.12] shadow-[0_20px_50px_rgba(0,0,0,0.18)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.65)] animate-in fade-in-0 zoom-in-95 duration-150">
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
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-black/5 dark:bg-white/10 text-neutral-500 dark:text-neutral-400 font-mono">
                        {typeCounts.all}
                      </span>
                      {filterType === 'all' && (
                        <Check className="w-4 h-4 text-neutral-900 dark:text-white shrink-0 stroke-[2.5]" />
                      )}
                    </div>
                  </button>

                  <div className="my-1 border-t border-black/[0.04] dark:border-white/[0.06]" />

                  {ASSET_TYPES.map((t) => {
                    const isSelected = filterType === t.id;
                    const count = typeCounts[t.id] || 0;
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
                <Link2
                  className={`w-3.5 h-3.5 ${
                    filterUsage !== 'all'
                      ? 'text-white dark:text-neutral-900'
                      : 'text-neutral-500 dark:text-neutral-400'
                  }`}
                />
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
                <div className="absolute right-0 top-full mt-2 z-50 w-60 rounded-2xl p-1.5 bg-white/98 dark:bg-[#1C1C24]/98 backdrop-blur-2xl border border-black/[0.08] dark:border-white/[0.12] shadow-[0_20px_50px_rgba(0,0,0,0.18)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.65)] animate-in fade-in-0 zoom-in-95 duration-150">
                  <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                    Estado de Vinculación
                  </div>
                  {USAGE_OPTIONS.map((opt) => {
                    const isSelected = filterUsage === opt.id;
                    const count = usageCounts[opt.id];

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

        {/* Quick Segmented Asset Type Chips Row (100% synced with dropdown, search & usage filter) */}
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
              {typeCounts.all}
            </span>
          </button>

          {ASSET_TYPES.map((t) => {
            const count = typeCounts[t.id] || 0;
            const isSelected = filterType === t.id;
            const useWhiteText = isSelected && t.activeTextWhite;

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
                  color: isSelected ? (useWhiteText ? '#FFFFFF' : '#000000') : undefined,
                }}
              >
                {!isSelected && (
                  <span
                    className="w-2 h-2 rounded-full shrink-0 shadow-2xs"
                    style={{ backgroundColor: t.color }}
                  />
                )}
                <span
                  className={
                    isSelected
                      ? useWhiteText
                        ? 'text-white font-bold'
                        : 'text-neutral-950 font-bold'
                      : 'text-neutral-700 dark:text-neutral-300'
                  }
                >
                  {t.shortName}
                </span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                    isSelected
                      ? useWhiteText
                        ? 'bg-white/25 text-white font-bold'
                        : 'bg-black/15 text-neutral-900 font-bold'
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
        <div className="card-perla bg-white dark:bg-[#181822] border border-black/[0.06] dark:border-white/[0.08] p-12 text-center text-neutral-400 dark:text-neutral-500 space-y-3 rounded-3xl">
          <ImageIcon className="w-8 h-8 mx-auto text-neutral-300 dark:text-neutral-600" />
          <p className="text-xs">
            {assets.length === 0
              ? 'Tu biblioteca está vacía. Sube portadas, variantes o imágenes para organizarlas y vincularlas a tus fichas.'
              : 'No se encontraron activos con el criterio de búsqueda o filtros actuales.'}
          </p>
          <div className="flex items-center justify-center gap-2 pt-1">
            {hasActiveFilters && (
              <button type="button" onClick={clearFilters} className="btn-secondary text-xs cursor-pointer">
                Restablecer filtros
              </button>
            )}
            <button type="button" onClick={openUploadModal} className="btn-primary text-xs cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Subir activo</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {filteredAssets.map((asset) => {
            const linkedFichas = linkedFichasByAssetId.get(asset.id) || [];
            const isUsed = linkedFichas.length > 0;
            const typeMeta = getAssetTypeMeta(asset.type);
            const isCatOpen = categoryMenuAssetId === asset.id;

            return (
              <div
                key={asset.id}
                className={`card-perla bg-white dark:bg-[#181822] border border-black/[0.06] dark:border-white/[0.08] p-3 flex flex-col justify-between group shadow-2xs hover:shadow-md transition-all rounded-2xl relative ${
                  isCatOpen ? 'z-20' : 'z-0'
                }`}
              >
                <div>
                  {/* Thumbnail */}
                  <div
                    onClick={() => setPreviewAssetId(asset.id)}
                    className="relative aspect-4/5 rounded-xl overflow-hidden bg-neutral-100 dark:bg-white/[0.05] mb-2.5 cursor-pointer flex items-center justify-center border border-black/5 dark:border-white/10"
                  >
                    <SoulmarImage
                      src={asset.thumbnailUrl || asset.url}
                      alt={asset.name}
                      fill
                      sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
                      className="object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-black/25 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white">
                      <div className="w-9 h-9 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center">
                        <Eye className="w-4 h-4" />
                      </div>
                    </div>
                  </div>

                  {/* Asset Info */}
                  <div className="space-y-1.5">
                    {/* Interactive Category Pill (Click to reclassify between Portadas / Variantes / Imágenes) */}
                    <div className="relative inline-block" data-category-menu>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCategoryMenuAssetId(isCatOpen ? null : asset.id);
                        }}
                        title="Cambiar categoría del activo"
                        className={`inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full cursor-pointer transition-all hover:opacity-90 active:scale-95 ${typeMeta.badgeClass}`}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: typeMeta.color }}
                        />
                        <span>{typeMeta.singularLabel}</span>
                        <ChevronDown className="w-2.5 h-2.5 opacity-70" />
                      </button>

                      {isCatOpen && (
                        <div className="absolute left-0 top-full mt-1.5 z-40 w-44 rounded-2xl p-1.5 bg-white/95 dark:bg-[#1C1C26]/95 backdrop-blur-2xl border border-black/[0.08] dark:border-white/[0.12] shadow-2xl animate-in fade-in-0 zoom-in-95 duration-150">
                          <div className="px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                            Clasificar como
                          </div>
                          {ASSET_TYPES.map((opt) => {
                            const active = asset.type === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  updateAsset(asset.id, { type: opt.id });
                                  setCategoryMenuAssetId(null);
                                }}
                                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-[11px] font-medium transition-colors cursor-pointer text-left ${
                                  active
                                    ? 'bg-neutral-100 dark:bg-white/10 text-neutral-900 dark:text-white font-semibold'
                                    : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100/70 dark:hover:bg-white/[0.06]'
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <span
                                    className="w-2.5 h-2.5 rounded-full shrink-0"
                                    style={{ backgroundColor: opt.color }}
                                  />
                                  <span>{opt.shortName}</span>
                                </div>
                                {active && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <h4
                      className="text-xs font-semibold text-neutral-900 dark:text-white truncate"
                      title={asset.name}
                    >
                      {asset.name}
                    </h4>

                    {/* Linked Fichas Preview */}
                    <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      {isUsed ? (
                        <div className="space-y-1">
                          <button
                            type="button"
                            onClick={() => openFicha(linkedFichas[0].id)}
                            className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium hover:underline text-left max-w-full cursor-pointer"
                            title={`Abrir ficha: ${linkedFichas[0].title}`}
                          >
                            <Link2 className="w-3 h-3 shrink-0" />
                            <span className="truncate">{linkedFichas[0].title}</span>
                          </button>
                          {linkedFichas.length > 1 && (
                            <span className="text-[10px] text-neutral-400 dark:text-neutral-500 block">
                              +{linkedFichas.length - 1} ficha(s) más
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-neutral-400 dark:text-neutral-500 italic">Sin vincular</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="pt-2.5 mt-2.5 border-t border-black/5 dark:border-white/10 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => openAssociateModal(asset)}
                    className="text-[11px] font-semibold text-neutral-700 dark:text-neutral-300 hover:text-black dark:hover:text-white flex items-center gap-1 cursor-pointer hover:underline"
                  >
                    <Link2 className="w-3 h-3" />
                    <span>{isUsed ? 'Vincular otra' : 'Vincular a ficha'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeletingAssetId(asset.id)}
                    className={`p-1.5 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:text-rose-400 dark:hover:bg-rose-950/40 transition-colors cursor-pointer ${
                      isUsed ? 'opacity-65 hover:opacity-100' : ''
                    }`}
                    title={isUsed ? 'Activo en uso (clic para gestionar o eliminar)' : 'Eliminar activo'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ========================================================================
          MODAL 1: SUBIR ACTIVO (Con clasificación Portadas / Variantes / Imágenes)
         ======================================================================== */}
      {isUploadModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsUploadModalOpen(false);
          }}
          className="fixed inset-0 z-50 bg-black/50 dark:bg-black/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-150"
        >
          <div className="bg-white/95 dark:bg-[#181822]/95 backdrop-blur-2xl border border-black/[0.08] dark:border-white/[0.12] rounded-[28px] max-w-lg w-full shadow-[0_24px_70px_rgba(0,0,0,0.2)] overflow-hidden flex flex-col max-h-[92vh] animate-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="px-6 pt-5 pb-3.5 flex items-center justify-between border-b border-black/[0.05] dark:border-white/[0.06]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-white/[0.08] flex items-center justify-center text-neutral-900 dark:text-white">
                  <Upload className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-[15px] font-bold tracking-tight text-neutral-900 dark:text-white leading-tight">
                    Subir activo a Biblioteca
                  </h3>
                  <p className="text-[11px] text-neutral-400 dark:text-neutral-500">
                    Clasifica tu archivo para sincronizarlo con tus fichas y filtros
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsUploadModalOpen(false)}
                className="w-7 h-7 rounded-full bg-neutral-100 dark:bg-white/[0.08] text-neutral-500 hover:text-neutral-900 dark:hover:text-white flex items-center justify-center transition-all cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmUpload} className="px-6 py-4 overflow-y-auto space-y-4 custom-scrollbar">
              {/* Hidden File Input */}
              <input
                ref={uploadFileInputRef}
                type="file"
                accept="image/png, image/jpeg, image/jpg, image/webp, image/gif"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) processUploadFile(file);
                  e.target.value = '';
                }}
              />

              {/* Dropzone / Preview */}
              <div
                onClick={() => !isProcessingUpload && uploadFileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingUpload(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  setIsDraggingUpload(false);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingUpload(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) processUploadFile(file);
                }}
                className={`relative rounded-2xl border-2 border-dashed transition-all cursor-pointer overflow-hidden ${
                  isDraggingUpload
                    ? 'border-neutral-900 dark:border-white bg-neutral-100 dark:bg-white/10'
                    : uploadPreviewUrl
                    ? 'border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-white/[0.03] p-3'
                    : 'border-neutral-300 dark:border-white/20 bg-neutral-50/80 dark:bg-white/[0.02] hover:border-neutral-500 dark:hover:border-white/40 p-6'
                }`}
              >
                {isProcessingUpload ? (
                  <div className="py-8 flex flex-col items-center justify-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                    <div className="w-6 h-6 rounded-full border-2 border-neutral-300 border-t-neutral-900 dark:border-neutral-600 dark:border-t-white animate-spin" />
                    <span>Optimizando imagen para guardado permanente...</span>
                  </div>
                ) : uploadPreviewUrl ? (
                  <div className="flex items-center gap-4">
                    <div className="w-20 h-24 rounded-xl overflow-hidden bg-neutral-200 dark:bg-white/10 shrink-0 border border-black/5 dark:border-white/10">
                      <img
                        src={uploadPreviewUrl}
                        alt={uploadFileName}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                        <Check className="w-3 h-3" /> Lista para guardar
                      </span>
                      <p className="text-xs font-semibold text-neutral-900 dark:text-white truncate">
                        {uploadFileName}
                      </p>
                      <p className="text-[11px] text-neutral-400 dark:text-neutral-500">
                        {formatFileSize(uploadFileMeta.fileSize)} · Haz clic para cambiar de archivo
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center text-center gap-2">
                    <div className="w-12 h-12 rounded-2xl bg-white dark:bg-white/10 border border-black/5 dark:border-white/10 shadow-2xs flex items-center justify-center text-neutral-500 dark:text-neutral-300">
                      <ImagePlus className="w-6 h-6" />
                    </div>
                    <div>
                      <span className="text-xs font-bold text-neutral-800 dark:text-neutral-100 block">
                        Arrastra tu imagen o haz clic para seleccionarla
                      </span>
                      <span className="text-[11px] text-neutral-400 dark:text-neutral-500 block mt-0.5">
                        PNG, JPG o WebP · Guardado permanente optimizado
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Editable Asset Name */}
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 block mb-1.5">
                  Nombre del activo
                </label>
                <input
                  type="text"
                  value={uploadFileName}
                  onChange={(e) => setUploadFileName(e.target.value)}
                  placeholder="Ej: Portada Tristeza vs Depresión..."
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-neutral-100/80 dark:bg-white/[0.06] border border-neutral-200/80 dark:border-white/10 text-xs font-medium text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 outline-none focus:ring-2 focus:ring-black/10 dark:focus:ring-white/20"
                />
              </div>

              {/* Category Clarification: Portadas / Variantes / Imágenes */}
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 block mb-2">
                  ¿A qué categoría pertenece?
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {ASSET_TYPES.map((cat) => {
                    const isSelected = uploadCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setUploadCategory(cat.id)}
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 active:scale-98 ${
                          isSelected
                            ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 border-transparent shadow-md'
                            : 'bg-neutral-50/90 dark:bg-white/[0.04] border-neutral-200/80 dark:border-white/10 hover:bg-neutral-100 dark:hover:bg-white/[0.08] text-neutral-800 dark:text-neutral-200'
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <span
                            className="w-3 h-3 rounded-full shrink-0 shadow-2xs"
                            style={{ backgroundColor: cat.color }}
                          />
                          {isSelected && <Check className="w-3.5 h-3.5 stroke-[2.8]" />}
                        </div>
                        <div>
                          <span className="text-xs font-bold block leading-tight">{cat.shortName}</span>
                          <span
                            className={`text-[10px] leading-snug block mt-0.5 ${
                              isSelected
                                ? 'text-white/75 dark:text-neutral-600'
                                : 'text-neutral-400 dark:text-neutral-500'
                            }`}
                          >
                            {cat.id === 'portada_principal'
                              ? 'Portada principal'
                              : cat.id === 'variante'
                              ? 'Diseño alterno'
                              : 'Foto / recurso'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optional Immediate Ficha Link (Custom Soulmar Dropdown - NO native select) */}
              <div ref={uploadFichaPickerRef} className="relative">
                <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 block mb-1.5">
                  Vincular a ficha ahora (opcional)
                </label>

                <button
                  type="button"
                  onClick={() => setIsUploadFichaPickerOpen((prev) => !prev)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-neutral-100/80 dark:bg-white/[0.06] hover:bg-neutral-200/70 dark:hover:bg-white/[0.1] border border-neutral-200/80 dark:border-white/10 text-xs flex items-center justify-between gap-2 cursor-pointer transition-all text-left"
                >
                  {selectedUploadFicha ? (
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: STAGES[selectedUploadFicha.stage]?.color || '#888' }}
                      />
                      <span className="font-semibold text-neutral-900 dark:text-white truncate">
                        {selectedUploadFicha.title}
                      </span>
                      <span className="text-[10px] text-neutral-400 shrink-0">
                        ({STAGES[selectedUploadFicha.stage]?.name})
                      </span>
                    </div>
                  ) : (
                    <span className="text-neutral-500 dark:text-neutral-400">
                      Guardar sin vincular (vincular después)...
                    </span>
                  )}
                  <ChevronDown
                    className={`w-4 h-4 text-neutral-400 shrink-0 transition-transform ${
                      isUploadFichaPickerOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isUploadFichaPickerOpen && (
                  <div className="mt-2 rounded-2xl p-2 bg-white dark:bg-[#1E1E2A] border border-black/[0.08] dark:border-white/[0.12] shadow-xl space-y-2 animate-in fade-in-0 zoom-in-95 duration-150">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={uploadFichaSearch}
                        onChange={(e) => setUploadFichaSearch(e.target.value)}
                        placeholder="Buscar ficha..."
                        className="w-full pl-8 pr-3 py-1.5 rounded-full bg-neutral-100 dark:bg-white/[0.06] text-xs text-neutral-900 dark:text-white placeholder:text-neutral-400 outline-none"
                      />
                    </div>
                    <div className="max-h-44 overflow-y-auto custom-scrollbar space-y-1">
                      <button
                        type="button"
                        onClick={() => {
                          setUploadTargetFichaId('');
                          setIsUploadFichaPickerOpen(false);
                        }}
                        className={`w-full px-3 py-2 rounded-xl text-xs flex items-center justify-between cursor-pointer transition-colors ${
                          !uploadTargetFichaId
                            ? 'bg-neutral-100 dark:bg-white/10 font-semibold text-neutral-900 dark:text-white'
                            : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-white/[0.05]'
                        }`}
                      >
                        <span>Sin vincular por ahora</span>
                        {!uploadTargetFichaId && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                      </button>

                      {uploadFichasList.map((f) => {
                        const isOwned = !currentUser || f.assigneeId === currentUser.id;
                        const isSelected = uploadTargetFichaId === f.id;
                        const stageCfg = STAGES[f.stage];
                        const owner = profiles.find((p) => p.id === f.assigneeId);

                        return (
                          <button
                            key={f.id}
                            type="button"
                            disabled={!isOwned}
                            onClick={() => {
                              if (!isOwned) return;
                              setUploadTargetFichaId(f.id);
                              setIsUploadFichaPickerOpen(false);
                            }}
                            className={`w-full px-2.5 py-2 rounded-xl text-left flex items-center justify-between gap-2 transition-colors ${
                              !isOwned
                                ? 'opacity-50 cursor-not-allowed'
                                : isSelected
                                ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 cursor-pointer'
                                : 'hover:bg-neutral-100/80 dark:hover:bg-white/[0.06] cursor-pointer'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-7 h-9 rounded-lg overflow-hidden bg-neutral-100 dark:bg-white/10 shrink-0 flex items-center justify-center border border-black/5 dark:border-white/10">
                                {f.mainCoverUrl ? (
                                  <img src={f.mainCoverUrl} alt={f.title} className="w-full h-full object-cover" />
                                ) : (
                                  <ImageIcon className="w-3.5 h-3.5 text-neutral-400" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-semibold truncate">{f.title}</div>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  <span
                                    className="px-1.5 py-0.2 rounded-full text-[9px] font-bold uppercase"
                                    style={{
                                      backgroundColor: stageCfg?.badgeBg,
                                      color: stageCfg?.textColor,
                                    }}
                                  >
                                    {stageCfg?.name}
                                  </span>
                                  {!isOwned && (
                                    <span className="text-[10px] text-neutral-400 flex items-center gap-0.5">
                                      <Lock className="w-2.5 h-2.5" /> {owner?.name}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                            {isSelected && <Check className="w-4 h-4 shrink-0 stroke-[2.5]" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Footer Actions */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-black/[0.05] dark:border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setIsUploadModalOpen(false)}
                  className="btn-secondary text-xs py-2.5 px-4 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!uploadPreviewUrl || isProcessingUpload}
                  className="btn-primary text-xs py-2.5 px-5 cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Guardar en {getAssetTypeMeta(uploadCategory).shortName}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================
          MODAL 2: VINCULAR A FICHA (Diseño 100% Soulmar — Sin <select> genérico)
         ======================================================================== */}
      {associatingAsset && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAssociatingAssetId(null);
          }}
          className="fixed inset-0 z-50 bg-black/50 dark:bg-black/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-150"
        >
          <div className="bg-white/95 dark:bg-[#181822]/95 backdrop-blur-2xl border border-black/[0.08] dark:border-white/[0.12] rounded-[28px] max-w-lg w-full shadow-[0_24px_70px_rgba(0,0,0,0.2)] overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="px-6 pt-5 pb-3.5 flex items-center justify-between border-b border-black/[0.05] dark:border-white/[0.06]">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-12 rounded-xl overflow-hidden bg-neutral-100 dark:bg-white/10 border border-black/5 dark:border-white/10 shrink-0">
                  <img
                    src={associatingAsset.url}
                    alt={associatingAsset.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                        getAssetTypeMeta(associatingAsset.type).badgeClass
                      }`}
                    >
                      {getAssetTypeMeta(associatingAsset.type).singularLabel}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-neutral-900 dark:text-white truncate mt-0.5">
                    Vincular &ldquo;{associatingAsset.name}&rdquo;
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAssociatingAssetId(null)}
                className="w-7 h-7 rounded-full bg-neutral-100 dark:bg-white/[0.08] text-neutral-500 hover:text-neutral-900 dark:hover:text-white flex items-center justify-center transition-all cursor-pointer shrink-0"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-6 py-4 overflow-y-auto space-y-4 custom-scrollbar flex-1">
              {/* Step 1: Choose how to link (Portada Principal / Variante / Imagen) */}
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 block mb-2">
                  1. ¿Cómo deseas vincularlo?
                </label>
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-neutral-100/90 dark:bg-white/[0.05] border border-black/[0.04] dark:border-white/[0.06]">
                  {ASSET_TYPES.map((roleOpt) => {
                    const active = associationRole === roleOpt.id;
                    return (
                      <button
                        key={roleOpt.id}
                        type="button"
                        onClick={() => setAssociationRole(roleOpt.id)}
                        className={`py-2 px-2.5 rounded-xl text-[11px] font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                          active
                            ? 'bg-white dark:bg-[#2A2A36] text-neutral-900 dark:text-white shadow-xs font-bold'
                            : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                        }`}
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: roleOpt.color }}
                        />
                        <span className="truncate">
                          {roleOpt.id === 'portada_principal' ? 'Portada' : roleOpt.singularLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Custom Soulmar Ficha Selector with Live Search */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                    2. Selecciona la ficha editorial
                  </label>
                  <span className="text-[10px] text-neutral-400 dark:text-neutral-500 font-mono">
                    {associationFichasList.length} disponible(s)
                  </span>
                </div>

                {/* Search Input */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={associationFichaSearch}
                    onChange={(e) => setAssociationFichaSearch(e.target.value)}
                    placeholder="Buscar ficha por título, formato o etapa..."
                    className="w-full pl-9 pr-8 py-2 rounded-full bg-neutral-100/90 dark:bg-white/[0.06] border border-neutral-200/80 dark:border-white/10 text-xs text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 outline-none focus:ring-2 focus:ring-black/10 dark:focus:ring-white/20 font-medium"
                  />
                  {associationFichaSearch && (
                    <button
                      type="button"
                      onClick={() => setAssociationFichaSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-neutral-400 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Custom Visual Ficha List */}
                <div className="rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-neutral-50/70 dark:bg-white/[0.02] p-1.5 max-h-60 overflow-y-auto custom-scrollbar space-y-1">
                  {associationFichasList.length === 0 ? (
                    <div className="py-8 text-center text-xs text-neutral-400 dark:text-neutral-500">
                      No se encontraron fichas con ese criterio.
                    </div>
                  ) : (
                    associationFichasList.map((f) => {
                      const isOwned = !currentUser || f.assigneeId === currentUser.id;
                      const isSelected = selectedFichaForAssociation === f.id;
                      const isAlreadyLinked = (linkedFichasByAssetId.get(associatingAsset.id) || []).some(
                        (lf) => lf.id === f.id
                      );
                      const stageCfg = STAGES[f.stage];
                      const owner = profiles.find((p) => p.id === f.assigneeId);

                      return (
                        <div
                          key={f.id}
                          onClick={() => isOwned && setSelectedFichaForAssociation(f.id)}
                          role="button"
                          tabIndex={isOwned ? 0 : -1}
                          onKeyDown={(e) => {
                            if (isOwned && (e.key === 'Enter' || e.key === ' ')) {
                              e.preventDefault();
                              setSelectedFichaForAssociation(f.id);
                            }
                          }}
                          className={`p-2.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                            !isOwned
                              ? 'border-transparent bg-transparent opacity-55 cursor-not-allowed'
                              : isSelected
                              ? 'border-neutral-900 dark:border-white bg-white dark:bg-[#252532] shadow-sm ring-1 ring-neutral-900/15 dark:ring-white/20 cursor-pointer'
                              : 'border-transparent bg-white/70 dark:bg-white/[0.03] hover:bg-white dark:hover:bg-white/[0.07] cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            {/* Mini cover preview */}
                            <div className="w-10 h-12 rounded-xl overflow-hidden bg-neutral-100 dark:bg-white/[0.06] shrink-0 border border-black/5 dark:border-white/10 flex items-center justify-center">
                              {f.mainCoverUrl ? (
                                <img
                                  src={f.mainCoverUrl}
                                  alt={f.title}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <ImageIcon className="w-4 h-4 text-neutral-400 dark:text-neutral-600" />
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span
                                  className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider"
                                  style={{
                                    backgroundColor: stageCfg?.badgeBg,
                                    color: stageCfg?.textColor,
                                  }}
                                >
                                  {stageCfg?.name}
                                </span>
                                <span className="text-[10px] font-medium text-neutral-400 dark:text-neutral-500">
                                  {f.format}
                                </span>
                                {!f.mainCoverUrl && (
                                  <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-amber-100/80 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300">
                                    Sin portada
                                  </span>
                                )}
                                {isAlreadyLinked && (
                                  <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">
                                    Ya vinculada
                                  </span>
                                )}
                              </div>

                              <div className="text-xs font-bold text-neutral-900 dark:text-white truncate mt-1">
                                {f.title}
                              </div>

                              <div className="flex items-center gap-1.5 mt-0.5">
                                {owner && (
                                  <img
                                    src={owner.avatarUrl}
                                    alt={owner.name}
                                    className="w-3.5 h-3.5 rounded-full object-cover border border-black/10"
                                  />
                                )}
                                <span className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate">
                                  {owner?.name}
                                </span>
                                {!isOwned && (
                                  <span className="inline-flex items-center gap-0.5 text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                                    · <Lock className="w-2.5 h-2.5" /> Solo lectura
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Selection Indicator or Unlink */}
                          <div className="flex items-center gap-1.5 shrink-0">
                            {isAlreadyLinked && isOwned && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  unlinkAssetFromFicha(associatingAsset.id, f.id);
                                }}
                                title="Desvincular de esta ficha"
                                className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                              >
                                <Unlink className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {isOwned && (
                              <div
                                className={`w-5 h-5 rounded-full flex items-center justify-center border transition-all ${
                                  isSelected
                                    ? 'bg-neutral-900 border-neutral-900 text-white dark:bg-white dark:border-white dark:text-neutral-900'
                                    : 'border-neutral-300 dark:border-white/20'
                                }`}
                              >
                                {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Contextual hint when replacing an existing main cover */}
                {selectedAssociationFicha &&
                  associationRole === 'portada_principal' &&
                  selectedAssociationFicha.mainCoverUrl &&
                  selectedAssociationFicha.mainCoverUrl !== associatingAsset.url && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/40 rounded-xl px-3 py-2">
                      Al confirmar, este activo reemplazará la portada principal actual de &ldquo;
                      <strong>{selectedAssociationFicha.title}</strong>&rdquo;.
                    </p>
                  )}
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-3.5 flex justify-end gap-2 border-t border-black/[0.05] dark:border-white/[0.06] bg-neutral-50/50 dark:bg-white/[0.02]">
              <button
                type="button"
                onClick={() => setAssociatingAssetId(null)}
                className="btn-secondary text-xs py-2 px-4 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmAssociation}
                disabled={!selectedFichaForAssociation}
                className="btn-primary text-xs py-2 px-5 cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>Vincular activo</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================
          MODAL 3: VISTA PREVIA & GESTIÓN DE ACTIVO
         ======================================================================== */}
      {previewAsset && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewAssetId(null);
          }}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div className="bg-white dark:bg-[#181822] border border-black/10 dark:border-white/10 rounded-3xl max-w-xl w-full p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto custom-scrollbar">
            <div className="flex items-center justify-between pb-2.5 border-b border-black/5 dark:border-white/10 gap-3">
              <div className="min-w-0">
                <h3 className="font-bold text-sm text-neutral-900 dark:text-white truncate">
                  {previewAsset.name}
                </h3>
                {previewAsset.fileSize && (
                  <p className="text-[11px] text-neutral-400 dark:text-neutral-500">
                    {formatFileSize(previewAsset.fileSize)}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPreviewAssetId(null)}
                className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-white/10 text-neutral-500 dark:text-neutral-400 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl overflow-hidden bg-neutral-100 dark:bg-white/[0.04] flex items-center justify-center max-h-[52vh]">
              <img
                src={previewAsset.url}
                alt={previewAsset.name}
                className="max-h-[52vh] object-contain"
              />
            </div>

            {/* Category Switcher right inside preview */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 block">
                Categoría en Biblioteca
              </span>
              <div className="flex flex-wrap gap-1.5">
                {ASSET_TYPES.map((cat) => {
                  const active = previewAsset.type === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => updateAsset(previewAsset.id, { type: cat.id })}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                        active
                          ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shadow-xs'
                          : 'bg-neutral-100 dark:bg-white/[0.06] text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-white/[0.12]'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span>{cat.shortName}</span>
                      {active && <Check className="w-3 h-3 stroke-[2.8]" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Linked Fichas Section */}
            <div className="space-y-2 pt-2 border-t border-black/5 dark:border-white/10">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                  Fichas vinculadas ({(linkedFichasByAssetId.get(previewAsset.id) || []).length})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const target = previewAsset;
                    setPreviewAssetId(null);
                    openAssociateModal(target);
                  }}
                  className="text-xs font-semibold text-neutral-900 dark:text-white hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Vincular a ficha</span>
                </button>
              </div>

              {(linkedFichasByAssetId.get(previewAsset.id) || []).length === 0 ? (
                <p className="text-xs text-neutral-400 dark:text-neutral-500 italic">
                  Aún no está vinculado a ninguna ficha editorial.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {(linkedFichasByAssetId.get(previewAsset.id) || []).map((f) => {
                    const isOwned = !currentUser || f.assigneeId === currentUser.id;
                    return (
                      <div
                        key={f.id}
                        className="px-3 py-2 rounded-xl bg-neutral-50 dark:bg-white/[0.04] border border-black/5 dark:border-white/10 flex items-center justify-between gap-2"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setPreviewAssetId(null);
                            openFicha(f.id);
                          }}
                          className="text-xs font-semibold text-neutral-900 dark:text-white hover:underline flex items-center gap-1.5 truncate cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                          <span className="truncate">{f.title}</span>
                        </button>
                        {isOwned && (
                          <button
                            type="button"
                            onClick={() => unlinkAssetFromFicha(previewAsset.id, f.id)}
                            className="text-[11px] font-medium text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            <Unlink className="w-3 h-3" />
                            <span>Desvincular</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================
          MODAL 4: CONFIRMAR ELIMINACIÓN DE ACTIVO (Apple Minimalist Modal)
         ======================================================================== */}
      {deletingAsset && (
        <div
          role="alertdialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeletingAssetId(null);
          }}
          className="fixed inset-0 z-[100] bg-black/45 dark:bg-black/75 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div className="w-full max-w-[360px] rounded-[28px] bg-white/95 dark:bg-[#1C1C22]/95 backdrop-blur-2xl border border-black/[0.08] dark:border-white/[0.12] shadow-[0_24px_70px_rgba(0,0,0,0.22)] dark:shadow-[0_24px_80px_rgba(0,0,0,0.75)] p-6 text-center space-y-5 animate-in zoom-in-95 fade-in duration-150">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200/70 dark:border-rose-500/25 text-rose-600 dark:text-rose-400 flex items-center justify-center shadow-2xs">
              <Trash2 className="w-5 h-5 stroke-[2]" />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-[16px] font-bold tracking-tight text-neutral-900 dark:text-white leading-snug">
                ¿Eliminar activo?
              </h3>
              <p className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 bg-neutral-100/90 dark:bg-white/[0.06] border border-black/[0.05] dark:border-white/[0.08] px-3 py-1.5 rounded-xl truncate max-w-full">
                {deletingAsset.name}
              </p>

              {(() => {
                const linked = linkedFichasByAssetId.get(deletingAsset.id) || [];
                const blockedByOther = linked.some(
                  (f) => currentUser && f.assigneeId !== currentUser.id
                );

                if (linked.length > 0) {
                  return (
                    <div className="mt-2 p-2.5 rounded-2xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/40 text-[11px] text-amber-900 dark:text-amber-200 text-left space-y-1">
                      <p className="font-semibold">
                        Vinculado a {linked.length} ficha{linked.length === 1 ? '' : 's'}: {linked.map((f) => f.title).join(', ')}
                      </p>
                      {blockedByOther && (
                        <p className="text-rose-700 dark:text-rose-300 font-medium">
                          Alguna ficha pertenece a otro perfil y no puede desvincularse desde esta sesión.
                        </p>
                      )}
                    </div>
                  );
                }
                return (
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed pt-0.5">
                    Esta acción no se puede deshacer.
                  </p>
                );
              })()}
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setDeletingAssetId(null)}
                className="py-2.5 px-4 rounded-full bg-neutral-100 hover:bg-neutral-200/80 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-neutral-700 dark:text-neutral-200 text-xs font-semibold transition-all active:scale-95 cursor-pointer"
              >
                Cancelar
              </button>
              {(() => {
                const linked = linkedFichasByAssetId.get(deletingAsset.id) || [];
                const blockedByOther = linked.some(
                  (f) => currentUser && f.assigneeId !== currentUser.id
                );
                return (
                  <button
                    type="button"
                    disabled={blockedByOther}
                    onClick={() => {
                      const res = deleteAsset(deletingAsset.id, linked.length > 0);
                      if (res.success) {
                        if (previewAssetId === deletingAsset.id) setPreviewAssetId(null);
                        setDeletingAssetId(null);
                      } else if (res.error) {
                        showToast(res.error);
                      }
                    }}
                    className="py-2.5 px-4 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-sm hover:shadow-md transition-all active:scale-95 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    Eliminar
                  </button>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
