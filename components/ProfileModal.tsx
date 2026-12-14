'use client';

import React, { useState } from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { X, Shield, User, Key, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';

export function ProfileModal() {
  const {
    isProfileModalOpen,
    setIsProfileModalOpen,
    currentUser,
    updateProfile,
    changePassword,
  } = useSoulmar();

  const [activeSection, setActiveSection] = useState<'profile' | 'security'>('profile');
  const [editName, setEditName] = useState<string | null>(null);
  const [editRoleTitle, setEditRoleTitle] = useState<string | null>(null);
  const [editAvatarUrl, setEditAvatarUrl] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSuccess, setPwdSuccess] = useState<string | null>(null);
  const [isUpdatingPwd, setIsUpdatingPwd] = useState(false);

  if (!isProfileModalOpen || !currentUser) return null;

  const displayName = editName ?? currentUser.name;
  const displayRoleTitle = editRoleTitle ?? currentUser.roleTitle;
  const displayAvatarUrl = editAvatarUrl ?? currentUser.avatarUrl;

  const handleClose = () => {
    setEditName(null);
    setEditRoleTitle(null);
    setEditAvatarUrl(null);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPwdError(null);
    setPwdSuccess(null);
    setActiveSection('profile');
    setIsProfileModalOpen(false);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile(currentUser.id, {
      name: displayName.trim(),
      roleTitle: displayRoleTitle.trim(),
      avatarUrl: displayAvatarUrl.trim(),
    });
    handleClose();
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    setPwdSuccess(null);

    if (newPassword.length < 12) {
      setPwdError('La nueva contraseña debe tener al menos 12 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError('La confirmación no coincide con la nueva contraseña.');
      return;
    }

    setIsUpdatingPwd(true);
    try {
      const res = await changePassword(currentPassword, newPassword);
      if (!res.ok) {
        setPwdError(res.error || 'No se pudo actualizar la contraseña.');
      } else {
        setPwdSuccess(res.message || 'Contraseña actualizada correctamente.');
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      }
    } finally {
      setIsUpdatingPwd(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#16161B] border border-black/5 dark:border-white/10 rounded-3xl max-w-md w-full p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150 space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-white/10">
          <div className="flex items-center gap-2">
            <User className="w-5 h-5 text-[#131314] dark:text-white" />
            <h3 className="font-semibold text-base text-[#131314] dark:text-white">
              Mi Perfil · Suite Soulmar
            </h3>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar perfil"
            className="w-7 h-7 rounded-full flex items-center justify-center text-neutral-400 hover:text-[#131314] dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Active Profile Identity Card */}
        <div className="p-3.5 rounded-2xl bg-neutral-50 dark:bg-white/[0.04] border border-neutral-200/80 dark:border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={currentUser.avatarUrl}
              alt={currentUser.name}
              className="w-10 h-10 rounded-full object-cover border border-black/10 dark:border-white/10 shrink-0"
            />
            <div className="truncate">
              <div className="text-sm font-bold text-[#131314] dark:text-white truncate">{currentUser.name}</div>
              <div className="text-xs text-neutral-500 dark:text-neutral-400 truncate">{currentUser.email}</div>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-semibold shrink-0">
            Sesión activa
          </span>
        </div>

        {/* Segmented Control: Perfil | Seguridad */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-neutral-100 dark:bg-white/[0.06]">
          <button
            type="button"
            onClick={() => setActiveSection('profile')}
            className={`py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              activeSection === 'profile'
                ? 'bg-white dark:bg-white/15 text-[#131314] dark:text-white shadow-2xs'
                : 'text-neutral-500 dark:text-neutral-400'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Perfil</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('security')}
            className={`py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              activeSection === 'security'
                ? 'bg-white dark:bg-white/15 text-[#131314] dark:text-white shadow-2xs'
                : 'text-neutral-500 dark:text-neutral-400'
            }`}
          >
            <Key className="w-3.5 h-3.5" />
            <span>Contraseña</span>
          </button>
        </div>

        {activeSection === 'profile' ? (
          <form onSubmit={handleSave} className="space-y-4">
            {/* Protected Role Notice */}
            <div className="p-3 rounded-2xl bg-neutral-100/80 dark:bg-white/[0.04] border border-neutral-200 dark:border-white/10 text-xs flex items-start gap-2 text-neutral-600 dark:text-neutral-300">
              <Shield className="w-4 h-4 text-[#8DA9C4] shrink-0 mt-0.5" />
              <div>
                <span>Rol de seguridad verificado en servidor: </span>
                <strong className="text-[#131314] dark:text-white uppercase font-mono">{currentUser.systemRole}</strong>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Cambiar tu nombre o etiqueta visible no modifica tus permisos en el servidor.
                </p>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block mb-1">
                Nombre visible
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-neutral-50 dark:bg-white/[0.05] border border-neutral-200 dark:border-white/15 text-xs text-[#131314] dark:text-white"
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block mb-1">
                Etiqueta de cargo visible
              </label>
              <input
                type="text"
                value={displayRoleTitle}
                onChange={(e) => setEditRoleTitle(e.target.value)}
                placeholder="Ej: Administrador, Doctora..."
                className="w-full px-3.5 py-2 rounded-xl bg-neutral-50 dark:bg-white/[0.05] border border-neutral-200 dark:border-white/15 text-xs text-[#131314] dark:text-white"
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block mb-1">
                URL de foto / Avatar
              </label>
              <input
                type="text"
                value={displayAvatarUrl}
                onChange={(e) => setEditAvatarUrl(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-neutral-50 dark:bg-white/[0.05] border border-neutral-200 dark:border-white/15 text-xs text-[#131314] dark:text-white"
                required
              />
            </div>

            <div className="pt-2 border-t border-neutral-100 dark:border-white/10 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={handleClose}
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
        ) : (
          <form onSubmit={handleChangePassword} className="space-y-4">
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Al actualizar tu contraseña se rotará tu sesión actual y se cerrarán las sesiones abiertas en otros dispositivos.
            </p>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block mb-1">
                Contraseña actual
              </label>
              <input
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-neutral-50 dark:bg-white/[0.05] border border-neutral-200 dark:border-white/15 text-xs text-[#131314] dark:text-white"
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block mb-1">
                Nueva contraseña (mín. 12 caracteres)
              </label>
              <input
                type="password"
                autoComplete="new-password"
                minLength={12}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-neutral-50 dark:bg-white/[0.05] border border-neutral-200 dark:border-white/15 text-xs text-[#131314] dark:text-white"
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block mb-1">
                Confirmar nueva contraseña
              </label>
              <input
                type="password"
                autoComplete="new-password"
                minLength={12}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-neutral-50 dark:bg-white/[0.05] border border-neutral-200 dark:border-white/15 text-xs text-[#131314] dark:text-white"
                required
              />
            </div>

            {pwdError && (
              <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/50 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{pwdError}</span>
              </div>
            )}

            {pwdSuccess && (
              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{pwdSuccess}</span>
              </div>
            )}

            <div className="pt-2 border-t border-neutral-100 dark:border-white/10 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={handleClose}
                className="btn-secondary text-xs py-2 px-3.5 cursor-pointer"
              >
                Cerrar
              </button>
              <button
                type="submit"
                disabled={isUpdatingPwd}
                className="btn-primary text-xs py-2 px-4 cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
              >
                {isUpdatingPwd && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Actualizar contraseña</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
