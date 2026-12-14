import type {
  EditorialFicha,
  WeeklyTask,
  FichaComment,
  UserProfile,
  ActivityEvent,
} from '@/types/soulmar';
import type { SessionPayload } from '@/lib/auth';
import { OFFICIAL_PROFILES } from '@/lib/constants';

export interface WorkspaceSyncPayload {
  fichas?: EditorialFicha[];
  assets?: unknown[];
  tasks?: WeeklyTask[];
  interventions?: unknown[];
  history?: ActivityEvent[];
  comments?: FichaComment[];
  commentSeenMap?: Record<string, Record<string, string[]>>;
  profiles?: UserProfile[];
  financeVasijas?: unknown[];
  financeExpenses?: unknown[];
  financeTitheStatus?: Record<string, { paid: boolean; paidAt?: string; paidBy?: string }>;
}

export interface ServerPermissionCheckResult {
  allowed: boolean;
  reason?: string;
  sanitizedPayload?: WorkspaceSyncPayload;
}

function stableJson(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch {
    return '';
  }
}

/**
 * Aplica reglas de permisos de negocio en el servidor usando EXCLUSIVAMENTE
 * `session.uid` y `session.role` provenientes de la cookie firmada httpOnly.
 *
 * Reglas protegidas (HANDOFF.md + Seguridad Fase 1):
 * 1. Perfiles: los 2 perfiles oficiales nunca cambian id, email ni systemRole;
 *    ningún usuario puede añadir terceros usuarios ni elevar su propio rol;
 *    cada usuario solo puede editar sus propios datos visibles (nombre, cargo, avatar).
 * 2. Tareas: solo el perfil asignado (`assigneeId === session.uid`) puede marcar,
 *    reabrir, editar o eliminar una tarea existente (salvo cascada al borrar una ficha propia).
 * 3. Fichas:
 *    - Solo el perfil asignado (`assigneeId === session.uid`) puede editar, cambiar etapa,
 *      programar canales o vincular/desvincular activos de una ficha existente.
 *    - Solo el perfil asignado o el rol `admin` puede eliminar una ficha existente.
 * 4. Comentarios: todo comentario nuevo queda forzado a `authorId = session.uid`
 *    y solo su autor (o `admin`) puede eliminar o editar un comentario existente.
 * 5. Tareas nuevas para otro perfil: pueden crearse (ej. "Nueva idea" asignada al otro
 *    miembro), pero jamás pueden nacer ya marcadas como `completada`.
 */
