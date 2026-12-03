import { supabase, isSupabaseConfigured } from './supabase';
import {
  UserProfile,
  EditorialFicha,
  WeeklyTask,
  CompanyIntervention,
  ActivityEvent,
  Asset,
  FichaComment,
  ChannelDistribution,
} from '@/types/soulmar';

// ==============================================================================
// SILICON VALLEY SUPABASE DATA REPLICATION ENGINE (OFFLINE-FIRST + CDC REALTIME)
// ==============================================================================

export async function fetchAllSupabaseData(): Promise<{
  fichas: EditorialFicha[];
  tasks: WeeklyTask[];
  assets: Asset[];
  interventions: CompanyIntervention[];
  history: ActivityEvent[];
  comments: FichaComment[];
  profiles: UserProfile[];
} | null> {
  if (!supabase || !isSupabaseConfigured) return null;

  try {
    const [
      fichasRes,
      channelsRes,
      tasksRes,
      assetsRes,
      interventionsRes,
      historyRes,
      commentsRes,
      profilesRes,
    ] = await Promise.all([
      supabase.from('editorial_fichas').select('*').order('created_at', { ascending: false }),
      supabase.from('channel_distributions').select('*'),
      supabase.from('weekly_tasks').select('*').order('created_at', { ascending: false }),
      supabase.from('assets').select('*').order('created_at', { ascending: false }),
      supabase.from('company_interventions').select('*').order('created_at', { ascending: false }),
      supabase.from('activity_events').select('*').order('timestamp', { ascending: false }),
      supabase.from('ficha_comments').select('*').order('created_at', { ascending: false }),
      supabase.from('profiles').select('*'),
    ]);

    if (fichasRes.error) throw fichasRes.error;

    // Group channels by ficha_id
    const channelsByFicha: Record<string, Record<string, ChannelDistribution>> = {};
    if (channelsRes.data) {
      channelsRes.data.forEach((row: any) => {
        if (!channelsByFicha[row.ficha_id]) {
          channelsByFicha[row.ficha_id] = {};
        }
        channelsByFicha[row.ficha_id][row.channel_id] = {
          channelId: row.channel_id,
          status: row.status,
          scheduledDate: row.scheduled_date || undefined,
          scheduledTime: row.scheduled_time || undefined,
          publishedAt: row.published_at || undefined,
          publishedDate: row.published_date || undefined,
          publishedBy: row.published_by || undefined,
          publishedUrl: row.published_url || undefined,
          cancelledAt: row.cancelled_at || undefined,
          cancelledReason: row.cancelled_reason || undefined,
          customCopy: row.custom_copy || undefined,
          customHashtags: row.custom_hashtags || [],
          customCoverUrl: row.custom_cover_url || undefined,
        };
      });
    }

    const fichas: EditorialFicha[] = (fichasRes.data || []).map((row: any) => ({
      id: row.id,
      title: row.title,
      topic: row.topic || '',
      originalIdea: row.original_idea || '',
      hook: row.hook || '',
      subtitle: row.subtitle || '',
      description: row.description || '',
      hashtags: row.hashtags || [],
      format: row.format || 'Reel',
      assigneeId: row.assignee_id || 'rich-moshe',
      reviewerId: row.reviewer_id || 'mariana-caicedo',
      collaboratorIds: row.collaborator_ids || [],
      mainCoverAssetId: row.main_cover_asset_id || undefined,
      mainCoverUrl: row.main_cover_url || undefined,
      variantAssetIds: row.variant_asset_ids || [],
      attachedAssetIds: row.attached_asset_ids || [],
      stage: row.stage || 'planificacion',
      channels: channelsByFicha[row.id] || {},
      internalDueDate: row.internal_due_date || undefined,
      version: row.version || 1,
      changeRequestNote: row.change_request_note || undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));

    const tasks: WeeklyTask[] = (tasksRes.data || []).map((row: any) => ({
      id: row.id,
      title: row.title,
      assigneeId: row.assignee_id,
      dueDate: row.due_date,
      status: row.status,
      completedAt: row.completed_at || undefined,
      cancelledAt: row.cancelled_at || undefined,
      cancelReason: row.cancel_reason || undefined,
      fichaId: row.ficha_id || undefined,
      interventionId: row.intervention_id || undefined,
      isRolledOverToCurrentWeek: Boolean(row.is_rolled_over),
      createdAt: row.created_at,
    }));

    const assets: Asset[] = (assetsRes.data || []).map((row: any) => ({
      id: row.id,
      name: row.name,
      url: row.url,
      type: row.type,
      fileSize: row.file_size ? Number(row.file_size) : undefined,
      mimeType: row.mime_type || undefined,
      referencedFichaIds: row.referenced_ficha_ids || [],
      createdAt: row.created_at,
    }));

    const interventions: CompanyIntervention[] = (interventionsRes.data || []).map((row: any) => ({
      id: row.id,
      title: row.title,
      category: row.category,
      date: row.date,
      assigneeId: row.assignee_id,
      summary: row.summary,
      evidenceUrl: row.evidence_url || undefined,
      fichaId: row.ficha_id || undefined,
      createdAt: row.created_at,
    }));

    const history: ActivityEvent[] = (historyRes.data || []).map((row: any) => ({
      id: row.id,
      timestamp: row.timestamp,
      authorId: row.author_id,
      authorName: row.author_name,
      targetType: row.target_type,
      targetId: row.target_id,
      action: row.action,
      details: row.details,
      metadata: row.metadata || {},
    }));

    const comments: FichaComment[] = (commentsRes.data || []).map((row: any) => ({
      id: row.id,
      fichaId: row.ficha_id,
      authorId: row.author_id,
      authorName: row.author_name,
      text: row.text,
      type: row.type,
      createdAt: row.created_at,
    }));

    const profiles: UserProfile[] = (profilesRes.data || []).map((row: any) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      roleTitle: row.role_title,
      systemRole: row.system_role,
      avatarUrl: row.avatar_url,
    }));

    return {
      fichas,
      tasks,
      assets,
      interventions,
      history,
      comments,
      profiles: profiles.length > 0 ? profiles : [],
    };
  } catch (err) {
    console.warn('[Supabase] Failed to fetch initial data:', err);
    return null;
  }
}

