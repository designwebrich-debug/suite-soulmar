'use client';

import React from 'react';
import { EditorialFicha } from '@/types/soulmar';
import { STAGES } from '@/lib/constants';

interface Props {
  ficha: EditorialFicha;
  showChannelDetails?: boolean;
}

export function FichaProgressMilestone({ ficha, showChannelDetails = true }: Props) {
  const stageConfig = STAGES[ficha.stage] || STAGES.planificacion;
  const percent = stageConfig.progressPercent;

  // Calculate active channels and published channels
  const activeChannels = Object.values(ficha.channels).filter((c) => c.status !== 'cancelada');
  const publishedChannels = activeChannels.filter((c) => c.status === 'publicada');
  const isPartiallyPublished = publishedChannels.length > 0 && publishedChannels.length < activeChannels.length;

  return (
    <div className="w-full space-y-2">
      {/* Header with Stage Name, Numerical %, and Partial Badge */}
      <div className="flex items-center justify-between text-xs font-medium">
        <div className="flex items-center gap-2">
          <span
            className="w-2.5 h-2.5 rounded-full"
            style={{ backgroundColor: stageConfig.color }}
          />
          <span className="font-semibold text-black">{stageConfig.name}</span>
          <span className="text-neutral-500 font-mono">({percent}%)</span>
        </div>

        {showChannelDetails && activeChannels.length > 0 && (
          <div className="text-neutral-600 dark:text-neutral-400 flex items-center gap-1.5 text-[11px] shrink-0">
            {isPartiallyPublished ? (
              <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-semibold whitespace-nowrap">
                {publishedChannels.length} de {activeChannels.length} canales publicados
              </span>
            ) : publishedChannels.length === activeChannels.length ? (
              <span className="px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-900 font-semibold whitespace-nowrap">
                Canales duplicados ({publishedChannels.length}/{activeChannels.length})
              </span>
            ) : (
              <span className="whitespace-nowrap">{publishedChannels.length} de {activeChannels.length} publicados</span>
            )}
          </div>
        )}
      </div>

      {/* Subtle Progress Bar */}
      <div
        className="w-full h-1.5 bg-neutral-200/80 rounded-full overflow-hidden"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full rounded-full transition-all duration-500 ease-out"
          style={{
            width: `${percent}%`,
            backgroundColor: stageConfig.color,
          }}
        />
      </div>
    </div>
  );
}