export function enforceServerWorkspacePermissions(
  session: SessionPayload,
  existing: WorkspaceSyncPayload | null | undefined,
  incoming: WorkspaceSyncPayload
): ServerPermissionCheckResult {
  const prev = existing || {};
  const prevTasks = Array.isArray(prev.tasks) ? prev.tasks : [];
  const nextTasks = Array.isArray(incoming.tasks) ? incoming.tasks : [];

  const prevFichas = Array.isArray(prev.fichas) ? prev.fichas : [];
  const nextFichas = Array.isArray(incoming.fichas) ? incoming.fichas : [];

  const prevComments = Array.isArray(prev.comments) ? prev.comments : [];
  const nextComments = Array.isArray(incoming.comments) ? incoming.comments : [];

  const prevProfiles =
    Array.isArray(prev.profiles) && prev.profiles.length > 0
      ? prev.profiles
      : OFFICIAL_PROFILES;
  const nextProfiles = Array.isArray(incoming.profiles) ? incoming.profiles : [];

  // 1. Validar y sanitizar perfiles (rol de sistema e identidad inmutables en servidor)
  const sanitizedProfiles: UserProfile[] = OFFICIAL_PROFILES.map((official) => {
    const prevP = prevProfiles.find((p) => p.id === official.id) || official;
    const nextP = nextProfiles.find((p) => p.id === official.id);
    if (!nextP) return prevP;

    // Cada usuario solo puede editar su propio perfil; jamás systemRole, id ni email
    if (session.uid !== official.id) {
      return prevP;
    }

    return {
      ...prevP,
      name: typeof nextP.name === 'string' && nextP.name.trim() ? nextP.name.trim() : prevP.name,
      roleTitle:
        typeof nextP.roleTitle === 'string' && nextP.roleTitle.trim()
          ? nextP.roleTitle.trim()
          : prevP.roleTitle,
      avatarUrl:
        typeof nextP.avatarUrl === 'string' && nextP.avatarUrl.trim()
          ? nextP.avatarUrl.trim()
          : prevP.avatarUrl,
      // Campos protegidos siempre desde la definición oficial
      id: official.id,
      email: official.email,
      systemRole: official.systemRole,
    };
  });

  // 2. Regla estricta de fichas editoriales
  const prevFichaMap = new Map(prevFichas.map((f) => [f.id, f]));
  const nextFichaMap = new Map(nextFichas.map((f) => [f.id, f]));
  const legallyDeletedFichaIds = new Set<string>();

  for (const prevFicha of prevFichas) {
    const nextFicha = nextFichaMap.get(prevFicha.id);

    if (!nextFicha) {
      // Solo el responsable asignado o un admin puede eliminar una ficha existente
      if (prevFicha.assigneeId !== session.uid && session.role !== 'admin') {
        return {
          allowed: false,
          reason: 'Solo el responsable asignado o un administrador puede eliminar esta ficha.',
        };
      }
      legallyDeletedFichaIds.add(prevFicha.id);
      continue;
    }

    // Nadie puede editar campos o cambiar la etapa de una ficha asignada a otro perfil
    const isForeignFicha = Boolean(prevFicha.assigneeId) && prevFicha.assigneeId !== session.uid;
    if (isForeignFicha && stableJson(prevFicha) !== stableJson(nextFicha)) {
      return {
        allowed: false,
        reason: 'Modo solo lectura en servidor: solo el responsable asignado puede editar o cambiar el estado de esta ficha.',
      };
    }
  }

  // 3. Regla estricta de tareas: cada perfil solo puede modificar/completar/eliminar SUS tareas
  const prevTaskMap = new Map(prevTasks.map((t) => [t.id, t]));
  const nextTaskMap = new Map(nextTasks.map((t) => [t.id, t]));

  for (const prevTask of prevTasks) {
    const updated = nextTaskMap.get(prevTask.id);
    if (!updated) {
      const deletedViaOwnFicha = Boolean(prevTask.fichaId && legallyDeletedFichaIds.has(prevTask.fichaId));
      if (prevTask.assigneeId !== session.uid && !deletedViaOwnFicha) {
        return {
          allowed: false,
          reason: 'No tienes permiso para eliminar tareas asignadas a otro miembro del equipo.',
        };
      }
      continue;
    }

    if (prevTask.assigneeId !== session.uid) {
      // Permitir únicamente sincronización pasiva del título si la ficha propia cambió, nunca estado ni dueño
      if (
        prevTask.status !== updated.status ||
        prevTask.completedAt !== updated.completedAt ||
        prevTask.title !== updated.title ||
        prevTask.assigneeId !== updated.assigneeId ||
        prevTask.dueDate !== updated.dueDate ||
        prevTask.cancelReason !== updated.cancelReason
      ) {
        return {
          allowed: false,
          reason: 'Solo la persona asignada a esta tarea puede completarla o modificarla.',
        };
      }
    }
  }

  // Verificar que tareas recién creadas para el otro perfil no nazcan ya marcadas como completadas
  for (const nextTask of nextTasks) {
    if (
      !prevTaskMap.has(nextTask.id) &&
      nextTask.assigneeId !== session.uid &&
      nextTask.status === 'completada'
    ) {
      return {
        allowed: false,
        reason: 'No puedes crear una tarea ya marcada como completada para otro perfil.',
      };
    }
  }

  // 4. Comentarios: evitar suplantación de autor en nuevos comentarios y borrado de comentarios ajenos
  const prevCommentMap = new Map(prevComments.map((c) => [c.id, c]));
  const nextCommentIds = new Set(nextComments.map((c) => c.id));

  for (const prevComment of prevComments) {
    if (!nextCommentIds.has(prevComment.id)) {
      const deletedViaOwnFicha = legallyDeletedFichaIds.has(prevComment.fichaId);
      if (prevComment.authorId !== session.uid && session.role !== 'admin' && !deletedViaOwnFicha) {
        return {
          allowed: false,
          reason: 'Solo el autor original o un administrador puede eliminar este comentario.',
        };
      }
    }
  }

  const sanitizedComments = nextComments.map((comment) => {
    const existed = prevCommentMap.get(comment.id);
    if (existed) {
      if (existed.authorId !== session.uid && session.role !== 'admin') {
        return existed;
      }
      return { ...comment, authorId: existed.authorId };
    }
    // Nuevo comentario: forzar authorId desde la sesión autenticada en servidor
    const officialAuthor = sanitizedProfiles.find((p) => p.id === session.uid);
    return {
      ...comment,
      authorId: session.uid,
      authorName: officialAuthor?.name || comment.authorName,
    };
  });

  // 5. Evitar creación de fichas nuevas asignadas al otro perfil ya marcadas como publicadas o aprobadas
  for (const nextFicha of nextFichas) {
    if (
      !prevFichaMap.has(nextFicha.id) &&
      nextFicha.assigneeId !== session.uid &&
      (nextFicha.stage === 'aprobada' || nextFicha.stage === 'publicada')
    ) {
      return {
        allowed: false,
        reason: 'No puedes crear una ficha ajena directamente como aprobada o publicada.',
      };
    }
  }

  return {
    allowed: true,
    sanitizedPayload: {
      ...incoming,
      profiles: sanitizedProfiles,
      comments: sanitizedComments,
    },
  };
}
