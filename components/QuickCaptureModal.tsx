'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { CONTENT_FORMATS } from '@/lib/constants';
import { getBogotaDateString } from '@/lib/date-utils';
import { optimizeImageFile } from '@/lib/media-storage';
import { logWarn } from '@/lib/logger';
import { X, Clipboard, Camera, Upload, Sparkles, Image as ImageIcon, Check } from 'lucide-react';

export function QuickCaptureModal() {
  const { isQuickCaptureOpen, setIsQuickCaptureOpen, createQuickFicha, addAsset, profiles, currentUser } = useSoulmar();

  const [title, setTitle] = useState('');
  const [originalIdea, setOriginalIdea] = useState('');
  const [format, setFormat] = useState('Reel');
  const [assigneeId, setAssigneeId] = useState<string>('rich-moshe');
  const [dueDate, setDueDate] = useState<string>('');
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [coverName, setCoverName] = useState<string>('');
  const [coverMeta, setCoverMeta] = useState<{ fileSize?: number; mimeType?: string }>({});

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [prevWasOpen, setPrevWasOpen] = useState(false);
  if (isQuickCaptureOpen && !prevWasOpen) {
    setPrevWasOpen(true);
    setAssigneeId(currentUser?.id || 'rich-moshe');
    setDueDate(getBogotaDateString());
  } else if (!isQuickCaptureOpen && prevWasOpen) {
    setPrevWasOpen(false);
  }

  if (!isQuickCaptureOpen) return null;

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        if (!title && text.length <= 60) {
          setTitle(text);
        } else {
          setOriginalIdea((prev) => (prev ? `${prev}\n${text}` : text));
        }
      }
    } catch (e) {
      logWarn('QuickCaptureModal', 'Clipboard access denied or unsupported', e);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const optimized = await optimizeImageFile(file);
      setCoverPreview(optimized.dataUrl);
      setCoverName(file.name);
      setCoverMeta({ fileSize: optimized.fileSize, mimeType: optimized.mimeType });
      e.target.value = '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    let assetUrl: string | undefined = undefined;
    let assetId: string | undefined = undefined;
    if (coverPreview) {
      const createdAsset = addAsset({
        name: coverName || `captura-${Date.now()}.webp`,
        url: coverPreview,
        type: 'portada_principal',
        fileSize: coverMeta.fileSize,
        mimeType: coverMeta.mimeType,
      });
      assetUrl = createdAsset.url;
      assetId = createdAsset.id;
    }

    createQuickFicha({
      title: title.trim(),
      originalIdea: originalIdea.trim(),
      format,
      coverAssetUrl: assetUrl,
      coverAssetId: assetId,
      assigneeId,
      dueDate: dueDate || getBogotaDateString(),
    });

    // Reset and close
    setTitle('');
    setOriginalIdea('');
    setFormat('Reel');
    setCoverPreview(null);
    setCoverName('');
    setCoverMeta({});
    setIsQuickCaptureOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-[#181820] border border-black/5 dark:border-white/10 rounded-3xl max-w-lg w-full p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-neutral-100 dark:border-white/10">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
            <h2 className="font-bold text-lg text-black dark:text-white">Captura rápida · Nueva idea</h2>
          </div>
          <button
            type="button"
            onClick={() => setIsQuickCaptureOpen(false)}
            className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 hover:text-black dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Asignar idea y tarea a (Rich Moshe o Dra. Mariana Caicedo) */}
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block mb-2">
              Asignar idea y tarea a
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {profiles.map((p) => {
                const isSelected = assigneeId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setAssigneeId(p.id)}
                    className={`p-3 rounded-2xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-black text-white dark:bg-white dark:text-black border-transparent shadow-md scale-[1.01]'
                        : 'bg-neutral-50/80 dark:bg-white/[0.04] border-neutral-200/80 dark:border-white/10 hover:bg-neutral-100/70 dark:hover:bg-white/[0.08] text-neutral-800 dark:text-neutral-200'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={p.avatarUrl}
                        alt={p.name}
                        className="w-9 h-9 rounded-full object-cover shrink-0 border border-black/10 dark:border-white/20"
                      />
                      <div className="min-w-0">
                        <span className="text-xs font-bold block truncate">
                          {p.name}
                        </span>
                        <span
                          className={`text-[10px] block truncate ${
                            isSelected
                              ? 'text-white/80 dark:text-black/70'
                              : 'text-neutral-400 dark:text-neutral-500'
                          }`}
                        >
                          {p.roleTitle}
                        </span>
                      </div>
                    </div>
                    {isSelected && (
                      <Check className="w-4 h-4 shrink-0 stroke-[2.5]" />
                    )}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-1.5">
              La idea se agregará automáticamente como tarea pendiente en la lista de {profiles.find((p) => p.id === assigneeId)?.name || 'su responsable'}.
            </p>
          </div>

          {/* Quick paste button & Title */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                Título de la idea
              </label>
              <button
                type="button"
                onClick={handlePasteClipboard}
                className="text-xs text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white font-medium flex items-center gap-1.5 cursor-pointer underline hover:no-underline"
              >
                <Clipboard className="w-3.5 h-3.5" />
                Pegar portapapeles
              </button>
            </div>

            <input
              type="text"
              placeholder="Ej: Respiración diafragmática para la ansiedad..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50/80 dark:bg-white/[0.04] hover:bg-neutral-100/70 dark:hover:bg-white/[0.08] focus:bg-white dark:focus:bg-[#20202a] border border-neutral-200/80 dark:border-white/10 text-sm text-black dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 transition-all outline-none focus:ring-2 focus:ring-black/10 dark:focus:ring-white/20 font-medium"
            />
          </div>

          {/* Notes / Idea textarea */}
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block mb-1">
              Notas creativas o idea base
            </label>
            <textarea
              rows={3}
              placeholder="Escribe o pega aquí la idea, el contexto o el detonante de la pieza..."
              value={originalIdea}
              onChange={(e) => setOriginalIdea(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50/80 dark:bg-white/[0.04] hover:bg-neutral-100/70 dark:hover:bg-white/[0.08] focus:bg-white dark:focus:bg-[#20202a] border border-neutral-200/80 dark:border-white/10 text-sm text-black dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 transition-all resize-none outline-none focus:ring-2 focus:ring-black/10 dark:focus:ring-white/20 font-medium"
            />
          </div>

          {/* Format selection & Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
            {/* Format selection */}
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block mb-1.5">
                Formato
              </label>
              <div className="flex flex-wrap gap-1.5">
                {CONTENT_FORMATS.map((fmt) => (
                  <button
                    type="button"
                    key={fmt}
                    onClick={() => setFormat(fmt)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                      format === fmt
                        ? 'bg-black text-white dark:bg-white dark:text-black shadow-xs'
                        : 'bg-neutral-100 dark:bg-white/10 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-white/15'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>

            {/* Fecha límite para la lista de tareas */}
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block mb-1.5">
                Fecha límite en tareas
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-neutral-50/80 dark:bg-white/[0.04] border border-neutral-200/80 dark:border-white/10 text-xs font-semibold text-black dark:text-white outline-none focus:ring-2 focus:ring-black/10 dark:focus:ring-white/20"
              />
            </div>
          </div>

          {/* Attach image or Camera capture */}
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block mb-1.5">
              Portada o referencia visual (opcional)
            </label>

            {coverPreview ? (
              <div className="relative rounded-2xl overflow-hidden border border-neutral-200/80 dark:border-white/10 bg-neutral-50 dark:bg-white/[0.02] flex items-center justify-center p-2">
                <img
                  src={coverPreview}
                  alt="Preview"
                  className="max-h-36 object-contain rounded-xl"
                />
                <button
                  type="button"
                  onClick={() => {
                    setCoverPreview(null);
                    setCoverName('');
                  }}
                  className="absolute top-3 right-3 bg-black/70 hover:bg-black text-white p-1 rounded-full cursor-pointer shadow-md"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="p-3 rounded-xl border border-dashed border-neutral-300 dark:border-white/20 hover:border-black dark:hover:border-white flex flex-col items-center justify-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white transition-colors cursor-pointer bg-neutral-50/80 dark:bg-white/[0.02] hover:bg-neutral-100/80 dark:hover:bg-white/[0.06]"
                >
                  <Upload className="w-4 h-4" />
                  <span>Subir archivo</span>
                </button>

                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="p-3 rounded-xl border border-dashed border-neutral-300 dark:border-white/20 hover:border-black dark:hover:border-white flex flex-col items-center justify-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white transition-colors cursor-pointer bg-neutral-50/80 dark:bg-white/[0.02] hover:bg-neutral-100/80 dark:hover:bg-white/[0.06]"
                >
                  <Camera className="w-4 h-4" />
                  <span>Usar cámara</span>
                </button>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={handleFileChange}
            />
          </div>

          {/* Action buttons */}
          <div className="pt-3 border-t border-neutral-100 dark:border-white/10 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setIsQuickCaptureOpen(false)}
              className="px-4 py-2.5 rounded-2xl border border-neutral-300 dark:border-white/20 hover:border-black dark:hover:border-white text-neutral-700 dark:text-neutral-300 hover:text-black dark:hover:text-white text-xs font-semibold transition-all cursor-pointer bg-white dark:bg-white/[0.05]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-2xl bg-black dark:bg-white text-white dark:text-black hover:bg-neutral-800 dark:hover:bg-neutral-100 text-xs font-semibold shadow-xs hover:shadow-md transition-all cursor-pointer flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>Guardar en Planificación</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
