'use client';

import React from 'react';
import { useSoulmar } from '@/context/soulmar-context';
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
  Sun,
  Moon,
} from 'lucide-react';

export function MobileNav() {
  const {
    activeTab,
    setActiveTab,
    closeFicha,
    setIsQuickCaptureOpen,
    currentUser,
    setIsProfileModalOpen,
    theme,
    toggleTheme,
  } = useSoulmar();

  return (
    <>
      {/* Mobile Top Bar */}
      <header className="md:hidden sticky top-0 z-40 bg-white/95 dark:bg-[#121217]/95 backdrop-blur-md border-b border-black/[0.08] dark:border-white/10 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2 select-none">
          {/* Logo Modo Claro */}
          <img
            src="/assets/logo-negro-crop.png"
            alt="Soulmar"
            className="h-6 w-auto object-contain dark:hidden"
          />
          {/* Logo Modo Oscuro */}
          <img
            src="/assets/logo-blanco-crop.png"
            alt="Soulmar"
            className="h-6 w-auto object-contain hidden dark:block"
          />
        </div>

        <div className="flex items-center gap-2">
          {/* Quick Analytics button on mobile */}
          <button
            type="button"
            onClick={() => {
              closeFicha();
              setActiveTab('analytics');
            }}
            className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              activeTab === 'analytics'
                ? 'bg-[#8DA9C4]/20 text-[#233B54] dark:text-[#BFD3E6] border border-[#8DA9C4]/40'
                : 'bg-neutral-100 dark:bg-white/10 text-neutral-600 dark:text-neutral-200'
            }`}
            title="Analytics"
            aria-label="Abrir Analytics"
          >
            <BarChart3 className="w-4 h-4" />
          </button>

          {/* Quick Finanzas button on mobile */}
          <button
            type="button"
            onClick={() => {
              closeFicha();
              setActiveTab('finanzas');
            }}
            className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              activeTab === 'finanzas'
                ? 'bg-[#0D0E12] text-white dark:bg-[#FFFFFF] dark:text-[#0D0E12] border border-black/10 dark:border-white/20'
                : 'bg-neutral-100 dark:bg-white/10 text-neutral-600 dark:text-neutral-200'
            }`}
            title="Finanzas"
            aria-label="Abrir Finanzas"
          >
            <Wallet className="w-4 h-4" />
          </button>

          {/* Pill button for Theme in mobile */}
          <button
            onClick={toggleTheme}
            className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-white/10 flex items-center justify-center text-neutral-600 dark:text-neutral-200 cursor-pointer"
            title={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          >
            {theme === 'dark' ? (
              <Moon className="w-4 h-4 text-indigo-300 fill-indigo-300" />
            ) : (
              <Sun className="w-4 h-4 text-amber-500 fill-amber-500" />
            )}
          </button>

          <button
            onClick={() => setIsQuickCaptureOpen(true)}
            className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Idea</span>
          </button>

          <button
            onClick={() => setIsProfileModalOpen(true)}
            className="w-8 h-8 rounded-full overflow-hidden border border-black/10 cursor-pointer"
          >
            {currentUser ? (
              <img src={currentUser.avatarUrl} alt={currentUser.name} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full bg-neutral-100 flex items-center justify-center">
                <User className="w-4 h-4 text-black" />
              </div>
            )}
          </button>
        </div>
      </header>

      {/* Mobile Bottom Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white dark:bg-[#121217] border-t border-black/[0.08] dark:border-white/10 px-3 py-2 flex items-center justify-around shadow-lg transition-colors">
        <button
          onClick={() => {
            closeFicha();
            setActiveTab('tablero');
          }}
          className={`flex flex-col items-center gap-1 text-[10px] font-semibold cursor-pointer ${
            activeTab === 'tablero' ? 'text-black dark:text-white' : 'text-neutral-400 dark:text-neutral-500'
          }`}
        >
          <LayoutDashboard className="w-5 h-5" />
          <span>Tablero</span>
        </button>

        <button
          onClick={() => {
            closeFicha();
            setActiveTab('calendario');
          }}
          className={`flex flex-col items-center gap-1 text-[10px] font-semibold cursor-pointer ${
            activeTab === 'calendario' ? 'text-black dark:text-white' : 'text-neutral-400 dark:text-neutral-500'
          }`}
        >
          <Calendar className="w-5 h-5" />
          <span>Agenda</span>
        </button>

        {/* Center Floating Plus Button */}
        <button
          onClick={() => setIsQuickCaptureOpen(true)}
          className="w-11 h-11 -mt-5 rounded-full bg-black dark:bg-white text-white dark:text-black flex items-center justify-center shadow-md active:scale-95 transition-transform cursor-pointer border border-white/10"
          title="Nueva idea"
        >
          <Plus className="w-5 h-5" />
        </button>

        <button
          onClick={() => {
            closeFicha();
            setActiveTab('fichas');
          }}
          className={`flex flex-col items-center gap-1 text-[10px] font-semibold cursor-pointer ${
            activeTab === 'fichas' ? 'text-black dark:text-white' : 'text-neutral-400 dark:text-neutral-500'
          }`}
        >
          <Layers className="w-5 h-5" />
          <span>Fichas</span>
        </button>

        <button
          onClick={() => {
            closeFicha();
            setActiveTab('publicaciones');
          }}
          className={`flex flex-col items-center gap-1 text-[10px] font-semibold cursor-pointer ${
            activeTab === 'publicaciones' ? 'text-black dark:text-white' : 'text-neutral-400 dark:text-neutral-500'
          }`}
        >
          <Send className="w-5 h-5" />
          <span>Reporte</span>
        </button>
      </nav>
    </>
  );
}
