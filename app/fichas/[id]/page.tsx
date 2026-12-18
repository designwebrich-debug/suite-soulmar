'use client';

import React, { Suspense, use } from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { Sidebar } from '@/components/Sidebar';
import { MobileNav } from '@/components/MobileNav';
import { FichaDetailView } from '@/components/FichaDetailView';
import { ScheduleDeliveryModal } from '@/components/ScheduleDeliveryModal';
import { InterventionModal } from '@/components/InterventionModal';
import { ProfileModal } from '@/components/ProfileModal';
import { Check } from 'lucide-react';

interface Props {
  params: Promise<{ id: string }>;
}

function FichaDirectInner({ params }: Props) {
  const { id } = use(params);
  const {
    toastMessage,
    isCreateEventOpen,
    closeCreateEventModal,
    createEventDefaultDate,
  } = useSoulmar();

  return (
    <div className="min-h-screen bg-[#F2F2F7] dark:bg-[#0c0c0e] flex flex-col md:flex-row text-black dark:text-white">
      <div className="hidden md:block">
        <Sidebar />
      </div>
      <MobileNav />
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full pb-24 md:pb-8">
        <FichaDetailView fichaId={id} />
      </main>
      <ScheduleDeliveryModal
        isOpen={isCreateEventOpen}
        onClose={closeCreateEventModal}
        defaultDate={createEventDefaultDate}
      />
      <InterventionModal />
      <ProfileModal />
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-black text-white px-4 py-2.5 rounded-full text-xs font-semibold shadow-xl flex items-center gap-2">
          <Check className="w-3.5 h-3.5 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

export default function FichaDirectRoute({ params }: Props) {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-neutral-400">Cargando ficha...</div>}>
      <FichaDirectInner params={params} />
    </Suspense>
  );
}
