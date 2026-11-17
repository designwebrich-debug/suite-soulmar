'use client';

import React from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { Sidebar } from '@/components/Sidebar';
import { MobileNav } from '@/components/MobileNav';
import { BoardView } from '@/components/BoardView';
import { CalendarView } from '@/components/CalendarView';
import { FichasListView } from '@/components/FichasListView';
import { FichaDetailView } from '@/components/FichaDetailView';
import { BibliotecaView } from '@/components/BibliotecaView';
import { PublicacionesView } from '@/components/PublicacionesView';
import { QuickCaptureModal } from '@/components/QuickCaptureModal';
import { InterventionModal } from '@/components/InterventionModal';
import { ProfileModal } from '@/components/ProfileModal';
import { Lock, ShieldCheck, Check, Sparkles, UserCheck } from 'lucide-react';

export default function SuiteSoulmarApp() {
  const {
    currentUser,
    profiles,
    loginAs,
    activeTab,
    selectedFichaId,
    toastMessage,
  } = useSoulmar();

  // If unauthenticated (e.g. user clicked logout), display the authorized login portal
  if (!currentUser) {
    return (
      <main className="min-h-screen bg-[#F9F9FB] flex flex-col items-center justify-center p-4">
        <div className="bg-white rounded-3xl max-w-md w-full p-8 shadow-xl text-center space-y-6 border border-black/5 animate-in fade-in zoom-in-95 duration-200">
          <div className="w-16 h-16 rounded-2xl bg-black mx-auto flex items-center justify-center p-3 shadow-md">
            <img
              src="/assets/logo-blanco.png"
              alt="Soulmar"
              className="w-full h-full object-contain"
            />
          </div>

          <div>
            <span className="text-[11px] font-bold uppercase tracking-widest text-neutral-400">
              Acceso Privado Exclusivo
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-black mt-1">
              Suite Soulmar
            </h1>
            <p className="text-xs text-neutral-500 mt-1 max-w-xs mx-auto">
              Centro operativo confidencial. Selecciona una de las dos cuentas autorizadas para ingresar:
            </p>
          </div>

          <div className="space-y-3 pt-2">
            {profiles.map((p) => (
              <button
                key={p.id}
                onClick={() => loginAs(p.id)}
                className="w-full p-4 rounded-2xl border border-neutral-200 bg-neutral-50 hover:bg-white hover:border-black transition-all cursor-pointer flex items-center justify-between group shadow-2xs active:scale-98"
              >
                <div className="flex items-center gap-3 text-left">
                  <img
                    src={p.avatarUrl}
                    alt={p.name}
                    className="w-10 h-10 rounded-full object-cover border border-black/10"
                  />
                  <div>
                    <div className="text-sm font-bold text-black group-hover:underline">
                      {p.name}
                    </div>
                    <div className="text-xs text-neutral-500">{p.roleTitle}</div>
                  </div>
                </div>

                <div className="w-8 h-8 rounded-full bg-white border border-neutral-200 group-hover:border-black flex items-center justify-center text-neutral-400 group-hover:text-black transition-colors">
                  <UserCheck className="w-4 h-4" />
                </div>
              </button>
            ))}
          </div>

          <div className="pt-4 border-t border-neutral-100 flex items-center justify-center gap-1.5 text-[11px] text-neutral-400">
            <Lock className="w-3.5 h-3.5" />
            <span>Sin registro público · Sesión protegida Soulmar</span>
          </div>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#F9F9FB] dark:bg-[#0c0c0e] flex flex-col md:flex-row text-black dark:text-white transition-colors">
      {/* Desktop Sticky Sidebar */}
      <div className="hidden md:block">
        <Sidebar />
      </div>

      {/* Mobile Top Navigation */}
      <MobileNav />

      {/* Main Operational Canvas */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full pb-24 md:pb-8">
        {selectedFichaId ? (
          <FichaDetailView fichaId={selectedFichaId} />
        ) : (
          <>
            {activeTab === 'tablero' && <BoardView />}
            {activeTab === 'calendario' && <CalendarView />}
            {activeTab === 'fichas' && <FichasListView />}
            {activeTab === 'biblioteca' && <BibliotecaView />}
            {activeTab === 'publicaciones' && <PublicacionesView />}
          </>
        )}
      </main>

      {/* Global Modals */}
      <QuickCaptureModal />
      <InterventionModal />
      <ProfileModal />

      {/* Subtle Toast Feedback */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-black text-white px-4 py-2.5 rounded-full text-xs font-semibold shadow-xl animate-in fade-in slide-in-from-bottom-2 duration-150 flex items-center gap-2">
          <Check className="w-3.5 h-3.5 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
