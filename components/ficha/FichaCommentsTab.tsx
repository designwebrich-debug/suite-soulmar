'use client';

import React from 'react';
import type { FichaComment, UserProfile } from '@/types/soulmar';
import type { ConfirmDialogOptions } from '@/context/soulmar-context';
import { SoulmarImage } from '@/components/SoulmarImage';
import { CheckCircle2, AlertCircle, MessageSquare, Trash2 } from 'lucide-react';

interface FichaCommentsTabProps {
  fichaComments: FichaComment[];
  profiles: UserProfile[];
  currentUser: UserProfile | null;
  newCommentText: string;
  onChangeCommentText: (text: string) => void;
  onSubmitComment: (e: React.FormEvent) => void;
  onDeleteComment: (commentId: string) => void;
  requestConfirm: (options: ConfirmDialogOptions) => void;
  maxFloatingCoverComments: number;
}

export function FichaCommentsTab({
  fichaComments,
  profiles,
  currentUser,
  newCommentText,
  onChangeCommentText,
  onSubmitComment,
  onDeleteComment,
  requestConfirm,
  maxFloatingCoverComments,
}: FichaCommentsTabProps) {
  return (
    <div className="space-y-4">
      <form onSubmit={onSubmitComment} className="flex gap-2">
        <input
          type="text"
          placeholder="Escribe un comentario o nota de revisión..."
          value={newCommentText}
          onChange={(e) => onChangeCommentText(e.target.value)}
          className="flex-1 px-4 py-2.5 rounded-2xl bg-neutral-50/70 dark:bg-white/[0.04] border border-neutral-200/80 dark:border-white/10 text-xs font-medium text-black dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-black/10 dark:focus:ring-white/20 transition-all"
        />
        <button
          type="submit"
          className="px-5 py-2.5 rounded-2xl bg-black dark:bg-white text-white dark:text-black hover:bg-neutral-800 dark:hover:bg-neutral-100 text-xs font-semibold shadow-xs hover:shadow-md transition-all cursor-pointer"
        >
          Comentar
        </button>
      </form>

      <div className="space-y-2.5">
        {fichaComments.length === 0 ? (
          <div className="py-6 text-center text-xs text-neutral-500 dark:text-neutral-400">
            Aún no hay comentarios o notas registradas.
          </div>
        ) : (
          fichaComments.map((comment, idx) => {
            const isApproved = comment.type === 'aprobacion';
            const isChangeRequest = comment.type === 'solicitud_cambio';
            const isVisibleOnCover = idx < maxFloatingCoverComments;
            const authorProfile = profiles.find((p) => p.id === comment.authorId);
            const canDelete = !currentUser || comment.authorId === currentUser.id;

            return (
              <div
                key={comment.id}
                className={`group/comment p-3.5 rounded-2xl text-xs space-y-1.5 transition-all border ${
                  isChangeRequest
                    ? 'bg-amber-50/90 dark:bg-[#2C2114] border-amber-200/80 dark:border-amber-800/50'
                    : isApproved
                    ? 'bg-[#EEF4F9] dark:bg-[#1A2634] border-[#8DA9C4]/60 dark:border-[#8DA9C4]/40'
                    : 'bg-neutral-50/80 dark:bg-white/[0.04] border-neutral-200/80 dark:border-white/[0.08]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-semibold">
                  <div className="flex items-center gap-2 min-w-0">
                    {authorProfile?.avatarUrl ? (
                      <SoulmarImage
                        src={authorProfile.avatarUrl}
                        alt={comment.authorName}
                        width={20}
                        height={20}
                        className="w-5 h-5 rounded-full object-cover border border-black/10 dark:border-white/15 shrink-0"
                      />
                    ) : isApproved ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#8DA9C4] shrink-0" />
                    ) : isChangeRequest ? (
                      <AlertCircle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    ) : (
                      <MessageSquare className="w-3.5 h-3.5 text-neutral-400 dark:text-neutral-500 shrink-0" />
                    )}
                    <span
                      className={`truncate ${
                        isChangeRequest
                          ? 'text-amber-900 dark:text-amber-300 font-bold'
                          : isApproved
                          ? 'text-[#2B4A6F] dark:text-[#8DA9C4] font-bold'
                          : 'text-neutral-900 dark:text-white font-bold'
                      }`}
                    >
                      {comment.authorName}
                    </span>
                    {isVisibleOnCover && (
                      <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-black/[0.06] dark:bg-white/10 text-neutral-600 dark:text-neutral-300 shrink-0">
                        En portada
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs text-neutral-500 dark:text-neutral-400 font-mono">
                      {new Date(comment.createdAt).toLocaleTimeString('es-CO', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => {
                          requestConfirm({
                            title: '¿Eliminar comentario?',
                            itemName: comment.text,
                            description: 'El comentario se eliminará de la ficha y de la portada.',
                            confirmLabel: 'Eliminar',
                            onConfirm: () => onDeleteComment(comment.id),
                          });
                        }}
                        title="Eliminar comentario"
                        aria-label="Eliminar comentario"
                        className="opacity-0 group-hover/comment:opacity-100 focus:opacity-100 p-1 rounded-lg text-neutral-400 hover:text-rose-500 hover:bg-rose-500/10 transition-all cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
                <p
                  className={
                    isChangeRequest
                      ? 'text-amber-950 dark:text-amber-100 leading-relaxed font-medium pl-7'
                      : isApproved
                      ? 'text-[#1B365D] dark:text-neutral-100 leading-relaxed font-medium pl-7'
                      : 'text-neutral-700 dark:text-neutral-200 leading-relaxed font-medium pl-7'
                  }
                >
                  {comment.text}
                </p>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
