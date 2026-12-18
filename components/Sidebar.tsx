'use client';

import React from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { SoulmarImage } from '@/components/SoulmarImage';
import {
  LayoutDashboard,
  Calendar,
  Layers,
  Image as ImageIcon,
  Send,
  BarChart3,
  Wallet,
  Plus,
  User,
  LogOut,
  ChevronRight,
  ShieldAlert,
  Sun,
  Moon,
} from 'lucide-react';

export function Sidebar() {
  const {
    activeTab,
    setActiveTab,
    closeFicha,
    setIsQuickCaptureOpen,
    currentUser,
    setIsProfileModalOpen,
    logout,
    requestConfirm,
    theme,
    setTheme,
    toggleTheme,
    isSupabaseConnected,
    cloudSyncStatus,
    syncWithCloudNow,
  } = useSoulmar();

  const navItems = [
    { id: 'tablero', label: 'Tablero', icon: LayoutDashboard },
    { id: 'calendario', label: 'Calendario', icon: Calendar },
    { id: 'fichas', label: 'Fichas', icon: Layers },
    { id: 'biblioteca', label: 'Biblioteca', icon: ImageIcon },
    { id: 'publicaciones', label: 'Publicaciones', icon: Send },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'finanzas', label: 'Finanzas', icon: Wallet },
  ] as const;

  const handleNavClick = (tabId: typeof navItems[number]['id']) => {
    closeFicha();
    setActiveTab(tabId);
  };

  return (
    <aside className="w-64 bg-white dark:bg-[#121217] border-r border-black/[0.08] dark:border-white/10 flex flex-col justify-between shrink-0 h-screen sticky top-0 select-none z-30">
      {/* Top Brand & Action Header */}
      <div className="p-6">
        {/* Brand / Logo Oficial */}
        <div className="mb-6 select-none flex flex-col items-center justify-center text-center">
          <div className="flex items-center justify-center w-full">
            {/* Modo Claro: Logo Negro Oficial */}
            <SoulmarImage
              src="/assets/logo-negro-crop.png"
              alt="Soulmar"
              width={140}
              height={32}
              priority
              className="h-7.5 w-auto object-contain dark:hidden mx-auto"
            />
            {/* Modo Oscuro: Logo Blanco Oficial */}
            <SoulmarImage
              src="/assets/logo-blanco-crop.png"
              alt="Soulmar"
              width={140}
              height={32}
              priority
              className="h-7.5 w-auto object-contain hidden dark:block mx-auto"
            />
          </div>
          <div className="flex items-center justify-center gap-1.5 mt-2">
            <span className="text-[10px] font-medium text-neutral-400 dark:text-neutral-500 tracking-widest uppercase font-body text-center">
              Centro Operativo
            </span>
            <span className="text-neutral-300 dark:text-neutral-600 text-[10px]">•</span>
            <button
              type="button"
              onClick={() => syncWithCloudNow()}
              className={`inline-flex items-center gap-1 text-[9px] font-semibold cursor-pointer transition-opacity hover:opacity-80 ${
                cloudSyncStatus === 'syncing'
                  ? 'text-[#6B8CAE] dark:text-[#8DA9C4]'
                  : isSupabaseConnected || cloudSyncStatus === 'synced'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-neutral-400 dark:text-neutral-500'
              }`}
              title={
                cloudSyncStatus === 'syncing'
                  ? 'Sincronizando cambios con la nube...'
                  : isSupabaseConnected || cloudSyncStatus === 'synced'
                  ? 'Sincronización en la nube activa entre navegadores y dispositivos · Clic para actualizar ahora'
                  : 'Modo local (sin conexión a la nube)'
              }
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  cloudSyncStatus === 'syncing'
                    ? 'bg-[#8DA9C4] animate-ping'
                    : isSupabaseConnected || cloudSyncStatus === 'synced'
                    ? 'bg-emerald-500'
                    : 'bg-neutral-300 dark:bg-neutral-600'
                }`}
              />
              {cloudSyncStatus === 'syncing'
                ? 'Sincronizando'
                : isSupabaseConnected || cloudSyncStatus === 'synced'
                ? 'En la nube'
                : 'Local'}
            </button>
          </div>
        </div>

        {/* Primary Action Button: "Nueva idea" */}
        <button
          onClick={() => setIsQuickCaptureOpen(true)}
          className="w-full btn-primary text-xs py-3 px-4 shadow-sm hover:shadow transition-all flex items-center justify-center gap-2 cursor-pointer group"
        >
          <Plus className="w-4 h-4 transition-transform group-hover:rotate-90 duration-200" />
          <span className="font-semibold">Nueva idea</span>
        </button>

        {/* Navigation List */}
        <nav className="mt-6 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-neutral-100 text-black shadow-2xs dark:bg-white/10 dark:text-white'
                    : 'text-neutral-600 hover:text-black hover:bg-neutral-50 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-white/5'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon
                    className={`w-4 h-4 ${
                      isActive ? 'text-black dark:text-white' : 'text-neutral-500 dark:text-neutral-400'
                    }`}
                  />
                  <span>{item.label}</span>
                </div>
                {isActive && <div className="w-1.5 h-1.5 rounded-full bg-black dark:bg-white" />}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Section: Theme Pill Toggle & Session Menu */}
      <div className="mt-auto">
        {/* Apple Liquid Glass Theme Pill: spans full width directly above bottom separator */}
        <div className="px-5 pb-3.5">
          <div className="relative w-full h-9 p-1 rounded-full bg-black/[0.04] dark:bg-white/[0.07] border border-black/[0.06] dark:border-white/15 shadow-[inset_0_1px_1px_rgba(0,0,0,0.03)] dark:shadow-[inset_0_1px_2px_rgba(255,255,255,0.15),0_2px_8px_rgba(0,0,0,0.2)] backdrop-blur-xl flex items-center">
            {/* Liquid Crystal Capsule (Instant switch without transition) */}
            <div
              className={`absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full pointer-events-none ${
                theme === 'dark'
                  ? 'translate-x-full bg-white/[0.14] border border-white/25 shadow-[0_2px_8px_rgba(0,0,0,0.25),inset_0_1px_1px_rgba(255,255,255,0.3)] backdrop-blur-md'
                  : 'translate-x-0 bg-white border border-black/[0.04] shadow-[0_2px_6px_rgba(0,0,0,0.08),0_1px_2px_rgba(0,0,0,0.04)]'
              }`}
            />

            {/* Button Claro */}
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`relative z-10 flex-1 flex items-center justify-center gap-2 h-full rounded-full text-xs cursor-pointer select-none ${
                theme === 'light'
                  ? 'text-neutral-900 font-semibold'
                  : 'text-neutral-500 hover:text-neutral-800 dark:text-white/45 dark:hover:text-white/75 font-medium'
              }`}
              title="Modo claro"
            >
              <Sun className="w-3.5 h-3.5 stroke-[1.8]" />
              <span>Claro</span>
            </button>

            {/* Button Oscuro */}
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`relative z-10 flex-1 flex items-center justify-center gap-2 h-full rounded-full text-xs cursor-pointer select-none ${
                theme === 'dark'
                  ? 'text-white font-medium drop-shadow-xs'
                  : 'text-neutral-500 hover:text-neutral-800 dark:text-white/45 dark:hover:text-white/75 font-medium'
              }`}
              title="Modo oscuro"
            >
              <Moon className="w-3.5 h-3.5 stroke-[1.8]" />
              <span>Oscuro</span>
            </button>
          </div>
        </div>

        {/* Bottom Profile & Session Menu */}
        <div className="p-4 border-t border-neutral-100 dark:border-white/10">
        {currentUser ? (
          <div className="p-2.5 rounded-2xl bg-[#F2F2F7] dark:bg-[#181820] border border-black/[0.08] dark:border-white/10 flex items-center justify-between gap-3 shadow-2xs">
            <button
              onClick={() => setIsProfileModalOpen(true)}
              className="flex items-center gap-2.5 flex-1 text-left overflow-hidden group cursor-pointer"
              title="Ver mi perfil"
            >
              <SoulmarImage
                src={currentUser.avatarUrl}
                alt={currentUser.name}
                width={36}
                height={36}
                className={`w-9 h-9 rounded-full shrink-0 border border-black/10 bg-white ${
                  currentUser.id === 'rich-moshe' ? 'object-contain p-1' : 'object-cover'
                }`}
              />
              <div className="overflow-hidden leading-tight">
                <div className="text-xs font-semibold text-black dark:text-white truncate group-hover:underline">
                  {currentUser.name}
                </div>
                <div className="text-[11px] text-neutral-500 dark:text-neutral-400 font-medium truncate">
                  {currentUser.roleTitle}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                requestConfirm({
                  title: '¿Cerrar sesión?',
                  itemName: currentUser.name,
                  description: 'Tendrás que volver a ingresar tus credenciales para acceder a la suite.',
                  confirmLabel: 'Cerrar sesión',
                  cancelLabel: 'Cancelar',
                  tone: 'logout',
                  onConfirm: () => {
                    void logout();
                  },
                })
              }
              className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 hover:text-black dark:hover:text-white hover:bg-white dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            onClick={() => setIsProfileModalOpen(true)}
            className="w-full btn-secondary text-xs py-2.5 flex items-center justify-center gap-2 cursor-pointer"
          >
            <User className="w-4 h-4" />
            <span>Iniciar sesión</span>
          </button>
        )}
        </div>
      </div>
    </aside>
  );
}
