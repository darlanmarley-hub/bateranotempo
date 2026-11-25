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
  /** For 'warmup', beats repeated in Left (R) and Right (L) side-by-side columns */
  warmupPattern?: ReadingBeat[];
  warmupRows?: number;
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
const QUINT5 = (): ReadingBeat =>
  b(
    Array.from({ length: 5 }, () => ({ dur: 0.2, fig: '16' as const, beam: 1 })),
    5
  );
const SEXT6 = (): ReadingBeat =>
  b(
    Array.from({ length: 6 }, () => ({ dur: 1 / 6, fig: '16' as const, beam: 1 })),
    6
  );

export const POLYRHYTHM_EXERCISES: PolyrhythmExercise[] = [
  {
    id: 'poly-1',
    number: 1,
    name: 'Polirritmia 01',
    ptName: 'Pulso × Semicolcheias',
    mode: 'dual',
    defaultBpm: 60,
    rows: [
      { repeats: 4, left: Q(), right: S4() },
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
    number: 2,
    name: 'Polirritmia 02',
    ptName: '1, 2, 3, 4 × Sextinas',
    mode: 'dual',
    defaultBpm: 153,
    rows: [
      { repeats: 4, leftLabel: 'Mão esquerda', rightLabel: 'Mão direita', left: Q(), right: SEXT6() },
      { repeats: 4, leftLabel: 'Mão esquerda', rightLabel: 'Mão direita', left: E2(), right: SEXT6() },
      { repeats: 4, leftLabel: 'Mão esquerda', rightLabel: 'Mão direita', left: TRIP3(), right: SEXT6() },
      { repeats: 4, leftLabel: 'Mão esquerda', rightLabel: 'Mão direita', left: S4(), right: SEXT6() },
      { repeats: 4, leftLabel: 'Mão direita', rightLabel: 'Mão esquerda', left: SEXT6(), right: Q() },
      { repeats: 4, leftLabel: 'Mão direita', rightLabel: 'Mão esquerda', left: SEXT6(), right: E2() },
      { repeats: 4, leftLabel: 'Mão direita', rightLabel: 'Mão esquerda', left: SEXT6(), right: TRIP3() },
      { repeats: 4, leftLabel: 'Mão direita', rightLabel: 'Mão esquerda', left: SEXT6(), right: S4() },
    ],
  },
  {
    id: 'poly-4',
    number: 3,
    name: 'Polirritmia 03',
    ptName: '1×2, 2×1, 3×2 e 2×3',
    mode: 'dual',
    defaultBpm: 120,
    rows: [
      { repeats: 4, left: Q(), right: E2() },
      { repeats: 4, left: E2(), right: Q() },
      { repeats: 4, left: TRIP3(), right: E2() },
      { repeats: 4, left: E2(), right: TRIP3() },
    ],
  },
  {
    id: 'poly-04',
    number: 4,
    name: 'Polirritmia 04',
    ptName: '3×4 e 4×3',
    mode: 'dual',
    defaultBpm: 90,
    rows: [
      { repeats: 4, leftLabel: 'Mão esquerda', rightLabel: 'Mão direita', left: TRIP3(), right: S4() },
      { repeats: 4, leftLabel: 'Mão esquerda', rightLabel: 'Mão direita', left: S4(), right: TRIP3() },
      { repeats: 4, leftLabel: 'Mão direita', rightLabel: 'Mão esquerda', left: S4(), right: TRIP3() },
      { repeats: 4, leftLabel: 'Mão direita', rightLabel: 'Mão esquerda', left: TRIP3(), right: S4() },
    ],
  },
  {
    id: 'poly-05',
    number: 5,
    name: 'Polirritmia 05',
    ptName: '2×5 e 3×5',
    mode: 'dual',
    defaultBpm: 80,
    rows: [
      { repeats: 4, left: E2(), right: QUINT5() },
      { repeats: 4, left: QUINT5(), right: E2() },
      { repeats: 4, left: TRIP3(), right: QUINT5() },
      { repeats: 4, left: QUINT5(), right: TRIP3() },
    ],
  },
  {
    id: 'poly-06',
    number: 6,
    name: 'Polirritmia 06',
    ptName: '4×5 e 4×6',
    mode: 'dual',
    defaultBpm: 75,
    rows: [
      { repeats: 4, left: S4(), right: QUINT5() },
      { repeats: 4, left: QUINT5(), right: S4() },
      { repeats: 4, left: S4(), right: SEXT6() },
      { repeats: 4, left: SEXT6(), right: S4() },
    ],
  },
  {
    id: 'poly-07',
    number: 7,
    name: 'Polirritmia 07',
    ptName: 'Escala 2, 3, 4, 5, 6',
    mode: 'dual',
    defaultBpm: 80,
    rows: [
      { repeats: 4, left: Q(), right: TRIP3() },
      { repeats: 4, left: E2(), right: TRIP3() },
      { repeats: 4, left: TRIP3(), right: S4() },
      { repeats: 4, left: S4(), right: QUINT5() },
      { repeats: 4, left: TRIP3(), right: SEXT6() },
    ],
  },
];
