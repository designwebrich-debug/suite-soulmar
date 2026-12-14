'use client';

import React, { useState } from 'react';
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
import { SyncConflictModal } from '@/components/SyncConflictModal';
import { SoulmarImage } from '@/components/SoulmarImage';
import { Lock, ShieldCheck, Check, Eye, EyeOff, AlertCircle, Loader2, ArrowRight } from 'lucide-react';

const AUTHORIZED_ACCOUNTS_HINTS = [
  {
    id: 'rich-moshe',
    label: 'Rich Moshe',
    email: 'Soulmar.org@gmail.com',
    role: 'Administrador',
  },
  {
    id: 'mariana-caicedo',
    label: 'Dra. Mariana Caicedo',
    email: 'mariana@soulmar.org',
    role: 'Doctora',
  },
] as const;

function SuiteSoulmarMain() {
  const {
    currentUser,
    isAuthChecking,
    login,
    activeTab,
    selectedFichaId,
    toastMessage,
    isCreateEventOpen,
    closeCreateEventModal,
    createEventDefaultDate,
  } = useSoulmar();

  const [email, setEmail] = useState<string>('Soulmar.org@gmail.com');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setLoginError(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !password) {
      setLoginError('Ingresa tu correo autorizado y contraseña.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await login(trimmedEmail, password);
      if (!result.ok) {
        setLoginError(result.error || 'Credenciales inválidas.');
      } else {
        setPassword('');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isAuthChecking) {
    return (
      <main className="min-h-screen bg-[#F9F9FB] dark:bg-[#0c0c0e] flex flex-col items-center justify-center p-4">
        <div className="flex flex-col items-center gap-4">
          <SoulmarImage
            src="/assets/logo-negro-crop.png"
            alt="Soulmar"
            width={148}
            height={34}
            priority
            className="h-8 w-auto object-contain dark:hidden opacity-90"
          />
          <SoulmarImage
            src="/assets/logo-blanco-crop.png"
            alt="Soulmar"
            width={148}
            height={34}
            priority
            className="h-8 w-auto object-contain hidden dark:block opacity-90"
          />
          <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Verificando sesión segura...</span>
          </div>
        </div>
      </main>
    );
  }

  // If unauthenticated, display the real email + password authorized login portal
  if (!currentUser) {
    return (
      <main className="min-h-screen bg-[#F9F9FB] dark:bg-[#0c0c0e] flex flex-col items-center justify-center p-4">
        <div className="bg-white/95 dark:bg-[#16161B]/95 backdrop-blur-xl rounded-3xl max-w-md w-full p-8 shadow-xl space-y-6 border border-black/5 dark:border-white/10 animate-in fade-in zoom-in-95 duration-200">
          {/* Logo Oficial de Soulmar (Claro / Oscuro) */}
          <div className="flex flex-col items-center justify-center pt-1 select-none text-center">
            <SoulmarImage
              src="/assets/logo-negro-crop.png"
              alt="Soulmar"
              width={168}
              height={40}
              priority
              className="h-9 sm:h-10 w-auto object-contain dark:hidden mx-auto"
            />
            <SoulmarImage
              src="/assets/logo-blanco-crop.png"
              alt="Soulmar"
              width={168}
              height={40}
              priority
              className="h-9 sm:h-10 w-auto object-contain hidden dark:block mx-auto"
            />
            <div className="inline-flex items-center gap-1.5 mt-3 px-3 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.08] border border-black/[0.06] dark:border-white/10">
              <ShieldCheck className="w-3.5 h-3.5 text-[#8DA9C4]" />
              <span className="text-xs font-semibold uppercase tracking-wider text-neutral-600 dark:text-neutral-300 font-title">
                Acceso Privado · Ley 1581
              </span>
            </div>
          </div>

          <div className="text-center">
            <h1 className="text-xl font-bold tracking-tight text-[#131314] dark:text-white">
              Suite Operativa Soulmar
            </h1>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
              Inicia sesión con una de las dos cuentas clínicas autorizadas.
            </p>
          </div>

          {/* Selector rápido que solo rellena el correo (siempre requiere contraseña real) */}
          <div className="grid grid-cols-2 gap-2">
            {AUTHORIZED_ACCOUNTS_HINTS.map((acc) => {
              const selected = email.trim().toLowerCase() === acc.email.toLowerCase();
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setLoginError(null);
                  }}
                  className={`px-3 py-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                    selected
                      ? 'border-[#131314] dark:border-white bg-[#131314]/[0.04] dark:bg-white/[0.1]'
                      : 'border-neutral-200 dark:border-white/10 bg-neutral-50/70 dark:bg-white/[0.03] hover:border-neutral-400 dark:hover:border-white/25'
                  }`}
                >
                  <div className="text-xs font-semibold text-[#131314] dark:text-white truncate">
                    {acc.label}
                  </div>
                  <div className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                    {acc.role}
                  </div>
                </button>
              );
            })}
          </div>

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="soulmar-login-email"
                className="block text-xs font-semibold text-neutral-600 dark:text-neutral-300 mb-1.5"
              >
                Correo autorizado
              </label>
              <input
                id="soulmar-login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (loginError) setLoginError(null);
                }}
                placeholder="usuario@soulmar.org"
                className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-white/[0.05] border border-neutral-200 dark:border-white/15 text-sm text-[#131314] dark:text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#8DA9C4]"
              />
            </div>

            <div>
              <label
                htmlFor="soulmar-login-password"
                className="block text-xs font-semibold text-neutral-600 dark:text-neutral-300 mb-1.5"
              >
                Contraseña
              </label>
              <div className="relative">
                <input
                  id="soulmar-login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (loginError) setLoginError(null);
                  }}
                  placeholder="Ingresa tu contraseña"
                  className="w-full pl-4 pr-11 py-2.5 rounded-2xl bg-neutral-50 dark:bg-white/[0.05] border border-neutral-200 dark:border-white/15 text-sm text-[#131314] dark:text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#8DA9C4]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 hover:text-[#131314] dark:hover:text-white cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {loginError && (
              <div
                role="alert"
                className="p-3 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200/80 dark:border-red-800/60 flex items-start gap-2 text-xs text-red-700 dark:text-red-300"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{loginError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 px-5 rounded-full bg-[#131314] dark:bg-white text-white dark:text-[#131314] text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-50 transition-all cursor-pointer shadow-sm"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Verificando...</span>
                </>
              ) : (
                <>
                  <span>Ingresar a Suite Soulmar</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="pt-4 border-t border-neutral-100 dark:border-white/10 flex items-center justify-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400 text-center">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>Sin registro público · Sesión cifrada httpOnly</span>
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
      <SyncConflictModal />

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
