import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { safeLocalStorage, safeJsonParse, safeJsonStringify } from '../utils/storage';
import { RHYTHM_PATTERNS } from '../data/rhythmPatterns';
import {
  ExerciseFormatId,
  MasteryState,
  RhythmAttemptRecord,
  RhythmMemoryStageId,
  RhythmMemoryUserState,
  RhythmPatternMastery,
  RhythmReviewItem,
  RhythmStageProgress,
} from '../types/rhythmMemory';

const REVIEW_INTERVALS_DAYS = [0, 1, 3, 7, 14, 30];

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayIsoDate(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createInitialRhythmMemoryState(): RhythmMemoryUserState {
  const stageProgress: Record<RhythmMemoryStageId, RhythmStageProgress> = {
    1: { stage: 1, unlocked: true, completed: false, bestAccuracy: 0, attemptsCount: 0 },
    2: { stage: 2, unlocked: false, completed: false, bestAccuracy: 0, attemptsCount: 0 },
    3: { stage: 3, unlocked: false, completed: false, bestAccuracy: 0, attemptsCount: 0 },
    4: { stage: 4, unlocked: false, completed: false, bestAccuracy: 0, attemptsCount: 0 },
    5: { stage: 5, unlocked: false, completed: false, bestAccuracy: 0, attemptsCount: 0 },
    6: { stage: 6, unlocked: false, completed: false, bestAccuracy: 0, attemptsCount: 0 },
  };

  return {
    points: 0,
    level: 1,
    streakDays: 0,
    lastPracticeDate: null,
    dailyGoalTarget: 10,
    dailyCompletedCount: 0,
    dailyCompletedDate: null,
    masteryByPattern: {},
    reviewsByPattern: {},
    attempts: [],
    achievements: {},
    stageProgress,
  };
}

function getStorageKey(userId: string): string {
  return `pozzoli_rhythm_memory_state_${userId}`;
}

export function loadLocalRhythmMemoryState(userId: string): RhythmMemoryUserState {
  const raw = safeLocalStorage.getItem(getStorageKey(userId));
  const fallback = createInitialRhythmMemoryState();
  if (!raw) return fallback;
  const parsed = safeJsonParse<Partial<RhythmMemoryUserState>>(raw, {});
  return {
    ...fallback,
    ...parsed,
    stageProgress: {
      ...fallback.stageProgress,
      ...(parsed.stageProgress || {}),
    },
    masteryByPattern: parsed.masteryByPattern || {},
    reviewsByPattern: parsed.reviewsByPattern || {},
    attempts: Array.isArray(parsed.attempts) ? parsed.attempts : [],
    achievements: parsed.achievements || {},
  };
}

export function saveLocalRhythmMemoryState(
  userId: string,
  state: RhythmMemoryUserState,
): void {
  const serialized = safeJsonStringify(state);
  if (serialized) {
    safeLocalStorage.setItem(getStorageKey(userId), serialized);
  }
}

export function computeMasteryState(m: RhythmPatternMastery): MasteryState {
  const total = m.correctCount + m.errorCount;
  if (total === 0) return 'not_started';
  const accuracy = m.correctCount / total;

  // Nunca considerar dominado após apenas 1 acerto
  if (m.correctCount >= 4 && m.distinctSessionsCorrect.length >= 2 && accuracy >= 0.8) {
    return 'consistent';
  }
  if (m.correctCount >= 3 && accuracy >= 0.75) {
    return 'mastered';
  }
  if (m.correctCount >= 2) {
    return 'developing';
  }
  return 'learning';
}

export function computeLevel(points: number, masteredCount: number): number {
  return Math.max(1, 1 + Math.floor((points + masteredCount * 40) / 250));
}

export function applyAttemptToState(
  prev: RhythmMemoryUserState,
  params: {
    patternId: string;
    format: ExerciseFormatId;
    stage: RhythmMemoryStageId;
    isCorrect: boolean;
    responseMs: number;
  },
): { nextState: RhythmMemoryUserState; newlyUnlockedAchievements: string[] } {
  const today = getTodayIsoDate();
  const yesterday = getYesterdayIsoDate();
  const nowIso = new Date().toISOString();

  // 1. Streak & Daily Goal
  let streakDays = prev.streakDays;
  if (prev.lastPracticeDate !== today) {
    streakDays = prev.lastPracticeDate === yesterday ? prev.streakDays + 1 : 1;
  }
  const dailyCompletedCount =
    prev.dailyCompletedDate === today ? prev.dailyCompletedCount + 1 : 1;

  // 2. Mastery update
  const existingMastery: RhythmPatternMastery = prev.masteryByPattern[params.patternId] || {
    patternId: params.patternId,
    state: 'not_started',
    correctCount: 0,
    errorCount: 0,
    distinctSessionsCorrect: [],
    avgResponseMs: 0,
    lastPracticedAt: null,
  };

  const prevTotal = existingMastery.correctCount + existingMastery.errorCount;
  const newCorrect = existingMastery.correctCount + (params.isCorrect ? 1 : 0);
  const newError = existingMastery.errorCount + (params.isCorrect ? 0 : 1);
  const newAvgMs = Math.round(
    (existingMastery.avgResponseMs * prevTotal + params.responseMs) / (prevTotal + 1),
  );
  const distinctSessionsCorrect =
    params.isCorrect && !existingMastery.distinctSessionsCorrect.includes(today)
      ? [...existingMastery.distinctSessionsCorrect, today]
      : existingMastery.distinctSessionsCorrect;

  const updatedMastery: RhythmPatternMastery = {
    ...existingMastery,
    correctCount: newCorrect,
    errorCount: newError,
    distinctSessionsCorrect,
    avgResponseMs: newAvgMs,
    lastPracticedAt: nowIso,
    state: 'learning',
  };
  updatedMastery.state = computeMasteryState(updatedMastery);

  // 3. Spaced Repetition Review Schedule
  const prevReview = prev.reviewsByPattern[params.patternId];
  let nextIntervalDays = 0;
  let repetitions = prevReview?.repetitions || 0;

  if (params.isCorrect) {
    repetitions += 1;
    const idx = Math.min(REVIEW_INTERVALS_DAYS.length - 1, repetitions);
    nextIntervalDays = REVIEW_INTERVALS_DAYS[idx];
  } else {
    repetitions = 0;
    nextIntervalDays = 0; // Mesmo dia para reforço imediato
  }

  const nextReviewDate = new Date();
  if (nextIntervalDays > 0) {
    nextReviewDate.setDate(nextReviewDate.getDate() + nextIntervalDays);
  } else {
    // Mesmo dia (disponível imediatamente para revisão)
    nextReviewDate.setMinutes(nextReviewDate.getMinutes() - 1);
  }

  const updatedReview: RhythmReviewItem = {
    patternId: params.patternId,
    nextReviewAt: nextReviewDate.toISOString(),
    intervalDays: nextIntervalDays,
    repetitions,
    lastResult: params.isCorrect ? 'correct' : 'wrong',
  };

  // 4. Precision-focused points (retencao + acurácia > quantidade)
  let earnedPoints = 0;
  if (params.isCorrect) {
    const retentionBonus =
      updatedMastery.state === 'consistent'
        ? 15
        : updatedMastery.state === 'mastered'
          ? 10
          : 5;
    const speedBonus = params.responseMs <= 5000 ? 5 : 0;
    earnedPoints = 15 + retentionBonus + speedBonus;
  }

  // 5. Attempt log (keep latest 500 locally for real analytics)
  const attemptRecord: RhythmAttemptRecord = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    patternId: params.patternId,
    format: params.format,
    stage: params.stage,
    isCorrect: params.isCorrect,
    responseMs: params.responseMs,
    createdAt: nowIso,
  };

  const nextMasteryMap = {
    ...prev.masteryByPattern,
    [params.patternId]: updatedMastery,
  };

  const masteredTotal = Object.values(nextMasteryMap).filter(
    (m) => m.state === 'mastered' || m.state === 'consistent',
  ).length;

  const nextPoints = prev.points + earnedPoints;
  const nextLevel = computeLevel(nextPoints, masteredTotal);

  // 6. Achievements check
  const nextAchievements = { ...prev.achievements };
  const newlyUnlockedAchievements: string[] = [];

  const unlock = (id: string) => {
    if (!nextAchievements[id]) {
      nextAchievements[id] = nowIso;
      newlyUnlockedAchievements.push(id);
    }
  };

  if (masteredTotal >= 1) unlock('first_mastered');
  if (masteredTotal >= 10) unlock('ten_memorized');
  if (masteredTotal >= 25) unlock('twenty_five_memorized');
  if (masteredTotal >= RHYTHM_PATTERNS.length) unlock('fifty_mastered');
  if (streakDays >= 7) unlock('streak_7');
  if (streakDays >= 30) unlock('streak_30');

  const nextState: RhythmMemoryUserState = {
    ...prev,
    points: nextPoints,
    level: nextLevel,
    streakDays,
    lastPracticeDate: today,
    dailyCompletedCount,
    dailyCompletedDate: today,
    masteryByPattern: nextMasteryMap,
    reviewsByPattern: {
      ...prev.reviewsByPattern,
      [params.patternId]: updatedReview,
    },
    attempts: [attemptRecord, ...prev.attempts].slice(0, 500),
    achievements: nextAchievements,
  };

  return { nextState, newlyUnlockedAchievements };
}

