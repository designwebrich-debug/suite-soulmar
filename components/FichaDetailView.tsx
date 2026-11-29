'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useSoulmar } from '@/context/soulmar-context';
import { EditorialFicha, StageId, ChannelDistribution } from '@/types/soulmar';
import { STAGES, INITIAL_CHANNELS, CONTENT_FORMATS } from '@/lib/constants';
import { FichaProgressMilestone } from './FichaProgressMilestone';
import {
  ArrowLeft,
  Copy,
  Check,
  Calendar,
  Share2,
  CheckCircle2,
  Circle,
  AlertCircle,
  Clock,
  Sparkles,
  ExternalLink,
  MessageSquare,
  History,
  Tag,
  UserCheck,
  Send,
  Plus,
  X,
  FileEdit,
  Save,
  Image as ImageIcon,
  ImagePlus,
  Upload,
  UploadCloud,
  ChevronDown,
  Lock,
  Trash2,
} from 'lucide-react';
import { getBogotaDateString, formatShortDate } from '@/lib/date-utils';

interface Props {
  fichaId: string;
}

export function FichaDetailView({ fichaId }: Props) {
  const {
    fichas,
    closeFicha,
    updateFicha,
    deleteFicha,
    changeFichaStage,
    updateChannelSchedule,
    registerChannelPublication,
    cancelChannel,
    tasks,
    createTask,
    toggleTaskStatus,
    comments,
    addComment,
    history,
    profiles,
    assets,
    currentUser,
    showToast,
  } = useSoulmar();

  const ficha = fichas.find((f) => f.id === fichaId);

  // Form state
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [originalIdea, setOriginalIdea] = useState('');
  const [hook, setHook] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [hashtagsStr, setHashtagsStr] = useState('');
  const [format, setFormat] = useState('Reel');
  const [assigneeId, setAssigneeId] = useState('');
  const [reviewerId, setReviewerId] = useState('');
  const [internalDueDate, setInternalDueDate] = useState('');
  const [mainCoverUrl, setMainCoverUrl] = useState('');

  // Active tab inside ficha: 'detalles' | 'canales' | 'tareas' | 'comentarios' | 'historial'
  const [activeTab, setActiveTab] = useState<'detalles' | 'canales' | 'tareas' | 'comentarios' | 'historial'>('detalles');

  // Copy feedbacks
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Note for requesting changes
  const [isRequestingChanges, setIsRequestingChanges] = useState(false);
  const [changeNote, setChangeNote] = useState('');

  // Task creation inside ficha
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskAssignee, setNewTaskAssignee] = useState('');
  const [newTaskDate, setNewTaskDate] = useState(getBogotaDateString());

  // Comment input
  const [newCommentText, setNewCommentText] = useState('');

  // Channel schedule editing state
  const [editingChannel, setEditingChannel] = useState<string | null>(null);
  const [scheduleDate, setScheduleDate] = useState(getBogotaDateString());
  const [scheduleTime, setScheduleTime] = useState('12:00');

  // Publication recording state
  const [publishingChannel, setPublishingChannel] = useState<string | null>(null);
  const [publishDate, setPublishDate] = useState(getBogotaDateString());
  const [publishUrl, setPublishUrl] = useState('');

  // Channel cancellation state
  const [cancellingChannel, setCancellingChannel] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  // Cover image upload & drag-drop state
  const coverFileInputRef = useRef<HTMLInputElement>(null);
  const [isDraggingCover, setIsDraggingCover] = useState(false);

  const handleCoverUpload = (file: File) => {
    if (!file.type.startsWith('image/')) {
      showToast('Por favor selecciona una imagen válida (PNG, JPEG, WebP)');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      if (dataUrl && ficha) {
        setMainCoverUrl(dataUrl);
        updateFicha(ficha.id, { mainCoverUrl: dataUrl }, ficha.version);
        showToast('Portada actualizada con éxito');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingCover(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingCover(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingCover(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleCoverUpload(file);
  };

  // Sync state when ficha changes
  useEffect(() => {
    if (ficha) {
      setTitle(ficha.title || '');
      setTopic(ficha.topic || '');
      setOriginalIdea(ficha.originalIdea || '');
      setHook(ficha.hook || '');
      setSubtitle(ficha.subtitle || '');
      setDescription(ficha.description || '');
      setHashtagsStr(ficha.hashtags?.join(' ') || '');
      setFormat(ficha.format || 'Reel');
      setAssigneeId(ficha.assigneeId || 'rich-moshe');
      setReviewerId(ficha.reviewerId || 'mariana-caicedo');
      setInternalDueDate(ficha.internalDueDate || '');
      setMainCoverUrl(ficha.mainCoverUrl || '');
    }
  }, [ficha]);

  if (!ficha) {
    return (
      <div className="card-perla bg-white p-8 text-center">
        <p className="text-sm text-neutral-500 mb-4">La ficha solicitada no existe o fue eliminada.</p>
        <button onClick={closeFicha} className="btn-secondary text-xs">
          <ArrowLeft className="w-4 h-4" />
          Volver al listado
        </button>
      </div>
    );
  }

  // Copy helper
  const handleCopy = (field: string, text: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    showToast(`Copiado: ${field}`);
    setTimeout(() => {
      setCopiedField((prev) => (prev === field ? null : prev));
    }, 2000);
  };

  // Save changes
  const handleSaveAll = () => {
    const parsedHashtags = hashtagsStr
      .split(/[\s,]+/)
      .map((h) => h.trim())
      .filter((h) => h.length > 0)
      .map((h) => (h.startsWith('#') ? h : `#${h}`));

    const result = updateFicha(
      ficha.id,
      {
        title: title.trim() || 'Idea sin título',
        topic: topic.trim(),
        originalIdea: originalIdea.trim(),
        hook: hook.trim(),
        subtitle: subtitle.trim(),
        description: description.trim(),
        hashtags: parsedHashtags,
        format,
        assigneeId,
        reviewerId,
        internalDueDate: internalDueDate || undefined,
        mainCoverUrl: mainCoverUrl || undefined,
      },
      ficha.version
    );

    if (result.conflict) {
      // Refresh local form fields from latest ficha in props
      setTitle(ficha.title);
      setTopic(ficha.topic);
      setDescription(ficha.description);
    }
  };

  // Stage transition triggers
  const handleSendToProduccion = () => {
    changeFichaStage(ficha.id, 'produccion');
  };

  const handleSendToRevision = () => {
    changeFichaStage(ficha.id, 'revision');
  };

  const handleRequestChanges = () => {
    if (!changeNote.trim()) {
      showToast('Por favor escribe la nota de ajustes solicitados.');
      return;
    }
    changeFichaStage(ficha.id, 'produccion', changeNote.trim());
    addComment(ficha.id, `Ajustes solicitados: ${changeNote.trim()}`, 'solicitud_cambio');
    setIsRequestingChanges(false);
    setChangeNote('');
  };

  const handleApprove = () => {
    if (ficha.stage === 'aprobada') {
      showToast('Esta pieza ya se encuentra aprobada.');
      return;
    }
    changeFichaStage(ficha.id, 'aprobada');
    addComment(ficha.id, 'Ficha aprobada sin objeciones para producción y programación.', 'aprobacion');
  };

  // Channel toggling
  const toggleChannelActivation = (channelId: string) => {
    const existing = ficha.channels[channelId];
    if (existing) {
      // If channel is already present, we can mark it or remove it if not published
      if (existing.status === 'publicada') {
        showToast('No se puede deseleccionar un canal que ya fue publicado.');
        return;
      }
      const newChannels = { ...ficha.channels };
      delete newChannels[channelId];
      updateFicha(ficha.id, { channels: newChannels }, ficha.version);
    } else {
      const newChannels = {
        ...ficha.channels,
        [channelId]: {
          channelId,
          status: 'pendiente' as const,
        },
      };
      updateFicha(ficha.id, { channels: newChannels }, ficha.version);
      showToast(`Canal ${channelId.toUpperCase()} activado`);
    }
  };

  // Schedule channel
  const handleSaveSchedule = (channelId: string) => {
    updateChannelSchedule(ficha.id, channelId, {
      scheduledDate: scheduleDate,
      scheduledTime: scheduleTime,
    });
    setEditingChannel(null);
  };

  // Register publication
  const handleSavePublication = (channelId: string) => {
    registerChannelPublication(ficha.id, channelId, {
      publishedDate: publishDate,
      publishedUrl: publishUrl.trim(),
    });
    setPublishingChannel(null);
    setPublishUrl('');
  };

  // Cancel channel
  const handleSaveCancellation = (channelId: string) => {
    if (!cancelReason.trim()) {
      showToast('Ingresa un motivo para la cancelación.');
      return;
    }
    cancelChannel(ficha.id, channelId, cancelReason.trim());
    setCancellingChannel(null);
    setCancelReason('');
  };

  // Add task inside ficha
  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    createTask({
      title: newTaskTitle.trim(),
      assigneeId: newTaskAssignee || assigneeId || 'rich-moshe',
      dueDate: newTaskDate || getBogotaDateString(),
      fichaId: ficha.id,
    });
    setNewTaskTitle('');
  };

  // Add comment
  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCommentText.trim()) return;
    addComment(ficha.id, newCommentText.trim(), 'comentario');
    setNewCommentText('');
  };

  // Delete ficha
  const handleDeleteFicha = () => {
    if (confirm(`¿Estás seguro de que deseas eliminar la ficha "${ficha.title}"? Esta acción eliminará permanentemente la ficha y sus programaciones.`)) {
      deleteFicha(ficha.id);
      closeFicha();
    }
  };

  // Associated tasks & comments & history
  const fichaTasks = tasks.filter((t) => t.fichaId === ficha.id);
  const fichaComments = comments.filter((c) => c.fichaId === ficha.id);
  const fichaEvents = history.filter(
    (h) => h.targetId === ficha.id || h.targetId.startsWith(`${ficha.id}-`)
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Top Bar with Back button & Status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-black/[0.06] dark:border-white/[0.08]">
        <div className="flex items-center gap-3">
          <button
            onClick={closeFicha}
            className="w-10 h-10 rounded-full bg-white dark:bg-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 border border-neutral-200/80 dark:border-white/10 flex items-center justify-center text-black dark:text-white cursor-pointer shadow-2xs hover:scale-105 active:scale-95 transition-all"
            title="Volver"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono uppercase tracking-wider text-neutral-400">
                Ficha #{ficha.id}
              </span>
              <span className="text-[11px] text-neutral-400">· v{ficha.version}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-black dark:text-white truncate max-w-xl">
              {ficha.title}
            </h2>
          </div>
        </div>

        {/* Save & Delete actions */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleDeleteFicha}
            className="w-10 h-10 rounded-full border border-rose-200/80 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center transition-all cursor-pointer shadow-2xs hover:scale-105 active:scale-95"
            title="Eliminar esta ficha"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          <button
            onClick={handleSaveAll}
            className="px-5 py-2.5 rounded-full bg-black hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-100 text-white dark:text-black text-xs font-semibold flex items-center gap-2 cursor-pointer shadow-sm hover:shadow-md active:scale-95 transition-all"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Guardar cambios</span>
          </button>
        </div>
      </div>

      {/* Progress Milestone Bar */}
      <div className="rounded-3xl bg-white dark:bg-[#1A1A1E] border border-black/[0.06] dark:border-white/[0.08] shadow-[0_4px_24px_rgba(0,0,0,0.03)] p-4">
        <FichaProgressMilestone ficha={ficha} />
      </div>

      {/* Note of Requested Changes (if in Produccion with note) */}
      {ficha.changeRequestNote && ficha.stage === 'produccion' && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200/80 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-amber-800">
              Ajustes solicitados por {ficha.reviewerId === 'mariana-caicedo' ? 'Dra. Mariana Caicedo' : 'Revisión'}:
            </h4>
            <p className="text-xs text-amber-900 mt-1 font-medium">{ficha.changeRequestNote}</p>
          </div>
        </div>
      )}

      {/* Main Grid: Left Column (Cover & Fast Copy), Right Column (Tabs: Details, Channels, Tasks, Comments) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Cover & Quick Copy Toolbox */}
        <div className="lg:col-span-5 space-y-6">
          {/* Cover Card (Apple Aesthetic Dropzone & Uploader) */}
          <div className="rounded-3xl bg-white dark:bg-[#1A1A1E] border border-black/[0.06] dark:border-white/[0.08] shadow-[0_4px_24px_rgba(0,0,0,0.03)] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                Portada Principal
              </h3>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-neutral-100 dark:bg-white/10 text-neutral-700 dark:text-neutral-300">
                {format}
              </span>
            </div>

            {/* Hidden native file input for PNG / JPEG */}
            <input
              type="file"
              ref={coverFileInputRef}
              accept="image/png, image/jpeg, image/jpg, image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleCoverUpload(file);
              }}
            />

            {/* Interactive Clickable & Draggable Cover Upload Box */}
            <div
              onClick={() => coverFileInputRef.current?.click()}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`relative rounded-2xl overflow-hidden aspect-4/5 flex flex-col items-center justify-center border-2 border-dashed transition-all cursor-pointer group ${
                isDraggingCover
                  ? 'border-black dark:border-white bg-neutral-100 dark:bg-white/10 scale-[1.01]'
                  : mainCoverUrl
                  ? 'border-transparent bg-neutral-900 shadow-md'
                  : 'border-neutral-300 dark:border-white/20 hover:border-black/50 dark:hover:border-white/40 bg-neutral-50/80 dark:bg-white/[0.02] hover:bg-neutral-100/70 dark:hover:bg-white/[0.05] shadow-2xs'
              }`}
            >
              {mainCoverUrl ? (
                <>
                  <img
                    src={mainCoverUrl}
                    alt={title}
                    className="w-full h-full object-cover transition-transform group-hover:scale-105 duration-300"
                  />
                  {/* Subtle Apple Hover Overlay */}
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2 p-4 text-center">
                    <div className="w-11 h-11 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center text-white shadow-xs">
                      <Upload className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-semibold text-white">
                      Haz clic para cambiar imagen
                    </span>
                    <span className="text-[10px] text-white/80">
                      PNG, JPEG o WebP
                    </span>
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center p-6 text-center space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-white dark:bg-white/10 shadow-xs border border-black/5 flex items-center justify-center text-neutral-400 group-hover:text-black dark:group-hover:text-white group-hover:scale-110 transition-all">
                    <ImagePlus className="w-7 h-7" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-neutral-800 dark:text-neutral-200 block group-hover:underline">
                      Subir diseño de portada
                    </span>
                    <span className="text-[11px] text-neutral-400 block mt-0.5">
                      Haz clic aquí o arrastra tu archivo (PNG, JPEG)
                    </span>
                  </div>
                  <span className="px-3.5 py-1.5 rounded-full text-[11px] font-semibold bg-neutral-200/70 dark:bg-white/10 text-neutral-800 dark:text-neutral-200 shadow-2xs">
                    Elegir imagen
                  </span>
                </div>
              )}
            </div>

            {/* Action Buttons under Cover */}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => coverFileInputRef.current?.click()}
                className="flex-1 py-2.5 px-3 rounded-2xl bg-neutral-100 hover:bg-neutral-200 dark:bg-white/10 dark:hover:bg-white/15 text-neutral-800 dark:text-neutral-200 text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-2xs"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{mainCoverUrl ? 'Cambiar archivo' : 'Subir archivo (PNG/JPG)'}</span>
              </button>
              {mainCoverUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setMainCoverUrl('');
                    updateFicha(ficha.id, { mainCoverUrl: undefined }, ficha.version);
                    showToast('Portada eliminada');
                  }}
                  className="py-2.5 px-3 rounded-2xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-xs font-semibold transition-all cursor-pointer"
                  title="Eliminar portada actual"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Quick Assets Library Picker (if assets exist) */}
            {assets.length > 0 && (
              <div className="pt-2 border-t border-black/[0.04] dark:border-white/[0.06]">
                <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block mb-2">
                  O seleccionar de Biblioteca ({assets.length})
                </label>
                <div className="grid grid-cols-4 gap-2 max-h-24 overflow-y-auto custom-scrollbar p-1">
                  {assets.map((asset) => (
                    <button
                      key={asset.id}
                      type="button"
                      onClick={() => {
                        setMainCoverUrl(asset.url);
                        updateFicha(ficha.id, { mainCoverUrl: asset.url }, ficha.version);
                        showToast(`Portada asignada: ${asset.name}`);
                      }}
                      className={`relative aspect-square rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                        mainCoverUrl === asset.url
                          ? 'border-black dark:border-white ring-2 ring-black/20 dark:ring-white/20 scale-105'
                          : 'border-transparent hover:border-black/30'
                      }`}
                      title={asset.name}
                    >
                      <img src={asset.url} alt={asset.name} className="w-full h-full object-cover" />
                      {mainCoverUrl === asset.url && (
                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center text-white">
                          <Check className="w-4 h-4 stroke-[3]" />
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Quick Copy Toolbox: Title, Hook, Subtitle, Description, Hashtags */}
          <div className="rounded-3xl bg-white dark:bg-[#1A1A1E] border border-black/[0.06] dark:border-white/[0.08] shadow-[0_4px_24px_rgba(0,0,0,0.03)] p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-black/[0.04] dark:border-white/[0.06] pb-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500 flex items-center gap-2">
                <Copy className="w-3.5 h-3.5 text-black dark:text-white" />
                <span>Copia rápida para publicación</span>
              </h3>
            </div>

            {/* Copy Title */}
            <div className="p-3 rounded-2xl bg-neutral-50/70 dark:bg-white/[0.02] border border-neutral-200/80 dark:border-white/[0.06] flex items-center justify-between gap-3 hover:bg-neutral-100/60 dark:hover:bg-white/[0.04] transition-all">
              <div className="overflow-hidden min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 block">Título</span>
                <span className="text-xs font-semibold text-black dark:text-white truncate block">{title || '—'}</span>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('Título', title)}
                className="w-8 h-8 rounded-xl bg-white dark:bg-white/10 hover:bg-neutral-100 dark:hover:bg-white/20 border border-neutral-200/80 dark:border-white/10 text-neutral-600 dark:text-neutral-300 flex items-center justify-center cursor-pointer shrink-0 transition-transform active:scale-95 shadow-2xs"
                title="Copiar título"
              >
                {copiedField === 'Título' ? <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>

            {/* Copy Hook */}
            <div className="p-3 rounded-2xl bg-neutral-50/70 dark:bg-white/[0.02] border border-neutral-200/80 dark:border-white/[0.06] flex items-center justify-between gap-3 hover:bg-neutral-100/60 dark:hover:bg-white/[0.04] transition-all">
              <div className="overflow-hidden min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 block">Gancho (Hook)</span>
                <span className="text-xs font-semibold text-black dark:text-white truncate block">{hook || '—'}</span>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('Gancho', hook)}
                className="w-8 h-8 rounded-xl bg-white dark:bg-white/10 hover:bg-neutral-100 dark:hover:bg-white/20 border border-neutral-200/80 dark:border-white/10 text-neutral-600 dark:text-neutral-300 flex items-center justify-center cursor-pointer shrink-0 transition-transform active:scale-95 shadow-2xs"
                title="Copiar gancho"
              >
                {copiedField === 'Gancho' ? <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>

            {/* Copy Description */}
            <div className="p-3 rounded-2xl bg-neutral-50/70 dark:bg-white/[0.02] border border-neutral-200/80 dark:border-white/[0.06] flex items-center justify-between gap-3 hover:bg-neutral-100/60 dark:hover:bg-white/[0.04] transition-all">
              <div className="overflow-hidden min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 block">Descripción / Copy</span>
                <span className="text-xs font-semibold text-black dark:text-white truncate block">{description || '—'}</span>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('Descripción', description)}
                className="w-8 h-8 rounded-xl bg-white dark:bg-white/10 hover:bg-neutral-100 dark:hover:bg-white/20 border border-neutral-200/80 dark:border-white/10 text-neutral-600 dark:text-neutral-300 flex items-center justify-center cursor-pointer shrink-0 transition-transform active:scale-95 shadow-2xs"
                title="Copiar descripción"
              >
                {copiedField === 'Descripción' ? <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>

            {/* Copy Hashtags */}
            <div className="p-3 rounded-2xl bg-neutral-50/70 dark:bg-white/[0.02] border border-neutral-200/80 dark:border-white/[0.06] flex items-center justify-between gap-3 hover:bg-neutral-100/60 dark:hover:bg-white/[0.04] transition-all">
              <div className="overflow-hidden min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 block">Hashtags</span>
                <span className="text-xs font-semibold text-black dark:text-white truncate block">{hashtagsStr || '—'}</span>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('Hashtags', hashtagsStr)}
                className="w-8 h-8 rounded-xl bg-white dark:bg-white/10 hover:bg-neutral-100 dark:hover:bg-white/20 border border-neutral-200/80 dark:border-white/10 text-neutral-600 dark:text-neutral-300 flex items-center justify-center cursor-pointer shrink-0 transition-transform active:scale-95 shadow-2xs"
                title="Copiar hashtags"
              >
                {copiedField === 'Hashtags' ? <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Workflow Actions & Tabbed Editor */}
        <div className="lg:col-span-7 space-y-6">
          {/* Workflow Stage Actions Card */}
          <div className="rounded-3xl bg-white dark:bg-[#1A1A1E] border border-black/[0.06] dark:border-white/[0.08] shadow-[0_4px_24px_rgba(0,0,0,0.03)] p-5 space-y-3.5">
            <div className="flex items-center justify-between pb-3 border-b border-black/[0.04] dark:border-white/[0.06]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                Flujo Editorial
              </h3>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold text-neutral-400">
                  Etapa actual:
                </span>
                <span
                  className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider shadow-2xs"
                  style={{
                    backgroundColor: STAGES[ficha.stage]?.badgeBg || '#f3f4f6',
                    color: STAGES[ficha.stage]?.textColor || '#111827',
                  }}
                >
                  {STAGES[ficha.stage]?.name || ficha.stage}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Move to Producción */}
              {ficha.stage === 'planificacion' && (
                <button
                  type="button"
                  onClick={handleSendToProduccion}
                  className="px-5 py-2.5 rounded-full bg-black hover:bg-neutral-800 text-white text-xs font-semibold shadow-xs hover:shadow-md transition-all cursor-pointer flex items-center gap-2"
                >
                  <span>Pasar a Producción</span>
                  <ArrowLeft className="w-3.5 h-3.5 rotate-180" />
                </button>
              )}

              {/* Send to Revisión */}
              {ficha.stage === 'produccion' && (
                <button
                  type="button"
                  onClick={handleSendToRevision}
                  className="px-5 py-2.5 rounded-full bg-black hover:bg-neutral-800 text-white text-xs font-semibold shadow-xs hover:shadow-md transition-all cursor-pointer flex items-center gap-2"
                >
                  <span>Enviar a Revisión</span>
                  <ArrowLeft className="w-3.5 h-3.5 rotate-180" />
                </button>
              )}

              {/* In Revisión: Request changes OR Approve */}
              {ficha.stage === 'revision' && (
                <>
                  <button
                    type="button"
                    onClick={() => setIsRequestingChanges(true)}
                    className="px-4 py-2.5 rounded-full border border-neutral-300 dark:border-white/20 hover:border-black dark:hover:border-white text-neutral-700 dark:text-neutral-300 hover:text-black dark:hover:text-white text-xs font-semibold transition-all cursor-pointer bg-white dark:bg-white/[0.05]"
                  >
                    Solicitar ajustes
                  </button>
                  <button
                    type="button"
                    onClick={handleApprove}
                    className="px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs hover:shadow-md transition-all cursor-pointer flex items-center gap-2"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                    <span>Aprobar pieza</span>
                  </button>
                </>
              )}

              {/* In Aprobada: Approved badge + option to reopen for changes, or close */}
              {ficha.stage === 'aprobada' && (
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-100/90 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/50 px-4 py-2 rounded-full shadow-2xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Pieza Aprobada para Salida</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsRequestingChanges(true)}
                    className="px-3.5 py-1.5 rounded-full border border-neutral-300 dark:border-white/20 hover:border-black dark:hover:border-white text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white text-xs font-medium transition-all cursor-pointer bg-white dark:bg-white/[0.05]"
                  >
                    Reabrir para ajustes
                  </button>
                </div>
              )}

              {ficha.stage === 'publicada' && (
                <div className="flex items-center gap-2 text-xs font-bold text-purple-900 dark:text-purple-300 bg-purple-100 dark:bg-purple-950/50 border border-purple-200/80 dark:border-purple-800/50 px-4 py-2 rounded-full shadow-2xs">
                  <CheckCircle2 className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                  <span>Pieza Publicada y Cerrada</span>
                </div>
              )}
            </div>

            {/* Modal / Prompt for requesting changes */}
            {isRequestingChanges && (
              <div className="mt-3 p-4 rounded-2xl bg-amber-50/80 border border-amber-200/80 space-y-3 animate-in fade-in duration-150">
                <label className="text-xs font-bold text-amber-900 block">
                  Nota para el equipo de producción (motivo de la devolución):
                </label>
                <textarea
                  rows={2}
                  value={changeNote}
                  onChange={(e) => setChangeNote(e.target.value)}
                  placeholder="Ej: Ajustar tipografía de la portada y recortar primeros 3 segundos..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-amber-200 text-xs text-black focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsRequestingChanges(false)}
                    className="px-3 py-1.5 rounded-full text-xs font-medium text-neutral-600 hover:text-black hover:bg-white cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleRequestChanges}
                    className="px-4 py-1.5 rounded-full bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shadow-xs cursor-pointer"
                  >
                    Devolver a Producción
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Subtabs: Detalles | Canales de Distribución | Tareas | Comentarios & Notas | Historial */}
          <div className="rounded-3xl bg-white dark:bg-[#1A1A1E] border border-black/[0.06] dark:border-white/[0.08] shadow-[0_4px_24px_rgba(0,0,0,0.03)] p-6 space-y-5">
            {/* Tabs Navigation (Apple Segmented Style) */}
            <div className="p-1 rounded-2xl bg-neutral-100/80 dark:bg-white/[0.04] border border-black/[0.04] flex items-center gap-1 overflow-x-auto">
              {[
                { id: 'detalles', label: 'Detalles' },
                { id: 'canales', label: `Canales (${Object.keys(ficha.channels).length})` },
                { id: 'tareas', label: `Tareas (${fichaTasks.length})` },
                { id: 'comentarios', label: `Comentarios (${fichaComments.length})` },
                { id: 'historial', label: `Historial (${fichaEvents.length})` },
              ].map((tab) => (
                <button
                  type="button"
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-all text-center ${
                    activeTab === tab.id
                      ? 'bg-white dark:bg-neutral-800 text-black dark:text-white shadow-xs font-bold scale-[1.01]'
                      : 'text-neutral-500 hover:text-black dark:text-neutral-400 dark:hover:text-white hover:bg-white/40'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* TAB 1: DETALLES */}
            {activeTab === 'detalles' && (
              <div className="space-y-4">
                {/* Title & Topic */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wider block mb-1.5">
                      Título
                    </label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50/70 dark:bg-white/[0.04] border border-neutral-200/80 dark:border-white/10 text-xs font-semibold text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-black/10 dark:focus:ring-white/20 transition-all"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wider block mb-1.5">
                      Tema / Eje
                    </label>
                    <input
                      type="text"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      placeholder="Ej: Ansiedad, Límites, Pareja..."
                      className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50/70 dark:bg-white/[0.04] border border-neutral-200/80 dark:border-white/10 text-xs font-semibold text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-black/10 dark:focus:ring-white/20 transition-all"
                    />
                  </div>
                </div>

                {/* Creative Notes / Original Idea */}
                <div>
                  <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wider block mb-1.5">
                    Notas creativas o idea base
                  </label>
                  <textarea
                    rows={2}
                    value={originalIdea}
                    onChange={(e) => setOriginalIdea(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50/70 dark:bg-white/[0.04] border border-neutral-200/80 dark:border-white/10 text-xs font-medium text-black dark:text-white resize-none focus:outline-none focus:ring-2 focus:ring-black/10 dark:focus:ring-white/20 transition-all leading-relaxed"
                  />
                </div>

                {/* Hook & Subtitle */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wider block mb-1.5">
                      Gancho (Hook)
                    </label>
                    <input
                      type="text"
                      value={hook}
                      onChange={(e) => setHook(e.target.value)}
                      placeholder="La frase inicial para atrapar atención..."
                      className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50/70 dark:bg-white/[0.04] border border-neutral-200/80 dark:border-white/10 text-xs font-semibold text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-black/10 dark:focus:ring-white/20 transition-all"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wider block mb-1.5">
                      Subtítulo
                    </label>
                    <input
                      type="text"
                      value={subtitle}
                      onChange={(e) => setSubtitle(e.target.value)}
                      placeholder="Línea secundaria o bajada..."
                      className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50/70 dark:bg-white/[0.04] border border-neutral-200/80 dark:border-white/10 text-xs font-semibold text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-black/10 dark:focus:ring-white/20 transition-all"
                    />
                  </div>
                </div>

                {/* Description / Copy */}
                <div>
                  <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wider block mb-1.5">
                    Descripción o copy principal
                  </label>
                  <textarea
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="El texto completo que acompañará la publicación..."
                    className="w-full px-4 py-3 rounded-2xl bg-neutral-50/70 dark:bg-white/[0.04] border border-neutral-200/80 dark:border-white/10 text-xs font-medium text-black dark:text-white resize-none focus:outline-none focus:ring-2 focus:ring-black/10 dark:focus:ring-white/20 transition-all leading-relaxed"
                  />
                </div>

                {/* Hashtags */}
                <div>
                  <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wider block mb-1.5">
                    Hashtags (separados por espacio)
                  </label>
                  <input
                    type="text"
                    value={hashtagsStr}
                    onChange={(e) => setHashtagsStr(e.target.value)}
                    placeholder="#Soulmar #SaludMental"
                    className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50/70 dark:bg-white/[0.04] border border-neutral-200/80 dark:border-white/10 text-xs font-semibold text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-black/10 dark:focus:ring-white/20 transition-all"
                  />
                </div>

                {/* Formato de Contenido (Apple Segmented Pills - No Generic Dropdown) */}
                <div>
                  <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wider block mb-2">
                    Formato de contenido
                  </label>
                  <div className="flex flex-wrap gap-1.5 p-1 rounded-2xl bg-neutral-100/80 dark:bg-white/[0.04] border border-black/[0.04] dark:border-white/[0.06]">
                    {CONTENT_FORMATS.map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => setFormat(fmt)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                          format === fmt
                            ? 'bg-black text-white dark:bg-white dark:text-black shadow-xs scale-[1.02]'
                            : 'text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white hover:bg-white/70 dark:hover:bg-white/[0.06]'
                        }`}
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Assignee & Reviewer (Apple Cards) */}
                <div className="pt-1">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Responsable */}
                    <div>
                      <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wider block mb-2">
                        Responsable de producción
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {profiles.map((p) => {
                          const isSelected = assigneeId === p.id;
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => setAssigneeId(p.id)}
                              className={`p-2.5 rounded-2xl border flex items-center gap-2.5 transition-all text-left cursor-pointer ${
                                isSelected
                                  ? 'border-black dark:border-white bg-white dark:bg-neutral-800 shadow-sm ring-1 ring-black dark:ring-white font-semibold'
                                  : 'border-neutral-200/80 dark:border-white/10 bg-neutral-50/70 dark:bg-white/[0.02] hover:bg-white dark:hover:bg-white/[0.04] text-neutral-600 dark:text-neutral-300'
                              }`}
                            >
                              <img src={p.avatarUrl} alt={p.name} className="w-8 h-8 rounded-full object-cover border border-black/10 shrink-0" />
                              <div className="min-w-0 flex-1">
                                <span className="text-xs font-bold text-black dark:text-white truncate block">{p.name}</span>
                                <span className="text-[10px] text-neutral-400 truncate block">{p.roleTitle}</span>
                              </div>
                              {isSelected && <Check className="w-3.5 h-3.5 text-black dark:text-white shrink-0 stroke-[2.5]" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Revisor */}
                    <div>
                      <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wider block mb-2">
                        Revisor editorial
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {profiles.map((p) => {
                          const isSelected = reviewerId === p.id;
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => setReviewerId(p.id)}
                              className={`p-2.5 rounded-2xl border flex items-center gap-2.5 transition-all text-left cursor-pointer ${
                                isSelected
                                  ? 'border-black dark:border-white bg-white dark:bg-neutral-800 shadow-sm ring-1 ring-black dark:ring-white font-semibold'
                                  : 'border-neutral-200/80 dark:border-white/10 bg-neutral-50/70 dark:bg-white/[0.02] hover:bg-white dark:hover:bg-white/[0.04] text-neutral-600 dark:text-neutral-300'
                              }`}
                            >
                              <img src={p.avatarUrl} alt={p.name} className="w-8 h-8 rounded-full object-cover border border-black/10 shrink-0" />
                              <div className="min-w-0 flex-1">
                                <span className="text-xs font-bold text-black dark:text-white truncate block">{p.name}</span>
                                <span className="text-[10px] text-neutral-400 truncate block">{p.roleTitle}</span>
                              </div>
                              {isSelected && <Check className="w-3.5 h-3.5 text-black dark:text-white shrink-0 stroke-[2.5]" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: CANALES DE DISTRIBUCIÓN */}
            {activeTab === 'canales' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between pb-2">
                  <p className="text-xs text-neutral-500">
                    Activa los canales donde saldrá esta pieza, define su fecha de programación o registra la publicación real.
                  </p>
                </div>

                {/* Available Channels Selector Chips */}
                <div className="flex flex-wrap gap-2">
                  {INITIAL_CHANNELS.map((ch) => {
                    const isSelected = Boolean(ficha.channels[ch.id]);
                    return (
                      <button
                        type="button"
                        key={ch.id}
                        onClick={() => toggleChannelActivation(ch.id)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-black text-white'
                            : 'bg-white border border-neutral-200 text-neutral-600 hover:text-black'
                        }`}
                      >
                        <span>{isSelected ? '✓' : '+'}</span>
                        <span>{ch.name}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Active Channels List */}
                <div className="space-y-3 mt-4">
                  {Object.keys(ficha.channels).length === 0 ? (
                    <div className="text-center py-8 text-neutral-400 text-xs">
                      No hay canales seleccionados. Haz clic en los botones de arriba para activar canales.
                    </div>
                  ) : (
                    Object.entries(ficha.channels).map(([chId, ch]) => {
                      const chMeta = INITIAL_CHANNELS.find((c) => c.id === chId) || {
                        id: chId,
                        name: chId,
                        color: '#000000',
                      };

                      return (
                        <div
                          key={chId}
                          className="p-4 rounded-2xl bg-white border border-neutral-200 space-y-3 shadow-2xs"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span
                                className="w-2.5 h-2.5 rounded-full"
                                style={{ backgroundColor: chMeta.color }}
                              />
                              <span className="font-bold text-xs uppercase tracking-wider text-black">
                                {chMeta.name}
                              </span>
                            </div>

                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                ch.status === 'publicada'
                                  ? 'bg-purple-100 text-purple-900'
                                  : ch.status === 'programada'
                                  ? 'bg-blue-100 text-blue-900'
                                  : ch.status === 'cancelada'
                                  ? 'bg-red-100 text-red-900'
                                  : 'bg-neutral-100 text-neutral-700'
                              }`}
                            >
                              {ch.status}
                            </span>
                          </div>

                          {/* Schedule / Publication Details */}
                          <div className="text-xs text-neutral-600 space-y-1">
                            {ch.scheduledDate && (
                              <div className="flex items-center gap-2">
                                <Calendar className="w-3.5 h-3.5 text-neutral-400" />
                                <span>
                                  Programado: <strong className="text-black">{formatShortDate(ch.scheduledDate)}</strong>{' '}
                                  {ch.scheduledTime && `a las ${ch.scheduledTime}`}
                                </span>
                              </div>
                            )}

                            {ch.publishedDate && (
                              <div className="flex items-center gap-2">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                <span>
                                  Publicado el: <strong className="text-black">{formatShortDate(ch.publishedDate)}</strong>
                                </span>
                                {ch.publishedUrl && (
                                  <a
                                    href={ch.publishedUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-neutral-900 underline flex items-center gap-0.5 ml-2 hover:text-black font-semibold"
                                  >
                                    Ver post <ExternalLink className="w-3 h-3" />
                                  </a>
                                )}
                              </div>
                            )}

                            {ch.cancelledReason && (
                              <div className="text-red-700 italic text-[11px]">
                                Cancelado: {ch.cancelledReason}
                              </div>
                            )}
                          </div>

                          {/* Channel Action Buttons */}
                          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-neutral-100">
                            {/* Schedule Button */}
                            {ch.status !== 'publicada' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingChannel(chId);
                                  setScheduleDate(ch.scheduledDate || getBogotaDateString());
                                  setScheduleTime(ch.scheduledTime || '12:00');
                                }}
                                className="btn-secondary text-[11px] py-1.5 px-3 cursor-pointer"
                              >
                                {ch.scheduledDate ? 'Reprogramar' : 'Programar fecha'}
                              </button>
                            )}

                            {/* Register Publication Button */}
                            {ch.status !== 'publicada' && ch.status !== 'cancelada' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setPublishingChannel(chId);
                                  setPublishDate(getBogotaDateString());
                                }}
                                className="btn-primary text-[11px] py-1.5 px-3 cursor-pointer bg-black text-white hover:bg-neutral-800"
                              >
                                Registrar publicación real
                              </button>
                            )}

                            {/* Cancel Channel Button */}
                            {ch.status !== 'publicada' && ch.status !== 'cancelada' && (
                              <button
                                type="button"
                                onClick={() => setCancellingChannel(chId)}
                                className="text-[11px] text-neutral-400 hover:text-red-600 px-2 py-1 cursor-pointer"
                              >
                                Cancelar canal
                              </button>
                            )}
                          </div>

                          {/* Channel Scheduling Inline Form */}
                          {editingChannel === chId && (
                            <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 mt-2 space-y-2">
                              <span className="text-[11px] font-bold text-black block">
                                Programar {chMeta.name}
                              </span>
                              <div className="flex flex-wrap items-center gap-2">
                                <input
                                  type="date"
                                  value={scheduleDate}
                                  onChange={(e) => setScheduleDate(e.target.value)}
                                  className="px-2.5 py-1.5 rounded-lg bg-white border border-neutral-200 text-xs text-black"
                                />
                                <input
                                  type="time"
                                  value={scheduleTime}
                                  onChange={(e) => setScheduleTime(e.target.value)}
                                  className="px-2.5 py-1.5 rounded-lg bg-white border border-neutral-200 text-xs text-black"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSaveSchedule(chId)}
                                  className="btn-primary text-xs py-1.5 px-3 cursor-pointer"
                                >
                                  Guardar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingChannel(null)}
                                  className="btn-secondary text-xs py-1.5 px-2.5 cursor-pointer"
                                >
                                  Cancelar
                                </button>
                              </div>
                            </div>
                          )}

                          {/* Channel Publication Recording Inline Form */}
                          {publishingChannel === chId && (
                            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 mt-2 space-y-2">
                              <span className="text-[11px] font-bold text-emerald-950 block">
                                Registrar publicación real en {chMeta.name}
                              </span>
                              <div className="space-y-2">
                                <div className="flex items-center gap-2">
                                  <label className="text-[11px] font-semibold text-emerald-900 w-24">
                                    Fecha real:
                                  </label>
                                  <input
                                    type="date"
                                    value={publishDate}
                                    onChange={(e) => setPublishDate(e.target.value)}
                                    className="px-2.5 py-1.5 rounded-lg bg-white border border-emerald-300 text-xs text-black"
                                  />
                                </div>
                                <div className="flex items-center gap-2">
                                  <label className="text-[11px] font-semibold text-emerald-900 w-24">
                                    Enlace / URL:
                                  </label>
                                  <input
                                    type="url"
                                    placeholder="https://..."
                                    value={publishUrl}
                                    onChange={(e) => setPublishUrl(e.target.value)}
                                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-white border border-emerald-300 text-xs text-black"
                                  />
                                </div>
                              </div>
                              <div className="flex justify-end gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() => setPublishingChannel(null)}
                                  className="btn-secondary text-xs py-1.5 px-3 cursor-pointer"
                                >
                                  Cancelar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSavePublication(chId)}
                                  className="btn-primary text-xs py-1.5 px-4 cursor-pointer bg-emerald-700 hover:bg-emerald-800"
                                >
                                  Confirmar publicación
                                </button>
                              </div>
                            </div>
                          )}

                          {/* Channel Cancel Inline Form */}
                          {cancellingChannel === chId && (
                            <div className="p-3 rounded-xl bg-red-50 border border-red-200 mt-2 space-y-2">
                              <span className="text-[11px] font-bold text-red-950 block">
                                Cancelar canal {chMeta.name}
                              </span>
                              <input
                                type="text"
                                placeholder="Motivo de cancelación (ej: cambio de estrategia de formato)..."
                                value={cancelReason}
                                onChange={(e) => setCancelReason(e.target.value)}
                                className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-red-300 text-xs text-black"
                              />
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setCancellingChannel(null)}
                                  className="btn-secondary text-xs py-1.5 px-3 cursor-pointer"
                                >
                                  Volver
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSaveCancellation(chId)}
                                  className="btn-primary text-xs py-1.5 px-3 cursor-pointer bg-red-700 hover:bg-red-800"
                                >
                                  Confirmar cancelación
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: TAREAS ASOCIADAS */}
            {activeTab === 'tareas' && (
              <div className="space-y-4">
                <form onSubmit={handleAddTask} className="p-3 rounded-xl bg-white border border-neutral-200 space-y-2">
                  <span className="text-xs font-semibold text-black block">Nueva tarea para esta ficha</span>
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <input
                      type="text"
                      placeholder="Título de la tarea..."
                      value={newTaskTitle}
                      onChange={(e) => setNewTaskTitle(e.target.value)}
                      className="flex-1 px-3 py-1.5 rounded-lg bg-neutral-50 border border-neutral-200 text-xs text-black"
                    />
                    <select
                      value={newTaskAssignee}
                      onChange={(e) => setNewTaskAssignee(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-neutral-50 border border-neutral-200 text-xs text-black"
                    >
                      {profiles.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="date"
                      value={newTaskDate}
                      onChange={(e) => setNewTaskDate(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-neutral-50 border border-neutral-200 text-xs text-black"
                    />
                    <button type="submit" className="btn-primary text-xs py-1.5 px-3 cursor-pointer">
                      Añadir
                    </button>
                  </div>
                </form>

                <div className="divide-y divide-black/5">
                  {fichaTasks.length === 0 ? (
                    <div className="py-6 text-center text-xs text-neutral-400">
                      No hay tareas vinculadas a esta ficha.
                    </div>
                  ) : (
                    fichaTasks.map((t) => {
                      const isMine = currentUser?.id === t.assigneeId;
                      const assigneeName = profiles.find((p) => p.id === t.assigneeId)?.name || 'su responsable';

                      return (
                        <div
                          key={t.id}
                          className="py-2.5 flex items-center justify-between gap-3"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              if (!isMine) {
                                showToast(`Esta tarea le corresponde a ${assigneeName}. Solo su perfil puede marcarla.`);
                                return;
                              }
                              toggleTaskStatus(t.id);
                            }}
                            disabled={!isMine}
                            className={`flex items-center gap-2.5 text-left ${
                              isMine ? 'cursor-pointer group' : 'cursor-not-allowed opacity-60'
                            }`}
                            title={isMine ? 'Marcar tarea' : `Solo ${assigneeName} puede marcar esta tarea`}
                          >
                            {t.status === 'completada' ? (
                              <CheckCircle2 className="w-4 h-4 text-black shrink-0" />
                            ) : isMine ? (
                              <Circle className="w-4 h-4 text-neutral-400 group-hover:text-black shrink-0" />
                            ) : (
                              <Lock className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                            )}
                            <span className={`text-xs ${t.status === 'completada' ? 'line-through text-neutral-400' : 'text-black'}`}>
                              {t.title}
                            </span>
                          </button>
                          <div className="flex items-center gap-2">
                            {!isMine && (
                              <span className="text-[10px] text-neutral-400">
                                ({assigneeName.split(' ')[0]})
                              </span>
                            )}
                            <span className="text-[11px] text-neutral-500 font-mono">
                              {t.dueDate}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: COMENTARIOS Y SOLICITUDES DE CAMBIO */}
            {activeTab === 'comentarios' && (
              <div className="space-y-4">
                <form onSubmit={handleAddComment} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Escribe un comentario o nota de revisión..."
                    value={newCommentText}
                    onChange={(e) => setNewCommentText(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl bg-white border border-neutral-200 text-xs text-black"
                  />
                  <button type="submit" className="btn-primary text-xs py-2 px-4 cursor-pointer">
                    Comentar
                  </button>
                </form>

                <div className="space-y-2.5">
                  {fichaComments.length === 0 ? (
                    <div className="py-6 text-center text-xs text-neutral-400">
                      Aún no hay comentarios o notas registradas.
                    </div>
                  ) : (
                    fichaComments.map((comment) => (
                      <div
                        key={comment.id}
                        className={`p-3 rounded-xl text-xs space-y-1 ${
                          comment.type === 'solicitud_cambio'
                            ? 'bg-amber-50 border border-amber-200'
                            : comment.type === 'aprobacion'
                            ? 'bg-emerald-50 border border-emerald-200'
                            : 'bg-white border border-neutral-100'
                        }`}
                      >
                        <div className="flex items-center justify-between font-semibold text-black">
                          <span>{comment.authorName}</span>
                          <span className="text-[10px] text-neutral-400 font-normal">
                            {new Date(comment.createdAt).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <p className="text-neutral-800">{comment.text}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* TAB 5: AUDIT HISTORIAL */}
            {activeTab === 'historial' && (
              <div className="space-y-2.5">
                {fichaEvents.length === 0 ? (
                  <div className="py-8 text-center text-xs text-neutral-400 dark:text-neutral-500">
                    Sin eventos registrados para esta ficha.
                  </div>
                ) : (
                  fichaEvents.map((event) => {
                    const isApproved = event.action.toLowerCase().includes('aprobada');
                    const isStageChange = event.action.toLowerCase().includes('etapa');
                    const isEdit = event.action.toLowerCase().includes('editada');

                    return (
                      <div
                        key={event.id}
                        className={`p-3.5 rounded-2xl text-xs space-y-1 transition-all ${
                          isApproved
                            ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/40'
                            : isStageChange
                            ? 'bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/60 dark:border-blue-800/40'
                            : 'bg-neutral-50/80 dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.08]'
                        }`}
                      >
                        <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400 text-[10px]">
                          <span className="font-semibold text-neutral-700 dark:text-neutral-300">{event.authorName}</span>
                          <span className="font-mono">{new Date(event.timestamp).toLocaleString('es-CO')}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          {isApproved && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                          <span className={`font-bold ${isApproved ? 'text-emerald-900 dark:text-emerald-300' : 'text-neutral-900 dark:text-white'}`}>
                            {event.action}
                          </span>
                        </div>
                        <p className="text-neutral-600 dark:text-neutral-300 leading-relaxed">{event.details}</p>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
