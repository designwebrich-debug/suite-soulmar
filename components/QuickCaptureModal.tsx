'use client';

import React, { useState, useRef } from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { CONTENT_FORMATS } from '@/lib/constants';
import { X, Clipboard, Camera, Upload, Sparkles, Image as ImageIcon } from 'lucide-react';

export function QuickCaptureModal() {
  const { isQuickCaptureOpen, setIsQuickCaptureOpen, createQuickFicha, addAsset } = useSoulmar();

  const [title, setTitle] = useState('');
  const [originalIdea, setOriginalIdea] = useState('');
  const [format, setFormat] = useState('Reel');
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [coverName, setCoverName] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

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
      console.warn('Clipboard access denied or unsupported:', e);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        setCoverPreview(result);
        setCoverName(file.name);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    let assetUrl: string | undefined = undefined;
    if (coverPreview) {
      const createdAsset = addAsset({
        name: coverName || `captura-${Date.now()}.png`,
        url: coverPreview,
        type: 'portada_principal',
      });
      assetUrl = createdAsset.url;
    }

    createQuickFicha({
      title: title.trim(),
      originalIdea: originalIdea.trim(),
      format,
      coverAssetUrl: assetUrl,
    });

    // Reset and close
    setTitle('');
    setOriginalIdea('');
    setFormat('Reel');
    setCoverPreview(null);
    setIsQuickCaptureOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-4 border-b border-neutral-100">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-black" />
            <h2 className="font-semibold text-lg text-black">Captura rápida · Nueva idea</h2>
          </div>
          <button
            onClick={() => setIsQuickCaptureOpen(false)}
            className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 hover:text-black hover:bg-neutral-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Quick paste button */}
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              Título provisional (opcional)
            </label>
            <button
              type="button"
              onClick={handlePasteClipboard}
              className="text-xs text-neutral-600 hover:text-black font-medium flex items-center gap-1.5 cursor-pointer underline hover:no-underline"
            >
              <Clipboard className="w-3.5 h-3.5" />
              Pegar del portapapeles
            </button>
          </div>

          <input
            type="text"
            placeholder="Ej: Nunca es suficiente (o dejar vacío para 'Idea sin título')"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl bg-neutral-50 hover:bg-neutral-100/70 focus:bg-white border border-neutral-200 text-sm text-black placeholder:text-neutral-400 transition-colors"
          />

          {/* Notes / Idea textarea */}
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-neutral-500 block mb-1">
              Notas creativas o idea base
            </label>
            <textarea
              rows={3}
              placeholder="Escribe o pega aquí la idea, el contexto o el detonante de la pieza..."
              value={originalIdea}
              onChange={(e) => setOriginalIdea(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-neutral-50 hover:bg-neutral-100/70 focus:bg-white border border-neutral-200 text-sm text-black placeholder:text-neutral-400 transition-colors resize-none"
            />
          </div>

          {/* Format selection */}
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-neutral-500 block mb-1.5">
              Formato inicial
            </label>
            <div className="flex flex-wrap gap-1.5">
              {CONTENT_FORMATS.map((fmt) => (
                <button
                  type="button"
                  key={fmt}
                  onClick={() => setFormat(fmt)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                    format === fmt
                      ? 'bg-black text-white'
                      : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
          </div>

          {/* Attach image or Camera capture */}
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-neutral-500 block mb-1.5">
              Portada o referencia visual
            </label>

            {coverPreview ? (
              <div className="relative rounded-2xl overflow-hidden border border-neutral-200 bg-neutral-50 flex items-center justify-center p-2">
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
                  className="absolute top-3 right-3 bg-black/70 hover:bg-black text-white p-1 rounded-full cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="p-3 rounded-xl border border-dashed border-neutral-300 hover:border-black flex flex-col items-center justify-center gap-1.5 text-xs text-neutral-600 hover:text-black transition-colors cursor-pointer bg-neutral-50 hover:bg-neutral-100/80"
                >
                  <Upload className="w-4 h-4" />
                  <span>Subir archivo</span>
                </button>

                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="p-3 rounded-xl border border-dashed border-neutral-300 hover:border-black flex flex-col items-center justify-center gap-1.5 text-xs text-neutral-600 hover:text-black transition-colors cursor-pointer bg-neutral-50 hover:bg-neutral-100/80"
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
          <div className="pt-3 border-t border-neutral-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setIsQuickCaptureOpen(false)}
              className="btn-secondary text-xs py-2 px-4 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn-primary text-xs py-2.5 px-6 cursor-pointer flex items-center gap-2"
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