// ------------------------------------------------------------------------------
// INDIVIDUAL MUTATION SYNCS (ASYNC BACKGROUND - NON-BLOCKING)
// ------------------------------------------------------------------------------

export async function dbUpsertFicha(ficha: EditorialFicha) {
  if (!supabase || !isSupabaseConfigured) return;
  try {
    const row = {
      id: ficha.id,
      title: ficha.title,
      topic: ficha.topic,
      original_idea: ficha.originalIdea,
      hook: ficha.hook,
      subtitle: ficha.subtitle,
      description: ficha.description,
      hashtags: ficha.hashtags,
      format: ficha.format,
      assignee_id: ficha.assigneeId,
      reviewer_id: ficha.reviewerId,
      collaborator_ids: ficha.collaboratorIds,
      main_cover_asset_id: ficha.mainCoverAssetId || null,
      main_cover_url: ficha.mainCoverUrl || null,
      variant_asset_ids: ficha.variantAssetIds,
      attached_asset_ids: ficha.attachedAssetIds,
      stage: ficha.stage,
      internal_due_date: ficha.internalDueDate || null,
      version: ficha.version,
      change_request_note: ficha.changeRequestNote || null,
      updated_at: new Date().toISOString(),
    };
    const { error: fErr } = await supabase.from('editorial_fichas').upsert(row);
    if (fErr) console.error('[Supabase] dbUpsertFicha error:', fErr);

    // Upsert channel distributions
    const channelRows = Object.values(ficha.channels).map((c) => ({
      ficha_id: ficha.id,
      channel_id: c.channelId,
      status: c.status,
      scheduled_date: c.scheduledDate || null,
      scheduled_time: c.scheduledTime || null,
      published_at: c.publishedAt || null,
      published_date: c.publishedDate || null,
      published_by: c.publishedBy || null,
      published_url: c.publishedUrl || null,
      cancelled_at: c.cancelledAt || null,
      cancelled_reason: c.cancelledReason || null,
      custom_copy: c.customCopy || null,
      custom_hashtags: c.customHashtags || [],
      custom_cover_url: c.customCoverUrl || null,
      updated_at: new Date().toISOString(),
    }));

    if (channelRows.length > 0) {
      await supabase.from('channel_distributions').upsert(channelRows, {
        onConflict: 'ficha_id,channel_id',
      });
      // Remove any distributions that were deselected from this ficha
      const activeIds = Object.keys(ficha.channels);
      await supabase
        .from('channel_distributions')
        .delete()
        .eq('ficha_id', ficha.id)
        .not('channel_id', 'in', `(${activeIds.join(',')})`);
    } else {
      await supabase
        .from('channel_distributions')
        .delete()
        .eq('ficha_id', ficha.id);
    }
  } catch (err) {
    console.error('[Supabase] dbUpsertFicha error:', err);
  }
}

export async function dbDeleteFicha(fichaId: string) {
  if (!supabase || !isSupabaseConfigured) return;
  try {
    await supabase.from('channel_distributions').delete().eq('ficha_id', fichaId);
    await supabase.from('ficha_comments').delete().eq('ficha_id', fichaId);
    const { error } = await supabase.from('editorial_fichas').delete().eq('id', fichaId);
    if (error) console.error('[Supabase] dbDeleteFicha error:', error);
  } catch (err) {
    console.error('[Supabase] dbDeleteFicha error:', err);
  }
}

