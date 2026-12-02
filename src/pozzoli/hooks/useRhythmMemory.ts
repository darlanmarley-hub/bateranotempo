import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { RHYTHM_PATTERNS } from '../data/rhythmPatterns';
import {
  applyAttemptToState,
  applySessionSummaryToState,
  createInitialRhythmMemoryState,
  getTodayIsoDate,
  loadLocalRhythmMemoryState,
  saveLocalRhythmMemoryState,
  syncAttemptToSupabase,
} from '../services/rhythmMemoryService';
import {
  ExerciseFormatId,
  RhythmMemoryStageId,
  RhythmMemoryUserState,
  RhythmPattern,
} from '../types/rhythmMemory';

export function useRhythmMemory() {
  const { user } = useAuth();
  const userId = user?.id || 'guest-local';
  const isLocalTestEnv =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      userId === 'demo-user-localhost');

  const withLocalUnlockedStages = useCallback(
    (loaded: RhythmMemoryUserState): RhythmMemoryUserState => {
      if (!isLocalTestEnv) return loaded;
      const nextProgress = { ...loaded.stageProgress };
      let changed = false;
      ([1, 2, 3, 4, 5, 6] as RhythmMemoryStageId[]).forEach((id) => {
        if (!nextProgress[id]?.unlocked) {
          nextProgress[id] = { ...nextProgress[id], unlocked: true };
          changed = true;
        }
      });
      return changed ? { ...loaded, stageProgress: nextProgress } : loaded;
    },
    [isLocalTestEnv],
  );

  const [state, setState] = useState<RhythmMemoryUserState>(() =>
    withLocalUnlockedStages(loadLocalRhythmMemoryState(userId)),
  );

  useEffect(() => {
    setState(withLocalUnlockedStages(loadLocalRhythmMemoryState(userId)));
  }, [userId, withLocalUnlockedStages]);

  const updateAndSave = useCallback(
    (updater: (prev: RhythmMemoryUserState) => RhythmMemoryUserState) => {
      setState((prev) => {
        const next = updater(prev);
        saveLocalRhythmMemoryState(userId, next);
        return next;
      });
    },
    [userId],
  );

  const recordAttempt = useCallback(
    (params: {
      patternId: string;
      format: ExerciseFormatId;
      stage: RhythmMemoryStageId;
      isCorrect: boolean;
      responseMs: number;
    }) => {
      let capturedNewAchievements: string[] = [];
      let capturedNextState: RhythmMemoryUserState | null = null;

      setState((prev) => {
        const { nextState, newlyUnlockedAchievements } = applyAttemptToState(prev, params);
        capturedNewAchievements = newlyUnlockedAchievements;
        capturedNextState = nextState;
        saveLocalRhythmMemoryState(userId, nextState);
        return nextState;
      });

      if (capturedNextState) {
        const st = capturedNextState as RhythmMemoryUserState;
        const latestAttempt = st.attempts[0];
        const mastery = st.masteryByPattern[params.patternId];
        const review = st.reviewsByPattern[params.patternId];
        if (latestAttempt && mastery && review) {
          syncAttemptToSupabase(
            userId,
            latestAttempt,
            mastery,
            review,
            capturedNewAchievements,
          );
        }
      }

      return capturedNewAchievements;
    },
    [userId],
  );

  const completeSession = useCallback(
    (params: {
      stage: RhythmMemoryStageId;
      format: ExerciseFormatId;
      accuracyPercent: number;
      questionsCount: number;
    }) => {
      let unlockedNextStage = false;
      updateAndSave((prev) => {
        const res = applySessionSummaryToState(prev, params);
        unlockedNextStage = res.unlockedNextStage;
        return res.nextState;
      });
      return unlockedNextStage;
    },
    [updateAndSave],
  );

  const unlockAllStagesForLocalTest = useCallback(() => {
    updateAndSave((prev) => {
      const nextProgress = { ...prev.stageProgress };
      ([1, 2, 3, 4, 5, 6] as RhythmMemoryStageId[]).forEach((id) => {
        nextProgress[id] = { ...nextProgress[id], unlocked: true };
      });
      return { ...prev, stageProgress: nextProgress };
    });
  }, [updateAndSave]);

  const resetProgressForLocalTest = useCallback(() => {
    const fresh = createInitialRhythmMemoryState();
    saveLocalRhythmMemoryState(userId, fresh);
    setState(fresh);
  }, [userId]);

  const stats = useMemo(() => {
    const totalPatterns = RHYTHM_PATTERNS.length;
    const masteryValues = Object.values(state.masteryByPattern);
    const studiedCount = masteryValues.filter((m) => m.state !== 'not_started').length;
    const masteredCount = masteryValues.filter(
      (m) => m.state === 'mastered' || m.state === 'consistent',
    ).length;
    const consistentCount = masteryValues.filter((m) => m.state === 'consistent').length;

    const nowMs = Date.now();
    const dueReviewPatterns: RhythmPattern[] = RHYTHM_PATTERNS.filter((p) => {
      const rev = state.reviewsByPattern[p.id];
      if (!rev) return false;
      return new Date(rev.nextReviewAt).getTime() <= nowMs;
    });

    const totalAttempts = state.attempts.length;
    const totalCorrect = state.attempts.filter((a) => a.isCorrect).length;
    const overallAccuracy =
      totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;

    const avgResponseMs =
      totalAttempts > 0
        ? Math.round(
            state.attempts.reduce((acc, a) => acc + a.responseMs, 0) / totalAttempts,
          )
        : 0;

    const today = getTodayIsoDate();
    const dailyCompleted =
      state.dailyCompletedDate === today ? state.dailyCompletedCount : 0;

    const progressPercent = Math.round((masteredCount / totalPatterns) * 100);

    return {
      totalPatterns,
      studiedCount,
      masteredCount,
      consistentCount,
      dueReviewCount: dueReviewPatterns.length,
      dueReviewPatterns,
      overallAccuracy,
      avgResponseMs,
      totalAttempts,
      dailyCompleted,
      progressPercent,
    };
  }, [state]);

  return {
    state,
    stats,
    recordAttempt,
    completeSession,
    unlockAllStagesForLocalTest,
    resetProgressForLocalTest,
  };
}
