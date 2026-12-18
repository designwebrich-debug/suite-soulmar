'use client';

import React, { useEffect } from 'react';
import { captureException } from '@/lib/sentry';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    captureException(error, { scope: 'global-error-boundary' });
  }, [error]);

  return (
    <html lang="es">
      <body className="min-h-screen bg-[#F2F2F7] text-[#131314] flex items-center justify-center p-6 font-sans">
        <div className="bg-white border border-black/10 rounded-3xl max-w-md w-full p-8 text-center space-y-4 shadow-xl">
          <h1 className="text-lg font-bold">Suite Soulmar · Recuperación</h1>
          <p className="text-xs text-neutral-600">
            Se detectó un error crítico de interfaz. Pulsa el botón para reiniciar de forma segura.
          </p>
          <button
            type="button"
            onClick={reset}
            className="px-5 py-2.5 rounded-full bg-[#131314] text-white text-xs font-semibold cursor-pointer"
          >
            Recargar aplicación
          </button>
        </div>
      </body>
    </html>
  );
}
