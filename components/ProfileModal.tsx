'use client';

import React, { useState, useEffect } from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { X, Shield, User, Camera, Check, RefreshCw, Key } from 'lucide-react';

export function ProfileModal() {
  const {
    isProfileModalOpen,
    setIsProfileModalOpen,
    currentUser,
    profiles,
    switchUser,
    updateProfile,
    showToast,
  } = useSoulmar();

  const [editName, setEditName] = useState('');
  const [editRoleTitle, setEditRoleTitle] = useState('');
  const [editAvatarUrl, setEditAvatarUrl] = useState('');

  useEffect(() => {
    if (currentUser) {
      setEditName(currentUser.name);
      setEditRoleTitle(currentUser.roleTitle);
      setEditAvatarUrl(currentUser.avatarUrl);
    }
  }, [currentUser]);

  if (!isProfileModalOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    updateProfile(currentUser.id, {
      name: editName.trim(),
      roleTitle: editRoleTitle.trim(),
      avatarUrl: editAvatarUrl.trim(),
    });

    setIsProfileModalOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150 space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
          <div className="flex items-center gap-2">
            <User className="w-5 h-5 text-black" />
            <h3 className="font-semibold text-base text-black">
              Mi Perfil · Suite Soulmar
            </h3>
          </div>
          <button
            onClick={() => setIsProfileModalOpen(false)}
            className="w-7 h-7 rounded-full flex items-center justify-center text-neutral-400 hover:text-black hover:bg-neutral-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick User Switcher between the 2 authorized accounts */}
        <div className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-200/80 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-neutral-600">
            <span>Cambiar usuario activo (Desarrollo / Validación):</span>
            <span className="text-[10px] text-neutral-400 uppercase font-mono">2 cuentas</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {profiles.map((p) => {
              const isActive = currentUser?.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => switchUser(p.id)}
                  className={`p-2 rounded-xl text-left border flex items-center gap-2 transition-all cursor-pointer ${
                    isActive
                      ? 'bg-white border-black shadow-xs font-bold'
                      : 'bg-white/60 border-neutral-200 hover:bg-white text-neutral-600'
                  }`}
                >
                  <img
                    src={p.avatarUrl}
                    alt={p.name}
                    className="w-7 h-7 rounded-full object-cover border border-black/10"
                  />
                  <div className="truncate">
                    <div className="text-xs text-black truncate">{p.name}</div>
                    <div className="text-[10px] text-neutral-400 truncate">{p.roleTitle}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Edit Current Profile Form */}
        {currentUser && (
          <form onSubmit={handleSave} className="space-y-4">
            {/* Protected Role Notice */}
            <div className="p-3 rounded-xl bg-neutral-100/80 border border-neutral-200 text-xs flex items-start gap-2 text-neutral-600">
              <Shield className="w-4 h-4 text-black shrink-0 mt-0.5" />
              <div>
                <span>Rol de seguridad del sistema: </span>
                <strong className="text-black uppercase font-mono">{currentUser.systemRole}</strong>
                <p className="text-[11px] text-neutral-500 mt-0.5">
                  Modificar la etiqueta de cargo visible no altera los permisos del sistema ni otorga accesos de administrador.
                </p>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-neutral-500 block mb-1">
                Nombre visible
              </label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-black"
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-neutral-500 block mb-1">
                Etiqueta de cargo visible
              </label>
              <input
                type="text"
                value={editRoleTitle}
                onChange={(e) => setEditRoleTitle(e.target.value)}
                placeholder="Ej: Administrador, Doctora, Diseñador..."
                className="w-full px-3.5 py-2 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-black"
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-neutral-500 block mb-1">
                URL de foto / Avatar
              </label>
              <input
                type="url"
                value={editAvatarUrl}
                onChange={(e) => setEditAvatarUrl(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-black"
                required
              />
            </div>

            <div className="pt-2 border-t border-neutral-100 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsProfileModalOpen(false)}
                className="btn-secondary text-xs py-2 px-3.5 cursor-pointer"
              >
                Cerrar
              </button>
              <button
                type="submit"
                className="btn-primary text-xs py-2 px-4 cursor-pointer"
              >
                Guardar cambios
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