export function applySessionSummaryToState(
  prev: RhythmMemoryUserState,
  params: {
    stage: RhythmMemoryStageId;
    format: ExerciseFormatId;
    accuracyPercent: number;
    questionsCount: number;
  },
): { nextState: RhythmMemoryUserState; unlockedNextStage: boolean; newlyUnlockedAchievements: string[] } {
  const nowIso = new Date().toISOString();
  const prevStage = prev.stageProgress[params.stage];
  const passed = params.questionsCount >= 5 && params.accuracyPercent >= 80;

  const updatedStage: RhythmStageProgress = {
    ...prevStage,
    completed: prevStage.completed || passed,
    bestAccuracy: Math.max(prevStage.bestAccuracy, Math.round(params.accuracyPercent)),
    attemptsCount: prevStage.attemptsCount + 1,
  };

  const nextStageProgress = {
    ...prev.stageProgress,
    [params.stage]: updatedStage,
  };

  let unlockedNextStage = false;
  if (passed && params.stage < 6) {
    const nextId = (params.stage + 1) as RhythmMemoryStageId;
    if (!nextStageProgress[nextId].unlocked) {
      nextStageProgress[nextId] = {
        ...nextStageProgress[nextId],
        unlocked: true,
      };
      unlockedNextStage = true;
    }
  }

  const nextAchievements = { ...prev.achievements };
  const newlyUnlockedAchievements: string[] = [];
  if (params.accuracyPercent === 100 && params.questionsCount >= 5 && !nextAchievements.precision_master) {
    nextAchievements.precision_master = nowIso;
    newlyUnlockedAchievements.push('precision_master');
  }
  if (
    params.format === 'time_challenge' &&
    params.accuracyPercent >= 85 &&
    params.questionsCount >= 5 &&
    !nextAchievements.speed_reader
  ) {
    nextAchievements.speed_reader = nowIso;
    newlyUnlockedAchievements.push('speed_reader');
  }

  return {
    nextState: {
      ...prev,
      stageProgress: nextStageProgress,
      achievements: nextAchievements,
    },
    unlockedNextStage,
    newlyUnlockedAchievements,
  };
}

