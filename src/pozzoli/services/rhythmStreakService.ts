import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { safeLocalStorage, safeJsonParse, safeJsonStringify } from '../utils/storage';
import { StreakLeaderboardEntry } from '../types/rhythmStreak';

const LOCAL_STATS_KEY_PREFIX = 'pozzoli_rhythm_streak_stats_';

export interface LocalStreakStats {
  bestScore: number;
  bestStreak: number;
  gamesPlayed: number;
}

export function loadLocalStreakStats(userId: string): LocalStreakStats {
  const raw = safeLocalStorage.getItem(`${LOCAL_STATS_KEY_PREFIX}${userId}`);
  return safeJsonParse<LocalStreakStats>(raw, {
    bestScore: 0,
    bestStreak: 0,
    gamesPlayed: 0,
  });
}

export async function saveStreakResult(params: {
  userId: string;
  userName: string;
  score: number;
  streak: number;
}): Promise<LocalStreakStats> {
  const current = loadLocalStreakStats(params.userId);
  const next: LocalStreakStats = {
    bestScore: Math.max(current.bestScore, params.score),
    bestStreak: Math.max(current.bestStreak, params.streak),
    gamesPlayed: current.gamesPlayed + 1,
  };

  const serialized = safeJsonStringify(next);
  if (serialized) {
    safeLocalStorage.setItem(`${LOCAL_STATS_KEY_PREFIX}${params.userId}`, serialized);
  }

  if (isSupabaseConfigured && params.userId !== 'demo-user-localhost') {
    try {
      await supabase.from('rhythm_streak_scores').upsert(
        {
          user_id: params.userId,
          user_name: params.userName || 'Estudante',
          best_score: next.bestScore,
          best_streak: next.bestStreak,
          games_played: next.gamesPlayed,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' },
      );
    } catch {
      // Fallback local já salvo
    }
  }

  return next;
}

export async function fetchStreakLeaderboard(): Promise<StreakLeaderboardEntry[]> {
  if (!isSupabaseConfigured) return [];
  try {
    const { data, error } = await supabase
      .from('rhythm_streak_scores')
      .select('user_id, user_name, best_score, best_streak, updated_at')
      .order('best_score', { ascending: false })
      .limit(10);

    if (error || !data) return [];
    return data.map((row) => ({
      id: row.user_id,
      userName: row.user_name || 'Estudante',
      bestScore: row.best_score || 0,
      bestStreak: row.best_streak || 0,
      updatedAt: row.updated_at,
    }));
  } catch {
    return [];
  }
}
