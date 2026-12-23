import { hasSupabaseConfig, supabase } from '../lib/supabase';

export interface UserStudyStateRow {
  favorite_studies?: string[];
  studied_exercises?: string[];
  custom_schedules?: unknown[];
  completed_schedule_items?: string[];
  endurance_goals?: unknown[];
  samba_endurance_goals?: unknown[];
  custom_goals?: unknown[];
  drum_tunings?: Record<string, unknown>;
}

export interface CloudSavedGroovePayload {
  id: string;
  name: string;
  bpm: number;
  timeSignature: string;
  subdivision: number;
  beatSubdivisions?: number[];
  measureCount?: number;
  grid: unknown;
  sticking: unknown;
  createdAt: string;
}

let inFlightStatePromise: Promise<{ userId: string; state: UserStudyStateRow | null } | null> | null = null;
let cachedUserId: string | null = null;
let cachedState: UserStudyStateRow | null = null;

export function clearCloudSyncCache() {
  inFlightStatePromise = null;
  cachedUserId = null;
  cachedState = null;
}

export async function getCloudUserId(): Promise<string | null> {
  if (!hasSupabaseConfig) return null;
  try {
    const { data: { user } } = await supabase.auth.getUser();
    return user?.id ?? null;
  } catch {
    return null;
  }
}

export async function fetchUserStudyState(forceRefresh = false): Promise<{
  userId: string;
  state: UserStudyStateRow | null;
} | null> {
  if (!hasSupabaseConfig) return null;

  if (!forceRefresh && cachedUserId && cachedState) {
    return { userId: cachedUserId, state: cachedState };
  }

  if (!forceRefresh && inFlightStatePromise) {
    return inFlightStatePromise;
  }

  inFlightStatePromise = (async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;

      const { data, error } = await supabase
        .from('user_study_state')
        .select(
          'favorite_studies, studied_exercises, custom_schedules, completed_schedule_items, endurance_goals, samba_endurance_goals, custom_goals, drum_tunings'
        )
        .eq('user_id', user.id)
        .maybeSingle();

      if (error) {
        // Fallback: if table is not yet migrated, return favorite_studies from user_metadata
        const metaFavs = Array.isArray(user.user_metadata?.favorite_studies)
          ? (user.user_metadata.favorite_studies as string[])
          : undefined;
        return {
          userId: user.id,
          state: metaFavs ? { favorite_studies: metaFavs } : null,
        };
      }

      cachedUserId = user.id;
      cachedState = (data as UserStudyStateRow | null) ?? null;
      return { userId: user.id, state: cachedState };
    } catch {
      return null;
    } finally {
      inFlightStatePromise = null;
    }
  })();

  return inFlightStatePromise;
}

export async function saveUserStudyStatePatch(patch: Partial<UserStudyStateRow>): Promise<boolean> {
  if (!hasSupabaseConfig) return false;
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return false;

    cachedUserId = user.id;
    cachedState = { ...(cachedState || {}), ...patch };

    const { error } = await supabase.from('user_study_state').upsert(
      {
        user_id: user.id,
        ...patch,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );

    if (patch.favorite_studies !== undefined) {
      // Keep user_metadata mirror for backward compatibility
      void supabase.auth.updateUser({
        data: { favorite_studies: patch.favorite_studies },
      });
    }

    return !error;
  } catch {
    return false;
  }
}

export async function fetchCloudScores(): Promise<{
  ok: boolean;
  scores: CloudSavedGroovePayload[];
}> {
  if (!hasSupabaseConfig) return { ok: false, scores: [] };
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { ok: false, scores: [] };

    const { data, error } = await supabase
      .from('user_scores')
      .select(
        'local_id, name, bpm, time_signature, subdivision, beat_subdivisions, measure_count, grid, sticking, created_at'
      )
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      return { ok: false, scores: [] };
    }

    const mapped: CloudSavedGroovePayload[] = (data || []).map((row: Record<string, unknown>) => ({
      id: String(row.local_id || ''),
      name: String(row.name || 'Partitura'),
      bpm: Number(row.bpm || 90),
      timeSignature: String(row.time_signature || '4/4'),
      subdivision: Number(row.subdivision || 16),
      beatSubdivisions: Array.isArray(row.beat_subdivisions)
        ? (row.beat_subdivisions as number[])
        : undefined,
      measureCount: Number(row.measure_count || 1),
      grid: row.grid,
      sticking: row.sticking,
      createdAt: row.created_at
        ? new Date(String(row.created_at)).toLocaleDateString('pt-BR')
        : new Date().toLocaleDateString('pt-BR'),
    }));

    return { ok: true, scores: mapped };
  } catch {
    return { ok: false, scores: [] };
  }
}

export async function upsertCloudScore(score: CloudSavedGroovePayload): Promise<boolean> {
  if (!hasSupabaseConfig) return false;
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return false;

    const { error } = await supabase.from('user_scores').upsert(
      {
        user_id: user.id,
        local_id: score.id,
        name: score.name,
        bpm: score.bpm,
        time_signature: score.timeSignature,
        subdivision: score.subdivision,
        beat_subdivisions: score.beatSubdivisions ?? [],
        measure_count: score.measureCount ?? 1,
        grid: score.grid,
        sticking: score.sticking,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,local_id' }
    );

    return !error;
  } catch {
    return false;
  }
}

export async function saveDrumEqToCloud(eq: unknown): Promise<boolean> {
  const current = await fetchUserStudyState();
  const prevTunings = (current?.state?.drum_tunings || {}) as Record<string, unknown>;
  return saveUserStudyStatePatch({
    drum_tunings: { ...prevTunings, eq },
  });
}

export async function deleteCloudScore(localId: string): Promise<boolean> {
  if (!hasSupabaseConfig) return false;
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return false;

    const { error } = await supabase
      .from('user_scores')
      .delete()
      .eq('user_id', user.id)
      .eq('local_id', localId);

    return !error;
  } catch {
    return false;
  }
}

export async function saveDrumEqToCloud(eq: unknown): Promise<boolean> {
  const current = await fetchUserStudyState();
  const prevTunings = (current?.state?.drum_tunings || {}) as Record<string, unknown>;
  return saveUserStudyStatePatch({
    drum_tunings: { ...prevTunings, eq },
  });
}