/**
 * Sincroniza tentativa e domínio com o Supabase quando o usuário é autenticado e as tabelas existem.
 * Falha silenciosamente para não interromper o uso local caso a migração ainda não tenha sido aplicada.
 */
export async function syncAttemptToSupabase(
  userId: string,
  attempt: RhythmAttemptRecord,
  mastery: RhythmPatternMastery,
  review: RhythmReviewItem,
  newAchievements: string[],
): Promise<void> {
  if (!isSupabaseConfigured || userId === 'demo-user-localhost') return;

  try {
    await supabase.from('rhythm_attempts').insert({
      user_id: userId,
      pattern_id: attempt.patternId,
      format: attempt.format,
      stage: attempt.stage,
      is_correct: attempt.isCorrect,
      response_ms: attempt.responseMs,
    });

    await supabase.from('rhythm_mastery').upsert(
      {
        user_id: userId,
        pattern_id: mastery.patternId,
        mastery_state: mastery.state,
        correct_count: mastery.correctCount,
        error_count: mastery.errorCount,
        distinct_sessions: mastery.distinctSessionsCorrect,
        avg_response_ms: mastery.avgResponseMs,
        last_practiced_at: mastery.lastPracticedAt,
      },
      { onConflict: 'user_id,pattern_id' },
    );

    await supabase.from('rhythm_review_schedule').upsert(
      {
        user_id: userId,
        pattern_id: review.patternId,
        next_review_at: review.nextReviewAt,
        interval_days: review.intervalDays,
        repetitions: review.repetitions,
        last_result: review.lastResult,
      },
      { onConflict: 'user_id,pattern_id' },
    );

    if (newAchievements.length > 0) {
      await supabase.from('rhythm_achievements').upsert(
        newAchievements.map((achievementId) => ({
          user_id: userId,
          achievement_id: achievementId,
        })),
        { onConflict: 'user_id,achievement_id' },
      );
    }
  } catch (err) {
    console.warn('[RhythmMemory] Sync Supabase ignorado (modo local ativo):', err);
  }
}
