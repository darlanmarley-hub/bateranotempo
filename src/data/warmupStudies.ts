import type { PolyrhythmExercise } from './polyrhythmStudies';
import type { ReadingBeat } from './readingStudies';

const b = (notes: ReadingBeat['notes'], tuplet?: ReadingBeat['tuplet']): ReadingBeat =>
  tuplet ? { tuplet, notes } : { notes };

const S4_ACCENT_END = (): ReadingBeat[] => [
  b([
    { dur: 0.25, fig: '16', beam: 1 },
    { dur: 0.25, fig: '16', beam: 1 },
    { dur: 0.25, fig: '16', beam: 1 },
    { dur: 0.25, fig: '16', beam: 1 },
  ]),
  b([{ dur: 1, fig: 'q', accent: true }]),
];

const ACCENT_START_S4 = (): ReadingBeat[] => [
  b([{ dur: 1, fig: 'q', accent: true }]),
  b([
    { dur: 0.25, fig: '16', beam: 1 },
    { dur: 0.25, fig: '16', beam: 1 },
    { dur: 0.25, fig: '16', beam: 1 },
    { dur: 0.25, fig: '16', beam: 1 },
  ]),
];

const S8_ACCENT = (): ReadingBeat[] => [
  b([
    { dur: 0.25, fig: '16', beam: 1 },
    { dur: 0.25, fig: '16', beam: 1 },
    { dur: 0.25, fig: '16', beam: 1 },
    { dur: 0.25, fig: '16', beam: 1 },
  ]),
  b([
    { dur: 0.25, fig: '16', beam: 1 },
    { dur: 0.25, fig: '16', beam: 1 },
    { dur: 0.25, fig: '16', beam: 1 },
    { dur: 0.25, fig: '16', beam: 1 },
  ]),
  b([{ dur: 1, fig: 'q', accent: true }]),
];

const TRIP_ACCENT = (): ReadingBeat[] => [
  b(
    [
      { dur: 1 / 3, fig: '8', beam: 1 },
      { dur: 1 / 3, fig: '8', beam: 1 },
      { dur: 1 / 3, fig: '8', beam: 1 },
    ],
    3
  ),
  b([{ dur: 1, fig: 'q', accent: true }]),
];

const SEXT_ACCENT = (): ReadingBeat[] => [
  b(
    Array.from({ length: 6 }, () => ({ dur: 1 / 6, fig: '16' as const, beam: 1 })),
    6
  ),
  b([{ dur: 1, fig: 'q', accent: true }]),
];

const E_SS_ACCENT = (): ReadingBeat[] => [
  b([
    { dur: 0.5, fig: '8', beam: 1 },
    { dur: 0.25, fig: '16', beam: 1 },
    { dur: 0.25, fig: '16', beam: 1 },
  ]),
  b([{ dur: 1, fig: 'q', accent: true }]),
];

const SS_E_ACCENT = (): ReadingBeat[] => [
  b([
    { dur: 0.25, fig: '16', beam: 1 },
    { dur: 0.25, fig: '16', beam: 1 },
    { dur: 0.5, fig: '8', beam: 1 },
  ]),
  b([{ dur: 1, fig: 'q', accent: true }]),
];

const D8_S_ACCENT = (): ReadingBeat[] => [
  b([
    { dur: 0.75, fig: '8', dotted: true, beam: 1 },
    { dur: 0.25, fig: '16', beam: 1 },
  ]),
  b([{ dur: 1, fig: 'q', accent: true }]),
];

const S4_PAIR = (): ReadingBeat[] => [
  b([
    { dur: 0.25, fig: '16', beam: 1, accent: true },
    { dur: 0.25, fig: '16', beam: 1 },
    { dur: 0.25, fig: '16', beam: 1 },
    { dur: 0.25, fig: '16', beam: 1 },
  ]),
  b([
    { dur: 0.25, fig: '16', beam: 1, accent: true },
    { dur: 0.25, fig: '16', beam: 1 },
    { dur: 0.25, fig: '16', beam: 1 },
    { dur: 0.25, fig: '16', beam: 1 },
  ]),
];

const QUINT_ACCENT = (): ReadingBeat[] => [
  b(
    Array.from({ length: 5 }, () => ({ dur: 0.2, fig: '16' as const, beam: 1 })),
    5
  ),
  b([{ dur: 1, fig: 'q', accent: true }]),
];

export const WARMUP_EXERCISES: PolyrhythmExercise[] = [
  {
    id: 'poly-warmup',
    number: 1,
    name: 'Aquecimento 01',
    ptName: '4 Semicolcheias + Semínima',
    mode: 'warmup',
    defaultBpm: 80,
    warmupPattern: S4_ACCENT_END(),
    warmupRows: 4,
  },
  {
    id: 'warmup-02',
    number: 2,
    name: 'Aquecimento 02',
    ptName: 'Semínima + 4 Semicolcheias',
    mode: 'warmup',
    defaultBpm: 80,
    warmupPattern: ACCENT_START_S4(),
    warmupRows: 4,
  },
  {
    id: 'warmup-03',
    number: 3,
    name: 'Aquecimento 03',
    ptName: '8 Semicolcheias + Semínima',
    mode: 'warmup',
    defaultBpm: 75,
    warmupPattern: S8_ACCENT(),
    warmupRows: 4,
  },
  {
    id: 'warmup-04',
    number: 4,
    name: 'Aquecimento 04',
    ptName: 'Tercina + Semínima',
    mode: 'warmup',
    defaultBpm: 85,
    warmupPattern: TRIP_ACCENT(),
    warmupRows: 4,
  },
  {
    id: 'warmup-05',
    number: 5,
    name: 'Aquecimento 05',
    ptName: 'Sextina + Semínima',
    mode: 'warmup',
    defaultBpm: 75,
    warmupPattern: SEXT_ACCENT(),
    warmupRows: 4,
  },
  {
    id: 'warmup-06',
    number: 6,
    name: 'Aquecimento 06',
    ptName: 'Colcheia + 2 Semicolcheias',
    mode: 'warmup',
    defaultBpm: 85,
    warmupPattern: E_SS_ACCENT(),
    warmupRows: 4,
  },
  {
    id: 'warmup-07',
    number: 7,
    name: 'Aquecimento 07',
    ptName: '2 Semicolcheias + Colcheia',
    mode: 'warmup',
    defaultBpm: 85,
    warmupPattern: SS_E_ACCENT(),
    warmupRows: 4,
  },
  {
    id: 'warmup-08',
    number: 8,
    name: 'Aquecimento 08',
    ptName: 'Colcheia Pontuada + Semínima',
    mode: 'warmup',
    defaultBpm: 80,
    warmupPattern: D8_S_ACCENT(),
    warmupRows: 4,
  },
  {
    id: 'warmup-09',
    number: 9,
    name: 'Aquecimento 09',
    ptName: 'Semicolcheias Acentuadas por Mão',
    mode: 'warmup',
    defaultBpm: 85,
    warmupPattern: S4_PAIR(),
    warmupRows: 4,
  },
  {
    id: 'warmup-10',
    number: 10,
    name: 'Aquecimento 10',
    ptName: 'Quintina + Semínima',
    mode: 'warmup',
    defaultBpm: 75,
    warmupPattern: QUINT_ACCENT(),
    warmupRows: 4,
  },
];
