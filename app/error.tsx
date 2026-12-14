'use client';

import React, { useEffect } from 'react';
import { captureException } from '@/lib/sentry';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export default function AppErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    captureException(error, { scope: 'app-error-boundary' });
  }, [error]);

  return (
    <main className="min-h-screen bg-[#F9F9FB] dark:bg-[#0c0c0e] flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#16161B] border border-black/10 dark:border-white/10 rounded-3xl max-w-md w-full p-8 text-center space-y-5 shadow-xl">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-[#FFC876]/25 flex items-center justify-center text-[#131314] dark:text-[#FFC876]">
          <AlertTriangle className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-lg font-bold text-[#131314] dark:text-white">
            Ocurrió un inconveniente inesperado
          </h1>
          <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
            Tus datos en la nube permanecen protegidos. Puedes recargar esta vista para continuar trabajando.
          </p>
        </div>
        <button
          type="button"
          onClick={reset}
          className="btn-primary text-xs py-2.5 px-5 cursor-pointer mx-auto"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Reintentar vista</span>
        </button>
      </div>
    </main>
  );
}
