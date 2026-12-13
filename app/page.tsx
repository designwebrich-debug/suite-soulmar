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
import { AnalyticsView } from '@/components/AnalyticsView';
import { FinanzasView } from '@/components/FinanzasView';
import { ScheduleDeliveryModal } from '@/components/ScheduleDeliveryModal';
import { InterventionModal } from '@/components/InterventionModal';
import { ProfileModal } from '@/components/ProfileModal';
import { ConfirmModal } from '@/components/ConfirmModal';
import { Lock, ShieldCheck, Check, Sparkles, UserCheck } from 'lucide-react';

function SuiteSoulmarMain() {
  const {
    currentUser,
    profiles,
    loginAs,
    activeTab,
    selectedFichaId,
    toastMessage,
    isCreateEventOpen,
    closeCreateEventModal,
    createEventDefaultDate,
  } = useSoulmar();

  // If unauthenticated (e.g. user clicked logout), display the authorized login portal
  if (!currentUser) {
    return (
      <main className="min-h-screen bg-[#F9F9FB] dark:bg-[#0c0c0e] flex flex-col items-center justify-center p-4">
        <div className="bg-white dark:bg-[#16161B] rounded-3xl max-w-md w-full p-8 shadow-xl text-center space-y-6 border border-black/5 dark:border-white/10 animate-in fade-in zoom-in-95 duration-200">
          {/* Logo Oficial de Soulmar (Claro / Oscuro) */}
          <div className="flex flex-col items-center justify-center pt-2 select-none">
            <img
              src="/assets/logo-negro-crop.png"
              alt="Soulmar"
              className="h-9 sm:h-10 w-auto object-contain dark:hidden mx-auto"
            />
            <img
              src="/assets/logo-blanco-crop.png"
              alt="Soulmar"
              className="h-9 sm:h-10 w-auto object-contain hidden dark:block mx-auto"
            />
            <div className="inline-flex items-center gap-1.5 mt-3 px-3 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.08] border border-black/[0.06] dark:border-white/10">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-600 dark:text-neutral-300 font-title">
                Suite Operativa Privada
              </span>
            </div>
          </div>

          <div>
            <span className="text-[11px] font-bold uppercase tracking-widest text-neutral-400 dark:text-neutral-500">
              Acceso Exclusivo
            </span>
            <h1 className="text-xl font-bold tracking-tight text-black dark:text-white mt-1">
              Centro de Producción y Estrategia
            </h1>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 max-w-xs mx-auto">
              Selecciona una de las dos cuentas autorizadas para ingresar al centro operativo:
            </p>
          </div>

          <div className="space-y-3 pt-2">
            {profiles.map((p) => (
              <button
                key={p.id}
                onClick={() => loginAs(p.id)}
                className="w-full p-4 rounded-2xl border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-white/[0.04] hover:bg-white dark:hover:bg-white/[0.08] hover:border-black dark:hover:border-white/20 transition-all cursor-pointer flex items-center justify-between group shadow-2xs active:scale-98"
              >
                <div className="flex items-center gap-3 text-left">
                  <img
                    src={p.avatarUrl}
                    alt={p.name}
                    className="w-10 h-10 rounded-full object-cover border border-black/10 dark:border-white/10"
                  />
                  <div>
                    <div className="text-sm font-bold text-black dark:text-white group-hover:underline">
                      {p.name}
                    </div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400">{p.roleTitle}</div>
                  </div>
                </div>

                <div className="w-8 h-8 rounded-full bg-white dark:bg-white/10 border border-neutral-200 dark:border-white/10 group-hover:border-black dark:group-hover:border-white/30 flex items-center justify-center text-neutral-400 dark:text-neutral-300 group-hover:text-black dark:group-hover:text-white transition-colors">
                  <UserCheck className="w-4 h-4" />
                </div>
              </button>
            ))}
          </div>

          <div className="pt-4 border-t border-neutral-100 dark:border-white/10 flex items-center justify-center gap-1.5 text-[11px] text-neutral-400 dark:text-neutral-500">
            <Lock className="w-3.5 h-3.5" />
            <span>Sin registro público · Sesión protegida Soulmar</span>
          </div>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#F9F9FB] dark:bg-[#0c0c0e] flex flex-col md:flex-row text-black dark:text-white">
      {/* Desktop Sticky Sidebar */}
      <div className="hidden md:block">
        <Sidebar />
      </div>

      {/* Mobile Top Navigation */}
      <MobileNav />

      {/* Main Operational Canvas */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full pb-24 md:pb-8">
        {selectedFichaId ? (
          <FichaDetailView fichaId={selectedFichaId} />
        ) : (
          <>
            {activeTab === 'tablero' && <BoardView />}
            {activeTab === 'calendario' && <CalendarView />}
            {activeTab === 'fichas' && <FichasListView />}
            {activeTab === 'biblioteca' && <BibliotecaView />}
            {activeTab === 'publicaciones' && <PublicacionesView />}
            {activeTab === 'analytics' && <AnalyticsView />}
            {activeTab === 'finanzas' && <FinanzasView />}
          </>
        )}
      </main>

      {/* Global Unified Create Event Modal */}
      <ScheduleDeliveryModal
        isOpen={isCreateEventOpen}
        onClose={closeCreateEventModal}
        defaultDate={createEventDefaultDate}
      />
      <InterventionModal />
      <ProfileModal />
      <ConfirmModal />

      {/* Apple Dynamic Island Style Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-6 z-[90] bg-neutral-950/95 dark:bg-white/95 backdrop-blur-2xl text-white dark:text-neutral-950 pl-3 pr-4 py-2.5 rounded-full text-xs font-semibold border border-white/15 dark:border-black/10 shadow-[0_14px_40px_rgba(0,0,0,0.28)] dark:shadow-[0_14px_40px_rgba(0,0,0,0.6)] animate-in fade-in slide-in-from-bottom-3 zoom-in-95 duration-200 flex items-center gap-2.5"
        >
          <span className="w-5 h-5 rounded-full bg-emerald-500/20 dark:bg-emerald-500/15 flex items-center justify-center shrink-0">
            <Check className="w-3 h-3 text-emerald-400 dark:text-emerald-600 stroke-[3]" />
          </span>
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

export default function SuiteSoulmarApp() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-[#F9F9FB] dark:bg-[#0c0c0e] flex items-center justify-center">
          <div className="w-8 h-8 rounded-full border-2 border-neutral-300 border-t-neutral-900 dark:border-neutral-700 dark:border-t-white animate-spin" />
        </div>
      }
    >
      <SuiteSoulmarMain />
    </React.Suspense>
  );
}
