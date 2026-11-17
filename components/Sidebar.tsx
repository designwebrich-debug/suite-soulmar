'use client';

import React from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import {
  LayoutDashboard,
  Calendar,
  Layers,
  Image as ImageIcon,
  Send,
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
    theme,
    setTheme,
  } = useSoulmar();

  const navItems = [
    { id: 'tablero', label: 'Tablero', icon: LayoutDashboard },
    { id: 'calendario', label: 'Calendario', icon: Calendar },
    { id: 'fichas', label: 'Fichas', icon: Layers },
    { id: 'biblioteca', label: 'Biblioteca', icon: ImageIcon },
    { id: 'publicaciones', label: 'Publicaciones', icon: Send },
  ] as const;

  const handleNavClick = (tabId: typeof navItems[number]['id']) => {
    closeFicha();
    setActiveTab(tabId);
  };

  return (
    <aside className="w-64 bg-white dark:bg-[#121217] border-r border-neutral-100 dark:border-white/10 flex flex-col justify-between shrink-0 h-screen sticky top-0 select-none z-30 transition-colors">
      {/* Top Brand & Action Header */}
      <div className="p-6">
        {/* Brand / Logo */}
        <div className="flex items-center gap-3 mb-6">
          <div className="w-9 h-9 rounded-xl bg-black flex items-center justify-center p-1.5 shadow-xs border border-white/10">
            <img
              src="/assets/logo-blanco.png"
              alt="Soulmar"
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <h1 className="font-semibold text-base tracking-tight text-black dark:text-white leading-tight">
              Suite Soulmar
            </h1>
            <span className="text-[11px] font-medium text-neutral-400 dark:text-neutral-500 tracking-wide uppercase">
              Centro Operativo
            </span>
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

        {/* Botón de píldora para Modo Claro y Modo Oscuro */}
        <div className="mt-6 pt-5 border-t border-neutral-100 dark:border-white/10">
          <div className="p-1 bg-[#F0F0F3] dark:bg-[#1E1E26] rounded-full flex items-center relative border border-black/[0.04] dark:border-white/5 transition-colors shadow-2xs">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`flex-1 flex items-center justify-center gap-2 py-1.5 px-3 rounded-full text-xs font-medium transition-all duration-200 cursor-pointer ${
                theme === 'light'
                  ? 'bg-white text-black shadow-xs font-semibold'
                  : 'text-neutral-500 hover:text-black dark:text-neutral-400 dark:hover:text-white'
              }`}
              title="Activar Modo Claro"
            >
              <Sun className={`w-3.5 h-3.5 ${theme === 'light' ? 'text-amber-500 fill-amber-500' : ''}`} />
              <span>Claro</span>
            </button>

            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`flex-1 flex items-center justify-center gap-2 py-1.5 px-3 rounded-full text-xs font-medium transition-all duration-200 cursor-pointer ${
                theme === 'dark'
                  ? 'bg-[#121216] text-white shadow-xs font-semibold border border-white/10'
                  : 'text-neutral-500 hover:text-black dark:text-neutral-400 dark:hover:text-white'
              }`}
              title="Activar Modo Oscuro"
            >
              <Moon className={`w-3.5 h-3.5 ${theme === 'dark' ? 'text-indigo-300 fill-indigo-300' : ''}`} />
              <span>Oscuro</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Profile & Session Menu */}
      <div className="p-4 border-t border-neutral-100 dark:border-white/10">
        {currentUser ? (
          <div className="p-2.5 rounded-2xl bg-[#F9F9FB] dark:bg-[#181820] border border-black/[0.06] dark:border-white/10 flex items-center justify-between gap-3 shadow-2xs">
            <button
              onClick={() => setIsProfileModalOpen(true)}
              className="flex items-center gap-2.5 flex-1 text-left overflow-hidden group cursor-pointer"
              title="Ver mi perfil"
            >
              <img
                src={currentUser.avatarUrl}
                alt={currentUser.name}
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
              onClick={logout}
              className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 hover:text-black dark:hover:text-white hover:bg-white dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              title="Cerrar sesión"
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
    </aside>
  );
}
