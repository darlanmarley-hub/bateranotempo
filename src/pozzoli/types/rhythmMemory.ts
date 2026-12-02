import { RhythmEvent, RhythmMeasure } from '../data/interactiveExercises';

export type RhythmMemoryStageId = 1 | 2 | 3 | 4 | 5 | 6;

export type ExerciseFormatId =
  | 'identify'       // 1 - Identifique o padrão
  | 'memorize'       // 2 - Memorize e encontre
  | 'find_different' // 3 - Encontre a diferente
  | 'complete'       // 4 - Complete o padrão
  | 'listen'         // 5 - Ouça e identifique
  | 'time_challenge'; // 6 - Desafio contra o tempo

export type MasteryState =
  | 'not_started'
  | 'learning'
  | 'developing'
  | 'mastered'
  | 'consistent';

export interface RhythmPattern {
  id: string;
  code: string; // Ex: 'MR-01'
  name: string;
  stage: RhythmMemoryStageId;
  difficulty: number; // 1 a 6
  timeSignature: [number, number];
  subdivision: string;
  measures: RhythmMeasure[];
  totalBeats: number;
  category: string;
  elements: string[];
  explanation: string;
  /**
   * Índice do compasso e faixa de eventos que representam a parte ausente no Exercício 4 (Complete o Padrão).
   * A soma dos eventos da lacuna é usada para validar alternativas musicalmente equivalentes.
   */
  completionGap?: {
    measureIndex: number;
    startEventIndex: number;
    endEventIndex: number; // exclusivo
    distractorOptions: RhythmEvent[][];
  };
  /**
   * Variantes musicalmente válidas usadas como distratores nos exercícios 1, 2, 3 e 5.
   */
  distractorMeasures: RhythmMeasure[][];
}

export interface RhythmPatternMastery {
  patternId: string;
  state: MasteryState;
  correctCount: number;
  errorCount: number;
  distinctSessionsCorrect: string[]; // datas YYYY-MM-DD de acertos
  avgResponseMs: number;
  lastPracticedAt: string | null;
}

export interface RhythmReviewItem {
  patternId: string;
  nextReviewAt: string; // ISO
  intervalDays: number; // 0, 1, 3, 7, 14, 30
  repetitions: number;
  lastResult: 'correct' | 'wrong';
}

export interface RhythmAttemptRecord {
  id: string;
  patternId: string;
  format: ExerciseFormatId;
  stage: RhythmMemoryStageId;
  isCorrect: boolean;
  responseMs: number;
  createdAt: string;
}

export interface RhythmAchievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  unlockedAt: string | null;
}

export interface RhythmStageProgress {
  stage: RhythmMemoryStageId;
  unlocked: boolean;
  completed: boolean;
  bestAccuracy: number; // 0..100
  attemptsCount: number;
}

export interface RhythmMemoryUserState {
  points: number;
  level: number;
  streakDays: number;
  lastPracticeDate: string | null; // YYYY-MM-DD
  dailyGoalTarget: number;
  dailyCompletedCount: number;
  dailyCompletedDate: string | null;
  masteryByPattern: Record<string, RhythmPatternMastery>;
  reviewsByPattern: Record<string, RhythmReviewItem>;
  attempts: RhythmAttemptRecord[];
  achievements: Record<string, string>; // achievementId -> unlockedAt ISO
  stageProgress: Record<RhythmMemoryStageId, RhythmStageProgress>;
}

export interface StageDefinition {
  id: RhythmMemoryStageId;
  title: string;
  subtitle: string;
  description: string;
  minAccuracyToUnlockNext: number;
  minQuestions: number;
  exposureSeconds?: number[];
}
