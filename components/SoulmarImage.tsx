'use client';

import React from 'react';
import Image, { type ImageProps } from 'next/image';

interface SoulmarImageProps extends Omit<ImageProps, 'src' | 'alt'> {
  src: string;
  alt: string;
}

/**
 * Envoltorio sobre `next/image` con soporte para:
 * - Optimización automática WebP/AVIF en activos locales (`/assets/...`).
 * - Carga autenticada con cookie httpOnly en `/api/media/...` y previsualizaciones `data:`/`blob:`.
 */
export function SoulmarImage({ src, alt, unoptimized, ...rest }: SoulmarImageProps) {
  const requiresBrowserAuthOrInline =
    !src ||
    src.startsWith('/api/media/') ||
    src.startsWith('data:') ||
    src.startsWith('blob:') ||
    src.startsWith('http://') ||
    src.startsWith('https://');

  return (
    <Image
      src={src}
      alt={alt}
      unoptimized={unoptimized ?? requiresBrowserAuthOrInline}
      {...rest}
    />
  );
}
