import { RhythmMeasure } from '../data/interactiveExercises';

export type StreakDifficulty = 'easy' | 'medium' | 'hard';

export type StreakVisualMode = 'grid' | 'notation';

export interface StreakPattern {
  id: string;
  difficulty: StreakDifficulty;
  /** Lista exata de posições em tempos de semínima (0.0 a 3.75 em 4/4) onde há ataque */
  hitBeats: number[];
  /** Passos da grade visual (8 passos = colcheias, 16 passos = semicolcheias) */
  gridSteps: boolean[];
  /** Representação em notação musical real (VexFlow) para exibição e avaliação */
  measure: RhythmMeasure;
}

export interface StreakRoundHistoryItem {
  roundNumber: number;
  pattern: StreakPattern;
  isCorrect: boolean;
  pointsEarned: number;
  avgErrorMs: number;
  reason?: string;
}

export interface StreakLeaderboardEntry {
  id: string;
  userName: string;
  bestScore: number;
  bestStreak: number;
  updatedAt: string;
}
