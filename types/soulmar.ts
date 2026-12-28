export type SystemRole = 'admin' | 'doctor';

export interface UserProfile {
  id: string; // 'rich-moshe' | 'mariana-caicedo'
  name: string; // 'Rich Moshé' | 'Dra. Mariana Caicedo'
  email: string;
  roleTitle: string; // Visible editable label: 'Administrador', 'Doctora', etc.
  systemRole: SystemRole; // Protected system role
  avatarUrl: string;
}

export type StageId = 'planificacion' | 'produccion' | 'revision' | 'aprobada' | 'publicada';

export interface StageConfig {
  id: StageId;
  name: string;
  color: string;
  badgeBg: string;
  textColor: string;
  iconColor?: string;
  iconName: string;
  progressPercent: number;
}

export type ChannelId = 'instagram' | 'tiktok' | 'youtube' | 'linkedin' | 'facebook' | 'web' | string;

export interface ChannelItem {
  id: ChannelId;
  name: string;
  icon: string;
  color: string;
}

export type ChannelStatus = 'pendiente' | 'programada' | 'publicada' | 'cancelada';

export interface ChannelDistribution {
  channelId: ChannelId;
  status: ChannelStatus;
  scheduledDate?: string; // YYYY-MM-DD in America/Bogota
  scheduledTime?: string; // HH:mm
  publishedAt?: string; // ISO UTC
  publishedDate?: string; // YYYY-MM-DD
  publishedBy?: string; // profileId
  publishedUrl?: string;
  cancelledAt?: string;
  cancelledReason?: string;
  customCopy?: string;
  customHashtags?: string[];
  customCoverUrl?: string;
}

export interface Asset {
  id: string;
  name: string;
  url: string;
  thumbnailUrl?: string;
  type: 'portada_principal' | 'variante' | 'imagen' | 'archivo';
  fileSize?: number;
  mimeType?: string;
  createdAt: string;
  referencedFichaIds: string[];
}

export interface EditorialFicha {
  id: string;
  title: string;
  topic: string; // Tema
  originalIdea: string; // Notas creativas / idea original
  hook: string; // Gancho
  subtitle: string;
  description: string; // Copy principal
  hashtags: string[];
  format: 'Reel' | 'Short' | 'Carrusel' | 'Historia' | 'Artículo' | 'Banner' | string;
  assigneeId: string; // Responsable
  reviewerId: string; // Revisor
  collaboratorIds: string[];
  mainCoverAssetId?: string;
  mainCoverUrl?: string;
  variantAssetIds: string[];
  attachedAssetIds: string[];
  stage: StageId;
  channels: Record<string, ChannelDistribution>;
  internalDueDate?: string; // YYYY-MM-DD
  version: number; // For optimistic locking / concurrent edit protection
  createdAt: string;
  updatedAt: string;
  changeRequestNote?: string;
}

export type TaskStatus = 'pendiente' | 'completada' | 'cancelada';

export interface WeeklyTask {
  id: string;
  title: string;
  assigneeId: string; // profile id
  dueDate: string; // YYYY-MM-DD in America/Bogota
  status: TaskStatus;
  completedAt?: string; // ISO UTC
  cancelledAt?: string;
  cancelReason?: string;
  fichaId?: string;
  interventionId?: string;
  isRolledOverToCurrentWeek?: boolean;
  createdAt: string;
}

export interface CompanyIntervention {
  id: string;
  title: string;
  category: 'Web' | 'Redes' | 'Diseño' | 'Corporativo' | 'Contenido' | string;
  date: string; // YYYY-MM-DD in America/Bogota
  assigneeId: string;
  summary: string;
  evidenceUrl?: string;
  fichaId?: string;
  createdAt: string;
}

export interface ActivityEvent {
  id: string;
  timestamp: string; // ISO
  authorId: string;
  authorName: string;
  targetType: 'ficha' | 'tarea' | 'intervencion' | 'canal' | 'perfil';
  targetId: string;
  action: string;
  details: string;
  metadata?: Record<string, unknown>;
}

export interface FichaComment {
  id: string;
  fichaId: string;
  authorId: string;
  authorName: string;
  text: string;
  type: 'comentario' | 'solicitud_cambio' | 'aprobacion';
  pinnedOnCover?: boolean;
  createdAt: string;
}

/** Tracks seen comment IDs per userId -> fichaId -> commentId[] */
export type CommentSeenMap = Record<string, Record<string, string[]>>;

export interface WeeklySummaryStats {
  uniquePieces: number;
  totalChannelPublications: number;
  completedTasks: number;
  totalTasks: number;
  interventionsCount: number;
}

// ==============================================================================
// FINANZAS · DIEZMO AUTOMÁTICO (10%), VASIJAS Y CONTABILIDAD INTELIGENTE
// ==============================================================================

export type FinanceVasijaIcon =
  | 'piggy'
  | 'shield'
  | 'sparkles'
  | 'briefcase'
  | 'heart'
  | 'graduation'
  | 'plane'
  | 'home'
  | 'trending'
  | 'landmark';

export interface FinanceVasijaDeposit {
  id: string;
  monthKey: string; // 'YYYY-MM'
  amount: number; // COP entero positivo abonado a esta vasija
  date: string; // 'YYYY-MM-DD' (America/Bogota)
  note?: string;
  createdBy: string;
  createdAt: string;
}

export interface FinanceVasija {
  id: string;
  name: string;
  percentage: number; // 0.5 – 90 (Diezmo reserva 10% automático)
  color: string; // Color hex personalizado
  icon: FinanceVasijaIcon;
  description?: string;
  /** Meta inteligente de ahorro opcional (COP) y plazo en meses */
  goalAmount?: number;
  goalMonths?: number;
  goalStartMonth?: string; // 'YYYY-MM'
  deposits?: FinanceVasijaDeposit[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type FinanceExpenseCategory =
  | 'operacion'
  | 'marketing'
  | 'consultorio'
  | 'impuestos'
  | 'formacion'
  | 'otros';

export interface FinanceExpense {
  id: string;
  title: string;
  amount: number; // COP entero positivo
  category: FinanceExpenseCategory;
  date: string; // YYYY-MM-DD (America/Bogota)
  notes?: string;
  isRecurring?: boolean;
  isSubscription?: boolean;
  subscriptionStartDate?: string; // YYYY-MM-DD (inicio de activación de la suscripción de app)
  subscriptionEndDate?: string; // YYYY-MM-DD (fecha de vencimiento de la suscripción de app)
  appLogoUrl?: string; // Logo oficial predeterminado (/assets/app-logos/*.png) o foto subida (/api/media/...)
  membershipCancelled?: boolean;
  membershipCancelledAt?: string;
  paidBy?: string; // ID del perfil responsable de pagar ('rich-moshe' | 'mariana-caicedo')
  createdBy: string;
  createdAt: string;
}

/** Registro mensual de entrega del Diezmo automático (clave YYYY-MM) */
export type FinanceTitheStatusMap = Record<
  string,
  {
    paid: boolean;
    paidAt?: string;
    paidBy?: string;
  }
>;
