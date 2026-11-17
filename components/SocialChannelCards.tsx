'use client';

import React, { useMemo } from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { ArrowUpRight, ChevronRight } from 'lucide-react';

// Official SVG vector logos
function InstagramIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
    </svg>
  );
}

function TikTokIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 3 15.68 6.34 6.34 0 0 0 9.35 22a6.33 6.33 0 0 0 6.32-6.32V8.71a8.42 8.42 0 0 0 4.92 1.57v-3.42a4.86 4.86 0 0 1-1-.17z"/>
    </svg>
  );
}

function YouTubeIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
    </svg>
  );
}

function FacebookIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
    </svg>
  );
}

function LinkedInIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/>
    </svg>
  );
}

// Channel Definitions with User-specified Color Specifications
const SOCIAL_CHANNELS = [
  {
    id: 'instagram',
    name: 'Instagram',
    badgeClass: 'bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888] text-white',
    Icon: InstagramIcon,
    accentColor: '#dc2743',
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    badgeClass: 'bg-[#155DFC] text-white', // Azul eléctrico - icono blanco
    Icon: TikTokIcon,
    accentColor: '#155DFC',
  },
  {
    id: 'youtube',
    name: 'YouTube',
    badgeClass: 'bg-[#C1FF38] text-black', // Color Lima - icono negro
    Icon: YouTubeIcon,
    accentColor: '#C1FF38',
  },
  {
    id: 'facebook',
    name: 'Facebook',
    badgeClass: 'bg-[#A78BF7] text-white', // Color Lavanda - icono blanco
    Icon: FacebookIcon,
    accentColor: '#A78BF7',
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    badgeClass: 'bg-[#FFC876] text-black', // Color Ámbar - icono negro
    Icon: LinkedInIcon,
    accentColor: '#FFC876',
  },
] as const;

export function SocialChannelCards() {
  const { fichas, setFilterChannel, setActiveTab } = useSoulmar();

  // Active operational month (November 2026 for Suite Soulmar)
  const currentMonthKey = '2026-11';
  const monthLabel = 'Noviembre 2026';

  // Compute publication counts for each channel
  const channelStats = useMemo(() => {
    const stats: Record<string, { monthCount: number; totalCount: number }> = {};

    SOCIAL_CHANNELS.forEach((ch) => {
      stats[ch.id] = { monthCount: 0, totalCount: 0 };
    });

    fichas.forEach((f) => {
      Object.entries(f.channels).forEach(([channelKey, dist]) => {
        const normalizedKey = channelKey.toLowerCase();
        if (stats[normalizedKey] && dist.status === 'publicada') {
          stats[normalizedKey].totalCount += 1;
          if (dist.publishedDate && dist.publishedDate.startsWith(currentMonthKey)) {
            stats[normalizedKey].monthCount += 1;
          }
        }
      });
    });

    return stats;
  }, [fichas, currentMonthKey]);

  const handleCardClick = (channelId: string) => {
    setFilterChannel(channelId);
    setActiveTab('publicaciones');
  };

  return (
    <section className="space-y-3" aria-label="Rendimiento mensual por red social">
      <div className="flex items-center justify-between px-1">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
            Distribución Mensual por Red Social
          </h3>
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
            Piezas publicadas en {monthLabel}. Pulsa en cualquier tarjeta para ver el historial completo.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {SOCIAL_CHANNELS.map((channel) => {
          const { monthCount, totalCount } = channelStats[channel.id] || { monthCount: 0, totalCount: 0 };
          const Icon = channel.Icon;

          return (
            <button
              key={channel.id}
              onClick={() => handleCardClick(channel.id)}
              className="card-perla bg-white dark:bg-[#16161B] dark:border-white/10 p-5 rounded-2xl flex flex-col justify-between hover:scale-[1.02] active:scale-[0.99] transition-all cursor-pointer group shadow-2xs hover:shadow-md relative overflow-hidden border border-black/[0.06] text-left select-none"
              title={`Ver todas las publicaciones de ${channel.name}`}
            >
              {/* Top Header: Badge + Action Icon */}
              <div className="flex items-center justify-between w-full">
                <div
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center shadow-xs transition-transform group-hover:scale-105 duration-200 ${channel.badgeClass}`}
                >
                  <Icon className="w-5 h-5" />
                </div>

                <div className="w-7 h-7 rounded-full bg-black/[0.04] dark:bg-white/[0.06] flex items-center justify-center text-neutral-400 dark:text-neutral-400 group-hover:text-black dark:group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </div>
              </div>

              {/* Metric Value */}
              <div className="mt-4">
                <div className="text-3xl font-extrabold tracking-tight text-black dark:text-white font-heading flex items-baseline gap-1.5 leading-none">
                  <span>{monthCount}</span>
                  <span className="text-[11px] font-semibold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider font-sans">
                    {monthCount === 1 ? 'pieza' : 'piezas'}
                  </span>
                </div>
                <div className="text-[11px] font-medium text-neutral-400 dark:text-neutral-500 mt-1">
                  {monthCount > 0 ? `Este mes (${totalCount} en total)` : `0 este mes · ${totalCount} histórico`}
                </div>
              </div>

              {/* Bottom Footer: Channel Name & CTA */}
              <div className="flex items-center justify-between pt-3 mt-4 border-t border-black/[0.04] dark:border-white/[0.06] w-full">
                <span className="text-xs font-bold text-black dark:text-white group-hover:underline">
                  {channel.name}
                </span>
                <span className="text-[11px] font-medium text-neutral-400 dark:text-neutral-500 group-hover:text-black dark:group-hover:text-white flex items-center gap-0.5 transition-colors">
                  <span>Ver</span>
                  <ChevronRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
