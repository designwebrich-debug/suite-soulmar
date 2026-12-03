'use client';

import React, { useState, useRef, useEffect } from 'react';
import { FichaComment, UserProfile } from '@/types/soulmar';
import {
  Plus,
  Send,
  MessageSquare,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  ArrowUpRight,
} from 'lucide-react';

export const MAX_FLOATING_COVER_COMMENTS = 5;

function getShortAuthorName(fullName: string): string {
  const trimmed = fullName.trim();
  if (!trimmed) return 'Usuario';
  const parts = trimmed.split(/\s+/);
  // Keep titles like "Dra. Mariana"
  if (parts.length >= 2 && /^(dra?\.|sr\.|sra\.|lic\.|ing\.)$/i.test(parts[0])) {
    return `${parts[0]} ${parts[1]}`;
  }
  return parts[0];
}

function formatCommentTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('es-CO', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

interface CoverBorderCommentButtonProps {
  totalCommentsCount: number;
  currentUser: UserProfile | null;
  onAddFloatingComment: (text: string) => void;
}

/**
 * Circular (+) trigger perched on the border of the cover photo box.
 * Clicking deploys a sleek rounded glassmorphic text box to pin a floating pill comment.
 */
export function CoverBorderCommentButton({
  totalCommentsCount,
  currentUser,
  onAddFloatingComment,
}: CoverBorderCommentButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-focus input when opened
  useEffect(() => {
    if (isOpen) {
      const id = requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
      return () => cancelAnimationFrame(id);
    }
  }, [isOpen]);

  // Close on click outside or Escape
  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const cleaned = draft.trim();
    if (!cleaned) return;
    onAddFloatingComment(cleaned);
    setDraft('');
    setIsOpen(false);
  };

  const visibleSlots = Math.min(totalCommentsCount, MAX_FLOATING_COVER_COMMENTS);
  const isAtVisualCap = totalCommentsCount >= MAX_FLOATING_COVER_COMMENTS;

  return (
    <div
      ref={containerRef}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className="pointer-events-none absolute inset-0 z-30"
    >
      {/* Circular (+) Button perched cleanly on the top-right border of the cover box */}
      <button
        type="button"
        aria-label={isOpen ? 'Cerrar caja de comentario flotante' : 'Fijar comentario flotante en portada'}
        aria-expanded={isOpen}
        title={isOpen ? 'Cerrar' : 'Fijar comentario flotante en la portada'}
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen((prev) => !prev);
        }}
        className={`pointer-events-auto absolute -top-3 -right-3 w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-all duration-200 ring-[3px] ring-white dark:ring-[#1A1A1E] shadow-[0_6px_18px_rgba(0,0,0,0.28)] active:scale-90 ${
          isOpen
            ? 'bg-neutral-900 text-white dark:bg-[#f4f4f5] dark:text-neutral-950 scale-105'
            : 'bg-black hover:bg-neutral-800 text-white dark:bg-[#f4f4f5] dark:hover:bg-[#ffffff] dark:text-neutral-950 hover:scale-110'
        }`}
      >
        <Plus
          className={`w-4 h-4 stroke-[2.6] transition-transform duration-200 ${
            isOpen ? 'rotate-45' : 'rotate-0'
          }`}
        />
      </button>

      {/* Deployed Rounded Floating Pill Text Box */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="Fijar comentario flotante"
          className="pointer-events-auto absolute top-4 inset-x-3 z-40 animate-in fade-in zoom-in-95 slide-in-from-top-2 duration-150"
        >
          <form
            onSubmit={handleSubmit}
            className="rounded-[24px] p-2 bg-white/95 dark:bg-[#1C1C24]/95 backdrop-blur-2xl border border-black/10 dark:border-white/15 shadow-[0_14px_40px_rgba(0,0,0,0.34)] space-y-2"
          >
            {/* Rounded Pill Input Row */}
            <div className="flex items-center gap-2 pl-1.5 pr-1 py-1 rounded-full bg-neutral-100/90 dark:bg-white/[0.08] border border-black/[0.06] dark:border-white/[0.1] focus-within:ring-2 focus-within:ring-black/15 dark:focus-within:ring-white/25 transition-all">
              {currentUser?.avatarUrl ? (
                <img
                  src={currentUser.avatarUrl}
                  alt={currentUser.name}
                  className="w-7 h-7 rounded-full object-cover border border-black/10 dark:border-white/15 shrink-0"
                />
              ) : (
                <div className="w-7 h-7 rounded-full bg-neutral-200 dark:bg-white/15 flex items-center justify-center shrink-0">
                  <MessageSquare className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-300" />
                </div>
              )}

              <input
                ref={inputRef}
                type="text"
                maxLength={240}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Fijar nota flotante sobre la portada..."
                className="flex-1 min-w-0 bg-transparent border-0 outline-none search-seamless-input text-xs font-medium text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-400 px-1"
              />

              <button
                type="submit"
                disabled={!draft.trim()}
                aria-label="Fijar comentario flotante"
                className="w-7 h-7 rounded-full bg-black dark:bg-[#f4f4f5] text-white dark:text-neutral-950 hover:opacity-90 disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center shrink-0 transition-all active:scale-90 cursor-pointer shadow-xs"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Subtle Capacity & Sync Caption */}
            <div className="flex items-center justify-between px-2.5 pb-0.5 text-[10px] text-neutral-500 dark:text-neutral-400">
              <span className="truncate">
                {isAtVisualCap
                  ? 'Máx. 5 en portada · los anteriores siguen en Comentarios'
                  : 'Se fija en portada y sincroniza en Comentarios'}
              </span>
              <span className="font-mono font-semibold shrink-0 ml-2 text-neutral-600 dark:text-neutral-300">
                {visibleSlots}/{MAX_FLOATING_COVER_COMMENTS}
              </span>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

