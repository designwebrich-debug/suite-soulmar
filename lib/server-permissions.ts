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
 *    ningún usuario puede añadir terceros usuarios ni elevar su propio rol.
 * 2. Tareas: nadie puede cambiar el estado ni editar/eliminar una tarea existente
 *    asignada al otro perfil (solo el usuario asignado a esa tarea).
 * 3. Fichas:
 *    - Solo el rol `doctor` (Dra. Mariana Caicedo) puede aprobar una ficha nueva
 *      (cambiar stage a 'aprobada' o registrar aprobación clínica).
 *    - Ningún usuario puede modificar ni eliminar una ficha existente asignada
 *      exclusivamente al otro perfil (salvo que `doctor` esté aprobando/solicitando
 *      ajustes en revisión, o que el cliente no la haya alterado).
 * 4. Comentarios: todo comentario nuevo queda forzado a `authorId = session.uid`
 *    y solo su autor (o `admin`) puede eliminar un comentario existente.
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

  const prevProfiles = Array.isArray(prev.profiles) && prev.profiles.length > 0
    ? prev.profiles
    : OFFICIAL_PROFILES;
  const nextProfiles = Array.isArray(incoming.profiles) ? incoming.profiles : [];

  // 1. Validar y sanitizar perfiles (rol de sistema e identidad inmutables en servidor)
  const sanitizedProfiles: UserProfile[] = OFFICIAL_PROFILES.map((official) => {
    const prevP = prevProfiles.find((p) => p.id === official.id) || official;
    const nextP = nextProfiles.find((p) => p.id === official.id);
    if (!nextP) return prevP;

    // Solo puedes editar tu propio perfil (o admin sus etiquetas), jamás systemRole ni email
    const canEditThisProfile = session.uid === official.id || session.role === 'admin';
    if (!canEditThisProfile) {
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

  // 2. Regla estricta de tareas: cada perfil solo puede modificar/completar/eliminar SUS tareas
  const prevTaskMap = new Map(prevTasks.map((t) => [t.id, t]));
  const nextTaskMap = new Map(nextTasks.map((t) => [t.id, t]));

  for (const prevTask of prevTasks) {
    const updated = nextTaskMap.get(prevTask.id);
    if (!updated) {
      // Eliminación de tarea ajena bloqueada (salvo que la ficha vinculada haya sido eliminada legalmente)
      if (prevTask.assignedTo !== session.uid && session.role !== 'admin') {
        return {
          allowed: false,
          reason: 'No tienes permiso para eliminar tareas asignadas a otro miembro del equipo.',
        };
      }
      continue;
    }

    if (prevTask.assignedTo !== session.uid) {
      // No se permite cambiar estado ni campos de una tarea asignada al otro usuario
      if (
        prevTask.status !== updated.status ||
        prevTask.title !== updated.title ||
        prevTask.assignedTo !== updated.assignedTo ||
        prevTask.dueDate !== updated.dueDate
      ) {
        return {
          allowed: false,
          reason: 'Solo la persona asignada a esta tarea puede completarla o modificarla.',
        };
      }
    }
  }

  // 3. Regla estricta de fichas editoriales
  const prevFichaMap = new Map(prevFichas.map((f) => [f.id, f]));
  const nextFichaMap = new Map(nextFichas.map((f) => [f.id, f]));

  for (const prevFicha of prevFichas) {
    const nextFicha = nextFichaMap.get(prevFicha.id);

    if (!nextFicha) {
      // Solo el responsable o un admin puede eliminar una ficha existente
      if (prevFicha.assignedTo !== session.uid && session.role !== 'admin') {
        return {
          allowed: false,
          reason: 'Solo el responsable asignado o un administrador puede eliminar esta ficha.',
        };
      }
      continue;
    }

    const becameApproved = prevFicha.stage !== 'aprobada' && nextFicha.stage === 'aprobada';
    if (becameApproved && session.role !== 'doctor') {
      return {
        allowed: false,
        reason: 'Solo el perfil clínico (Doctora) está autorizado para aprobar una pieza editorial.',
      };
    }

    // Si la ficha pertenece a otro usuario y no hubo solo una acción clínica permitida de revisión/aprobación
    const isForeignFicha = prevFicha.assignedTo && prevFicha.assignedTo !== session.uid;
    if (isForeignFicha && stableJson(prevFicha) !== stableJson(nextFicha)) {
      const doctorReviewTransition =
        session.role === 'doctor' &&
        (prevFicha.stage === 'revision' || prevFicha.stage === 'aprobada') &&
        (nextFicha.stage === 'aprobada' || nextFicha.stage === 'produccion');

      if (!doctorReviewTransition && session.role !== 'admin') {
        return {
          allowed: false,
          reason: 'No tienes permiso para editar una ficha asignada a otro perfil.',
        };
      }
    }
  }

  // Fichas recién creadas: no pueden nacer directamente aprobadas si quien las crea no es doctor
  for (const nextFicha of nextFichas) {
    if (!prevFichaMap.has(nextFicha.id) && nextFicha.stage === 'aprobada' && session.role !== 'doctor') {
      return {
        allowed: false,
        reason: 'Solo el perfil clínico (Doctora) puede crear o marcar una ficha como aprobada.',
      };
    }
  }

  // 4. Comentarios: evitar suplantación de autor en nuevos comentarios y borrado de comentarios ajenos
  const prevCommentMap = new Map(prevComments.map((c) => [c.id, c]));
  const nextCommentIds = new Set(nextComments.map((c) => c.id));

  for (const prevComment of prevComments) {
    if (!nextCommentIds.has(prevComment.id)) {
      if (prevComment.authorId !== session.uid && session.role !== 'admin') {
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
      // No permitir alterar autor ni contenido de comentarios ajenos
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

  // 5. Verificar que las tareas nuevas no suplanten otro estado completado de otra persona
  for (const nextTask of nextTasks) {
    if (!prevTaskMap.has(nextTask.id) && nextTask.assignedTo !== session.uid && nextTask.status === 'hecha') {
      return {
        allowed: false,
        reason: 'No puedes crear una tarea ya marcada como completada para otro perfil.',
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
