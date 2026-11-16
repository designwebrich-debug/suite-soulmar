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
} from 'lucide-react';

export function MobileNav() {
  const {
    activeTab,
    setActiveTab,
    closeFicha,
    setIsQuickCaptureOpen,
    currentUser,
    setIsProfileModalOpen,
  } = useSoulmar();

  return (
    <>
      {/* Mobile Top Bar */}
      <header className="md:hidden sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-neutral-100 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-black flex items-center justify-center p-1">
            <img src="/assets/logo-blanco.png" alt="Soulmar" className="w-full h-full object-contain" />
          </div>
          <span className="font-semibold text-sm tracking-tight text-black">Suite Soulmar</span>
        </div>

        <div className="flex items-center gap-2">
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
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-neutral-100 px-3 py-2 flex items-center justify-around shadow-lg">
        <button
          onClick={() => {
            closeFicha();
            setActiveTab('tablero');
          }}
          className={`flex flex-col items-center gap-1 text-[10px] font-semibold cursor-pointer ${
            activeTab === 'tablero' ? 'text-black' : 'text-neutral-400'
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
            activeTab === 'calendario' ? 'text-black' : 'text-neutral-400'
          }`}
        >
          <Calendar className="w-5 h-5" />
          <span>Agenda</span>
        </button>

        {/* Center Floating Plus Button */}
        <button
          onClick={() => setIsQuickCaptureOpen(true)}
          className="w-11 h-11 -mt-5 rounded-full bg-black text-white flex items-center justify-center shadow-md active:scale-95 transition-transform cursor-pointer"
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
            activeTab === 'fichas' ? 'text-black' : 'text-neutral-400'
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
            activeTab === 'publicaciones' ? 'text-black' : 'text-neutral-400'
          }`}
        >
          <Send className="w-5 h-5" />
          <span>Reporte</span>
        </button>
      </nav>
    </>
  );
}
