'use client';

import React, { useState, useRef } from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { Asset } from '@/types/soulmar';
import {
  Image as ImageIcon,
  Upload,
  Search,
  Filter,
  Trash2,
  ExternalLink,
  Eye,
  Plus,
  AlertTriangle,
  Check,
  X,
  Layers,
} from 'lucide-react';
import { formatShortDate } from '@/lib/date-utils';

export function BibliotecaView() {
  const { assets, addAsset, deleteAsset, fichas, updateFicha, openFicha, showToast } = useSoulmar();

  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [previewAsset, setPreviewAsset] = useState<Asset | null>(null);
  const [associatingAsset, setAssociatingAsset] = useState<Asset | null>(null);
  const [selectedFichaForAssociation, setSelectedFichaForAssociation] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Filter assets
  const filteredAssets = assets.filter((a) => {
    if (filterType !== 'all' && a.type !== filterType) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      if (!a.name.toLowerCase().includes(q)) return false;
    }
    return true;
  });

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

    updateFicha(targetFicha.id, updates, targetFicha.version);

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
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-2 border-b border-black/5">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-black">
            Biblioteca de Activos
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            Portadas maestras, variantes de diseño y archivos multimedia protegidos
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

      {/* Filter and Search Bar */}
      <div className="card-perla bg-white p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Buscar por nombre de archivo o portada..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-xl bg-white border border-neutral-200 text-xs text-black placeholder:text-neutral-400"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white border border-neutral-200 text-xs text-black cursor-pointer font-medium"
          >
            <option value="all">Todos los tipos</option>
            <option value="portada_principal">Portadas principales</option>
            <option value="variante">Variantes de diseño</option>
            <option value="imagen">Imágenes y fotos</option>
          </select>
        </div>
      </div>

      {/* Asset Grid */}
      {filteredAssets.length === 0 ? (
        <div className="card-perla bg-white p-12 text-center text-neutral-400 space-y-2">
          <ImageIcon className="w-8 h-8 mx-auto text-neutral-300" />
          <p className="text-xs">No se encontraron activos con el criterio de búsqueda.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {filteredAssets.map((asset) => {
            const isUsed = asset.referencedFichaIds.length > 0;

            return (
              <div
                key={asset.id}
                className="card-perla bg-white p-3 flex flex-col justify-between overflow-hidden group shadow-2xs hover:shadow-xs transition-shadow"
              >
                <div>
                  {/* Thumbnail */}
                  <div
                    onClick={() => setPreviewAsset(asset)}
                    className="relative aspect-4/5 rounded-xl overflow-hidden bg-neutral-200/60 mb-2.5 cursor-pointer flex items-center justify-center border border-black/5"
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
                          ? 'bg-amber-100 text-amber-900'
                          : asset.type === 'variante'
                          ? 'bg-blue-100 text-blue-900'
                          : 'bg-neutral-200 text-neutral-700'
                      }`}
                    >
                      {asset.type.replace('_', ' ')}
                    </span>
                    <h4 className="text-xs font-semibold text-black truncate" title={asset.name}>
                      {asset.name}
                    </h4>

                    {/* Referenced in which fichas */}
                    <div className="text-[11px] text-neutral-500">
                      {isUsed ? (
                        <div className="flex items-center gap-1 text-emerald-700 font-medium">
                          <span>En uso en {asset.referencedFichaIds.length} ficha(s)</span>
                        </div>
                      ) : (
                        <span className="text-neutral-400 italic">Sin vincular</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="pt-2.5 mt-2 border-t border-black/5 flex items-center justify-between">
                  <button
                    onClick={() => setAssociatingAsset(asset)}
                    className="text-[11px] font-semibold text-neutral-800 hover:text-black underline cursor-pointer"
                  >
                    Vincular a ficha
                  </button>

                  <button
                    onClick={() => handleDelete(asset)}
                    className={`p-1.5 rounded-lg text-neutral-400 hover:text-red-600 transition-colors cursor-pointer ${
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
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
              <h3 className="font-bold text-sm text-black truncate max-w-sm">
                {previewAsset.name}
              </h3>
              <button
                onClick={() => setPreviewAsset(null)}
                className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-neutral-100 text-neutral-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl overflow-hidden bg-neutral-100 flex items-center justify-center max-h-[60vh]">
              <img
                src={previewAsset.url}
                alt={previewAsset.name}
                className="max-h-[60vh] object-contain"
              />
            </div>

            <div className="flex items-center justify-between pt-2 text-xs text-neutral-500">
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
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
              <h3 className="font-bold text-sm text-black">
                Vincular &ldquo;{associatingAsset.name}&rdquo;
              </h3>
              <button
                onClick={() => setAssociatingAsset(null)}
                className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-neutral-100 text-neutral-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-neutral-600">
              Selecciona a qué ficha editorial deseas vincular este activo como portada o variante reutilizable:
            </p>

            <select
              value={selectedFichaForAssociation}
              onChange={(e) => setSelectedFichaForAssociation(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-black cursor-pointer"
            >
              <option value="">Selecciona una ficha...</option>
              {fichas.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.title} ({f.stage})
                </option>
              ))}
            </select>

            <div className="flex justify-end gap-2 pt-3 border-t border-neutral-100">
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