export async function dbUpsertTask(task: WeeklyTask) {
  if (!supabase || !isSupabaseConfigured) return;
  try {
    const row = {
      id: task.id,
      title: task.title,
      assignee_id: task.assigneeId,
      due_date: task.dueDate,
      status: task.status,
      completed_at: task.completedAt || null,
      cancelled_at: task.cancelledAt || null,
      cancel_reason: task.cancelReason || null,
      ficha_id: task.fichaId || null,
      intervention_id: task.interventionId || null,
      is_rolled_over: Boolean(task.isRolledOverToCurrentWeek),
    };
    const { error } = await supabase.from('weekly_tasks').upsert(row);
    if (error) console.error('[Supabase] dbUpsertTask error:', error);
  } catch (err) {
    console.error('[Supabase] dbUpsertTask error:', err);
  }
}

export async function dbDeleteTask(taskId: string) {
  if (!supabase || !isSupabaseConfigured) return;
  try {
    await supabase.from('weekly_tasks').delete().eq('id', taskId);
  } catch (err) {
    console.error('[Supabase] dbDeleteTask error:', err);
  }
}

export async function dbUpsertIntervention(intervention: CompanyIntervention) {
  if (!supabase || !isSupabaseConfigured) return;
  try {
    const row = {
      id: intervention.id,
      title: intervention.title,
      category: intervention.category,
      date: intervention.date,
      assignee_id: intervention.assigneeId,
      summary: intervention.summary,
      evidence_url: intervention.evidenceUrl || null,
      ficha_id: intervention.fichaId || null,
    };
    const { error } = await supabase.from('company_interventions').upsert(row);
    if (error) console.error('[Supabase] dbUpsertIntervention error:', error);
  } catch (err) {
    console.error('[Supabase] dbUpsertIntervention error:', err);
  }
}

export async function dbUpsertAsset(asset: Asset) {
  if (!supabase || !isSupabaseConfigured) return;
  try {
    const row = {
      id: asset.id,
      name: asset.name,
      url: asset.url,
      type: asset.type,
      file_size: asset.fileSize || null,
      mime_type: asset.mimeType || null,
      referenced_ficha_ids: asset.referencedFichaIds || [],
    };
    const { error } = await supabase.from('assets').upsert(row);
    if (error) console.error('[Supabase] dbUpsertAsset error:', error);
  } catch (err) {
    console.error('[Supabase] dbUpsertAsset error:', err);
  }
}

export async function dbDeleteAsset(assetId: string) {
  if (!supabase || !isSupabaseConfigured) return;
  try {
    await supabase.from('assets').delete().eq('id', assetId);
  } catch (err) {
    console.error('[Supabase] dbDeleteAsset error:', err);
  }
}

export async function dbUpsertActivity(event: ActivityEvent) {
  if (!supabase || !isSupabaseConfigured) return;
  try {
    const row = {
      id: event.id,
      timestamp: event.timestamp,
      author_id: event.authorId,
      author_name: event.authorName,
      target_type: event.targetType,
      target_id: event.targetId,
      action: event.action,
      details: event.details,
      metadata: event.metadata || {},
    };
    const { error } = await supabase.from('activity_events').upsert(row);
    if (error) console.error('[Supabase] dbUpsertActivity error:', error);
  } catch (err) {
    console.error('[Supabase] dbUpsertActivity error:', err);
  }
}

export async function dbUpsertComment(comment: FichaComment) {
  if (!supabase || !isSupabaseConfigured) return;
  try {
    const row = {
      id: comment.id,
      ficha_id: comment.fichaId,
      author_id: comment.authorId,
      author_name: comment.authorName,
      text: comment.text,
      type: comment.type,
      created_at: comment.createdAt,
    };
    const { error } = await supabase.from('ficha_comments').upsert(row);
    if (error) console.error('[Supabase] dbUpsertComment error:', error);
  } catch (err) {
    console.error('[Supabase] dbUpsertComment error:', err);
  }
}

export async function dbDeleteComment(commentId: string) {
  if (!supabase || !isSupabaseConfigured) return;
  try {
    const { error } = await supabase.from('ficha_comments').delete().eq('id', commentId);
    if (error) console.error('[Supabase] dbDeleteComment error:', error);
  } catch (err) {
    console.error('[Supabase] dbDeleteComment error:', err);
  }
}

export async function dbUpsertProfile(profile: UserProfile) {
  if (!supabase || !isSupabaseConfigured) return;
  try {
    const row = {
      id: profile.id,
      name: profile.name,
      email: profile.email,
      role_title: profile.roleTitle,
      system_role: profile.systemRole,
      avatar_url: profile.avatarUrl,
      updated_at: new Date().toISOString(),
    };
    await supabase.from('profiles').upsert(row);
  } catch (err) {
    console.error('[Supabase] dbUpsertProfile error:', err);
  }
}
