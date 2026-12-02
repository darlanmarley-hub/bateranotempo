import { RhythmDuration, RhythmEvent, RhythmMeasure, getEventBeats } from './interactiveExercises';
import { StreakDifficulty, StreakPattern } from '../types/rhythmStreak';

const n = (duration: RhythmDuration, dots?: number): RhythmEvent =>
  dots ? { duration, dots } : { duration };

const r = (duration: RhythmDuration, dots?: number): RhythmEvent =>
  dots ? { duration, isRest: true, dots } : { duration, isRest: true };

/**
 * Células de 1 tempo (semínima = 1.0) com ataques explícitos em sub-tempos (0 = cabeça, 0.25, 0.5, 0.75)
 */
interface BeatCell {
  id: string;
  difficulty: StreakDifficulty;
  events: RhythmEvent[];
  /** Ataques relativos dentro do tempo (0..0.75) */
  localHits: number[];
}

const BEAT_CELLS: BeatCell[] = [
  // EASY: Semínimas, colcheias e pausas simples
  { id: 'q', difficulty: 'easy', events: [n('q')], localHits: [0] },
  { id: 'rq', difficulty: 'easy', events: [r('q')], localHits: [] },
  { id: 'e2', difficulty: 'easy', events: [n('8'), n('8')], localHits: [0, 0.5] },

  // MEDIUM: Contratempos e pausas de colcheia
  { id: 'r8e', difficulty: 'medium', events: [r('8'), n('8')], localHits: [0.5] },
  { id: 'er8', difficulty: 'medium', events: [n('8'), r('8')], localHits: [0] },

  // HARD: Semicolcheias, galopes e pontuações
  { id: 'e8s2', difficulty: 'hard', events: [n('8'), n('16'), n('16')], localHits: [0, 0.5, 0.75] },
  { id: 's2e8', difficulty: 'hard', events: [n('16'), n('16'), n('8')], localHits: [0, 0.25, 0.5] },
  { id: 'd8s', difficulty: 'hard', events: [n('8', 1), n('16')], localHits: [0, 0.75] },
  { id: 'sync', difficulty: 'hard', events: [n('16'), n('8'), n('16')], localHits: [0, 0.25, 0.75] },
];

function buildPatternFromCells(
  id: string,
  difficulty: StreakDifficulty,
  cells: BeatCell[],
): StreakPattern {
  const measure: RhythmMeasure = cells.flatMap((c) => c.events);
  const hitBeats: number[] = [];
  cells.forEach((cell, beatIdx) => {
    cell.localHits.forEach((lh) => {
      hitBeats.push(beatIdx + lh);
    });
  });

  // 8 passos para fácil/médio (colcheias), 16 passos para difícil (semicolcheias)
  const stepsCount = difficulty === 'hard' ? 16 : 8;
  const stepSize = 4 / stepsCount;
  const gridSteps = Array.from({ length: stepsCount }, (_, idx) => {
    const pos = idx * stepSize;
    return hitBeats.some((h) => Math.abs(h - pos) < 1e-4);
  });

  return {
    id,
    difficulty,
    hitBeats,
    gridSteps,
    measure,
  };
}

function generatePatternsForDifficulty(difficulty: StreakDifficulty): StreakPattern[] {
  const allowedCells = BEAT_CELLS.filter((c) => {
    if (difficulty === 'easy') return c.difficulty === 'easy';
    if (difficulty === 'medium') return c.difficulty === 'easy' || c.difficulty === 'medium';
    return true;
  });

  const patterns: StreakPattern[] = [];
  const seen = new Set<string>();
  let seed = 1;

  while (patterns.length < 40 && seed < 4000) {
    let rem = seed * 7 + (difficulty === 'medium' ? 3 : difficulty === 'hard' ? 5 : 1);
    const chosen: BeatCell[] = Array.from({ length: 4 }, () => {
      const idx = rem % allowedCells.length;
      rem = Math.floor(rem / allowedCells.length) + 1;
      return allowedCells[idx];
    });
    seed++;

    const totalHits = chosen.reduce((acc, c) => acc + c.localHits.length, 0);
    // Exige pelo menos 2 ataques e no máximo 10 para manter musicalidade
    if (totalHits < 2 || totalHits > 10) continue;

    // No médio e difícil, garante pelo menos 1 célula característica do nível
    if (difficulty === 'medium' && !chosen.some((c) => c.difficulty === 'medium')) continue;
    if (difficulty === 'hard' && !chosen.some((c) => c.difficulty === 'hard')) continue;

    const sig = chosen.map((c) => c.id).join('-');
    if (seen.has(sig)) continue;
    seen.add(sig);

    const pat = buildPatternFromCells(`streak-${difficulty}-${patterns.length + 1}`, difficulty, chosen);
    const beatSum = pat.measure.reduce((acc, ev) => acc + getEventBeats(ev), 0);
    if (Math.abs(beatSum - 4) < 1e-6) {
      patterns.push(pat);
    }
  }

  return patterns;
}

export const STREAK_PATTERNS_BY_DIFFICULTY: Record<StreakDifficulty, StreakPattern[]> = {
  easy: generatePatternsForDifficulty('easy'),
  medium: generatePatternsForDifficulty('medium'),
  hard: generatePatternsForDifficulty('hard'),
};

export function pickRandomStreakPattern(
  difficulty: StreakDifficulty,
  excludeId?: string,
): StreakPattern {
  const pool = STREAK_PATTERNS_BY_DIFFICULTY[difficulty];
  const filtered = excludeId && pool.length > 1 ? pool.filter((p) => p.id !== excludeId) : pool;
  return filtered[Math.floor(Math.random() * filtered.length)];
}
