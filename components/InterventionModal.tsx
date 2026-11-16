'use client';

import React, { useState } from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { INTERVENTION_CATEGORIES } from '@/lib/constants';
import { getBogotaDateString } from '@/lib/date-utils';
import { X, Sparkles, Building2 } from 'lucide-react';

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

  if (!isInterventionModalOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !summary.trim()) return;

    createIntervention({
      title: title.trim(),
      category,
      date,
      assigneeId,
      summary: summary.trim(),
      evidenceUrl: evidenceUrl.trim() || undefined,
      fichaId: fichaId || undefined,
    });

    // Reset and close
    setTitle('');
    setSummary('');
    setEvidenceUrl('');
    setFichaId('');
    setIsInterventionModalOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-black" />
            <h3 className="font-semibold text-base text-black">
              Registrar intervención de empresa
            </h3>
          </div>
          <button
            onClick={() => setIsInterventionModalOpen(false)}
            className="w-7 h-7 rounded-full flex items-center justify-center text-neutral-400 hover:text-black hover:bg-neutral-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-neutral-500 block mb-1">
              Título de la intervención
            </label>
            <input
              type="text"
              placeholder="Ej: Actualización de banner institucional en soulmar.org"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-black"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-neutral-500 block mb-1">
                Categoría
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-black cursor-pointer"
              >
                {INTERVENTION_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-neutral-500 block mb-1">
                Fecha real
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-black"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-neutral-500 block mb-1">
                Responsable
              </label>
              <select
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-black cursor-pointer"
              >
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-neutral-500 block mb-1">
                Vincular ficha (opcional)
              </label>
              <select
                value={fichaId}
                onChange={(e) => setFichaId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-black cursor-pointer"
              >
                <option value="">Sin ficha asociada</option>
                {fichas.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-neutral-500 block mb-1">
              Resumen y detalles ejecutados
            </label>
            <textarea
              rows={3}
              placeholder="Describe con precisión qué se hizo, por qué y el impacto esperado..."
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-black resize-none"
              required
            />
          </div>

          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-neutral-500 block mb-1">
              Enlace de evidencia (opcional)
            </label>
            <input
              type="url"
              placeholder="https://www.soulmar.org/... o link a drive/canva"
              value={evidenceUrl}
              onChange={(e) => setEvidenceUrl(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-black"
            />
          </div>

          <div className="pt-3 border-t border-neutral-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setIsInterventionModalOpen(false)}
              className="btn-secondary text-xs py-2 px-3.5 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn-primary text-xs py-2.5 px-5 cursor-pointer flex items-center gap-1.5"
            >
              <span>Guardar intervención</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
