import type { ReadingBeat } from './readingStudies';

export interface PolyrhythmRow {
  /** Optional repeat count when playing the full exercise sequentially */
  repeats?: number;
  leftLabel?: 'Mão esquerda' | 'Mão direita';
  rightLabel?: 'Mão esquerda' | 'Mão direita';
  left: ReadingBeat;
  right: ReadingBeat;
}

export interface PolyrhythmExercise {
  id: string;
  number: number;
  name: string;
  ptName: string;
  mode: 'warmup' | 'dual';
  defaultBpm: number;
  /** For 'warmup', each group is 16-16-16-16 + q(>) = 2 beats */
  warmupBlocks?: Array<{
    hand: 'R' | 'L';
    label: string;
    rows: number; // e.g. 4 rows x 2 groups
  }>;
  /** For 'dual', each row has simultaneous Left & Right beats */
  rows?: PolyrhythmRow[];
}

const b = (notes: ReadingBeat['notes'], tuplet?: ReadingBeat['tuplet']): ReadingBeat =>
  tuplet ? { tuplet, notes } : { notes };

const Q = (): ReadingBeat => b([{ dur: 1, fig: 'q' }]);
const E2 = (): ReadingBeat =>
  b([
    { dur: 0.5, fig: '8', beam: 1 },
    { dur: 0.5, fig: '8', beam: 1 },
  ]);
const TRIP3 = (): ReadingBeat =>
  b(
    [
      { dur: 1 / 3, fig: '8', beam: 1 },
      { dur: 1 / 3, fig: '8', beam: 1 },
      { dur: 1 / 3, fig: '8', beam: 1 },
    ],
    3
  );
const S4 = (): ReadingBeat =>
  b([
    { dur: 0.25, fig: '16', beam: 1 },
    { dur: 0.25, fig: '16', beam: 1 },
    { dur: 0.25, fig: '16', beam: 1 },
    { dur: 0.25, fig: '16', beam: 1 },
  ]);
const SEXT6 = (): ReadingBeat =>
  b(
    Array.from({ length: 6 }, () => ({ dur: 1 / 6, fig: '16' as const, beam: 1 })),
    6
  );

export const POLYRHYTHM_EXERCISES: PolyrhythmExercise[] = [
  {
    id: 'poly-warmup',
    number: 1,
    name: 'Aquecimento / Warm-up',
    ptName: '4 Semicolcheias + Semínima Acentuada (Mão Direita e Esquerda)',
    mode: 'warmup',
    defaultBpm: 80,
    warmupBlocks: [
      { hand: 'R', label: 'Bloco 1 — Mão Direita (R)', rows: 4 },
      { hand: 'L', label: 'Bloco 2 — Mão Esquerda (L)', rows: 4 },
    ],
  },
  {
    id: 'poly-1',
    number: 2,
    name: 'Polirritmia 01',
    ptName: 'Pulso na Mão Esquerda × Subdivisões de Semicolcheia na Direita',
    mode: 'dual',
    defaultBpm: 60,
    rows: [
      {
        repeats: 4,
        left: Q(),
        right: S4(),
      },
      {
        repeats: 4,
        left: Q(),
        right: b([
          { dur: 0.5, fig: '8', beam: 1 },
          { dur: 0.25, fig: '16', beam: 1 },
          { dur: 0.25, fig: '16', beam: 1 },
        ]),
      },
      {
        repeats: 4,
        left: Q(),
        right: b([
          { dur: 0.25, fig: '16', beam: 1 },
          { dur: 0.5, fig: '8', beam: 1 },
          { dur: 0.25, fig: '16', beam: 1 },
        ]),
      },
      {
        repeats: 4,
        left: Q(),
        right: b([
          { dur: 0.25, fig: '16', beam: 1 },
          { dur: 0.25, fig: '16', beam: 1 },
          { dur: 0.5, fig: '8', beam: 1 },
        ]),
      },
      {
        repeats: 4,
        left: Q(),
        right: b([
          { dur: 0.25, fig: '16', isRest: true },
          { dur: 0.25, fig: '16', beam: 1 },
          { dur: 0.25, fig: '16', beam: 1 },
          { dur: 0.25, fig: '16', beam: 1 },
        ]),
      },
      {
        repeats: 4,
        left: Q(),
        right: b([
          { dur: 0.75, fig: '8', dotted: true, beam: 1 },
          { dur: 0.25, fig: '16', beam: 1 },
        ]),
      },
    ],
  },
  {
    id: 'poly-1-b',
    number: 3,
    name: 'Polirritmia 02',
    ptName: '1, 2, 3, 4 × Sextinas (6) — Com Inversão de Mãos',
    mode: 'dual',
    defaultBpm: 153,
    rows: [
      { repeats: 4, leftLabel: 'Mão esquerda', rightLabel: 'Mão direita', left: Q(), right: SEXT6() },
      { repeats: 4, leftLabel: 'Mão esquerda', rightLabel: 'Mão direita', left: E2(), right: SEXT6() },
      { repeats: 4, leftLabel: 'Mão esquerda', rightLabel: 'Mão direita', left: TRIP3(), right: SEXT6() },
      { repeats: 4, leftLabel: 'Mão esquerda', rightLabel: 'Mão direita', left: S4(), right: SEXT6() },
      // Parte 2: inversão de mãos (como aos 10s do vídeo)
      { repeats: 4, leftLabel: 'Mão direita', rightLabel: 'Mão esquerda', left: SEXT6(), right: Q() },
      { repeats: 4, leftLabel: 'Mão direita', rightLabel: 'Mão esquerda', left: SEXT6(), right: E2() },
      { repeats: 4, leftLabel: 'Mão direita', rightLabel: 'Mão esquerda', left: SEXT6(), right: TRIP3() },
      { repeats: 4, leftLabel: 'Mão direita', rightLabel: 'Mão esquerda', left: SEXT6(), right: S4() },
    ],
  },
  {
    id: 'poly-4',
    number: 4,
    name: 'Polirritmia 03',
    ptName: '1×2, 2×1, 3×2 e 2×3 (Polirritmia Fundamental)',
    mode: 'dual',
    defaultBpm: 120,
    rows: [
      { repeats: 4, left: Q(), right: E2() },
      { repeats: 4, left: E2(), right: Q() },
      { repeats: 4, left: TRIP3(), right: E2() },
      { repeats: 4, left: E2(), right: TRIP3() },
    ],
  },
];