interface CoverFloatingPillsOverlayProps {
  comments: FichaComment[];
  profiles: UserProfile[];
  isCommentUnread: (comment: FichaComment) => boolean;
  onOpenCommentsTab: () => void;
}

/**
 * Renders up to MAX 5 floating glassmorphic comment pills directly over the cover photo
 * so team members immediately notice existing feedback at a glance.
 */
export function CoverFloatingPillsOverlay({
  comments,
  profiles,
  isCommentUnread,
  onOpenCommentsTab,
}: CoverFloatingPillsOverlayProps) {
  const [arePillsVisible, setArePillsVisible] = useState(true);

  if (comments.length === 0) return null;

  const visibleComments = comments.slice(0, MAX_FLOATING_COVER_COMMENTS);
  const hiddenCount = Math.max(0, comments.length - MAX_FLOATING_COVER_COMMENTS);
  const unreadInAll = comments.filter((c) => isCommentUnread(c)).length;

  return (
    <>
      {/* Subtle Top-Left Pill Toggle to temporarily peek at clean artwork */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setArePillsVisible((prev) => !prev);
        }}
        title={arePillsVisible ? 'Ocultar comentarios flotantes temporalmente' : 'Mostrar comentarios flotantes'}
        className="absolute top-3 left-3 z-20 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-neutral-950/65 hover:bg-neutral-950/85 backdrop-blur-xl border border-white/20 text-white text-[10px] font-semibold shadow-md transition-all cursor-pointer active:scale-95"
      >
        {arePillsVisible ? (
          <>
            <EyeOff className="w-3 h-3 text-white/80" />
            <span>{visibleComments.length} en portada</span>
          </>
        ) : (
          <>
            <Eye className="w-3 h-3 text-white/90" />
            <span>Ver {visibleComments.length} notas</span>
            {unreadInAll > 0 && (
              <span className="w-2 h-2 rounded-full bg-[#FF3B30] shadow-[0_0_6px_rgba(255,59,48,0.9)]" />
            )}
          </>
        )}
      </button>

      {/* Bottom Cinematic Gradient Scrim + Floating Pills Stack */}
      {arePillsVisible && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/70 via-black/25 to-transparent z-10 transition-opacity duration-200"
          />

          <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex flex-col gap-1.5 max-h-[72%] overflow-y-auto no-scrollbar">
            {visibleComments.map((comment) => {
              const authorProfile = profiles.find((p) => p.id === comment.authorId);
              const unread = isCommentUnread(comment);
              const isChangeRequest = comment.type === 'solicitud_cambio';
              const isApproval = comment.type === 'aprobacion';
              const shortName = getShortAuthorName(comment.authorName);

              return (
                <button
                  key={comment.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenCommentsTab();
                  }}
                  title={`${comment.authorName}: ${comment.text} — Clic para ver en Comentarios`}
                  className={`pointer-events-auto group/pill w-fit max-w-full text-left flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-[22px] backdrop-blur-xl border shadow-[0_6px_18px_rgba(0,0,0,0.34)] transition-all duration-150 cursor-pointer hover:scale-[1.015] active:scale-[0.99] animate-in fade-in slide-in-from-bottom-1 ${
                    isChangeRequest
                      ? 'bg-amber-950/78 hover:bg-amber-950/90 border-amber-400/40 text-amber-50'
                      : isApproval
                      ? 'bg-slate-950/78 hover:bg-slate-950/90 border-[#8DA9C4]/50 text-sky-50'
                      : 'bg-neutral-950/72 hover:bg-neutral-950/86 border-white/20 text-white'
                  }`}
                >
                  {/* Author Avatar */}
                  <div className="relative shrink-0">
                    {authorProfile?.avatarUrl ? (
                      <img
                        src={authorProfile.avatarUrl}
                        alt={comment.authorName}
                        className="w-6 h-6 rounded-full object-cover ring-1 ring-white/30"
                      />
                    ) : (
                      <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center text-[10px] font-bold text-white">
                        {shortName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    {unread && (
                      <span
                        aria-label="Sin leer"
                        className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#FF3B30] ring-[1.5px] ring-neutral-950 shadow-[0_0_6px_rgba(255,59,48,0.9)]"
                      />
                    )}
                  </div>

                  {/* Author + Message */}
                  <div className="min-w-0 flex-1 leading-snug">
                    <div className="flex items-center gap-1.5">
                      {isChangeRequest && (
                        <AlertCircle className="w-3 h-3 text-amber-400 shrink-0" />
                      )}
                      {isApproval && (
                        <CheckCircle2 className="w-3 h-3 text-[#8DA9C4] shrink-0" />
                      )}
                      <span className="text-[11px] font-bold text-white/95 truncate">
                        {shortName}
                      </span>
                      <span className="text-[9.5px] font-mono text-white/55 shrink-0">
                        {formatCommentTime(comment.createdAt)}
                      </span>
                    </div>
                    <p className="text-[11.5px] font-medium text-white/90 line-clamp-2 break-words">
                      {comment.text}
                    </p>
                  </div>
                </button>
              );
            })}

            {/* Overflow link when > 5 comments exist */}
            {hiddenCount > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenCommentsTab();
                }}
                className="pointer-events-auto self-start inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/90 hover:bg-white text-neutral-950 text-[10.5px] font-bold shadow-[0_4px_14px_rgba(0,0,0,0.3)] transition-all cursor-pointer hover:scale-[1.02] active:scale-95"
              >
                <MessageSquare className="w-3 h-3" />
                <span>
                  +{hiddenCount} {hiddenCount === 1 ? 'comentario más' : 'comentarios más'} en Comentarios
                </span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            )}
          </div>
        </>
      )}
    </>
  );
}
