export type RhythmDuration = 'w' | 'h' | 'q' | '8' | '16' | '32';

export interface RhythmEvent {
  duration: RhythmDuration;
  isRest?: boolean;
  dots?: number;
  tieToNext?: boolean;
  tuplet?: {
    numNotes: number;
    notesOccupied: number;
    start?: boolean;
    label?: number;
  };
}

export type RhythmMeasure = RhythmEvent[];

export interface InteractiveExercise {
  key: string;
  title: string;
  category: string;
  timeSignature: [number, number];
  defaultBpm: number;
  countInBeats: number;
  measures: RhythmMeasure[];
}

const n = (duration: RhythmDuration, dots?: number): RhythmEvent =>
  dots ? { duration, dots } : { duration };

const t = (duration: RhythmDuration, dots?: number): RhythmEvent =>
  dots ? { duration, dots, tieToNext: true } : { duration, tieToNext: true };

const r = (duration: RhythmDuration, dots?: number): RhythmEvent =>
  dots ? { duration, isRest: true, dots } : { duration, isRest: true };

const e2: RhythmEvent[] = [n('8'), n('8')];
const s2: RhythmEvent[] = [n('16'), n('16')];
const s4: RhythmEvent[] = [n('16'), n('16'), n('16'), n('16')];
const e8s2: RhythmEvent[] = [n('8'), n('16'), n('16')];
const s2e8: RhythmEvent[] = [n('16'), n('16'), n('8')];
const s1e8s1: RhythmEvent[] = [n('16'), n('8'), n('16')];
const r8e: RhythmEvent[] = [r('8'), n('8')];
const r8s2: RhythmEvent[] = [r('8'), n('16'), n('16')];
const s2r8: RhythmEvent[] = [n('16'), n('16'), r('8')];
const r16s3: RhythmEvent[] = [r('16'), n('16'), n('16'), n('16')];
const d8s: RhythmEvent[] = [n('8', 1), n('16')];
const sd8: RhythmEvent[] = [n('16'), n('8', 1)];
const e3: RhythmEvent[] = [n('8'), n('8'), n('8')];
const qe: RhythmEvent[] = [n('q'), n('8')];
const eq: RhythmEvent[] = [n('8'), n('q')];
const qs2: RhythmEvent[] = [n('q'), n('16'), n('16')];
const s2q: RhythmEvent[] = [n('16'), n('16'), n('q')];
const s2e2: RhythmEvent[] = [n('16'), n('16'), n('8'), n('8')];
const es2e: RhythmEvent[] = [n('8'), n('16'), n('16'), n('8')];
const e2s2: RhythmEvent[] = [n('8'), n('8'), n('16'), n('16')];
const s4e: RhythmEvent[] = [n('16'), n('16'), n('16'), n('16'), n('8')];
const es4: RhythmEvent[] = [n('8'), n('16'), n('16'), n('16'), n('16')];
const s2es2: RhythmEvent[] = [n('16'), n('16'), n('8'), n('16'), n('16')];
const s6: RhythmEvent[] = [n('16'), n('16'), n('16'), n('16'), n('16'), n('16')];
const r8e2: RhythmEvent[] = [r('8'), n('8'), n('8')];
const e2r8: RhythmEvent[] = [n('8'), n('8'), r('8')];
const r8er8: RhythmEvent[] = [r('8'), n('8'), r('8')];
const er8e: RhythmEvent[] = [n('8'), r('8'), n('8')];
const er8r8: RhythmEvent[] = [n('8'), r('8'), r('8')];
const r8q: RhythmEvent[] = [r('8'), n('q')];
const rqe: RhythmEvent[] = [r('q'), n('8')];
const rqr8: RhythmEvent[] = [r('q'), r('8')];
const rqs2: RhythmEvent[] = [r('q'), n('16'), n('16')];
const er8s2: RhythmEvent[] = [n('8'), r('8'), n('16'), n('16')];
const r8s2e: RhythmEvent[] = [r('8'), n('16'), n('16'), n('8')];
const r8es2: RhythmEvent[] = [r('8'), n('8'), n('16'), n('16')];
const r8s4: RhythmEvent[] = [r('8'), n('16'), n('16'), n('16'), n('16')];
const s2r8r8: RhythmEvent[] = [n('16'), n('16'), r('8'), r('8')];
const s2r8s2: RhythmEvent[] = [n('16'), n('16'), r('8'), n('16'), n('16')];
const r16s3e: RhythmEvent[] = [r('16'), n('16'), n('16'), n('16'), n('8')];
const r16s5: RhythmEvent[] = [r('16'), n('16'), n('16'), n('16'), n('16'), n('16')];
const tqs2: RhythmEvent[] = [t('q'), n('16'), n('16')];
const d8se: RhythmEvent[] = [n('8', 1), n('16'), n('8')];
const ed8s: RhythmEvent[] = [n('8'), n('8', 1), n('16')];
const d8ss2: RhythmEvent[] = [n('8', 1), n('16'), n('16'), n('16')];
const tup = (
  events: RhythmEvent[],
  numNotes = 3,
  notesOccupied = 2,
  label?: number,
): RhythmEvent[] =>
  events.map((ev, idx) => ({
    ...ev,
    tuplet: {
      numNotes,
      notesOccupied,
      start: idx === 0,
      ...(label !== undefined ? { label } : {}),
    },
  }));
const t3: RhythmEvent[] = tup([n('8'), n('8'), n('8')], 3, 2);
const t3q: RhythmEvent[] = tup([n('q'), n('q'), n('q')], 3, 2);
const s6t: RhythmEvent[] = tup(
  [n('16'), n('16'), n('16'), n('16'), n('16'), n('16')],
  6,
  4,
);
const d2: RhythmEvent[] = tup([n('8'), n('8')], 2, 3);
const d2s4: RhythmEvent[] = tup([n('16'), n('16'), n('16'), n('16')], 4, 6, 2);
const f4: RhythmEvent[] = [n('32'), n('32'), n('32'), n('32')];
const ef4: RhythmEvent[] = [n('8'), ...f4];
const f4e: RhythmEvent[] = [...f4, n('8')];
const s2f4: RhythmEvent[] = [n('16'), n('16'), ...f4];
const f4s2: RhythmEvent[] = [...f4, n('16'), n('16')];
const f8: RhythmEvent[] = [...f4, ...f4];
const f8e: RhythmEvent[] = [...f8, n('8')];
const s2f4e: RhythmEvent[] = [...s2, ...f4, n('8')];
const r68: RhythmEvent[] = [n('8'), r('8'), r('8'), r('q'), r('8')];
const r98: RhythmEvent[] = [n('8'), r('8'), r('8'), r('q'), r('8'), r('q'), r('8')];
const r128: RhythmEvent[] = [n('8'), r('8'), r('8'), r('q'), r('8'), r('h', 1)];

/**
 * Duração em tempos de semínima (quarter note = 1.0)
 */
export function getEventBeats(ev: RhythmEvent): number {
  const baseMap: Record<RhythmDuration, number> = {
    w: 4,
    h: 2,
    q: 1,
    '8': 0.5,
    '16': 0.25,
    '32': 0.125,
  };
  let beats = baseMap[ev.duration];
  if (ev.dots === 1) beats *= 1.5;
  if (ev.dots === 2) beats *= 1.75;
  if (ev.tuplet) beats *= ev.tuplet.notesOccupied / ev.tuplet.numNotes;
  return beats;
}

export const INTERACTIVE_EXERCISES: Record<string, InteractiveExercise> = {
  '1ª Série::Exercício 01 [2/4]': {
    key: '1ª Série::Exercício 01 [2/4]',
    title: 'Exercício 01 [2/4]',
    category: '1ª Série',
    timeSignature: [2, 4],
    defaultBpm: 60,
    countInBeats: 2,
    measures: [
      // Linha 1 (Compassos 1 a 11)
      [n('q'), n('q')],
      [n('q'), r('q')],
      [n('q'), n('8'), n('8')],
      [n('q'), r('q')],
      [n('8'), n('8'), n('q')],
      [n('q'), r('q')],
      [n('8'), n('8'), n('8'), n('8')],
      [n('8'), r('8'), r('q')],
      [n('8'), n('8'), n('8'), n('8')],
      [n('q'), n('8'), r('8')],
      [n('q'), n('8'), n('8')],

      // Linha 2 (Compassos 12 a 20)
      [n('8'), n('8'), n('8'), r('8')],
      [n('8'), n('8'), n('q')],
      [n('q'), n('8'), r('8')],
      [n('8'), n('8'), n('8'), n('8')],
      [n('8'), n('8'), n('8'), r('8')],
      [n('q'), n('8'), n('8')],
      [n('q'), n('8'), r('8')],
      [n('h')],
      [n('8'), n('8'), n('8'), r('8')],
    ],
  },

  '1ª Série::Exercício 02 [3/4]': {
    key: '1ª Série::Exercício 02 [3/4]',
    title: 'Exercício 02 [3/4]',
    category: '1ª Série',
    timeSignature: [3, 4],
    defaultBpm: 60,
    countInBeats: 3,
    measures: [
      // Grupo 1 (Compassos 1-2)
      [n('q'), n('q'), n('q')],
      [n('q'), r('q'), r('q')],
      // Grupo 2 (Compassos 3-4)
      [n('q'), n('q'), n('8'), n('8')],
      [n('q'), r('q'), r('q')],
      // Grupo 3 (Compassos 5-6)
      [n('q'), n('8'), n('8'), n('q')],
      [n('q'), r('q'), r('q')],
      // Grupo 4 (Compassos 7-8)
      [n('8'), n('8'), n('q'), n('q')],
      [n('q'), r('q'), r('q')],

      // Grupo 5 (Compassos 9-10)
      [n('q'), n('8'), n('8'), n('8'), n('8')],
      [n('8'), r('8'), r('q'), r('q')],
      // Grupo 6 (Compassos 11-12)
      [n('8'), n('8'), n('q'), n('8'), n('8')],
      [n('8'), r('8'), r('q'), r('q')],
      // Grupo 7 (Compassos 13-14)
      [n('8'), n('8'), n('8'), n('8'), n('q')],
      [n('8'), r('8'), r('q'), r('q')],
      // Grupo 8 (Compassos 15-16)
      [n('8'), n('8'), n('8'), n('8'), n('8'), n('8')],
      [n('8'), r('8'), r('q'), r('q')],

      // Grupo 9 (Compassos 17-18)
      [n('8'), n('8'), n('q'), n('q')],
      [n('8'), n('8'), n('8'), r('8'), r('q')],
      // Grupo 10 (Compassos 19-20)
      [n('8'), n('8'), n('q'), n('8'), n('8')],
      [n('8'), n('8'), n('8'), r('8'), r('q')],
      // Grupo 11 (Compassos 21-22)
      [n('q'), n('q'), n('8'), n('8')],
      [n('8'), n('8'), n('8'), r('8'), r('q')],
      // Grupo 12 (Compassos 23-24)
      [n('8'), n('8'), n('8'), n('8'), n('8'), n('8')],
      [n('8'), n('8'), n('8'), r('8'), r('q')],

      // Grupo 13 (Compassos 25-26)
      [n('h'), n('8'), n('8')],
      [n('8'), r('8'), r('q'), r('q')],
      // Grupo 14 (Compassos 27-28)
      [n('h'), n('8'), n('8')],
      [n('8'), n('8'), n('8'), r('8'), r('q')],
      // Grupo 15 (Compassos 29-30)
      [n('h', 1)],
      [n('8'), n('8'), n('8'), r('8'), r('q')],
      // Grupo 16 (Compassos 31-32)
      [n('q'), n('8'), n('8'), n('8'), n('8')],
      [n('h'), n('8'), r('8')],

      // Grupo 17 (Compassos 33-34)
      [n('h'), n('q')],
      [n('8'), n('8'), n('8'), n('8'), n('8'), r('8')],
      // Grupo 18 (Compassos 35-36)
      [n('8'), n('8'), n('8'), n('8'), n('8'), n('8')],
      [n('h'), n('8'), r('8')],
      // Grupo 19 (Compassos 37-38)
      [n('h', 1)],
      [n('8'), n('8'), n('8'), n('8'), n('8'), r('8')],
      // Grupo 20 (Compassos 39-40)
      [n('8'), n('8'), n('8'), n('8'), n('8'), n('8')],
      [n('8'), n('8'), n('8'), n('8'), n('8'), r('8')],
    ],
  },

  '1ª Série::Exercício 03 [4/4]': {
    key: '1ª Série::Exercício 03 [4/4]',
    title: 'Exercício 03 [4/4]',
    category: '1ª Série',
    timeSignature: [4, 4],
    defaultBpm: 60,
    countInBeats: 4,
    measures: [
      // Linha 1 (Compassos 1 a 6)
      [n('q'), n('q'), n('q'), n('q')],
      [n('q'), r('q'), r('h')],
      [n('q'), n('q'), n('q'), n('8'), n('8')],
      [n('q'), r('q'), r('h')],
      [n('q'), n('q'), n('8'), n('8'), n('q')],
      [n('q'), r('q'), r('h')],

      // Linha 2 (Compassos 7 a 12)
      [n('q'), n('8'), n('8'), n('q'), n('q')],
      [n('q'), r('q'), r('h')],
      [n('8'), n('8'), n('q'), n('q'), n('q')],
      [n('q'), r('q'), r('h')],
      [n('q'), n('q'), n('8'), n('8'), n('8'), n('8')],
      [n('q'), r('q'), r('h')],

      // Linha 3 (Compassos 13 a 18)
      [n('8'), n('8'), n('8'), n('8'), n('q'), n('q')],
      [n('q'), r('q'), r('h')],
      [n('q'), n('8'), n('8'), n('q'), n('8'), n('8')],
      [n('q'), r('q'), r('h')],
      [n('q'), n('8'), n('8'), n('8'), n('8'), n('q')],
      [n('q'), r('q'), r('h')],

      // Linha 4 (Compassos 19 a 24)
      [n('8'), n('8'), n('q'), n('8'), n('8'), n('q')],
      [n('q'), r('q'), r('h')],
      [n('8'), n('8'), n('8'), n('8'), n('8'), n('8'), n('8'), n('8')],
      [n('8'), r('8'), r('q'), r('h')],
      [n('h'), n('q'), n('q')],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 5 (Compassos 25 a 30)
      [n('h'), n('q'), n('8'), n('8')],
      [n('8'), r('8'), r('q'), r('h')],
      [n('h'), n('8'), n('8'), n('8'), n('8')],
      [n('8'), r('8'), r('q'), r('h')],
      [n('h'), n('q'), n('q')],
      [n('8'), n('8'), n('8'), n('8'), n('8'), r('8'), r('q')],
    ],
  },

  '2ª Série::Exercício 01 [2/4]': {
    key: '2ª Série::Exercício 01 [2/4]',
    title: 'Exercício 01 [2/4]',
    category: '2ª Série',
    timeSignature: [2, 4],
    defaultBpm: 60,
    countInBeats: 2,
    measures: [
      // Compassos 1 a 8
      [n('q'), ...s4],
      [n('8'), r('8'), r('q')],
      [...s4, n('q')],
      [n('8'), r('8'), r('q')],
      [...e2, ...s4],
      [n('8'), r('8'), r('q')],
      [...s4, ...e2],
      [n('8'), r('8'), r('q')],

      // Compassos 9 a 16
      [...s4, ...s4],
      [n('8'), r('8'), r('q')],
      [n('q'), n('q')],
      [...s4, n('8'), r('8')],
      [n('q'), ...s4],
      [...e2, n('8'), r('8')],
      [...s4, n('q')],
      [...e2, n('8'), r('8')],

      // Compassos 17 a 20
      [n('q'), ...e2],
      [...s4, n('8'), r('8')],
      [...e2, n('q')],
      [...s4, n('8'), r('8')],
    ],
  },

  '2ª Série::Exercício 02 [3/4]': {
    key: '2ª Série::Exercício 02 [3/4]',
    title: 'Exercício 02 [3/4]',
    category: '2ª Série',
    timeSignature: [3, 4],
    defaultBpm: 60,
    countInBeats: 3,
    measures: [
      // Grupo 1 (Compassos 1-2)
      [n('q'), n('q'), ...s4],
      [n('8'), r('8'), r('q'), r('q')],
      // Grupo 2 (Compassos 3-4)
      [n('q'), ...s4, n('q')],
      [n('8'), r('8'), r('q'), r('q')],
      // Grupo 3 (Compassos 5-6)
      [...s4, n('q'), n('q')],
      [n('8'), r('8'), r('q'), r('q')],

      // Grupo 4 (Compassos 7-8)
      [n('q'), ...s4, ...s4],
      [n('8'), r('8'), r('q'), r('q')],
      // Grupo 5 (Compassos 9-10)
      [n('q'), ...e2, ...s4],
      [n('8'), r('8'), r('q'), r('q')],
      // Grupo 6 (Compassos 11-12)
      [...e2, n('q'), ...s4],
      [n('8'), r('8'), r('q'), r('q')],

      // Grupo 7 (Compassos 13-14)
      [...s4, ...s4, ...e2],
      [n('8'), r('8'), r('q'), r('q')],
      // Grupo 8 (Compassos 15-16)
      [n('q'), ...s4, ...e2],
      [n('8'), r('8'), r('q'), r('q')],
      // Grupo 9 (Compassos 17-18)
      [...s4, n('q'), ...s4],
      [n('8'), r('8'), r('q'), r('q')],

      // Grupo 10 (Compassos 19-20)
      [...s4, n('q'), ...e2],
      [n('8'), r('8'), r('q'), r('q')],
      // Grupo 11 (Compassos 21-22)
      [...s4, ...e2, ...e2],
      [n('8'), r('8'), r('q'), r('q')],
      // Grupo 12 (Compassos 23-24)
      [...e2, ...e2, ...s4],
      [n('8'), r('8'), r('q'), r('q')],

      // Grupo 13 (Compassos 25-26)
      [...s4, ...e2, ...s4],
      [n('8'), r('8'), r('q'), r('q')],
      // Grupo 14 (Compassos 27-28)
      [...e2, ...s4, ...e2],
      [n('8'), r('8'), r('q'), r('q')],
      // Grupo 15 (Compassos 29-30)
      [n('h'), ...e2],
      [...s4, n('8'), r('8'), r('q')],
    ],
  },

  '2ª Série::Exercício 03 [4/4]': {
    key: '2ª Série::Exercício 03 [4/4]',
    title: 'Exercício 03 [4/4]',
    category: '2ª Série',
    timeSignature: [4, 4],
    defaultBpm: 60,
    countInBeats: 4,
    measures: [
      // Grupo 1 (Compassos 1-2)
      [n('q'), ...s4, n('q'), ...s4],
      [n('8'), r('8'), r('q'), r('h')],
      // Grupo 2 (Compassos 3-4)
      [n('q'), ...e2, n('q'), ...s4],
      [n('8'), r('8'), r('q'), r('h')],
      // Grupo 3 (Compassos 5-6)
      [n('q'), ...s4, n('q'), ...e2],
      [n('8'), r('8'), r('q'), r('h')],

      // Grupo 4 (Compassos 7-8)
      [...e2, n('q'), ...s4, n('q')],
      [n('8'), r('8'), r('q'), r('h')],
      // Grupo 5 (Compassos 9-10)
      [n('q'), n('q'), ...e2, ...s4],
      [n('8'), r('8'), r('q'), r('h')],
      // Grupo 6 (Compassos 11-12)
      [...e2, ...s4, n('q'), ...e2],
      [n('8'), r('8'), r('q'), r('h')],

      // Grupo 7 (Compassos 13-14)
      [...e2, ...e2, n('q'), ...s4],
      [n('8'), r('8'), r('q'), r('h')],
      // Grupo 8 (Compassos 15-16)
      [n('q'), ...e2, ...e2, ...s4],
      [n('8'), r('8'), r('q'), r('h')],
      // Grupo 9 (Compassos 17-18)
      [n('q'), ...e2, ...s4, ...e2],
      [n('8'), r('8'), r('q'), r('h')],

      // Grupo 10 (Compassos 19-20)
      [...e2, ...s4, ...e2, ...s4],
      [n('8'), r('8'), r('q'), r('h')],
      // Grupo 11 (Compassos 21-22)
      [...s4, ...e2, ...s4, ...e2],
      [n('8'), r('8'), r('q'), r('h')],
      // Grupo 12 (Compassos 23-24)
      [...e2, ...e2, ...e2, ...s4],
      [n('8'), r('8'), r('q'), r('h')],

      // Grupo 13 (Compassos 25-26)
      [...e2, ...e2, ...s4, ...e2],
      [n('8'), r('8'), r('q'), r('h')],
      // Grupo 14 (Compassos 27-28)
      [...e2, ...s4, ...s4, ...e2],
      [n('8'), r('8'), r('q'), r('h')],
      // Grupo 15 (Compassos 29-30)
      [...s4, ...e2, ...e2, ...s4],
      [n('8'), r('8'), r('q'), r('h')],

      // Grupo 16 (Compassos 31-32)
      [n('h'), n('q'), n('q')],
      [n('q'), ...s4, n('8'), r('8'), r('q')],
      // Grupo 17 (Compassos 33-34)
      [n('h'), n('q'), ...e2],
      [n('q'), ...s4, n('8'), r('8'), r('q')],
      // Grupo 18 (Compassos 35-36)
      [n('h'), ...e2, ...e2],
      [n('q'), ...s4, n('8'), r('8'), r('q')],

      // Grupo 19 (Compassos 37-38)
      [n('h'), ...s4, ...e2],
      [n('q'), ...e2, n('8'), r('8'), r('q')],
      // Grupo 20 (Compassos 39-40)
      [n('h'), ...s4, ...s4],
      [...e2, ...e2, n('8'), r('8'), r('q')],
    ],
  },

  '3ª Série::Exercício 01 [2/4]': {
    key: '3ª Série::Exercício 01 [2/4]',
    title: 'Exercício 01 [2/4]',
    category: '3ª Série',
    timeSignature: [2, 4],
    defaultBpm: 60,
    countInBeats: 2,
    measures: [
      // Grupo 1 (Compassos 1-2)
      [...e8s2, ...e2],
      [n('8'), r('8'), r('q')],
      // Grupo 2 (Compassos 3-4)
      [...e2, ...e8s2],
      [n('8'), r('8'), r('q')],
      // Grupo 3 (Compassos 5-6)
      [...e8s2, ...e8s2],
      [n('8'), r('8'), r('q')],
      // Grupo 4 (Compassos 7-8)
      [...e8s2, ...s4],
      [n('8'), r('8'), r('q')],

      // Grupo 5 (Compassos 9-10)
      [...s4, ...e8s2],
      [n('8'), r('8'), r('q')],
      // Grupo 6 (Compassos 11-12)
      [...s2e8, ...s2e8],
      [n('8'), r('8'), r('q')],
      // Grupo 7 (Compassos 13-14)
      [...s2e8, ...e2],
      [n('8'), r('8'), r('q')],
      // Grupo 8 (Compassos 15-16)
      [...e2, ...s2e8],
      [n('8'), r('8'), r('q')],

      // Grupo 9 (Compassos 17-18)
      [...s2e8, ...s4],
      [n('8'), r('8'), r('q')],
      // Grupo 10 (Compassos 19-20)
      [...s2e8, ...e8s2],
      [n('8'), r('8'), r('q')],
      // Grupo 11 (Compassos 21-22)
      [...e2, ...e2],
      [...e8s2, n('8'), r('8')],
      // Grupo 12 (Compassos 23-24)
      [...e8s2, ...e8s2],
      [...e2, n('8'), r('8')],

      // Grupo 13 (Compassos 25-26)
      [...s2e8, ...s2e8],
      [...e2, n('8'), r('8')],
      // Grupo 14 (Compassos 27-28)
      [...s4, ...e8s2],
      [...e2, n('8'), r('8')],
      // Grupo 15 (Compassos 29-30)
      [...s4, ...s2e8],
      [...e8s2, n('8'), r('8')],

      // Grupo 16 (Compassos 31-32)
      [...e8s2, ...s4],
      [...s2e8, n('8'), r('8')],
      // Grupo 17 (Compassos 33-34)
      [...e8s2, n('8'), r('8')],
      [...s2e8, n('8'), r('8')],
      // Grupo 18 (Compassos 35-36)
      [...s2e8, n('8'), r('8')],
      [...s2e8, n('8'), r('8')],

      // Grupo 19 (Compassos 37-38)
      [...e8s2, ...e8s2],
      [...s2e8, n('8'), r('8')],
      // Grupo 20 (Compassos 39-40)
      [...s4, ...e2],
      [...s2e8, n('8'), r('8')],
      // Grupo 21 (Compassos 41-42)
      [...s2e8, ...s2e8],
      [...s4, n('8'), r('8')],

      // Grupo 22 (Compassos 43-44)
      [...s2e8, ...e2],
      [...e8s2, n('8'), r('8')],
      // Grupo 23 (Compassos 45-46)
      [...s4, ...s2e8],
      [...s2e8, n('8'), r('8')],
      // Grupo 24 (Compassos 47-48)
      [...s2e8, ...s2e8],
      [...e8s2, n('8'), r('8')],
    ],
  },

  '3ª Série::Exercício 02 [3/4]': {
    key: '3ª Série::Exercício 02 [3/4]',
    title: 'Exercício 02 [3/4]',
    category: '3ª Série',
    timeSignature: [3, 4],
    defaultBpm: 60,
    countInBeats: 3,
    measures: [
      // Grupo 1 (Compassos 1-2)
      [...e8s2, ...e2, ...e2],
      [n('8'), r('8'), r('q'), r('q')],
      // Grupo 2 (Compassos 3-4)
      [...e8s2, ...e8s2, ...e2],
      [n('8'), r('8'), r('q'), r('q')],
      // Grupo 3 (Compassos 5-6)
      [...e8s2, ...e8s2, ...e8s2],
      [n('8'), r('8'), r('q'), r('q')],

      // Grupo 4 (Compassos 7-8)
      [...s4, ...e8s2, ...e2],
      [n('8'), r('8'), r('q'), r('q')],
      // Grupo 5 (Compassos 9-10)
      [...s4, ...s4, ...e8s2],
      [n('8'), r('8'), r('q'), r('q')],
      // Grupo 6 (Compassos 11-12)
      [...e8s2, ...e2, ...e8s2],
      [n('8'), r('8'), r('q'), r('q')],

      // Grupo 7 (Compassos 13-14)
      [...e8s2, ...s4, ...e8s2],
      [n('8'), r('8'), r('q'), r('q')],
      // Grupo 8 (Compassos 15-16)
      [...e2, ...e2, ...s2e8],
      [n('8'), r('8'), r('q'), r('q')],
      // Grupo 9 (Compassos 17-18)
      [...e2, ...s2e8, ...s2e8],
      [n('8'), r('8'), r('q'), r('q')],

      // Grupo 10 (Compassos 19-20)
      [...s2e8, ...s2e8, ...e8s2],
      [n('8'), r('8'), r('q'), r('q')],
      // Grupo 11 (Compassos 21-22)
      [...e8s2, ...e8s2, ...s2e8],
      [n('8'), r('8'), r('q'), r('q')],
      // Grupo 12 (Compassos 23-24)
      [...e8s2, ...s2e8, ...e8s2],
      [n('8'), r('8'), r('q'), r('q')],

      // Grupo 13 (Compassos 25-26)
      [...s2e8, ...e2, ...s2e8],
      [n('8'), r('8'), r('q'), r('q')],
      // Grupo 14 (Compassos 27-28)
      [...e8s2, ...s2e8, ...s4],
      [n('8'), r('8'), r('q'), r('q')],
      // Grupo 15 (Compassos 29-30)
      [...s4, ...s2e8, ...e8s2],
      [n('8'), r('8'), r('q'), r('q')],

      // Grupo 16 (Compassos 31-32)
      [...s2e8, ...s4, ...s2e8],
      [n('8'), r('8'), r('q'), r('q')],
      // Grupo 17 (Compassos 33-34)
      [...s4, ...e2, ...s2e8],
      [n('8'), r('8'), r('q'), r('q')],
      // Grupo 18 (Compassos 35-36)
      [...e8s2, ...e8s2, ...s2e8],
      [n('8'), r('8'), r('q'), r('q')],

      // Grupo 19 (Compassos 37-38)
      [...s1e8s1, ...s1e8s1, ...e2],
      [n('8'), r('8'), r('q'), r('q')],
      // Grupo 20 (Compassos 39-40)
      [...s4, ...s1e8s1, ...s1e8s1],
      [n('8'), r('8'), r('q'), r('q')],
      // Grupo 21 (Compassos 41-42)
      [...s4, ...s4, ...s1e8s1],
      [n('8'), r('8'), r('q'), r('q')],

      // Grupo 22 (Compassos 43-44)
      [...s1e8s1, ...s2e8, ...s2e8],
      [n('8'), r('8'), r('q'), r('q')],
      // Grupo 23 (Compassos 45-46)
      [n('h'), ...s1e8s1],
      [n('8'), r('8'), r('q'), r('q')],
      // Grupo 24 (Compassos 47-48)
      [...s1e8s1, ...s1e8s1, ...e8s2],
      [n('8'), r('8'), r('q'), r('q')],

      // Grupo 25 (Compassos 49-50)
      [...s1e8s1, ...e8s2, ...s2e8],
      [n('8'), r('8'), r('q'), r('q')],
    ],
  },

  '3ª Série::Exercício 03 [4/4]': {
    key: '3ª Série::Exercício 03 [4/4]',
    title: 'Exercício 03 [4/4]',
    category: '3ª Série',
    timeSignature: [4, 4],
    defaultBpm: 60,
    countInBeats: 4,
    measures: [
      // Grupo 1 (Compassos 1-2)
      [...e8s2, ...e2, ...e8s2, ...e2],
      [n('8'), r('8'), r('q'), r('h')],
      // Grupo 2 (Compassos 3-4)
      [...e2, ...e8s2, ...e2, ...e8s2],
      [n('8'), r('8'), r('q'), r('h')],
      // Grupo 3 (Compassos 5-6)
      [...e2, ...e8s2, ...e8s2, ...e2],
      [n('8'), r('8'), r('q'), r('h')],

      // Grupo 4 (Compassos 7-8)
      [...e8s2, ...e2, ...e2, ...e8s2],
      [n('8'), r('8'), r('q'), r('h')],
      // Grupo 5 (Compassos 9-10)
      [...e8s2, ...e8s2, ...e8s2, ...e2],
      [n('8'), r('8'), r('q'), r('h')],
      // Grupo 6 (Compassos 11-12)
      [...e2, ...e8s2, ...e2, ...s4],
      [n('8'), r('8'), r('q'), r('h')],

      // Grupo 7 (Compassos 13-14)
      [...e8s2, ...e2, ...s4, ...s4],
      [n('8'), r('8'), r('q'), r('h')],
      // Grupo 8 (Compassos 15-16)
      [...e2, ...e2, ...e8s2, ...s4],
      [n('8'), r('8'), r('q'), r('h')],
      // Grupo 9 (Compassos 17-18)
      [...e8s2, ...s4, ...e8s2, ...s4],
      [n('8'), r('8'), r('q'), r('h')],

      // Grupo 10 (Compassos 19-20)
      [...s4, ...e8s2, ...s4, ...e8s2],
      [n('8'), r('8'), r('q'), r('h')],
      // Grupo 11 (Compassos 21-22)
      [n('h'), ...e8s2, ...e8s2],
      [n('8'), r('8'), r('q'), r('h')],
      // Grupo 12 (Compassos 23-24)
      [...s2e8, ...s2e8, ...e2, ...e2],
      [n('8'), r('8'), r('q'), r('h')],

      // Grupo 13 (Compassos 25-26)
      [...s2e8, ...e2, ...s2e8, ...e2],
      [n('8'), r('8'), r('q'), r('h')],
      // Grupo 14 (Compassos 27-28)
      [...s2e8, ...e2, ...e2, ...s2e8],
      [n('8'), r('8'), r('q'), r('h')],
      // Grupo 15 (Compassos 29-30)
      [...s2e8, ...s2e8, ...s4, ...e2],
      [n('8'), r('8'), r('q'), r('h')],

      // Grupo 16 (Compassos 31-32)
      [...s2e8, ...s4, ...s2e8, ...s4],
      [n('8'), r('8'), r('q'), r('h')],
      // Grupo 17 (Compassos 33-34)
      [...s2e8, ...s4, ...s4, ...s2e8],
      [n('8'), r('8'), r('q'), r('h')],
      // Grupo 18 (Compassos 35-36)
      [...e8s2, ...s2e8, ...e8s2, ...s2e8],
      [n('8'), r('8'), r('q'), r('h')],

      // Grupo 19 (Compassos 37-38)
      [...e8s2, ...e8s2, ...s2e8, ...s2e8],
      [n('8'), r('8'), r('q'), r('h')],
      // Grupo 20 (Compassos 39-40)
      [...s4, ...s2e8, ...e2, ...e8s2],
      [n('8'), r('8'), r('q'), r('h')],
      // Grupo 21 (Compassos 41-42)
      [...e2, ...e8s2, n('8'), r('8'), ...s2e8],
      [n('8'), r('8'), r('q'), r('h')],

      // Grupo 22 (Compassos 43-44)
      [...e2, ...e2, ...e8s2, ...s2e8],
      [n('8'), r('8'), r('q'), r('h')],
      // Grupo 23 (Compassos 45-46)
      [...s4, ...e2, ...e8s2, ...s2e8],
      [n('8'), r('8'), r('q'), r('h')],
      // Grupo 24 (Compassos 47-48)
      [...s2e8, ...e8s2, ...e2, ...s4],
      [n('8'), r('8'), r('q'), r('h')],

      // Grupo 25 (Compassos 49-50)
      [...s2e8, ...s2e8, ...s2e8, ...s4],
      [n('8'), r('8'), r('q'), r('h')],
      // Grupo 26 (Compassos 51-52)
      [...s2e8, ...s2e8, ...e8s2, ...s4],
      [n('8'), r('8'), r('q'), r('h')],
      // Grupo 27 (Compassos 53-54)
      [n('h'), ...s2e8, ...s2e8],
      [n('8'), r('8'), r('q'), r('h')],

      // Grupo 28 (Compassos 55-56)
      [...s2e8, ...e8s2, ...s2e8, ...e8s2],
      [n('8'), r('8'), r('q'), r('h')],
      // Grupo 29 (Compassos 57-58)
      [...s4, ...e8s2, ...s2e8, ...s4],
      [n('8'), r('8'), r('q'), r('h')],
      // Grupo 30 (Compassos 59-60)
      [n('h', 1), ...s2e8],
      [n('8'), r('8'), r('q'), r('h')],
    ],
  },
  '4ª Série::Exercício 01 [2/4]': {
    key: '4ª Série::Exercício 01 [2/4]',
    title: 'Exercício 01 [2/4]',
    category: '4ª Série',
    timeSignature: [2, 4],
    defaultBpm: 60,
    countInBeats: 2,
    measures: [
      // Linha 1: Grupos 1-5 (Compassos 1-10)
      [r('q'), n('q')],
      [n('8'), r('8'), r('q')],
      [r('q'), ...e2],
      [n('8'), r('8'), r('q')],
      [r('q'), ...s4],
      [n('8'), r('8'), r('q')],
      [...r8e, ...r8e],
      [n('8'), r('8'), r('q')],
      [...r8e, ...e2],
      [n('8'), r('8'), r('q')],

      // Linha 2: Grupos 6-9 (Compassos 11-18)
      [...r8e, ...s4],
      [n('8'), r('8'), r('q')],
      [...r8s2, ...e2],
      [n('8'), r('8'), r('q')],
      [...r8s2, ...e8s2],
      [n('8'), r('8'), r('q')],
      [...r8s2, ...s4],
      [n('8'), r('8'), r('q')],

      // Linha 3: Grupos 10-13 (Compassos 19-26)
      [...r8e, ...r8s2],
      [n('8'), r('8'), r('q')],
      [...r8s2, ...r8s2],
      [n('8'), r('8'), r('q')],
      [r('q'), ...r8e],
      [n('8'), r('8'), r('q')],
      [r('q'), ...r8s2],
      [n('8'), r('8'), r('q')],

      // Linha 4: Grupos 14-17 (Compassos 27-34)
      [...s2r8, ...r8s2],
      [n('8'), r('8'), r('q')],
      [...r16s3, ...e2],
      [n('8'), r('8'), r('q')],
      [...e2, ...r16s3],
      [n('8'), r('8'), r('q')],
      [...r16s3, ...r16s3],
      [n('8'), r('8'), r('q')],

      // Linha 5: Grupos 18-21 (Compassos 35-42)
      [...e8s2, ...r16s3],
      [n('8'), r('8'), r('q')],
      [...s2r8, ...r16s3],
      [n('8'), r('8'), r('q')],
      [...r16s3, ...r8s2],
      [n('8'), r('8'), r('q')],
      [...r8e, ...r16s3],
      [n('8'), r('8'), r('q')],

      // Linha 6: Grupos 22-25 (Compassos 43-50)
      [...r16s3, ...r8e],
      [n('8'), r('8'), r('q')],
      [r('q'), ...r16s3],
      [n('8'), r('8'), r('q')],
      [...r16s3, ...s4],
      [n('8'), r('8'), r('q')],
      [...s2r8, ...r8s2],
      [...s2r8, r('q')],
    ],
  },
  '4ª Série::Exercício 02 [3/4]': {
    key: '4ª Série::Exercício 02 [3/4]',
    title: 'Exercício 02 [3/4]',
    category: '4ª Série',
    timeSignature: [3, 4],
    defaultBpm: 60,
    countInBeats: 3,
    measures: [
      // Linha 1: Grupos 1-4 (Compassos 1-8)
      [r('q'), r('q'), n('q')],
      [n('q'), r('q'), r('q')],
      [r('q'), n('q'), ...e2],
      [n('q'), r('q'), r('q')],
      [n('q'), r('q'), ...e2],
      [n('q'), r('q'), r('q')],
      [r('q'), r('q'), ...e2],
      [n('q'), r('q'), r('q')],

      // Linha 2: Grupos 5-8 (Compassos 9-16)
      [...e2, r('q'), ...e2],
      [n('q'), r('q'), r('q')],
      [...r8e, ...e2, ...e2],
      [n('8'), r('8'), r('q'), r('q')],
      [r('q'), ...r8e, ...e2],
      [n('8'), r('8'), r('q'), r('q')],
      [r('q'), r('q'), ...r8e],
      [n('8'), r('8'), r('q'), r('q')],

      // Linha 3: Grupos 9-12 (Compassos 17-24)
      [r('q'), r('q'), ...s4],
      [n('8'), r('8'), r('q'), r('q')],
      [...r8e, ...r8e, ...s4],
      [n('8'), r('8'), r('q'), r('q')],
      [...s4, ...r8e, ...r8e],
      [n('8'), r('8'), r('q'), r('q')],
      [...e8s2, n('8'), r('8'), ...r8e],
      [n('8'), r('8'), r('q'), r('q')],

      // Linha 4: Grupos 13-15 (Compassos 25-30)
      [r('q'), ...s4, ...r8e],
      [n('8'), r('8'), r('q'), r('q')],
      [r('q'), r('q'), ...r8s2],
      [n('8'), r('8'), r('q'), r('q')],
      [r('q'), ...r8s2, ...e8s2],
      [n('8'), r('8'), r('q'), r('q')],

      // Linha 5: Grupos 16-18 (Compassos 31-36)
      [...r8s2, ...e2, ...r8s2],
      [n('8'), r('8'), r('q'), r('q')],
      [...r8s2, n('8'), r('8'), ...r8s2],
      [n('8'), r('8'), r('q'), r('q')],
      [...s2e8, ...r8e, ...r8s2],
      [n('8'), r('8'), r('q'), r('q')],

      // Linha 6: Grupos 19-21 (Compassos 37-42)
      [...r8s2, ...r8s2, ...r8s2],
      [n('8'), r('8'), r('q'), r('q')],
      [...s2r8, ...s2r8, ...s2r8],
      [n('8'), r('8'), r('q'), r('q')],
      [...s2r8, r('q'), ...r8s2],
      [n('8'), r('8'), r('q'), r('q')],

      // Linha 7: Grupos 22-24 (Compassos 43-48)
      [r('q'), ...s2r8, ...r8s2],
      [n('8'), r('8'), r('q'), r('q')],
      [n('q'), ...r16s3, ...r16s3],
      [n('8'), r('8'), r('q'), r('q')],
      [...r16s3, ...r16s3, ...r16s3],
      [n('8'), r('8'), r('q'), r('q')],

      // Linha 8: Grupos 25-27 (Compassos 49-54)
      [r('q'), r('q'), ...r16s3],
      [n('8'), r('8'), r('q'), r('q')],
      [...r16s3, ...r8s2, ...r8e],
      [n('8'), r('8'), r('q'), r('q')],
      [...r8s2, r('q'), ...r16s3],
      [n('8'), r('8'), r('q'), r('q')],

      // Linha 9: Grupos 28-30 (Compassos 55-60)
      [...r8e, ...r8s2, ...r16s3],
      [n('8'), r('8'), r('q'), r('q')],
      [...r16s3, r('q'), ...r8s2],
      [n('8'), r('8'), r('q'), r('q')],
      [...s2e8, r('q'), ...r16s3],
      [n('8'), r('8'), r('q'), r('q')],
    ],
  },
  '4ª Série::Exercício 03 [4/4]': {
    key: '4ª Série::Exercício 03 [4/4]',
    title: 'Exercício 03 [4/4]',
    category: '4ª Série',
    timeSignature: [4, 4],
    defaultBpm: 60,
    countInBeats: 4,
    measures: [
      // Linha 1: Grupos 1-4 (Compassos 1-8)
      [r('q'), n('q'), r('q'), n('q')],
      [n('q'), r('q'), r('h')],
      [r('q'), ...e2, r('q'), ...e2],
      [n('q'), r('q'), r('h')],
      [r('q'), n('q'), n('q'), r('q')],
      [n('q'), r('q'), r('h')],
      [r('q'), ...e2, ...e2, r('q')],
      [n('q'), r('q'), r('h')],

      // Linha 2: Grupos 5-8 (Compassos 9-16)
      [r('h'), r('q'), ...e2],
      [n('8'), r('8'), r('q'), r('h')],
      [...e2, r('q'), r('q'), ...e2],
      [n('8'), r('8'), r('q'), r('h')],
      [...r8e, ...r8e, ...r8e, ...r8e],
      [n('8'), r('8'), r('q'), r('h')],
      [r('q'), ...r8e, ...r8e, ...r8e],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 3: Grupos 9-12 (Compassos 17-24)
      [r('h'), ...r8e, ...r8e],
      [n('8'), r('8'), r('q'), r('h')],
      [r('h'), r('q'), ...r8e],
      [n('8'), r('8'), r('q'), r('h')],
      [r('h'), ...r8e, ...e2],
      [n('8'), r('8'), r('q'), r('h')],
      [r('q'), ...r8e, ...e2, ...r8e],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 4: Grupos 13-16 (Compassos 25-32)
      [r('q'), ...r8e, ...e2, ...e2],
      [n('8'), r('8'), r('q'), r('h')],
      [...e2, r('q'), ...r8e, ...e2],
      [n('8'), r('8'), r('q'), r('h')],
      [...r8e, ...r8e, ...e2, ...r8e],
      [n('8'), r('8'), r('q'), r('h')],
      [...r8e, r('q'), r('q'), ...r8e],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 5: Grupos 17-19 (Compassos 33-38)
      [r('q'), ...r8e, r('q'), ...r8e],
      [n('8'), r('8'), r('q'), r('h')],
      [r('q'), ...s4, n('8'), r('8'), ...r8e],
      [n('8'), r('8'), r('q'), r('h')],
      [...r8e, ...e2, ...r8e, ...s4],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 6: Grupos 20-22 (Compassos 39-44)
      [r('q'), ...r8e, ...r8e, ...s4],
      [n('8'), r('8'), r('q'), r('h')],
      [r('h'), r('q'), ...r8s2],
      [n('8'), r('8'), r('q'), r('h')],
      [r('q'), ...r8s2, ...s2r8, ...r8s2],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 7: Grupos 23-25 (Compassos 45-50)
      [...r8s2, n('8'), r('8'), r('q'), ...r8s2],
      [n('8'), r('8'), r('q'), r('h')],
      [...r8s2, ...e2, ...r8s2, ...e2],
      [n('8'), r('8'), r('q'), r('h')],
      [r('h'), ...r8s2, ...s4],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 8: Grupos 26-28 (Compassos 51-56)
      [...r8s2, ...r8s2, ...s2e8, ...s4],
      [n('8'), r('8'), r('q'), r('h')],
      [...s2e8, n('8'), r('8'), ...r8s2, ...r8s2],
      [n('8'), r('8'), r('q'), r('h')],
      [...r8s2, ...s4, ...r8e, ...e2],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 9: Grupos 29-31 (Compassos 57-62)
      [...r8s2, r('q'), r('q'), ...r8s2],
      [n('8'), r('8'), r('q'), r('h')],
      [n('q'), ...r16s3, n('q'), ...r16s3],
      [n('8'), r('8'), r('q'), r('h')],
      [...r16s3, ...r16s3, ...r8e, ...e2],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 10: Grupos 32-34 (Compassos 63-68)
      [...r8e, ...e2, ...r8e, ...r16s3],
      [n('8'), r('8'), r('q'), r('h')],
      [...r16s3, n('8'), r('8'), r('q'), ...r16s3],
      [n('8'), r('8'), r('q'), r('h')],
      [...r8s2, n('8'), r('8'), r('q'), ...r16s3],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 11: Grupos 35-37 (Compassos 69-74)
      [...r8e, ...r16s3, ...r8e, ...r16s3],
      [n('8'), r('8'), r('q'), r('h')],
      [...r8s2, ...r16s3, ...r8s2, ...r16s3],
      [n('8'), r('8'), r('q'), r('h')],
      [...r16s3, ...e2, ...r16s3, ...e2],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 12: Grupos 38-40 (Compassos 75-80)
      [...r16s3, ...s2e8, ...r8e, ...r8e],
      [n('8'), r('8'), r('q'), r('h')],
      [r('h'), r('q'), ...r16s3],
      [n('8'), r('8'), r('q'), r('h')],
      [...r16s3, ...r8s2, ...r8e, ...r16s3],
      [n('8'), r('8'), r('q'), r('h')],
    ],
  },
  '5ª Série::Exercício 01 [2/4]': {
    key: '5ª Série::Exercício 01 [2/4]',
    title: 'Exercício 01 [2/4]',
    category: '5ª Série',
    timeSignature: [2, 4],
    defaultBpm: 60,
    countInBeats: 2,
    measures: [
      // Linha 1: Grupos 1-4 (Compassos 1-8)
      [n('q'), ...d8s],
      [n('8'), r('8'), r('q')],
      [...d8s, ...d8s],
      [n('8'), r('8'), r('q')],
      [r('q'), ...d8s],
      [n('8'), r('8'), r('q')],
      [...d8s, ...e2],
      [n('8'), r('8'), r('q')],

      // Linha 2: Grupos 5-8 (Compassos 9-16)
      [...d8s, ...s4],
      [n('8'), r('8'), r('q')],
      [...s4, ...d8s],
      [n('8'), r('8'), r('q')],
      [...e8s2, ...d8s],
      [n('8'), r('8'), r('q')],
      [...s2e8, ...d8s],
      [n('8'), r('8'), r('q')],

      // Linha 3: Grupos 9-12 (Compassos 17-24)
      [...r8e, ...d8s],
      [n('8'), r('8'), r('q')],
      [...r8s2, ...d8s],
      [n('8'), r('8'), r('q')],
      [...r16s3, ...d8s],
      [n('8'), r('8'), r('q')],
      [...s1e8s1, ...d8s],
      [n('8'), r('8'), r('q')],

      // Linha 4: Grupos 13-15 (Compassos 25-30)
      [r('q'), ...d8s],
      [...s4, n('8'), r('8')],
      [...r8e, ...r8e],
      [...d8s, n('8'), r('8')],
      [...r8s2, ...r16s3],
      [...d8s, n('8'), r('8')],

      // Linha 5: Grupos 16-18 (Compassos 31-36)
      [...sd8, ...sd8],
      [...d8s, n('8'), r('8')],
      [...sd8, ...s2e8],
      [...d8s, n('8'), r('8')],
      [...s4, ...sd8],
      [...s1e8s1, n('8'), r('8')],

      // Linha 6: Grupos 19-20 (Compassos 37-40)
      [...sd8, ...d8s],
      [...s2e8, n('8'), r('8')],
      [...r8s2, ...r16s3],
      [...sd8, n('8'), r('8')],
    ],
  },
  '5ª Série::Exercício 02 [3/4]': {
    key: '5ª Série::Exercício 02 [3/4]',
    title: 'Exercício 02 [3/4]',
    category: '5ª Série',
    timeSignature: [3, 4],
    defaultBpm: 60,
    countInBeats: 3,
    measures: [
      // Linha 1: Grupos 1-3 (Compassos 1-6)
      [...d8s, ...d8s, ...d8s],
      [n('8'), r('8'), r('q'), r('q')],
      [...d8s, n('8'), r('8'), ...d8s],
      [n('8'), r('8'), r('q'), r('q')],
      [...d8s, ...e2, ...e2],
      [n('8'), r('8'), r('q'), r('q')],

      // Linha 2: Grupos 4-6 (Compassos 7-12)
      [...e2, ...d8s, ...e2],
      [n('8'), r('8'), r('q'), r('q')],
      [...e8s2, ...d8s, ...d8s],
      [n('8'), r('8'), r('q'), r('q')],
      [...s4, ...d8s, ...d8s],
      [n('8'), r('8'), r('q'), r('q')],

      // Linha 3: Grupos 7-9 (Compassos 13-18)
      [...d8s, ...d8s, ...s4],
      [n('8'), r('8'), r('q'), r('q')],
      [...s4, ...d8s, ...s4],
      [n('8'), r('8'), r('q'), r('q')],
      [...r8e, ...r8e, ...d8s],
      [n('8'), r('8'), r('q'), r('q')],

      // Linha 4: Grupos 10-12 (Compassos 19-24)
      [...r8e, ...d8s, ...e2],
      [n('8'), r('8'), r('q'), r('q')],
      [...r8e, ...e2, ...d8s],
      [n('8'), r('8'), r('q'), r('q')],
      [...d8s, n('8'), r('8'), ...r8e],
      [n('8'), r('8'), r('q'), r('q')],

      // Linha 5: Grupos 13-15 (Compassos 25-30)
      [...d8s, ...s2e8, ...r8e],
      [n('8'), r('8'), r('q'), r('q')],
      [...d8s, ...e8s2, ...e8s2],
      [n('8'), r('8'), r('q'), r('q')],
      [...r8s2, ...d8s, ...d8s],
      [n('8'), r('8'), r('q'), r('q')],

      // Linha 6: Grupos 16-18 (Compassos 31-36)
      [...r16s3, ...d8s, ...d8s],
      [n('8'), r('8'), r('q'), r('q')],
      [r('q'), ...r8e, ...d8s],
      [n('8'), r('8'), r('q'), r('q')],
      [r('q'), ...r8s2, ...d8s],
      [n('8'), r('8'), r('q'), r('q')],

      // Linha 7: Grupos 19-21 (Compassos 37-42)
      [r('q'), ...r16s3, ...d8s],
      [n('8'), r('8'), r('q'), r('q')],
      [...sd8, ...sd8, ...d8s],
      [n('8'), r('8'), r('q'), r('q')],
      [...d8s, n('8'), r('8'), ...sd8],
      [n('8'), r('8'), r('q'), r('q')],

      // Linha 8: Grupos 22-24 (Compassos 43-48)
      [...e8s2, ...sd8, ...d8s],
      [n('8'), r('8'), r('q'), r('q')],
      [...s4, ...r8e, ...sd8],
      [...d8s, n('8'), r('8'), r('q')],
      [...sd8, n('8'), r('8'), ...d8s],
      [...e8s2, n('8'), r('8'), r('q')],

      // Linha 9: Grupo 25 (Compassos 49-50)
      [...r8s2, ...r8s2, ...d8s],
      [...sd8, n('8'), r('8'), r('q')],
    ],
  },
  '5ª Série::Exercício 03 [4/4]': {
    key: '5ª Série::Exercício 03 [4/4]',
    title: 'Exercício 03 [4/4]',
    category: '5ª Série',
    timeSignature: [4, 4],
    defaultBpm: 60,
    countInBeats: 4,
    measures: [
      // Linha 1: Grupos 1-3 (Compassos 1-6)
      [r('h'), r('q'), ...d8s],
      [n('8'), r('8'), r('q'), r('h')],
      [r('q'), ...d8s, n('8'), r('8'), ...d8s],
      [n('8'), r('8'), r('q'), r('h')],
      [...d8s, n('8'), r('8'), r('q'), ...d8s],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 2: Grupos 4-6 (Compassos 7-12)
      [r('q'), ...d8s, ...e8s2, ...e8s2],
      [n('8'), r('8'), r('q'), r('h')],
      [r('h'), ...d8s, ...e8s2],
      [n('8'), r('8'), r('q'), r('h')],
      [...s4, n('8'), r('8'), r('q'), ...d8s],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 3: Grupos 7-9 (Compassos 13-18)
      [...d8s, ...d8s, n('8'), r('8'), ...e8s2],
      [n('8'), r('8'), r('q'), r('h')],
      [...s2e8, ...d8s, ...s2e8, ...d8s],
      [n('8'), r('8'), r('q'), r('h')],
      [...r8e, ...d8s, n('8'), r('8'), ...d8s],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 4: Grupos 10-12 (Compassos 19-24)
      [...s2e8, n('8'), r('8'), ...r8s2, ...d8s],
      [n('8'), r('8'), r('q'), r('h')],
      [...r8s2, ...r8s2, ...d8s, ...d8s],
      [n('8'), r('8'), r('q'), r('h')],
      [...r8s2, ...s4, ...d8s, ...d8s],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 5: Grupos 13-15 (Compassos 25-30)
      [...r16s3, ...r16s3, ...d8s, ...d8s],
      [n('8'), r('8'), r('q'), r('h')],
      [...r8e, ...r8s2, ...r16s3, ...d8s],
      [n('8'), r('8'), r('q'), r('h')],
      [...d8s, n('8'), r('8'), ...r8s2, ...d8s],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 6: Grupos 16-18 (Compassos 31-36)
      [...r16s3, r('q'), r('q'), ...d8s],
      [n('8'), r('8'), r('q'), r('h')],
      [r('q'), ...sd8, n('8'), r('8'), ...sd8],
      [n('8'), r('8'), r('q'), r('h')],
      [...d8s, n('8'), r('8'), ...sd8, ...sd8],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 7: Grupos 19-21 (Compassos 37-42)
      [...r8e, ...sd8, ...r8e, ...sd8],
      [n('8'), r('8'), r('q'), r('h')],
      [...r8s2, ...s4, ...sd8, ...sd8],
      [n('8'), r('8'), r('q'), r('h')],
      [...sd8, r('q'), r('q'), ...r16s3],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 8: Grupos 22-24 (Compassos 43-48)
      [...d8s, n('8'), r('8'), r('q'), ...r16s3],
      [n('8'), r('8'), r('q'), r('h')],
      [r('q'), ...r16s3, ...sd8, ...d8s],
      [n('8'), r('8'), r('q'), r('h')],
      [...d8s, ...sd8, ...r8s2, ...e8s2],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 9: Grupos 25-27 (Compassos 49-54)
      [...r16s3, ...s4, ...sd8, ...d8s],
      [n('8'), r('8'), r('q'), r('h')],
      [...sd8, r('q'), ...r16s3, ...d8s],
      [n('8'), r('8'), r('q'), r('h')],
      [...r8s2, ...e2, ...r8s2, ...d8s],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 10: Grupos 28-30 (Compassos 55-60)
      [...e2, ...r16s3, ...sd8, ...sd8],
      [n('8'), r('8'), r('q'), r('h')],
      [...r8s2, ...s2r8, ...r16s3, ...d8s],
      [n('8'), r('8'), r('q'), r('h')],
      [...sd8, ...d8s, ...sd8, ...d8s],
      [n('8'), r('8'), r('q'), r('h')],
    ],
  },
  '6ª Série::Exercício 01 [2/4]': {
    key: '6ª Série::Exercício 01 [2/4]',
    title: 'Exercício 01 [2/4]',
    category: '6ª Série',
    timeSignature: [2, 4],
    defaultBpm: 60,
    countInBeats: 2,
    measures: [
      // Linha 1: Grupos 1-5 (Compassos 1-10)
      [t('q'), ...e2],
      [n('8'), r('8'), r('q')],
      [t('q'), ...e8s2],
      [n('8'), r('8'), r('q')],
      [t('q'), ...d8s],
      [n('8'), r('8'), r('q')],
      [t('q'), ...e2],
      [...d8s, n('8'), r('8')],
      [t('q'), ...e2],
      [...r8s2, n('8'), r('8')],

      // Linha 2: Grupos 6-10 (Compassos 11-20)
      [t('q'), ...e8s2],
      [...d8s, n('8'), r('8')],
      [t('q'), ...d8s],
      [...d8s, n('8'), r('8')],
      [t('q'), ...e8s2],
      [...r8e, n('8'), r('8')],
      [t('q'), ...d8s],
      [...s1e8s1, n('8'), r('8')],
      [r('q'), t('q')],
      [...e2, n('8'), r('8')],

      // Linha 3: Grupos 11-15 (Compassos 21-30)
      [r('q'), t('q')],
      [...e8s2, n('8'), r('8')],
      [...r8e, t('q')],
      [...e8s2, n('8'), r('8')],
      [...r16s3, t('q')],
      [...e8s2, n('8'), r('8')],
      [r('q'), t('q')],
      [...d8s, n('8'), r('8')],
      [...r8s2, t('q')],
      [...d8s, n('8'), r('8')],
    ],
  },
  '6ª Série::Exercício 02 [3/4]': {
    key: '6ª Série::Exercício 02 [3/4]',
    title: 'Exercício 02 [3/4]',
    category: '6ª Série',
    timeSignature: [3, 4],
    defaultBpm: 60,
    countInBeats: 3,
    measures: [
      // Linha 1: Grupos 1-4 (Compassos 1-8)
      [t('q'), ...e2, n('q')],
      [n('8'), r('8'), r('q'), r('q')],
      [n('q'), t('q'), ...e2],
      [n('8'), r('8'), r('q'), r('q')],
      [t('q'), ...e2, ...e2],
      [n('8'), r('8'), r('q'), r('q')],
      [...e2, t('q'), ...e2],
      [n('8'), r('8'), r('q'), r('q')],

      // Linha 2: Grupos 5-8 (Compassos 9-16)
      [r('q'), t('q'), ...e2],
      [n('8'), r('8'), r('q'), r('q')],
      [...s2e8, t('q'), ...e2],
      [n('8'), r('8'), r('q'), r('q')],
      [t('q'), ...e2, ...e8s2],
      [n('8'), r('8'), r('q'), r('q')],
      [...r8e, t('q'), ...e2],
      [n('8'), r('8'), r('q'), r('q')],

      // Linha 3: Grupos 9-12 (Compassos 17-24)
      [...r8s2, t('q'), ...e2],
      [n('8'), r('8'), r('q'), r('q')],
      [...r16s3, t('q'), ...e2],
      [n('8'), r('8'), r('q'), r('q')],
      [t('q'), ...e8s2, ...e2],
      [n('8'), r('8'), r('q'), r('q')],
      [...e2, t('q'), ...e8s2],
      [n('8'), r('8'), r('q'), r('q')],

      // Linha 4: Grupos 13-16 (Compassos 25-32)
      [...e8s2, t('q'), ...e8s2],
      [n('8'), r('8'), r('q'), r('q')],
      [r('q'), t('q'), ...e8s2],
      [n('8'), r('8'), r('q'), r('q')],
      [...r8e, t('q'), ...e8s2],
      [n('8'), r('8'), r('q'), r('q')],
      [...r8s2, t('q'), ...e8s2],
      [n('8'), r('8'), r('q'), r('q')],

      // Linha 5: Grupos 17-20 (Compassos 33-40)
      [t('q'), ...d8s, ...e2],
      [n('8'), r('8'), r('q'), r('q')],
      [t('q'), ...d8s, ...d8s],
      [n('8'), r('8'), r('q'), r('q')],
      [t('q'), ...d8s, ...e8s2],
      [n('8'), r('8'), r('q'), r('q')],
      [t('q'), ...d8s, ...s4],
      [n('8'), r('8'), r('q'), r('q')],

      // Linha 6: Grupos 21-24 (Compassos 41-48)
      [r('q'), t('q'), ...d8s],
      [n('8'), r('8'), r('q'), r('q')],
      [...r8e, t('q'), ...d8s],
      [n('8'), r('8'), r('q'), r('q')],
      [...r8s2, t('q'), ...d8s],
      [n('8'), r('8'), r('q'), r('q')],
      [r('q'), r('q'), t('q')],
      [...e2, n('8'), r('8'), r('q')],

      // Linha 7: Grupos 25-28 (Compassos 49-56)
      [r('q'), r('q'), t('q')],
      [...e8s2, n('8'), r('8'), r('q')],
      [r('q'), r('q'), t('q')],
      [...d8s, n('8'), r('8'), r('q')],
      [...r8e, ...e2, t('q')],
      [...e2, n('8'), r('8'), r('q')],
      [...r8s2, ...s4, t('q')],
      [...e8s2, n('8'), r('8'), r('q')],

      // Linha 8: Grupos 29-32 (Compassos 57-64)
      [r('q'), ...d8s, t('q')],
      [...d8s, n('8'), r('8'), r('q')],
      [t('q'), ...d8s, t('q')],
      [...d8s, n('8'), r('8'), r('q')],
      [t('q'), ...e8s2, t('q')],
      [...e8s2, n('8'), r('8'), r('q')],
      [t('q'), ...e2, t('q')],
      [...e2, n('8'), r('8'), r('q')],

      // Linha 9: Grupos 33-35 (Compassos 65-70)
      [t('q'), ...d8s, t('q')],
      [...e2, n('8'), r('8'), r('q')],
      [t('q'), ...e8s2, t('q')],
      [...e2, n('8'), r('8'), r('q')],
      [t('q'), ...e8s2, t('q')],
      [...d8s, n('8'), r('8'), r('q')],
    ],
  },
  '6ª Série::Exercício 03 [4/4]': {
    key: '6ª Série::Exercício 03 [4/4]',
    title: 'Exercício 03 [4/4]',
    category: '6ª Série',
    timeSignature: [4, 4],
    defaultBpm: 60,
    countInBeats: 4,
    measures: [
      // Linha 1: Grupos 1-3 (Compassos 1-6)
      [t('q'), ...e2, t('q'), ...e2],
      [n('8'), r('8'), r('q'), r('h')],
      [t('q'), ...e8s2, t('q'), ...e8s2],
      [n('8'), r('8'), r('q'), r('h')],
      [t('q'), ...d8s, t('q'), ...d8s],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 2: Grupos 4-6 (Compassos 7-12)
      [t('q'), ...e2, t('q'), ...e8s2],
      [n('8'), r('8'), r('q'), r('h')],
      [t('q'), ...e2, t('q'), ...d8s],
      [n('8'), r('8'), r('q'), r('h')],
      [t('q'), ...e8s2, t('q'), ...d8s],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 3: Grupos 7-9 (Compassos 13-18)
      [t('q'), ...e2, ...d8s, ...d8s],
      [n('8'), r('8'), r('q'), r('h')],
      [t('q'), ...e2, n('8'), r('8'), ...d8s],
      [n('8'), r('8'), r('q'), r('h')],
      [...r8e, ...e2, t('q'), ...e2],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 4: Grupos 10-12 (Compassos 19-24)
      [...r8s2, ...s4, t('q'), ...e8s2],
      [n('8'), r('8'), r('q'), r('h')],
      [...r8e, ...r8e, t('q'), ...d8s],
      [n('8'), r('8'), r('q'), r('h')],
      [r('q'), t('q'), ...e2, ...e8s2],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 5: Grupos 13-15 (Compassos 25-30)
      [r('q'), t('q'), ...e8s2, ...e8s2],
      [n('8'), r('8'), r('q'), r('h')],
      [r('q'), t('q'), ...d8s, ...d8s],
      [n('8'), r('8'), r('q'), r('h')],
      [r('q'), ...r8s2, t('q'), ...e8s2],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 6: Grupos 16-18 (Compassos 31-36)
      [r('q'), ...r16s3, t('q'), ...e2],
      [n('8'), r('8'), r('q'), r('h')],
      [r('q'), ...r8e, t('q'), ...d8s],
      [n('8'), r('8'), r('q'), r('h')],
      [...r8s2, ...r8s2, t('q'), ...d8s],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 7: Grupos 19-21 (Compassos 37-42)
      [t('q'), ...e2, r('q'), ...r8e],
      [n('8'), r('8'), r('q'), r('h')],
      [...s2e8, r('q'), t('q'), ...d8s],
      [n('8'), r('8'), r('q'), r('h')],
      [r('q'), t('q'), ...e2, t('q')],
      [...e2, ...d8s, n('8'), r('8'), r('q')],

      // Linha 8: Grupos 22-24 (Compassos 43-48)
      [...r8e, t('q'), ...e2, t('q')],
      [...e2, ...s4, n('8'), r('8'), r('q')],
      [r('q'), t('q'), ...e8s2, t('q')],
      [...e8s2, ...e2, n('8'), r('8'), r('q')],
      [r('q'), t('q'), ...d8s, t('q')],
      [...d8s, ...d8s, n('8'), r('8'), r('q')],

      // Linha 9: Grupos 25-27 (Compassos 49-54)
      [...r8s2, t('q'), ...e8s2, t('q')],
      [...e8s2, ...e2, n('8'), r('8'), r('q')],
      [...r8e, ...r8e, ...r8e, t('q')],
      [...d8s, n('8'), r('8'), r('h')],
      [r('h'), r('q'), t('q')],
      [...d8s, n('8'), r('8'), r('h')],

      // Linha 10: Grupos 28-31 (Compassos 55-62)
      [r('h'), ...r8s2, t('q')],
      [...e8s2, n('8'), r('8'), r('h')],
      [r('h'), ...r8e, t('q')],
      [...e2, n('8'), r('8'), r('h')],
      [n('q'), t('q'), ...e2, ...e2],
      [t('q'), ...d8s, n('8'), r('8'), r('q')],
      [t('h'), ...e2, ...e2],
      [t('q'), ...d8s, n('8'), r('8'), r('q')],

      // Linha 11: Grupos 32-34 (Compassos 63-68)
      [t('h'), ...e8s2, ...e8s2],
      [t('q'), ...d8s, n('8'), r('8'), r('q')],
      [t('h'), ...d8s, ...d8s],
      [t('q'), ...e2, n('8'), r('8'), r('q')],
      [t('h'), ...e8s2, ...s4],
      [t('q'), ...e2, n('8'), r('8'), r('q')],

      // Linha 12: Grupos 35-37 (Compassos 69-74)
      [t('h'), n('q'), ...d8s],
      [t('q'), ...d8s, n('8'), r('8'), r('q')],
      [t('h', 1), ...e2],
      [t('q'), ...e2, n('8'), r('8'), r('q')],
      [t('h'), n('q', 1), n('16'), n('16')],
      [n('q', 1), n('16'), n('16'), n('8'), r('8'), r('q')],

      // Linha 13: Grupos 38-40 (Compassos 75-80)
      [t('h'), t('q'), ...d8s],
      [t('q'), ...d8s, n('8'), r('8'), r('q')],
      [t('q'), ...d8s, t('h')],
      [...e2, ...e2, n('8'), r('8'), r('q')],
      [n('q', 1), n('16'), n('16'), t('h')],
      [...d8s, ...d8s, n('8'), r('8'), r('q')],
    ],
  },
  '7ª Série::Exercício 01 [2/4]': {
    key: '7ª Série::Exercício 01 [2/4]',
    title: 'Exercício 01 [2/4]',
    category: '7ª Série',
    timeSignature: [2, 4],
    defaultBpm: 60,
    countInBeats: 2,
    measures: [
      // Linha 1: Grupos 1-4 (Compassos 1-8)
      [n('8'), t('8'), ...e2],
      [n('8'), r('8'), r('q')],
      [n('8'), t('8'), ...e8s2],
      [n('8'), r('8'), r('q')],
      [n('8'), t('8'), ...s4],
      [n('8'), r('8'), r('q')],
      [t('q'), ...s4],
      [n('8'), r('8'), r('q')],

      // Linha 2: Grupos 5-8 (Compassos 9-16)
      [n('8'), t('8'), n('8'), t('8')],
      [n('8'), t('8'), n('8'), r('8')],
      [...e8s2, n('8'), t('8')],
      [n('8'), t('8'), n('8'), r('8')],
      [n('8'), t('8'), ...e8s2],
      [n('8'), t('8'), n('8'), r('8')],
      [...d8s, n('8'), t('8')],
      [n('8'), t('8'), n('8'), r('8')],

      // Linha 3: Grupos 9-12 (Compassos 17-24)
      [r('8'), t('8'), n('8'), t('8')],
      [...e8s2, n('8'), r('8')],
      [r('q'), r('8'), t('8')],
      [n('8'), t('8'), n('8'), r('8')],
      [r('q'), t('q')],
      [...s4, n('8'), r('8')],
      [n('8'), t('8'), ...s4],
      [n('8'), t('8'), n('8'), r('8')],

      // Linha 4: Grupos 13-16 (Compassos 25-32)
      [r('q'), n('8'), t('8')],
      [...s4, n('8'), r('8')],
      [...d8s, t('q')],
      [...s4, n('8'), r('8')],
      [r('8'), t('8'), ...s4],
      [r('8'), t('8'), n('8'), r('8')],
      [r('8'), t('8'), n('16'), n('16'), n('16'), t('16')],
      [...s4, n('8'), r('8')],
    ],
  },
  '7ª Série::Exercício 02 [3/4]': {
    key: '7ª Série::Exercício 02 [3/4]',
    title: 'Exercício 02 [3/4]',
    category: '7ª Série',
    timeSignature: [3, 4],
    defaultBpm: 60,
    countInBeats: 3,
    measures: [
      // Linha 1: Grupos 1-3 (Compassos 1-6)
      [n('8'), t('8'), n('8'), t('8'), ...e2],
      [n('8'), r('8'), r('q'), r('q')],
      [n('8'), t('8'), n('8'), t('8'), ...e8s2],
      [n('8'), r('8'), r('q'), r('q')],
      [n('8'), t('8'), n('8'), t('8'), ...s4],
      [n('8'), r('8'), r('q'), r('q')],

      // Linha 2: Grupos 4-6 (Compassos 7-12)
      [t('q'), ...s4, ...e2],
      [n('8'), r('8'), r('q'), r('q')],
      [...e2, t('q'), ...s4],
      [n('8'), r('8'), r('q'), r('q')],
      [...s4, t('q'), ...s4],
      [n('8'), r('8'), r('q'), r('q')],

      // Linha 3: Grupos 7-9 (Compassos 13-18)
      [r('q'), t('q'), ...s4],
      [n('8'), r('8'), r('q'), r('q')],
      [...r8e, t('q'), ...s4],
      [n('8'), r('8'), r('q'), r('q')],
      [...r8s2, t('q'), ...s4],
      [n('8'), r('8'), r('q'), r('q')],

      // Linha 4: Grupos 10-12 (Compassos 19-24)
      [r('q'), r('q'), t('q')],
      [...s4, n('8'), r('8'), r('q')],
      [r('q'), ...r8e, t('q')],
      [...s4, n('8'), r('8'), r('q')],
      [r('q'), ...r16s3, t('q')],
      [...s4, n('8'), r('8'), r('q')],

      // Linha 5: Grupos 13-15 (Compassos 25-30)
      [t('q'), ...s4, t('q')],
      [...s4, n('8'), r('8'), r('q')],
      [r('8'), t('8'), n('8'), t('8'), ...e2],
      [n('8'), r('8'), r('q'), r('q')],
      [r('8'), t('8'), n('8'), t('8'), ...e8s2],
      [n('8'), r('8'), r('q'), r('q')],

      // Linha 6: Grupos 16-18 (Compassos 31-36)
      [r('q'), r('8'), t('8'), ...s4],
      [n('8'), r('8'), r('q'), r('q')],
      [r('q'), r('q'), r('8'), t('8')],
      [...s4, n('8'), r('8'), r('q')],
      [r('q'), r('8'), t('8'), n('8'), t('8')],
      [...e8s2, n('8'), r('8'), r('q')],

      // Linha 7: Grupos 19-21 (Compassos 37-42)
      [...r16s3, n('8'), t('8'), n('8'), t('8')],
      [...s4, n('8'), r('8'), r('q')],
      [n('8'), t('8'), n('8'), r('8'), r('8'), t('8')],
      [...e8s2, n('8'), r('8'), r('q')],
      [t('q'), n('16'), n('16'), n('16'), t('16'), ...s4],
      [n('8'), r('8'), r('q'), r('q')],

      // Linha 8: Grupos 22-23 (Compassos 43-46)
      [n('16'), n('16'), t('8'), n('16'), n('16'), t('8'), ...s4],
      [n('8'), r('8'), r('q'), r('q')],
      [r('8'), t('8'), ...s4, n('8'), r('8')],
      [r('8'), t('8'), n('8'), r('8'), r('q')],

      // Linha 9: Grupos 24-25 (Compassos 47-50)
      [n('16'), n('16'), n('16'), t('16'), n('16'), n('16'), n('16'), t('16'), ...s4],
      [n('8'), r('8'), r('q'), r('q')],
      [n('8'), t('8'), ...s4, r('8'), t('8')],
      [n('8'), r('8'), r('q'), r('q')],
    ],
  },
  '7ª Série::Exercício 03 [4/4]': {
    key: '7ª Série::Exercício 03 [4/4]',
    title: 'Exercício 03 [4/4]',
    category: '7ª Série',
    timeSignature: [4, 4],
    defaultBpm: 60,
    countInBeats: 4,
    measures: [
      // Linha 1: Grupos 1-3 (Compassos 1-6)
      [t('q'), ...s4, t('q'), ...s4],
      [n('8'), r('8'), r('q'), r('h')],
      [t('q'), ...s4, n('8'), r('8'), ...d8s],
      [n('8'), r('8'), r('q'), r('h')],
      [r('q'), ...e2, t('q'), ...s4],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 2: Grupos 4-6 (Compassos 7-12)
      [r('q'), t('q'), ...s4, ...e2],
      [n('8'), r('8'), r('q'), r('h')],
      [r('q'), t('q'), ...s4, ...e8s2],
      [n('8'), r('8'), r('q'), r('h')],
      [r('q'), t('q'), ...s4, ...s4],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 3: Grupos 7-9 (Compassos 13-18)
      [r('h'), t('q'), ...s4],
      [n('8'), r('8'), r('q'), r('h')],
      [n('8'), t('8'), ...e2, n('8'), r('8'), ...e8s2],
      [n('8'), r('8'), r('q'), r('h')],
      [n('8'), t('8'), ...e2, n('8'), r('8'), ...d8s],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 4: Grupos 10-12 (Compassos 19-24)
      [n('8'), t('8'), n('8'), t('8'), n('8'), t('8'), ...e2],
      [n('8'), r('8'), r('q'), r('h')],
      [t('q'), ...s4, n('8'), t('8'), ...e2],
      [n('8'), r('8'), r('q'), r('h')],
      [n('8'), t('8'), ...e2, t('q'), ...s4],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 5: Grupos 13-15 (Compassos 25-30)
      [n('8'), t('8'), n('8'), r('8'), n('8'), t('8'), ...e2],
      [n('8'), r('8'), r('q'), r('h')],
      [n('8'), t('8'), n('8'), r('8'), r('q'), n('8'), t('8')],
      [n('8'), r('8'), r('q'), r('h')],
      [r('8'), t('8'), n('8'), t('8'), n('8'), t('8'), n('8'), t('8')],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 6: Grupos 16-18 (Compassos 31-36)
      [...r8e, n('8'), t('8'), ...e2, n('8'), t('8')],
      [n('8'), r('8'), r('q'), r('h')],
      [r('8'), t('8'), ...e2, n('8'), t('8'), ...e2],
      [n('8'), r('8'), r('q'), r('h')],
      [r('q'), n('8'), t('8'), n('8'), r('8'), n('8'), t('8')],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 7: Grupos 19-21 (Compassos 37-42)
      [r('8'), t('8'), ...e2, r('8'), t('8'), ...e2],
      [n('8'), r('8'), r('q'), r('h')],
      [n('8'), t('8'), ...s4, n('8'), t('8'), ...s4],
      [n('8'), r('8'), r('q'), r('h')],
      [r('8'), t('8'), ...s4, r('8'), t('8'), ...s4],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 8: Grupos 22-24 (Compassos 43-48)
      [r('q'), r('8'), t('8'), n('8'), r('8'), r('8'), t('8')],
      [n('8'), r('8'), r('q'), r('h')],
      [r('8'), t('8'), ...e8s2, n('8'), t('8'), ...e8s2],
      [n('8'), r('8'), r('q'), r('h')],
      [r('8'), t('8'), n('8'), r('8'), r('8'), t('8'), ...s4],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 9: Grupos 25-27 (Compassos 49-54)
      [...d8s, t('q'), ...s4, n('8'), t('8')],
      [n('8'), r('8'), r('q'), r('h')],
      [...r8s2, n('8'), t('8'), ...e8s2, n('8'), t('8')],
      [n('8'), r('8'), r('q'), r('h')],
      [r('q'), r('8'), t('8'), ...s4, n('8'), t('8')],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 10: Grupos 28-29 (Compassos 55-58)
      [n('16'), n('16'), n('16'), t('16'), ...s4, n('8'), r('8'), r('8'), t('8')],
      [n('8'), r('8'), r('q'), r('h')],
      [r('8'), t('8'), ...e2, r('8'), t('8'), ...s4],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 11: Grupos 30-31 (Compassos 59-62)
      [r('h'), r('8'), t('8'), n('8'), t('8')],
      [...s4, n('8'), r('8'), r('h')],
      [r('h'), ...r16s3, ...s4],
      [t('q'), ...s4, n('8'), r('8'), r('q')],

      // Linha 12: Grupos 32-33 (Compassos 63-66)
      [r('q'), ...r8s2, n('8'), t('8'), ...e2],
      [t('q'), ...s4, n('8'), r('8'), r('q')],
      [n('16'), n('16'), n('16'), t('16'), n('16'), n('16'), n('16'), t('16'), n('16'), n('16'), n('16'), t('16'), ...s4],
      [t('q'), ...s4, n('8'), r('8'), r('q')],

      // Linha 13: Grupos 34-35 (Compassos 67-70)
      [r('8'), t('8'), ...s4, r('8'), t('8'), ...e2],
      [r('8'), t('8'), ...s4, n('8'), r('8'), r('q')],
      [n('16'), n('16'), t('8'), n('16'), n('16'), t('8'), n('16'), n('16'), t('8'), ...s4],
      [n('8'), r('8'), r('q'), r('h')],
    ],
  },
  '8ª Série::Exercício 01 [6/8]': {
    key: '8ª Série::Exercício 01 [6/8]',
    title: 'Exercício 01 [6/8]',
    category: '8ª Série',
    timeSignature: [6, 8],
    defaultBpm: 60,
    countInBeats: 6,
    measures: [
      // Linha 1: Grupos 1-4 (Compassos 1-8)
      [n('q', 1), n('q', 1)],
      r68,
      [n('q', 1), ...qe],
      r68,
      [...qe, ...qe],
      r68,
      [n('q', 1), ...eq],
      r68,

      // Linha 2: Grupos 5-8 (Compassos 9-16)
      [...eq, ...eq],
      r68,
      [...qe, ...eq],
      r68,
      [...eq, ...qe],
      r68,
      [n('q', 1), ...e3],
      r68,

      // Linha 3: Grupos 9-12 (Compassos 17-24)
      [...qe, ...e3],
      r68,
      [...e3, n('q', 1)],
      r68,
      [...e3, ...qe],
      r68,
      [...e3, ...eq],
      r68,

      // Linha 4: Grupos 13-15 (Compassos 25-30)
      [...eq, ...e3],
      r68,
      [...e3, ...e3],
      r68,
      [n('h', 1)],
      [...e3, n('8'), r('8'), r('8')],
    ],
  },
  '8ª Série::Exercício 02 [9/8]': {
    key: '8ª Série::Exercício 02 [9/8]',
    title: 'Exercício 02 [9/8]',
    category: '8ª Série',
    timeSignature: [9, 8],
    defaultBpm: 60,
    countInBeats: 9,
    measures: [
      // Linha 1: Grupos 1-4 (Compassos 1-8)
      [n('q', 1), n('q', 1), n('q', 1)],
      r98,
      [n('q', 1), n('q', 1), ...qe],
      r98,
      [n('q', 1), ...qe, n('q', 1)],
      r98,
      [...qe, n('q', 1), n('q', 1)],
      r98,

      // Linha 2: Grupos 5-7 (Compassos 9-14)
      [...qe, ...qe, ...qe],
      r98,
      [...eq, ...eq, ...eq],
      r98,
      [n('q', 1), n('q', 1), ...e3],
      r98,

      // Linha 3: Grupos 8-10 (Compassos 15-20)
      [...qe, n('q', 1), ...e3],
      r98,
      [...qe, ...e3, ...qe],
      r98,
      [...eq, ...e3, ...eq],
      r98,

      // Linha 4: Grupos 11-13 (Compassos 21-26)
      [...e3, ...qe, ...qe],
      r98,
      [...e3, ...e3, ...qe],
      r98,
      [...e3, ...eq, ...e3],
      r98,

      // Linha 5: Grupos 14-15 (Compassos 27-30)
      [...e3, ...e3, ...e3],
      r98,
      [t('h', 1), n('q', 1)],
      r98,
    ],
  },
  '8ª Série::Exercício 03 [12/8]': {
    key: '8ª Série::Exercício 03 [12/8]',
    title: 'Exercício 03 [12/8]',
    category: '8ª Série',
    timeSignature: [12, 8],
    defaultBpm: 60,
    countInBeats: 12,
    measures: [
      // Linha 1: Grupos 1-3 (Compassos 1-6)
      [n('q', 1), n('q', 1), n('q', 1), n('q', 1)],
      r128,
      [n('h', 1), n('q', 1), n('q', 1)],
      r128,
      [n('q', 1), n('q', 1), n('h', 1)],
      r128,

      // Linha 2: Grupos 4-6 (Compassos 7-12)
      [n('q', 1), ...qe, n('q', 1), ...qe],
      r128,
      [...qe, n('q', 1), ...qe, n('q', 1)],
      r128,
      [...qe, ...qe, ...qe, ...qe],
      r128,

      // Linha 3: Grupos 7-9 (Compassos 13-18)
      [...eq, ...eq, ...eq, ...eq],
      r128,
      [...qe, ...qe, ...eq, ...eq],
      r128,
      [n('q', 1), ...e3, n('q', 1), ...e3],
      r128,

      // Linha 4: Grupos 10-12 (Compassos 19-24)
      [n('q', 1), ...e3, ...e3, n('q', 1)],
      r128,
      [...e3, ...e3, n('q', 1), ...qe],
      r128,
      [n('q', 1), ...e3, ...e3, ...e3],
      r128,

      // Linha 5: Grupos 13-15 (Compassos 25-30)
      [...e3, ...e3, n('q', 1), ...e3],
      r128,
      [...qe, ...qe, n('q', 1), ...e3],
      r128,
      [...eq, ...e3, ...eq, ...e3],
      r128,

      // Linha 6: Grupos 16-18 (Compassos 31-36)
      [...e3, ...qe, ...qe, ...e3],
      r128,
      [n('h', 1), ...qe, ...qe],
      r128,
      [n('h', 1), ...e3, ...e3],
      r128,

      // Linha 7: Grupos 19-20 (Compassos 37-40)
      [n('h', 1), ...qe, ...e3],
      r128,
      [n('w', 1)],
      r128,
    ],
  },
  '9ª Série::Exercício 01 [6/8]': {
    key: '9ª Série::Exercício 01 [6/8]',
    title: 'Exercício 01 [6/8]',
    category: '9ª Série',
    timeSignature: [6, 8],
    defaultBpm: 60,
    countInBeats: 6,
    measures: [
      // Linha 1: Grupos 1-4 (Compassos 1-8)
      [...qs2, ...qe],
      r68,
      [...e3, ...qs2],
      r68,
      [...qe, ...qs2],
      r68,
      [...qs2, ...qs2],
      r68,

      // Linha 2: Grupos 5-8 (Compassos 9-16)
      [...s2q, ...s2q],
      r68,
      [...e3, ...s2q],
      r68,
      [...s2q, ...qs2],
      r68,
      [...e2s2, ...e3],
      r68,

      // Linha 3: Grupos 9-11 (Compassos 17-22)
      [...e2s2, ...qe],
      r68,
      [...qs2, ...e2s2],
      r68,
      [...e2s2, ...s2q],
      r68,

      // Linha 4: Grupos 12-14 (Compassos 23-28)
      [n('q', 1), ...es2e],
      r68,
      [...qe, ...es2e],
      r68,
      [...qs2, ...es2e],
      r68,

      // Linha 5: Grupos 15-17 (Compassos 29-34)
      [...es2e, ...e3],
      r68,
      [...es2e, ...qs2],
      r68,
      [...es2e, ...es2e],
      r68,

      // Linha 6: Grupos 18-20 (Compassos 35-40)
      [...e2s2, ...es2e],
      r68,
      [...es2e, n('8'), r('8'), r('8')],
      [...e2s2, n('8'), r('8'), r('8')],
      [...s2e2, ...s2e2],
      r68,

      // Linha 7: Grupos 21-23 (Compassos 41-46)
      [...qs2, ...s2e2],
      r68,
      [...s2e2, ...e2s2],
      r68,
      [...es2e, ...s2e2],
      r68,

      // Linha 8: Grupos 24-25 (Compassos 47-50)
      [...e2s2, ...s2e2],
      r68,
      [...e2s2, ...es2e],
      [...s2e2, n('8'), r('8'), r('8')],
    ],
  },
  '9ª Série::Exercício 02 [9/8]': {
    key: '9ª Série::Exercício 02 [9/8]',
    title: 'Exercício 02 [9/8]',
    category: '9ª Série',
    timeSignature: [9, 8],
    defaultBpm: 60,
    countInBeats: 9,
    measures: [
      // Linha 1: Grupos 1-3 (Compassos 1-6)
      [...qs2, n('8'), r('8'), r('8'), ...e3],
      r98,
      [...qs2, ...qs2, ...e3],
      r98,
      [...qe, ...qe, ...qs2],
      r98,

      // Linha 2: Grupos 4-6 (Compassos 7-12)
      [...e3, ...qs2, ...e3],
      r98,
      [...qs2, n('q', 1), ...qs2],
      r98,
      [...s2q, ...s2q, ...e3],
      r98,

      // Linha 3: Grupos 7-9 (Compassos 13-18)
      [...e3, n('q', 1), ...s2q],
      r98,
      [...s2q, ...s2q, ...qs2],
      r98,
      [...qe, ...s2q, ...qs2],
      r98,

      // Linha 4: Grupos 10-12 (Compassos 19-24)
      [...qs2, ...s2q, ...e3],
      r98,
      [...e3, n('q', 1), ...e2s2],
      r98,
      [...e2s2, ...e2s2, ...e3],
      r98,

      // Linha 5: Grupos 13-15 (Compassos 25-30)
      [...e2s2, ...qe, ...e2s2],
      r98,
      [...e2s2, n('8'), r('8'), r('8'), ...e2s2],
      r98,
      [...es2e, ...es2e, ...es2e],
      r98,

      // Linha 6: Grupos 16-18 (Compassos 31-36)
      [...s2q, ...s2q, ...es2e],
      r98,
      [...es2e, ...e2s2, ...es2e],
      r98,
      [...qs2, ...s2q, ...es2e],
      r98,

      // Linha 7: Grupos 19-21 (Compassos 37-42)
      [...es2e, r('q'), r('8'), ...e2s2],
      r98,
      [...s2e2, ...qe, ...s2e2],
      r98,
      [...s2e2, ...qs2, ...qs2],
      r98,

      // Linha 8: Grupos 22-23 (Compassos 43-46)
      [...eq, ...eq, ...s2e2],
      r98,
      [...s2e2, ...s2e2, ...s2e2],
      r98,

      // Linha 9: Grupos 24-25 (Compassos 47-50)
      [...s2e2, ...es2e, ...s2e2],
      r98,
      [...e2s2, ...es2e, ...s2e2],
      r98,
    ],
  },
  '9ª Série::Exercício 03 [12/8]': {
    key: '9ª Série::Exercício 03 [12/8]',
    title: 'Exercício 03 [12/8]',
    category: '9ª Série',
    timeSignature: [12, 8],
    defaultBpm: 60,
    countInBeats: 12,
    measures: [
      // Linha 1: Grupos 1-3 (Compassos 1-6)
      [n('q', 1), ...qe, n('q', 1), ...qs2],
      r128,
      [...qs2, ...e3, ...qs2, ...e3],
      r128,
      [...e3, ...qs2, ...qs2, ...e3],
      r128,

      // Linha 2: Grupos 4-6 (Compassos 7-12)
      [...qs2, ...e3, ...e3, ...qs2],
      r128,
      [...qe, ...eq, ...s2q, ...s2q],
      r128,
      [...eq, ...qs2, ...eq, ...qs2],
      r128,

      // Linha 3: Grupos 7-9 (Compassos 13-18)
      [...s2q, ...e3, ...s2q, ...e3],
      r128,
      [...qs2, n('q', 1), ...s2q, ...qe],
      r128,
      [...s2q, ...s2q, ...qs2, ...qs2],
      r128,

      // Linha 4: Grupos 10-12 (Compassos 19-24)
      [...qs2, ...s2q, ...qs2, ...e3],
      r128,
      [...qe, ...e2s2, ...qe, ...e2s2],
      r128,
      [...e2s2, ...e2s2, n('8'), r('8'), r('8'), ...qs2],
      r128,

      // Linha 5: Grupos 13-15 (Compassos 25-30)
      [...s2q, r('q'), r('8'), ...s2q, ...e2s2],
      r128,
      [...e2s2, ...qe, ...e2s2, ...qe],
      r128,
      [...qs2, ...qs2, n('8'), r('8'), r('8'), ...e2s2],
      r128,

      // Linha 6: Grupos 16-18 (Compassos 31-36)
      [...es2e, ...es2e, n('q', 1), ...es2e],
      r128,
      [...es2e, r('q'), r('8'), ...es2e, r('q'), r('8')],
      r128,
      [...qe, ...qe, ...e2s2, ...es2e],
      r128,

      // Linha 7: Grupos 19-20 (Compassos 37-40)
      [...e2s2, ...e2s2, n('q', 1), ...es2e],
      r128,
      [...es2e, ...es2e, ...e2s2, ...es2e],
      r128,

      // Linha 8: Grupos 21-22 (Compassos 41-44)
      [...s2e2, ...s2e2, n('8'), r('8'), r('8'), ...s2e2],
      r128,
      [...e2s2, n('8'), r('8'), r('8'), ...es2e, ...s2e2],
      r128,

      // Linha 9: Grupos 23-25 (Compassos 45-50)
      [n('h', 1), ...e2s2, ...es2e],
      r128,
      [n('h', 1), ...s2e2, ...es2e],
      r128,
      [...e2s2, ...es2e, ...e2s2, ...s2e2],
      r128,
    ],
  },
  '10ª Série::Exercício 01 [6/8]': {
    key: '10ª Série::Exercício 01 [6/8]',
    title: 'Exercício 01 [6/8]',
    category: '10ª Série',
    timeSignature: [6, 8],
    defaultBpm: 60,
    countInBeats: 6,
    measures: [
      // Linha 1: Grupos 1-4 (Compassos 1-8)
      [n('q', 1), ...es4],
      r68,
      [...qe, ...es4],
      r68,
      [...qs2, ...s4e],
      r68,
      [...es4, ...e3],
      r68,

      // Linha 2: Grupos 5-8 (Compassos 9-16)
      [...es4, ...es4],
      r68,
      [...e2s2, ...es4],
      r68,
      [...s4e, ...s4e],
      r68,
      [...es2e, ...s4e],
      r68,

      // Linha 3: Grupos 9-12 (Compassos 17-24)
      [...es4, ...s4e],
      r68,
      [...s2e2, ...s4e],
      r68,
      [n('q', 1), ...s2es2],
      r68,
      [...e3, ...s2es2],
      r68,

      // Linha 4: Grupos 13-16 (Compassos 25-32)
      [...qs2, ...s2es2],
      r68,
      [...es4, ...s2es2],
      r68,
      [...s2es2, ...s4e],
      r68,
      [...es2e, ...s2es2],
      r68,

      // Linha 5: Grupos 17-20 (Compassos 33-40)
      [...s4e, ...s2es2],
      r68,
      [n('q', 1), ...s6],
      r68,
      [...qs2, ...s6],
      r68,
      [...s2q, ...s6],
      r68,

      // Linha 6: Grupos 21-24 (Compassos 41-48)
      [...s6, ...es4],
      r68,
      [...s2es2, ...s6],
      r68,
      [...s6, ...s4e],
      r68,
      [...es2e, ...s6],
      r68,
    ],
  },
  '10ª Série::Exercício 02 [9/8]': {
    key: '10ª Série::Exercício 02 [9/8]',
    title: 'Exercício 02 [9/8]',
    category: '10ª Série',
    timeSignature: [9, 8],
    defaultBpm: 60,
    countInBeats: 9,
    measures: [
      // Linha 1: Grupos 1-3 (Compassos 1-6)
      [...qe, ...qe, ...es4],
      r98,
      [...e3, ...qe, ...es4],
      r98,
      [...es4, ...qe, ...e3],
      r98,

      // Linha 2: Grupos 4-6 (Compassos 7-12)
      [...qs2, ...e3, ...es4],
      r98,
      [...es4, ...qs2, ...qs2],
      r98,
      [...qs2, ...es4, ...qs2],
      r98,

      // Linha 3: Grupos 7-9 (Compassos 13-18)
      [...es4, n('q', 1), ...es4],
      r98,
      [...es2e, r('q'), r('8'), ...es4],
      r98,
      [...s4e, ...s4e, ...es4],
      r98,

      // Linha 4: Grupos 10-12 (Compassos 19-24)
      [...s4e, ...qs2, ...e3],
      r98,
      [...es4, ...s2e2, ...es4],
      r98,
      [...qe, ...s4e, ...s4e],
      r98,

      // Linha 5: Grupos 13-15 (Compassos 25-30)
      [...s4e, n('q', 1), ...s2es2],
      r98,
      [...qe, ...s2es2, ...s2es2],
      r98,
      [...qs2, ...s2es2, ...e3],
      r98,

      // Linha 6: Grupos 16-18 (Compassos 31-36)
      [...qe, ...qe, ...s6],
      r98,
      [...s6, ...qe, ...s2es2],
      r98,
      [...s6, ...s6, ...es4],
      r98,

      // Linha 7: Grupos 19-20 (Compassos 37-40)
      [...e2s2, ...es4, ...s6],
      r98,
      [...es2e, ...s2es2, ...s6],
      r98,

      // Linha 8: Grupos 21-22 (Compassos 41-44)
      [...es4, ...s4e, ...s6],
      r98,
      [n('h', 1), ...s2es2],
      r98,

      // Linha 9: Grupos 23-25 (Compassos 45-50)
      [n('h', 1), ...es4],
      r98,
      [n('h', 1), ...s6],
      r98,
      [...s6, ...s6, ...s6],
      r98,
    ],
  },
  '10ª Série::Exercício 03 [12/8]': {
    key: '10ª Série::Exercício 03 [12/8]',
    title: 'Exercício 03 [12/8]',
    category: '10ª Série',
    timeSignature: [12, 8],
    defaultBpm: 60,
    countInBeats: 12,
    measures: [
      // Grupos 1-5 (Compassos 1-10)
      [n('q', 1), ...es4, n('q', 1), ...es4],
      r128,
      [...es4, ...qe, ...es4, ...qe],
      r128,
      [...qe, ...qe, ...es4, ...es4],
      r128,
      [...qe, ...es4, ...es4, ...qe],
      r128,
      [...qs2, ...qs2, ...es4, ...es4],
      r128,

      // Grupos 6-10 (Compassos 11-20)
      [...es4, ...e3, ...es4, ...e3],
      r128,
      [...s2q, ...es4, ...s2q, ...es4],
      r128,
      [...es2e, ...es2e, n('q', 1), ...es4],
      r128,
      [...s2e2, ...es4, ...s2e2, ...es4],
      r128,
      [n('q', 1), ...s4e, n('q', 1), ...s4e],
      r128,

      // Grupos 11-15 (Compassos 21-30)
      [...s4e, ...qe, ...s4e, ...qe],
      r128,
      [...s4e, ...s4e, n('q', 1), ...es4],
      r128,
      [...s4e, ...s4e, ...es4, ...es4],
      r128,
      [...s4e, ...es4, ...s4e, ...es4],
      r128,
      [...s4e, ...es2e, ...s4e, ...es2e],
      r128,

      // Grupos 16-20 (Compassos 31-40)
      [...qe, ...s2es2, ...qe, ...s2es2],
      r128,
      [...s2es2, ...qe, ...s2es2, ...qe],
      r128,
      [...s2es2, ...s4e, n('8'), r('8'), r('8'), ...es4],
      r128,
      [...s2es2, n('8'), r('8'), r('8'), ...s2es2, n('8'), r('8'), r('8')],
      r128,
      [...s2e2, ...s2es2, ...e3, ...s2es2],
      r128,

      // Grupos 21-25 (Compassos 41-50)
      [...es4, ...es4, ...s4e, ...s4e],
      r128,
      [n('q', 1), ...s6, n('q', 1), ...s6],
      r128,
      [...s6, ...s6, n('q', 1), ...s2es2],
      r128,
      [...es4, ...es4, ...qs2, ...s6],
      r128,
      [...qs2, ...es2e, ...s2es2, ...s6],
      r128,

      // Grupos 26-30 (Compassos 51-60)
      [...s6, ...qs2, ...qs2, ...s6],
      r128,
      [n('h', 1), ...es4, ...s2es2],
      r128,
      [n('h', 1), ...s6, ...s6],
      r128,
      [...s6, n('8'), r('8'), r('8'), ...es2e, ...s6],
      r128,
      [...qs2, ...s6, n('8'), r('8'), r('8'), ...es4],
      r128,
    ],
  },
  '11ª Série::Exercício 01 [6/8]': {
    key: '11ª Série::Exercício 01 [6/8]',
    title: 'Exercício 01 [6/8]',
    category: '11ª Série',
    timeSignature: [6, 8],
    defaultBpm: 60,
    countInBeats: 6,
    measures: [
      // Linha 1: Grupos 1-4 (Compassos 1-8)
      [...r8q, ...r8q],
      [...r8e2, ...er8r8],
      [...r8e2, ...r8e2],
      [...r8e2, ...er8r8],
      [n('q', 1), ...r8e2],
      r68,
      [n('q', 1), ...rqr8],
      [...r8e2, ...er8r8],

      // Linha 2: Grupos 5-8 (Compassos 9-16)
      [...r8e2, ...er8r8],
      [...r8q, ...er8r8],
      [...er8e, ...er8e],
      [...r8e2, ...er8r8],
      [...e2r8, ...r8e2],
      r68,
      [...rqe, ...er8e],
      [...r8e2, ...er8r8],

      // Linha 3: Grupos 9-12 (Compassos 17-24)
      [...rqr8, ...rqe],
      [...er8e, ...er8r8],
      [...rqe, ...rqe],
      [...rqe, ...er8r8],
      [...e2r8, ...r8e2],
      [...r8e2, ...er8r8],
      [...er8e, ...r8er8],
      r68,
    ],
  },
  '11ª Série::Exercício 02 [9/8]': {
    key: '11ª Série::Exercício 02 [9/8]',
    title: 'Exercício 02 [9/8]',
    category: '11ª Série',
    timeSignature: [9, 8],
    defaultBpm: 60,
    countInBeats: 9,
    measures: [
      // Linha 1: Grupos 1-3 (Compassos 1-6)
      [...r8q, ...r8q, ...r8e2],
      r98,
      [...r8e2, ...r8e2, ...r8e2],
      r98,
      [...r8e2, ...e3, ...r8e2],
      r98,

      // Linha 2: Grupos 4-6 (Compassos 7-12)
      [...rqr8, ...r8e2, ...e3],
      r98,
      [...r8q, ...rqr8, ...r8e2],
      r98,
      [...rqr8, ...rqr8, ...r8e2],
      r98,

      // Linha 3: Grupos 7-9 (Compassos 13-18)
      [...r8e2, ...rqr8, ...r8e2],
      r98,
      [...er8e, ...er8e, ...er8e],
      r98,
      [...r8e2, ...r8e2, ...er8e],
      r98,

      // Linha 4: Grupos 10-12 (Compassos 19-24)
      [...r8e2, ...er8e, ...r8e2],
      r98,
      [...rqe, ...rqe, ...rqe],
      r98,
      [...rqe, ...er8e, ...rqe],
      r98,

      // Linha 5: Grupos 13-15 (Compassos 25-30)
      [...er8e, ...r8e2, ...r8e2],
      r98,
      [...rqr8, ...rqe, ...er8e],
      r98,
      [...rqr8, ...rqr8, ...rqe],
      r98,

      // Linha 6: Grupos 16-18 (Compassos 31-36)
      [...e2r8, ...e2r8, ...e2r8],
      r98,
      [...e2r8, ...er8e, ...r8e2],
      r98,
      [...r8q, ...r8q, ...rqe],
      r98,

      // Linha 7: Grupos 19-20 (Compassos 37-40)
      [...er8e, ...rqe, ...rqe],
      r98,
      [...er8e, ...r8er8, ...er8e],
      r98,
    ],
  },
  '11ª Série::Exercício 03 [12/8]': {
    key: '11ª Série::Exercício 03 [12/8]',
    title: 'Exercício 03 [12/8]',
    category: '11ª Série',
    timeSignature: [12, 8],
    defaultBpm: 60,
    countInBeats: 12,
    measures: [
      // Linha 1: Grupos 1-3 (Compassos 1-6)
      [r('h', 1), ...r8q, ...r8q],
      r128,
      [...rqr8, ...r8e2, ...rqr8, ...r8e2],
      r128,
      [...r8q, ...r8e2, ...r8q, ...r8e2],
      r128,

      // Linha 2: Grupos 4-6 (Compassos 7-12)
      [...r8e2, ...r8e2, ...r8e2, ...e3],
      r128,
      [...r8e2, n('q', 1), ...r8e2, ...r8e2],
      r128,
      [...r8q, ...r8q, ...r8e2, ...e3],
      r128,

      // Linha 3: Grupos 7-9 (Compassos 13-18)
      [...rqr8, ...r8e2, ...rqr8, ...r8e2],
      r128,
      [...er8e, ...er8e, ...er8r8, ...r8e2],
      r128,
      [...er8e, ...er8r8, ...rqe, ...er8e],
      r128,

      // Linha 4: Grupos 10-12 (Compassos 19-24)
      [...rqr8, ...er8e, ...er8r8, ...r8e2],
      r128,
      [...er8e, ...r8e2, ...er8e, ...r8e2],
      r128,
      [...rqr8, ...r8e2, ...er8e, ...er8e],
      r128,

      // Linha 5: Grupos 13-15 (Compassos 25-30)
      [...e2r8, ...e2r8, ...er8e, ...er8e],
      r128,
      [...e2r8, ...r8e2, ...e2r8, ...r8e2],
      r128,
      [...rqr8, ...e2r8, ...rqr8, ...e2r8],
      r128,

      // Linha 6: Grupos 16-18 (Compassos 31-36)
      [...r8q, ...r8q, ...r8q, ...r8e2],
      r128,
      [...r8er8, ...r8er8, ...r8er8, ...r8e2],
      r128,
      [...rqe, ...rqe, ...rqe, ...r8e2],
      r128,

      // Linha 7: Grupos 19-20 (Compassos 37-40)
      [...rqr8, ...rqe, ...er8r8, ...rqe],
      r128,
      [...er8e, ...r8er8, ...er8e, ...r8er8],
      r128,
    ],
  },
  '12ª Série::Exercício 01 [6/8]': {
    key: '12ª Série::Exercício 01 [6/8]',
    title: 'Exercício 01 [6/8]',
    category: '12ª Série',
    timeSignature: [6, 8],
    defaultBpm: 60,
    countInBeats: 6,
    measures: [
      // Linha 1: Grupos 1-3 (Compassos 1-6)
      [...rqr8, ...r8s2e],
      r68,
      [...rqr8, ...rqs2],
      r68,
      [...r8e2, ...rqs2],
      r68,

      // Linha 2: Grupos 4-6 (Compassos 7-12)
      [...r8s2e, ...r8s2e],
      r68,
      [...r8s2e, ...r8es2],
      r68,
      [...r8s4, ...es2e],
      r68,

      // Linha 3: Grupos 7-9 (Compassos 13-18)
      [...rqs2, ...rqs2],
      r68,
      [...r8s4, ...r8s4],
      r68,
      [...r8s2e, ...r8s4],
      r68,

      // Linha 4: Grupos 10-12 (Compassos 19-24)
      [...r16s5, ...r16s5],
      r68,
      [...r8s2e, ...r16s5],
      r68,
      [...rqr8, ...r16s5],
      r68,
    ],
  },
  '12ª Série::Exercício 02 [9/8]': {
    key: '12ª Série::Exercício 02 [9/8]',
    title: 'Exercício 02 [9/8]',
    category: '12ª Série',
    timeSignature: [9, 8],
    defaultBpm: 60,
    countInBeats: 9,
    measures: [
      // Linha 1: Grupos 1-3 (Compassos 1-6)
      [...rqs2, ...es2e, ...es2e],
      r98,
      [...r8e2, ...r8e2, ...rqs2],
      r98,
      [...r8s2e, ...r8s2e, ...r8e2],
      r98,

      // Linha 2: Grupos 4-6 (Compassos 7-12)
      [...rqs2, ...rqs2, ...rqs2],
      r98,
      [...s2r8r8, ...s2r8r8, ...s2r8r8],
      r98,
      [...r8s2e, ...er8r8, ...s2e2],
      r98,

      // Linha 3: Grupos 7-9 (Compassos 13-18)
      [...rqr8, ...rqr8, ...r8es2],
      r98,
      [...r8s4, ...er8r8, ...r8s4],
      r98,
      [...rqr8, ...r8s2e, ...r8s4],
      r98,

      // Linha 4: Grupos 10-11 (Compassos 19-22)
      [...r8s4, ...r8s2e, ...r8s4],
      r98,
      [...es4, ...s4e, ...r8s4],
      r98,

      // Linha 5: Grupos 12-13 (Compassos 23-26)
      [...r16s3e, ...er8r8, ...r16s3e],
      r98,
      [...r16s5, ...r16s5, ...r16s5],
      r98,

      // Linha 6: Grupos 14-15 (Compassos 27-30)
      [...r16s5, ...es2e, ...es2e],
      r98,
      [...s2r8s2, ...er8r8, ...r16s5],
      r98,
    ],
  },
  '12ª Série::Exercício 03 [12/8]': {
    key: '12ª Série::Exercício 03 [12/8]',
    title: 'Exercício 03 [12/8]',
    category: '12ª Série',
    timeSignature: [12, 8],
    defaultBpm: 60,
    countInBeats: 12,
    measures: [
      // Linha 1: Grupos 1-2 (Compassos 1-4)
      [...r8s2e, ...r8s2e, ...r8e2, ...r8e2],
      r128,
      [...r8es2, ...e3, ...r8es2, ...e3],
      r128,

      // Linha 2: Grupos 3-5 (Compassos 5-10)
      [...rqr8, ...r8es2, ...er8r8, ...r8es2],
      r128,
      [r('h', 1), ...rqr8, ...rqs2],
      r128,
      [...rqr8, ...s2r8r8, ...rqr8, ...rqs2],
      r128,

      // Linha 3: Grupos 6-7 (Compassos 11-14)
      [...r8s2e, ...r8s2e, ...r8s2e, ...r8s2e],
      r128,
      [...s2r8r8, ...s2r8r8, ...r8s2e, ...r8s2e],
      r128,

      // Linha 4: Grupos 8-9 (Compassos 15-18)
      [...rqr8, ...s2r8r8, ...rqr8, ...rqs2],
      r128,
      [...r8s4, ...es2e, ...r8s4, ...es2e],
      r128,

      // Linha 5: Grupos 10-11 (Compassos 19-22)
      [...r8e2, ...r8s4, ...er8r8, ...r8s4],
      r128,
      [...r16s5, ...er8r8, ...r16s5, ...e3],
      r128,

      // Linha 6: Grupos 12-13 (Compassos 23-26)
      [...rqr8, ...r16s5, ...r8e2, ...r16s5],
      r128,
      [...r8e2, ...r8s2e, ...r8s4, ...r16s5],
      r128,

      // Linha 7: Grupos 14-15 (Compassos 27-30)
      [...rqs2, ...es2e, ...er8r8, ...r16s5],
      r128,
      [...r16s5, ...r8s4, ...r8s2e, ...rqs2],
      r128,
    ],
  },

  '13ª Série::Exercício 01 [6/8]': {
    key: '13ª Série::Exercício 01 [6/8]',
    title: 'Exercício 01 [6/8]',
    category: '13ª Série',
    timeSignature: [6, 8],
    defaultBpm: 60,
    countInBeats: 6,
    measures: [
      // Linha 1: Grupos 1-3 (Compassos 1-6)
      [...qs2, ...tqs2],
      r68,
      [...rqr8, ...tqs2],
      [...es4, ...er8r8],
      [...tqs2, ...er8s2],
      r68,

      // Linha 2: Grupos 4-6 (Compassos 7-12)
      [...rqs2, ...tqs2],
      r68,
      [...es4, ...tqs2],
      r68,
      [...r16s5, ...tqs2],
      r68,
    ],
  },

  '13ª Série::Exercício 02 [9/8]': {
    key: '13ª Série::Exercício 02 [9/8]',
    title: 'Exercício 02 [9/8]',
    category: '13ª Série',
    timeSignature: [9, 8],
    defaultBpm: 60,
    countInBeats: 9,
    measures: [
      // Linha 1: Grupos 1-2 (Compassos 1-4)
      [...qs2, ...qs2, ...tqs2],
      r98,
      [...tqs2, ...er8r8, ...tqs2],
      r98,

      // Linha 2: Grupos 3-4 (Compassos 5-8)
      [...tqs2, ...tqs2, ...tqs2],
      r98,
      [...r8s4, ...tqs2, ...tqs2],
      r98,

      // Linha 3: Grupos 5-6 (Compassos 9-12)
      [...rqr8, ...tqs2, ...er8s2],
      r98,
      [...tqs2, ...er8r8, ...r16s5],
      [...tqs2, ...er8r8, ...rqr8],
    ],
  },

  '13ª Série::Exercício 03 [12/8]': {
    key: '13ª Série::Exercício 03 [12/8]',
    title: 'Exercício 03 [12/8]',
    category: '13ª Série',
    timeSignature: [12, 8],
    defaultBpm: 60,
    countInBeats: 12,
    measures: [
      // Linha 1: Grupos 1-2 (Compassos 1-4)
      [...qs2, ...qs2, ...er8r8, ...tqs2],
      r128,
      [...tqs2, ...qs2, ...tqs2, ...qs2],
      r128,

      // Linha 2: Grupos 3-4 (Compassos 5-8)
      [...tqs2, ...s6, ...tqs2, ...es4],
      r128,
      [...rqs2, ...tqs2, ...er8s2, ...tqs2],
      r128,

      // Linha 3: Grupos 5-6 (Compassos 9-12)
      [...tqs2, ...er8r8, ...r16s5, ...tqs2],
      r128,
      [...tqs2, ...tqs2, ...tqs2, ...tqs2],
      r128,
    ],
  },

  '13ª Série::Exercício 04 [6/8]': {
    key: '13ª Série::Exercício 04 [6/8]',
    title: 'Exercício 04 [6/8]',
    category: '13ª Série',
    timeSignature: [6, 8],
    defaultBpm: 60,
    countInBeats: 6,
    measures: [
      // Linha 1: Grupos 1-3 (Compassos 1-6)
      [...d8se, ...d8se],
      r68,
      [...d8se, ...r8e2],
      r68,
      [...r8s4, ...d8se],
      r68,

      // Linha 2: Grupos 4-7 (Compassos 7-14)
      [...r16s5, ...d8se],
      r68,
      [...d8se, ...r8s4],
      r68,
      [...d8se, ...r8es2],
      r68,
      [...d8se, ...rqs2],
      r68,

      // Linha 3: Grupos 8-11 (Compassos 15-22)
      [...d8se, ...rqe],
      r68,
      [...ed8s, ...ed8s],
      r68,
      [...d8se, ...d8se],
      [...ed8s, ...er8r8],
      [...tqs2, ...ed8s],
      r68,

      // Linha 4: Grupos 12-15 (Compassos 23-30)
      [...d8se, ...ed8s],
      r68,
      [...ed8s, ...s6],
      r68,
      [...r16s5, ...ed8s],
      r68,
      [...rqs2, ...ed8s],
      r68,
    ],
  },

  '13ª Série::Exercício 05 [9/8]': {
    key: '13ª Série::Exercício 05 [9/8]',
    title: 'Exercício 05 [9/8]',
    category: '13ª Série',
    timeSignature: [9, 8],
    defaultBpm: 60,
    countInBeats: 9,
    measures: [
      // Linha 1: Grupos 1-3 (Compassos 1-6)
      [...es2e, ...es2e, ...d8se],
      r98,
      [...d8se, ...d8se, ...d8se],
      r98,
      [...es4, ...er8r8, ...d8se],
      r98,

      // Linha 2: Grupos 4-6 (Compassos 7-12)
      [...d8se, ...er8r8, ...r8s4],
      r98,
      [...d8se, ...d8se, ...rqs2],
      r98,
      [...tqs2, ...er8r8, ...d8se],
      r98,

      // Linha 3: Grupos 7-9 (Compassos 13-18)
      [...r8s2e, ...r8s2e, ...d8se],
      r98,
      [...rqr8, ...d8se, ...r8es2],
      r98,
      [...rqs2, ...d8se, ...rqs2],
      r98,

      // Linha 4: Grupos 10-12 (Compassos 19-24)
      [...ed8s, ...ed8s, ...ed8s],
      r98,
      [...ed8s, ...e2s2, ...ed8s],
      r98,
      [...ed8s, ...ed8s, ...tqs2],
      r98,

      // Linha 5: Grupos 13-15 (Compassos 25-30)
      [...ed8s, ...tqs2, ...ed8s],
      r98,
      [...d8se, ...er8r8, ...ed8s],
      r98,
      [...tqs2, ...ed8s, ...d8se],
      r98,
    ],
  },

  '13ª Série::Exercício 06 [12/8]': {
    key: '13ª Série::Exercício 06 [12/8]',
    title: 'Exercício 06 [12/8]',
    category: '13ª Série',
    timeSignature: [12, 8],
    defaultBpm: 60,
    countInBeats: 12,
    measures: [
      // Linha 1: Grupos 1-2 (Compassos 1-4)
      [...tqs2, ...tqs2, ...er8r8, ...d8se],
      r128,
      [...d8se, ...r8s4, ...d8se, ...r16s5],
      r128,

      // Linha 2: Grupos 3-4 (Compassos 5-8)
      [...d8se, ...d8se, ...er8r8, ...tqs2],
      r128,
      [...r8e2, ...d8se, ...r8e2, ...d8se],
      r128,

      // Linha 3: Grupos 5-6 (Compassos 9-12)
      [...r16s5, ...er8r8, ...d8se, ...d8se],
      r128,
      [...rqr8, ...d8se, ...rqr8, ...d8se],
      r128,

      // Linha 4: Grupos 7-8 (Compassos 13-16)
      [...tqs2, ...er8r8, ...r16s5, ...d8se],
      r128,
      [...rqs2, ...d8se, ...er8s2, ...d8se],
      r128,

      // Linha 5: Grupos 9-10 (Compassos 17-20)
      [...ed8s, ...ed8s, ...er8r8, ...d8se],
      r128,
      [...r8s4, ...ed8s, ...er8r8, ...ed8s],
      r128,

      // Linha 6: Grupos 11-12 (Compassos 21-24)
      [...d8se, ...d8se, ...ed8s, ...ed8s],
      r128,
      [...ed8s, ...d8se, ...ed8s, ...d8se],
      r128,

      // Linha 7: Grupos 13-14 (Compassos 25-28)
      [...rqr8, ...d8se, ...rqr8, ...d8se],
      r128,
      [...r16s5, ...d8se, ...r16s5, ...ed8s],
      r128,

      // Linha 8: Grupos 15-16 (Compassos 29-32)
      [...tqs2, ...ed8s, ...tqs2, ...ed8s],
      r128,
      [...rqs2, ...ed8s, ...er8s2, ...d8se],
      r128,

      // Linha 9: Grupos 17-18 (Compassos 33-36)
      [...er8e, ...r8er8, ...ed8s, ...ed8s],
      r128,
      [...tqs2, ...er8r8, ...rqe, ...ed8s],
      r128,

      // Linha 10: Grupo 19 (Compassos 37-38)
      [...ed8s, ...tqs2, ...tqs2, ...ed8s],
      r128,
    ],
  },

  '13ª Série::Exercício 07 [6/8]': {
    key: '13ª Série::Exercício 07 [6/8]',
    title: 'Exercício 07 [6/8]',
    category: '13ª Série',
    timeSignature: [6, 8],
    defaultBpm: 60,
    countInBeats: 6,
    measures: [
      // Linha 1: Grupos 1-3 (Compassos 1-6)
      [...es4, ...d8ss2],
      r68,
      [t('8'), ...s4, ...d8ss2],
      r68,
      [...ed8s, ...d8ss2],
      r68,

      // Linha 2: Grupos 4-6 (Compassos 7-12)
      [...d8se, ...d8ss2],
      r68,
      [...d8ss2, ...tqs2],
      r68,
      [...tqs2, ...tqs2],
      [...d8ss2, ...er8r8],
    ],
  },

  '13ª Série::Exercício 08 [9/8]': {
    key: '13ª Série::Exercício 08 [9/8]',
    title: 'Exercício 08 [9/8]',
    category: '13ª Série',
    timeSignature: [9, 8],
    defaultBpm: 60,
    countInBeats: 9,
    measures: [
      // Linha 1: Grupos 1-2 (Compassos 1-4)
      [...d8se, ...er8r8, ...d8ss2],
      r98,
      [...d8ss2, ...qe, ...d8ss2],
      r98,

      // Linha 2: Grupos 3-4 (Compassos 5-8)
      [...d8ss2, ...tqs2, ...d8ss2],
      r98,
      [...d8se, ...d8ss2, ...d8se],
      r98,

      // Linha 3: Grupos 5-6 (Compassos 9-12)
      [...ed8s, ...er8r8, ...d8ss2],
      r98,
      [...d8ss2, ...d8ss2, ...ed8s],
      r98,

      // Linha 4: Grupos 7-8 (Compassos 13-16)
      [...rqs2, ...qs2, ...d8ss2],
      r98,
      [...rqr8, ...r16s5, ...d8ss2],
      r98,

      // Linha 5: Grupos 9-10 (Compassos 17-20)
      [...tqs2, ...tqs2, ...d8ss2],
      r98,
      [...d8se, ...ed8s, ...d8ss2],
      r98,

      // Linha 6: Grupos 11-12 (Compassos 21-24)
      [...r8s2e, ...r8s2e, ...d8ss2],
      r98,
      [...d8ss2, ...er8r8, ...d8ss2],
      r98,
    ],
  },

  '13ª Série::Exercício 09 [12/8]': {
    key: '13ª Série::Exercício 09 [12/8]',
    title: 'Exercício 09 [12/8]',
    category: '13ª Série',
    timeSignature: [12, 8],
    defaultBpm: 60,
    countInBeats: 12,
    measures: [
      // Linha 1: Grupos 1-2 (Compassos 1-4)
      [n('h', 1), ...d8ss2, ...d8ss2],
      r128,
      [...d8ss2, ...er8r8, ...d8ss2, ...qs2],
      r128,

      // Linha 2: Grupos 3-4 (Compassos 5-8)
      [...d8se, ...d8ss2, ...er8r8, ...d8ss2],
      r128,
      [...rqr8, ...d8ss2, ...er8r8, ...d8ss2],
      r128,

      // Linha 3: Grupos 5-6 (Compassos 9-12)
      [...d8ss2, ...d8se, ...d8ss2, ...ed8s],
      r128,
      [...tqs2, ...d8ss2, ...tqs2, ...d8ss2],
      r128,

      // Linha 4: Grupos 7-8 (Compassos 13-16)
      [...d8ss2, ...s6, ...er8r8, ...d8ss2],
      r128,
      [...rqs2, ...er8s2, ...d8ss2, ...d8ss2],
      r128,

      // Linha 5: Grupos 9-10 (Compassos 17-20)
      [...rqr8, ...r16s5, ...d8ss2, ...qs2],
      r128,
      [...r8s2e, ...r8s2e, ...d8ss2, ...d8ss2],
      r128,

      // Linha 6: Grupos 11-12 (Compassos 21-24)
      [...rqe, ...d8ss2, ...er8s2, ...d8ss2],
      r128,
      [...ed8s, ...d8ss2, ...d8ss2, ...tqs2],
      r128,
    ],
  },

  '14ª Série::Exercício 01 [6/8]': {
    key: '14ª Série::Exercício 01 [6/8]',
    title: 'Exercício 01 [6/8]',
    category: '14ª Série',
    timeSignature: [6, 8],
    defaultBpm: 60,
    countInBeats: 6,
    measures: [
      // Linha 1: Grupos 1-4 (Compassos 1-8)
      [t('q', 1), ...qe],
      [...d8ss2, ...er8r8],
      [t('q', 1), ...e3],
      [...d8ss2, ...er8r8],
      [t('q', 1), ...es4],
      r68,
      [t('q', 1), ...qs2],
      [...tqs2, ...er8r8],

      // Linha 2: Grupos 5-8 (Compassos 9-16)
      [t('q', 1), ...s6],
      r68,
      [t('q', 1), ...tqs2],
      [...d8ss2, ...er8r8],
      [t('q', 1), ...d8ss2],
      r68,
      [...rqr8, t('q', 1)],
      [...d8ss2, ...er8r8],

      // Linha 3: Grupos 9-11 (Compassos 17-22)
      [...rqr8, t('q', 1)],
      [...qs2, ...er8r8],
      [...r8s4, t('q', 1)],
      [...e3, ...er8r8],
      [t('q', 1), n('16'), t('16'), n('16'), t('16'), n('16'), n('16')],
      r68,
    ],
  },

  '14ª Série::Exercício 02 [9/8]': {
    key: '14ª Série::Exercício 02 [9/8]',
    title: 'Exercício 02 [9/8]',
    category: '14ª Série',
    timeSignature: [9, 8],
    defaultBpm: 60,
    countInBeats: 9,
    measures: [
      // Linha 1: Grupos 1-3 (Compassos 1-6)
      [t('q', 1), ...e3, ...e3],
      r98,
      [t('q', 1), ...qe, ...d8ss2],
      r98,
      [t('q', 1), ...qs2, ...qs2],
      r98,

      // Linha 2: Grupos 4-6 (Compassos 7-12)
      [t('q', 1), ...es4, ...d8se],
      r98,
      [t('q', 1), ...s6, ...ed8s],
      r98,
      [t('q', 1), ...s6, ...tqs2],
      r98,

      // Linha 3: Grupos 7-9 (Compassos 13-18)
      [t('q', 1), ...tqs2, ...tqs2],
      r98,
      [t('q', 1), ...d8ss2, ...e3],
      r98,
      [...tqs2, t('q', 1), ...tqs2],
      r98,

      // Linha 4: Grupos 10-12 (Compassos 19-24)
      [n('8'), n('8'), t('8'), n('8'), n('8'), t('8'), ...es4],
      r98,
      [t('h', 1), ...s6],
      r98,
      [t('h', 1), ...es4],
      r98,

      // Linha 5: Grupos 13-16 (Compassos 25-32)
      [t('h', 1), ...d8ss2],
      r98,
      [t('h', 1), ...qs2],
      r98,
      [t('h', 1), ...tqs2],
      r98,
      [
        t('q', 1),
        n('16'),
        t('16'),
        n('16'),
        t('16'),
        n('16'),
        n('16'),
        n('16'),
        t('16'),
        n('16'),
        t('16'),
        n('16'),
        n('16'),
      ],
      r98,
    ],
  },

  '14ª Série::Exercício 03 [12/8]': {
    key: '14ª Série::Exercício 03 [12/8]',
    title: 'Exercício 03 [12/8]',
    category: '14ª Série',
    timeSignature: [12, 8],
    defaultBpm: 60,
    countInBeats: 12,
    measures: [
      // Linha 1: Grupos 1-3 (Compassos 1-6)
      [t('q', 1), ...qe, t('q', 1), ...qe],
      r128,
      [t('q', 1), ...e3, t('q', 1), ...e3],
      r128,
      [t('q', 1), n('8'), n('16'), n('16'), t('8'), n('8'), n('16'), n('16'), t('8'), n('8'), n('16'), n('16'), n('8')],
      r128,

      // Linha 2: Grupos 4-6 (Compassos 7-12)
      [...qs2, t('q', 1), ...es4, ...e3],
      r128,
      [t('q', 1), ...qs2, t('q', 1), ...qs2],
      r128,
      [...tqs2, ...tqs2, t('q', 1), ...tqs2],
      r128,

      // Linha 3: Grupos 7-8 (Compassos 13-16)
      [t('q', 1), ...s6, t('q', 1), ...s6],
      r128,
      [t('q', 1), ...es4, t('q', 1), ...es4],
      r128,

      // Linha 4: Grupos 9-10 (Compassos 17-20)
      [t('q', 1), ...tqs2, t('q', 1), ...tqs2],
      r128,
      [t('q', 1), ...es4, t('q', 1), ...tqs2],
      r128,

      // Linha 5: Grupos 11-12 (Compassos 21-24)
      [t('q', 1), ...d8ss2, t('q', 1), ...d8ss2],
      r128,
      [t('q', 1), ...tqs2, t('q', 1), ...d8ss2],
      r128,

      // Linha 6: Grupos 13-15 (Compassos 25-30)
      [t('h', 1), t('q', 1), ...tqs2],
      r128,
      [t('h', 1), t('q', 1), ...qs2],
      r128,
      [t('h', 1), t('q', 1), ...d8ss2],
      r128,

      // Linha 7: Grupos 16-18 (Compassos 31-36)
      [t('h', 1), t('q', 1), ...es4],
      r128,
      [t('h', 1), t('q', 1), ...s6],
      r128,
      [t('h', 1), n('8'), n('8'), t('8'), ...s6],
      r128,

      // Linha 8: Grupos 19-20 (Compassos 37-40)
      [t('q', 1), ...s6, t('q', 1), n('16'), n('16'), n('8', 1), n('16')],
      r128,
      [t('h', 1), n('8'), n('8'), t('8'), ...e3],
      r128,
    ],
  },

  '15ª Série::Exercício 01 [2/4]': {
    key: '15ª Série::Exercício 01 [2/4]',
    title: 'Exercício 01 [2/4]',
    category: '15ª Série',
    timeSignature: [2, 4],
    defaultBpm: 60,
    countInBeats: 2,
    measures: [
      // Linha 1: Grupos 1-4
      [r('q'), r('8', 1), n('16')],
      [n('8'), r('16'), n('16'), n('8'), r('16'), n('16')],
      [...s4, n('8'), r('8')],

      [r('q'), r('8', 1), n('16')],
      [n('8'), r('8'), r('8', 1), n('16')],
      [n('8'), n('16'), n('16'), n('8'), r('8')],

      [r('8', 1), n('16'), n('8'), r('16'), n('16')],
      [n('8'), r('8'), r('q')],

      [r('q'), r('8', 1), n('16')],
      [n('8'), n('q'), n('8')],
      [n('8'), r('8'), r('q')],

      // Linha 2: Grupos 5-7
      [r('q'), r('8'), ...s2],
      [r('q'), n('16'), n('16'), t('8')],
      [...s4, n('8'), r('8')],

      [r('q'), r('8'), ...s2],
      [n('8'), r('8'), ...r16s3],
      [n('8'), r('8'), r('q')],

      [r('q'), r('8'), ...s2],
      [n('8'), r('16'), n('16'), n('8'), r('8')],
      [...r16s3, n('8'), r('8')],

      // Linha 3: Grupos 8-10
      [r('q'), ...r16s3],
      [n('8'), r('8'), r('8', 1), n('16')],
      [n('8'), r('8'), r('q')],

      [r('q'), ...r16s3],
      [t('q'), ...s4],
      [n('8'), r('8'), r('q')],

      [r('q'), ...r16s3],
      [n('8'), r('8'), r('8'), ...s2],
      [n('8'), r('8'), r('q')],
    ],
  },

  '15ª Série::Exercício 02 [3/4]': {
    key: '15ª Série::Exercício 02 [3/4]',
    title: 'Exercício 02 [3/4]',
    category: '15ª Série',
    timeSignature: [3, 4],
    defaultBpm: 60,
    countInBeats: 3,
    measures: [
      // Linha 1: Grupos 1-3
      [r('8', 1), n('16'), n('8'), r('16'), n('16'), n('8'), r('16'), n('16')],
      [n('8'), r('8'), r('q'), r('q')],

      [r('8', 1), n('16'), t('q'), ...s4],
      [n('8'), r('8'), r('q'), r('q')],

      [r('8', 1), n('16'), n('8'), n('8'), r('8', 1), n('16')],
      [n('8'), r('8'), r('q'), r('q')],

      // Linha 2: Grupos 4-6
      [r('h'), r('8'), n('8')],
      [n('8'), t('8'), n('8'), t('8'), ...s4],
      [n('8'), r('8'), r('q'), r('q')],

      [r('h'), r('8'), ...s2],
      [t('h'), ...e8s2],
      [n('8'), r('8'), r('q'), r('q')],

      [r('h'), r('8'), ...s2],
      [n('16'), n('16'), t('8'), n('16'), n('16'), t('8'), ...e8s2],
      [n('8'), r('8'), r('q'), r('q')],

      // Linha 3: Grupos 7-9
      [...r16s3, n('8'), r('8'), r('8', 1), n('16')],
      [n('8'), r('8'), r('q'), r('q')],

      [r('q'), ...r16s3, n('8'), r('16'), n('16')],
      [n('8'), r('8'), r('q'), r('q')],

      [r('h'), ...r16s3],
      [n('8'), r('8'), r('8', 1), n('16'), n('8'), r('16'), n('16')],
      [n('8'), r('8'), r('q'), r('q')],

      // Linha 4: Grupo 10
      [r('h'), r('8'), n('8')],
      [n('8'), r('8'), ...r16s3, r('8', 1), n('16')],
      [n('8'), r('8'), r('q'), r('q')],
    ],
  },

  '15ª Série::Exercício 03 [4/4]': {
    key: '15ª Série::Exercício 03 [4/4]',
    title: 'Exercício 03 [4/4]',
    category: '15ª Série',
    timeSignature: [4, 4],
    defaultBpm: 60,
    countInBeats: 4,
    measures: [
      // Linha 1: Grupos 1-3
      [r('8', 1), n('16'), n('8'), r('8'), r('8', 1), n('16'), n('8'), n('8')],
      [n('8'), r('8'), r('q'), r('h')],

      [r('8', 1), n('16'), n('8'), r('16'), n('16'), n('8'), n('q'), n('8')],
      [n('8'), r('8'), r('q'), r('h')],

      [r('8', 1), n('16'), n('8'), r('8'), r('q'), r('8', 1), n('16')],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 2: Grupos 4-6
      [r('h'), r('q'), r('8'), n('8')],
      [n('8'), r('8'), ...r16s3, n('8'), r('8'), r('8', 1), n('16')],
      [n('8'), r('8'), r('q'), r('h')],

      [r('h'), r('q'), r('8'), ...s2],
      [n('q'), ...s2e8, n('8'), n('q'), ...s2],
      [n('8'), r('8'), r('q'), r('h')],

      [r('8'), ...s2, t('q'), ...e8s2, ...s4],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 3: Grupos 7-9
      [r('q'), r('8'), n('16'), n('16'), n('8'), t('8'), ...s4],
      [n('8'), r('8'), r('q'), r('h')],

      [r('h'), r('q'), r('8'), ...s2],
      [n('8'), r('8'), r('q'), r('q'), ...r16s3],
      [n('8'), r('8'), r('q'), r('h')],

      [r('h'), r('q'), r('8'), n('8')],
      [n('8'), r('8'), r('8', 1), n('16'), n('8'), r('8'), ...r16s3],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 4: Grupos 10-11
      [r('h'), r('q'), ...r16s3],
      [n('8'), r('16'), n('16'), n('8'), r('16'), n('16'), n('8'), r('8'), ...r16s3],
      [n('8'), r('8'), r('q'), r('h')],

      [r('q'), ...r16s3, n('16'), n('16'), n('16'), t('16'), ...s4],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 5: Grupos 12-14
      [r('h'), r('q'), ...r16s3],
      [n('8'), r('8'), r('8', 1), n('16'), n('8'), r('8'), r('8'), ...s2],
      [n('8'), r('8'), r('q'), r('h')],

      [r('h'), r('q'), ...r16s3],
      [n('8'), n('q'), n('q'), n('q'), ...s2],
      [n('8'), r('8'), r('q'), r('h')],

      [r('h'), r('q'), r('8'), ...s2],
      [t('h'), n('8'), n('q'), ...s2],
      [n('8'), r('8'), r('q'), r('h')],
    ],
  },

  '15ª Série::Exercício 04 [6/8]': {
    key: '15ª Série::Exercício 04 [6/8]',
    title: 'Exercício 04 [6/8]',
    category: '15ª Série',
    timeSignature: [6, 8],
    defaultBpm: 60,
    countInBeats: 6,
    measures: [
      // Linha 1: Grupos 1-3
      [r('8'), r('8', 1), n('16'), t('q'), ...s2],
      r68,
      [r('8'), r('8', 1), n('16'), t('8'), ...s4],
      r68,
      [r('8'), r('8', 1), n('16'), ...s6],
      r68,

      // Linha 2: Grupos 4-6
      [r('q', 1), r('q'), n('8')],
      [n('8'), r('8', 1), n('16'), n('8'), r('8', 1), n('16')],
      r68,

      [r('q', 1), r('q'), ...s2],
      [n('8'), r('8'), r('8'), r('q'), ...s2],
      r68,

      [r('q', 1), r('q'), ...s2],
      [t('q', 1), ...d8ss2],
      r68,

      // Linha 3: Grupos 7-8
      [r('8', 1), n('16'), n('16'), n('16'), ...d8ss2],
      r68,

      [r('q', 1), r('8', 1), n('16'), n('16'), n('16')],
      [n('8'), r('8'), r('8'), r('8'), r('8', 1), n('16')],
      r68,

      // Linha 4: Grupos 9-10
      [r('q', 1), r('8', 1), n('16'), n('16'), n('16')],
      [t('q'), ...s2, n('8'), r('16'), n('16'), n('16'), n('16')],
      r68,

      [r('q', 1), r('8'), r('8', 1), n('16')],
      [...s2, r('8'), r('8'), r('8', 1), n('16'), n('16'), n('16')],
      r68,
    ],
  },

  '15ª Série::Exercício 05 [9/8]': {
    key: '15ª Série::Exercício 05 [9/8]',
    title: 'Exercício 05 [9/8]',
    category: '15ª Série',
    timeSignature: [9, 8],
    defaultBpm: 60,
    countInBeats: 9,
    measures: [
      // Linha 1: Grupos 1-2
      [r('q'), r('8'), r('8'), r('8', 1), n('16'), ...s6],
      r98,
      [r('8'), r('8', 1), n('16'), t('q'), ...s2, t('q'), ...s2],
      r98,

      // Linha 2: Grupos 3-4
      [r('h', 1), r('8'), r('8', 1), n('16')],
      [t('q', 1), t('q'), ...s2, t('q'), ...s2],
      r98,

      [r('h', 1), r('8'), r('16'), n('16'), n('16'), n('16')],
      [n('8'), r('8'), r('8'), r('q'), r('8'), r('8'), r('8', 1), n('16')],
      r98,

      // Linha 3: Grupos 5-6
      [r('h', 1), ...r8s4],
      [t('q', 1), ...d8ss2, n('8'), r('8', 1), n('16')],
      r98,

      [r('h', 1), ...r16s5],
      [n('8'), r('8'), r('8'), r('q'), ...s2, n('8'), r('8'), ...s2],
      r98,

      // Linha 4: Grupos 7-8
      [r('h', 1), r('8'), r('8', 1), n('16')],
      [...s6, r('8'), r('8'), r('8'), r('8', 1), n('16'), n('16'), n('16')],
      r98,

      [r('h', 1), ...r16s5],
      [...d8ss2, n('8'), r('8'), r('8'), r('8', 1), n('16'), n('16'), n('16')],
      r98,

      // Linha 5: Grupos 9-10
      [r('h', 1), r('8'), r('8', 1), n('16')],
      [...s2, r('8'), r('16'), n('16'), ...s2r8r8, r('8', 1), n('16'), n('16'), n('16')],
      r98,

      [r('h', 1), r('8', 1), n('16'), n('16'), n('16')],
      [n('8'), r('8'), r('8'), r('8'), r('8', 1), n('16'), ...s6],
      r98,
    ],
  },

  '15ª Série::Exercício 06 [12/8]': {
    key: '15ª Série::Exercício 06 [12/8]',
    title: 'Exercício 06 [12/8]',
    category: '15ª Série',
    timeSignature: [12, 8],
    defaultBpm: 60,
    countInBeats: 12,
    measures: [
      // Linha 1: Grupos 1-2
      [r('h', 1), r('q', 1), r('8'), r('8', 1), n('16')],
      [t('q', 1), t('q'), ...s2, t('q', 1), t('q'), ...s2],
      r128,

      [r('h', 1), r('q', 1), r('8'), r('8', 1), n('16')],
      [n('8'), r('8'), r('8'), r('8'), r('8', 1), n('16'), n('8'), r('8'), r('8'), r('8'), r('8', 1), n('16')],
      r128,

      // Linha 2: Grupos 3-4
      [r('h', 1), r('q', 1), r('8', 1), n('16'), n('16'), n('16')],
      [t('q', 1), n('8', 1), n('16'), n('16'), n('16'), t('q', 1), n('8', 1), n('16'), n('16'), n('16')],
      r128,

      [r('h', 1), r('q', 1), ...r8s4],
      [t('q', 1), ...e3, r('8'), r('8'), r('8'), r('8', 1), n('16'), n('16'), n('16')],
      r128,

      // Linha 3: Grupos 5-6
      [r('h', 1), r('q', 1), ...r16s5],
      [n('8'), r('8'), r('8'), r('8'), r('8', 1), n('16'), n('8'), r('8'), r('8'), ...r16s5],
      r128,

      [r('8'), r('8', 1), n('16'), n('8'), r('8'), r('8'), r('q'), r('8'), ...r16s5],
      r128,

      // Linha 4: Grupos 7-8
      [...r16s5, n('8'), r('8'), r('8'), r('q'), r('16'), n('16'), ...s6],
      r128,

      [r('8'), r('8', 1), n('16'), ...d8ss2, n('8'), r('8'), r('8'), ...r8s4],
      r128,

      // Linha 5: Grupos 9-10
      [r('h', 1), r('q', 1), r('q'), n('8')],
      [t('q', 1), n('8'), n('8'), n('16'), n('16'), n('8'), r('8'), r('8'), ...r16s5],
      r128,

      [r('h', 1), r('q', 1), r('8'), r('8', 1), n('16')],
      [n('16'), n('16'), r('8', 1), n('16'), n('8'), r('8'), r('8'), r('8', 1), n('16'), n('16'), n('16'), ...d8ss2],
      r128,
    ],
  },


  '16ª Série::Exercício 01 [2/4]': {
    key: '16ª Série::Exercício 01 [2/4]',
    title: 'Exercício 01 [2/4]',
    category: '16ª Série',
    timeSignature: [2, 4],
    defaultBpm: 60,
    countInBeats: 2,
    measures: [
      // Linha 1: Grupos 1-3 (Compassos 1-6)
      [n('q'), ...t3],
      [...e2, n('8'), r('8')],
      [...t3, ...e2],
      [n('8'), r('8'), r('q')],
      [...e8s2, ...t3],
      [n('8'), r('8'), r('q')],

      // Linha 2: Grupos 4-7 (Compassos 7-14)
      [...t3, ...s4],
      [n('8'), r('8'), r('q')],
      [...t3, ...t3],
      [...e2, n('8'), r('8')],
      [t('q'), ...t3],
      [n('8'), r('8'), r('q')],
      [...r8s2, n('8'), r('8')],
      [...tup([r('8'), n('8'), n('8')], 3, 2), n('8'), r('8')],

      // Linha 3: Grupos 8-10 (Compassos 15-20)
      [...t3, n('8'), r('8')],
      [...tup([r('8'), n('8'), n('8')], 3, 2), n('8'), r('8')],
      [...tup([r('8'), n('8'), n('8')], 3, 2), ...tup([r('8'), n('8'), n('8')], 3, 2)],
      [...r8s2, n('8'), r('8')],
      [...s4, ...t3],
      [...tup([r('8'), n('8'), n('8')], 3, 2), n('8'), r('8')],
    ],
  },

  '16ª Série::Exercício 02 [3/4]': {
    key: '16ª Série::Exercício 02 [3/4]',
    title: 'Exercício 02 [3/4]',
    category: '16ª Série',
    timeSignature: [3, 4],
    defaultBpm: 60,
    countInBeats: 3,
    measures: [
      // Linha 1: Grupos 1-4 (Compassos 1-8)
      [n('h'), ...t3],
      [n('8'), r('8'), r('q'), r('q')],
      [...e2, ...e2, ...t3],
      [n('8'), r('8'), r('q'), r('q')],
      [n('q', 1), n('8'), ...t3],
      [n('8'), r('8'), r('q'), r('q')],
      [...t3, ...e2, ...t3],
      [n('8'), r('8'), r('q'), r('q')],

      // Linha 2: Grupos 5-8 (Compassos 9-16)
      [...d8s, n('8'), r('8'), ...t3],
      [n('8'), r('8'), r('q'), r('q')],
      [...r8e, ...r8e, ...t3],
      [n('8'), r('8'), r('q'), r('q')],
      [...e8s2, n('8'), r('8'), ...t3],
      [n('8'), r('8'), r('q'), r('q')],
      [...e8s2, ...t3, ...e8s2],
      [n('8'), r('8'), r('q'), r('q')],

      // Linha 3: Grupos 9-12 (Compassos 17-24)
      [...tup([r('8'), n('8'), n('8')], 3, 2), ...tup([r('8'), n('8'), n('8')], 3, 2), ...r8s2],
      [n('8'), r('8'), r('q'), r('q')],
      [n('h'), ...s6t],
      [n('8'), r('8'), r('q'), r('q')],
      [...r16s3, ...r16s3, ...tup([r('8'), n('8'), n('8')], 3, 2)],
      [n('8'), r('8'), r('q'), r('q')],
      [...t3, ...s4, ...s6t],
      [n('8'), r('8'), r('q'), r('q')],
    ],
  },

  '16ª Série::Exercício 03 [4/4]': {
    key: '16ª Série::Exercício 03 [4/4]',
    title: 'Exercício 03 [4/4]',
    category: '16ª Série',
    timeSignature: [4, 4],
    defaultBpm: 60,
    countInBeats: 4,
    measures: [
      // Linha 1: Grupos 1-4 (Compassos 1-8)
      [n('h', 1), ...t3],
      [n('8'), r('8'), r('q'), r('h')],
      [n('h'), ...t3, ...t3],
      [n('8'), r('8'), r('q'), r('h')],
      [n('q'), ...t3, ...e2, ...t3],
      [n('8'), r('8'), r('q'), r('h')],
      [...t3, n('h'), ...t3],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 2: Grupos 5-7 (Compassos 9-14)
      [...e8s2, ...e8s2, ...t3, ...t3],
      [n('8'), r('8'), r('q'), r('h')],
      [...t3, ...s4, n('8'), r('8'), ...t3],
      [n('8'), r('8'), r('q'), r('h')],
      [...e2, ...t3, ...s4, ...t3],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 3: Grupos 8-10 (Compassos 15-20)
      [...e8s2, ...e8s2, n('8'), r('8'), ...t3],
      [n('8'), r('8'), r('q'), r('h')],
      [...r8e, ...r8e, ...tup([r('8'), n('8'), n('8')], 3, 2), ...tup([r('8'), n('8'), n('8')], 3, 2)],
      [n('8'), r('8'), r('q'), r('h')],
      [...tup([r('8'), n('8'), n('8')], 3, 2), ...tup([r('8'), n('8'), n('8')], 3, 2), ...r8s2, ...r8s2],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 4: Grupos 11-13 (Compassos 21-26)
      [...r16s3, ...t3, ...r16s3, ...t3],
      [n('8'), r('8'), r('q'), r('h')],
      [t('q'), ...t3, ...t3, ...r8s2],
      [n('8'), r('8'), r('q'), r('h')],
      [t('h'), ...t3, ...t3],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 5: Grupos 14-16 (Compassos 27-32)
      [t('h', 1), ...t3],
      [n('8'), r('8'), r('q'), r('h')],
      [...t3q, ...d8s, ...d8s],
      [n('8'), r('8'), r('q'), r('h')],
      [...tup([r('8'), r('8'), n('8')], 3, 2), ...t3, ...d8s, ...d8s],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 6: Grupos 17-19 (Compassos 33-38)
      [...t3, n('8'), r('8'), r('8', 1), n('16'), ...d8s],
      [n('8'), r('8'), r('q'), r('h')],
      [n('q'), ...s6t, ...e2, ...t3],
      [n('8'), r('8'), r('q'), r('h')],
      [...r8e, ...tup([r('8'), n('8'), n('8')], 3, 2), ...e2, ...s6t],
      [n('8'), r('8'), r('q'), r('h')],
    ],
  },

  '16ª Série::Exercício 04 [6/8]': {
    key: '16ª Série::Exercício 04 [6/8]',
    title: 'Exercício 04 [6/8]',
    category: '16ª Série',
    timeSignature: [6, 8],
    defaultBpm: 60,
    countInBeats: 6,
    measures: [
      // Linha 1: Grupos 1-3 (Compassos 1-6)
      [...e3, ...d2],
      r68,
      [...s4e, ...d2],
      r68,
      [...d8ss2, ...d2],
      r68,

      // Linha 2: Grupos 4-7 (Compassos 7-14)
      [t('q', 1), ...e3],
      [...d2, n('8'), r('8'), r('8')],
      [...d8se, r('8'), ...e2],
      [...d2, n('8'), r('8'), r('8')],
      [t('q'), ...s2, ...d2],
      r68,
      [...d2, r('8'), ...e2],
      [...d8ss2, n('8'), r('8'), r('8')],

      // Linha 3: Grupos 8-10 (Compassos 15-20)
      [...d8se, ...d2s4],
      r68,
      [...r8s4, ...d2s4],
      r68,
      [...d2s4, ...d8ss2],
      [...d2s4, n('8'), r('8'), r('8')],
    ],
  },

  '16ª Série::Exercício 05 [9/8]': {
    key: '16ª Série::Exercício 05 [9/8]',
    title: 'Exercício 05 [9/8]',
    category: '16ª Série',
    timeSignature: [9, 8],
    defaultBpm: 60,
    countInBeats: 9,
    measures: [
      // Linha 1: Grupos 1-3 (Compassos 1-6)
      [t('q', 1), ...e3, ...d2],
      r98,
      [n('8'), n('8'), t('8'), ...e3, ...d2],
      r98,
      [...d2, ...e3, ...d8ss2],
      r98,

      // Linha 2: Grupos 4-6 (Compassos 7-12)
      [...d8ss2, ...d2, ...d2],
      r98,
      [...tqs2, ...tqs2, ...d2],
      r98,
      [...d8se, ...d2s4, ...d8se],
      r98,

      // Linha 3: Grupos 7-9 (Compassos 13-18)
      [...r8e2, ...r8e2, ...d2s4],
      r98,
      [...d2, ...es2e, ...s6],
      r98,
      [t('q', 1), ...d8ss2, ...d2],
      r98,

      // Linha 4: Grupos 10-12 (Compassos 19-24)
      [...d8se, ...d8se, ...tup([n('8'), n('16'), n('16')], 2, 3)],
      r98,
      [...r8s4, ...er8r8, ...d2s4],
      r98,
      [n('h', 1), ...d2],
      [...qs2, ...r68],

      // Linha 5: Grupos 13-15 (Compassos 25-30)
      [t('h', 1), ...e3],
      [...d2s4, ...er8r8, ...rqr8],
      [t('h', 1), ...tqs2],
      [...d2, ...er8r8, ...rqr8],
      [r('q'), ...s2e8, ...s2e8, ...d2s4],
      [t('q'), ...s2, ...er8r8, ...rqr8],
    ],
  },

  '16ª Série::Exercício 06 [12/8]': {
    key: '16ª Série::Exercício 06 [12/8]',
    title: 'Exercício 06 [12/8]',
    category: '16ª Série',
    timeSignature: [12, 8],
    defaultBpm: 60,
    countInBeats: 12,
    measures: [
      // Linha 1: Grupos 1-3 (Compassos 1-6)
      [n('q'), n('8'), n('q'), n('8'), ...d2, ...d2],
      r128,
      [...e3, ...d2, ...e3, ...d2],
      r128,
      [...d8se, ...d8se, ...d2, ...d2s4],
      r128,

      // Linha 2: Grupos 4-5 (Compassos 7-10)
      [t('q', 1), ...s6, ...d2, ...e3],
      r128,
      [t('q'), ...s2, ...er8r8, ...s4e, ...d2],
      r128,

      // Linha 3: Grupos 6-7 (Compassos 11-14)
      [...d8se, ...d2, ...d8se, ...d2s4],
      r128,
      [...r8s2e, ...r8s2e, ...tup([r('8'), n('8')], 2, 3), ...d2s4],
      r128,

      // Linha 4: Grupos 8-9 (Compassos 15-18)
      [n('8'), n('8'), t('8'), n('8'), n('8'), t('8'), ...d2, ...d2],
      r128,
      [...d2, ...r8s4, ...d2, r('8', 1), n('16'), n('16'), n('16')],
      r128,

      // Linha 5: Grupos 10-11 (Compassos 19-22)
      [t('q', 1), ...tqs2, ...er8r8, ...d2],
      r128,
      [...tqs2, ...d2, ...e3, ...d2s4],
      r128,

      // Linha 6: Grupos 12-13 (Compassos 23-26)
      [t('h', 1), ...e3, ...d2],
      r128,
      [t('h', 1), ...s6, ...d2s4],
      r128,

      // Linha 7: Grupos 14-15 (Compassos 27-30)
      [...rqs2, ...d2, ...d8ss2, ...d2],
      r128,
      [...d2s4, ...e3, ...er8r8, ...tqs2],
      r128,
    ],
  },

  '17ª Série::Exercício 01 [2/4]': {
    key: '17ª Série::Exercício 01 [2/4]',
    title: 'Exercício 01 [2/4]',
    category: '17ª Série',
    timeSignature: [2, 4],
    defaultBpm: 60,
    countInBeats: 2,
    measures: [
      // Linha 1: Grupos 1-4 (Compassos 1-8)
      [n('q', 1), ...f4],
      [n('8'), r('8'), r('q')],
      [...ef4, ...ef4],
      [n('8'), r('8'), r('q')],
      [...f4e, ...f4e],
      [n('8'), r('8'), r('q')],
      [t('q'), ...ef4],
      [n('8'), r('8'), r('q')],

      // Linha 2: Grupos 5-8 (Compassos 9-16)
      [t('q'), n('16'), n('32'), n('32'), ...f4],
      [n('8'), r('8'), r('q')],
      [n('16'), n('32'), n('32'), t('8'), ...ef4],
      [n('8'), r('8'), r('q')],
      [n('32'), n('32'), n('16'), n('32'), n('32'), n('16'), ...ef4],
      [n('8'), r('8'), r('q')],
      [n('q', 1), ...tup([n('16'), n('16'), n('16')], 3, 2)],
      [n('8'), r('8'), r('q')],

      // Linha 3: Grupos 9-12 (Compassos 17-24)
      [t('8'), ...f4, t('8'), ...f4],
      [n('8'), r('8'), r('q')],
      [r('q'), n('16', 1), n('32'), n('16', 1), n('32')],
      [n('8'), r('8'), r('q')],
      [t('q'), n('16', 1), n('32'), n('16', 1), n('32')],
      [n('8'), r('8'), r('q')],
      [r('q'), r('16', 1), n('32'), n('16', 1), n('32')],
      [n('8'), r('8'), r('q')],

      // Linha 4: Grupos 13-15 (Compassos 25-30)
      [r('q'), r('16'), n('32'), n('32'), ...f4],
      [n('8'), r('8'), r('q')],
      [r('q'), r('16', 1), n('32'), ...f4],
      [n('8'), r('8'), r('q')],
      [n('q', 2), n('32'), n('32')],
      [n('8'), r('8'), r('q')],
    ],
  },

  '17ª Série::Exercício 02 [3/4]': {
    key: '17ª Série::Exercício 02 [3/4]',
    title: 'Exercício 02 [3/4]',
    category: '17ª Série',
    timeSignature: [3, 4],
    defaultBpm: 60,
    countInBeats: 3,
    measures: [
      // Linha 1: Grupos 1-3 (Compassos 1-6)
      [n('q', 1), ...f4, ...ef4],
      [n('8'), r('8'), r('q'), r('q')],
      [t('h'), n('16'), n('32'), n('32'), ...f4],
      [n('8'), r('8'), r('q'), r('q')],
      [t('q'), ...ef4, ...ef4],
      [n('8'), r('8'), r('q'), r('q')],

      // Linha 2: Grupos 4-6 (Compassos 7-12)
      [...f4e, r('8'), n('8'), ...f4, n('8')],
      [n('8'), r('8'), r('q'), r('q')],
      [r('8', 1), n('32'), n('32'), n('8', 1), n('16'), ...ef4],
      [n('8'), r('8'), r('q'), r('q')],
      [t('q'), n('16', 1), n('32'), n('16', 1), n('32'), n('16', 1), n('32'), n('16', 1), n('32')],
      [n('8'), r('8'), r('q'), r('q')],

      // Linha 3: Grupos 7-9 (Compassos 13-18)
      [r('q'), r('16', 1), n('32'), n('16', 1), n('32'), ...ef4],
      [n('8'), r('8'), r('q'), r('q')],
      [n('q', 1), ...tup([n('16'), n('16'), n('16')], 3, 2), n('16', 1), n('32'), n('16', 1), n('32')],
      [n('8'), r('8'), r('q'), r('q')],
      [n('q', 1), ...tup([n('16'), n('16'), n('16')], 3, 2), ...ef4],
      [n('8'), r('8'), r('q'), r('q')],

      // Linha 4: Grupos 10-12 (Compassos 19-24)
      [t('h'), n('8'), ...tup([n('16'), n('16'), n('16')], 3, 2)],
      [n('8'), r('8'), r('q'), r('q')],
      [r('8', 1), n('32'), n('32'), n('8'), r('16'), n('32'), n('32'), n('8'), ...tup([n('16'), n('16'), n('16')], 3, 2)],
      [n('8'), r('8'), r('q'), r('q')],
      [t('8'), ...f4, t('8'), ...f4, n('8'), ...tup([n('16'), n('16'), n('16')], 3, 2)],
      [n('8'), r('8'), r('q'), r('q')],
    ],
  },

  '17ª Série::Exercício 03 [4/4]': {
    key: '17ª Série::Exercício 03 [4/4]',
    title: 'Exercício 03 [4/4]',
    category: '17ª Série',
    timeSignature: [4, 4],
    defaultBpm: 60,
    countInBeats: 4,
    measures: [
      // Linha 1: Grupos 1-3 (Compassos 1-6)
      [n('q', 1), ...f4, n('q', 1), ...f4],
      [n('8'), r('8'), r('q'), r('h')],
      [t('q'), n('16'), n('32'), n('32'), ...f4, t('q'), n('16'), n('32'), n('32'), ...f4],
      [n('8'), r('8'), r('q'), r('h')],
      [t('q'), n('16', 1), n('32'), n('8'), t('q'), n('16', 1), n('32'), n('8')],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 2: Grupos 4-6 (Compassos 7-12)
      [t('h'), n('16'), n('32'), n('32'), ...f4, ...ef4],
      [n('8'), r('8'), r('q'), r('h')],
      [r('q'), r('8'), ...f4, t('8'), n('8'), ...f4, n('8')],
      [n('8'), r('8'), r('q'), r('h')],
      [r('8'), t('8'), n('8'), ...f4, n('8'), t('8'), n('8'), ...f4],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 3: Grupos 7-9 (Compassos 13-18)
      [n('16', 1), n('32'), n('16', 1), t('32'), n('16', 1), n('32'), n('16', 1), t('32'), n('16', 1), n('32'), n('16', 1), t('32'), n('16', 1), n('32'), n('16', 1), n('32')],
      [n('8'), r('8'), r('q'), r('h')],
      [n('16', 1), n('32'), n('16', 1), t('32'), n('16', 1), n('32'), n('16', 1), t('32'), ...f8, ...f8],
      [n('8'), r('8'), r('q'), r('h')],
      [r('16'), n('32'), n('32'), ...f8, r('8'), ...f8, n('16', 1), n('32'), n('16', 1), n('32')],
      [n('8'), r('8'), r('q'), r('h')],

      // Linha 4: Grupos 10-12 (Compassos 19-24)
      [r('q'), r('16', 1), n('32'), n('16', 1), n('32'), r('8'), r('8'), ...s4],
      [n('8'), r('8'), r('q'), r('h')],
      [n('8'), ...tup([n('16'), n('16'), n('16')], 3, 2), ...tup([n('16'), n('16'), n('16')], 3, 2), n('8'), n('q', 1), ...tup([n('32'), n('32'), n('32'), n('32'), n('32'), n('32')], 6, 4)],
      [n('8'), r('8'), r('q'), r('h')],
      [t('h'), n('16'), n('32'), n('32'), ...f4, r('16'), n('16'), n('8')],
      [n('8'), r('8'), r('q'), r('h')],
    ],
  },

  '17ª Série::Exercício 04 [6/8]': {
    key: '17ª Série::Exercício 04 [6/8]',
    title: 'Exercício 04 [6/8]',
    category: '17ª Série',
    timeSignature: [6, 8],
    defaultBpm: 60,
    countInBeats: 6,
    measures: [
      // Linha 1: Grupos 1-3 (Compassos 1-6)
      [t('q', 1), n('q'), ...f4],
      r68,
      [t('q', 1), n('8'), ...f8],
      r68,
      [t('q', 1), n('8'), n('16'), n('32'), n('32'), n('8')],
      r68,

      // Linha 2: Grupos 4-6 (Compassos 7-12)
      [t('q', 1), n('8'), n('16'), n('32'), n('32'), n('16'), n('32'), n('32')],
      r68,
      [t('q', 1), n('8'), ...f4, n('8')],
      r68,
      [t('8'), ...f4, n('8'), n('8', 1), n('16'), n('8')],
      r68,

      // Linha 3: Grupos 7-9 (Compassos 13-18)
      [n('16'), n('32'), n('32'), n('8'), t('8'), n('8'), ...f4, n('8')],
      r68,
      [n('q', 1), n('16', 1), n('32'), n('16', 1), n('32'), n('16', 1), n('32')],
      r68,
      [t('q', 1), n('16', 1), n('32'), n('16', 1), n('32'), n('16', 1), n('32')],
      r68,

      // Linha 4: Grupos 10-12 (Compassos 19-24)
      [r('8', 2), n('32'), n('16', 1), n('32'), n('8'), n('16', 1), n('32'), n('16', 1), n('32')],
      r68,
      [n('8'), ...tup([n('16'), n('16'), n('16')], 3, 2), t('8'), n('8'), ...tup([n('16'), n('16'), n('16')], 3, 2), n('8')],
      r68,
      [r('8'), ...tup([n('16'), n('16'), n('16')], 3, 2), ...tup([n('16'), n('16'), n('16')], 3, 2), n('16', 1), n('32'), n('16', 1), n('32'), n('16', 1), n('32')],
      r68,

      // Linha 5: Grupos 13-15 (Compassos 25-30)
      [n('q'), ...tup([n('32'), n('32'), n('32'), n('32'), n('32'), n('32')], 6, 4), ...tup([n('16'), n('16'), n('16')], 3, 2), n('q')],
      r68,
      [...f4, t('8'), n('8'), ...f4, ...tup([n('16'), n('16'), n('16')], 3, 2), n('8')],
      r68,
      [r('16'), n('32'), n('32'), ...f4, n('8'), ...tup([n('32'), n('32'), n('32'), n('32'), n('32'), n('32')], 6, 12)],
      r68,
    ],
  },

  '17ª Série::Exercício 05 [9/8]': {
    key: '17ª Série::Exercício 05 [9/8]',
    title: 'Exercício 05 [9/8]',
    category: '17ª Série',
    timeSignature: [9, 8],
    defaultBpm: 60,
    countInBeats: 9,
    measures: [
      // Linha 1: Grupos 1-2 (Compassos 1-4)
      [n('q'), ...f4, n('8'), ...f8, n('16', 1), n('32'), n('16', 1), n('32'), n('16', 1), n('32')],
      r98,
      [t('8'), ...f4, t('8'), n('8'), ...f4, n('8'), n('16', 1), n('32'), n('16', 1), n('32'), n('16', 1), n('32')],
      r98,

      // Linha 2: Grupos 3-4 (Compassos 5-8)
      [...f8, n('8'), ...f4, n('8'), t('8'), n('8'), ...f8],
      r98,
      [t('q', 1), n('8'), ...f8, n('16', 1), n('32'), n('16', 1), n('32'), n('16', 1), n('32')],
      r98,

      // Linha 3: Grupos 5-6 (Compassos 9-12)
      [r('8', 1), n('32'), n('32'), ...f4, t('8'), ...f4, t('8'), n('8'), n('16', 1), n('32'), n('16', 1), n('32')],
      r98,
      [r('16', 1), n('32'), n('16', 1), n('32'), n('16', 1), n('32'), ...f4, n('8'), ...f4, ...f4, n('8'), n('8')],
      r98,

      // Linha 4: Grupos 7-8 (Compassos 13-16)
      [n('q'), ...tup([n('16'), n('16'), n('16')], 3, 2), ...tup([n('16'), n('16'), n('16')], 3, 2), n('8', 1), n('16'), n('8'), ...f8],
      r98,
      [r('8'), ...tup([n('16'), n('16'), n('16')], 3, 2), t('8'), n('8'), ...tup([n('16'), n('16'), n('16')], 3, 2), t('8'), n('8'), ...f8],
      r98,

      // Linha 5: Grupos 9-11 (Compassos 17-22)
      [t('q'), n('8'), n('8'), n('8', 2), n('32'), n('16', 1), n('32'), n('16', 1), n('32'), n('8')],
      r98,
      [t('h', 1), n('8', 2), n('32'), n('16', 1), n('32')],
      r98,
      [n('h'), ...tup([n('16'), n('16'), n('16')], 3, 2), ...f4, n('8'), ...tup([n('32'), n('32'), n('32'), n('32'), n('32'), n('32')], 6, 8)],
      r98,

      // Linha 6: Grupos 12-13 (Compassos 23-26)
      [r('16'), n('32'), n('32'), ...f4, n('8'), r('16'), n('32'), n('32'), ...f4, n('8'), r('16', 1), n('32'), n('16', 1), n('32'), n('16', 1), n('32')],
      r98,
      [r('q'), r('16', 1), n('32'), n('8'), r('8', 1), n('32'), n('32'), r('16'), n('32'), n('32'), ...f4, n('8')],
      r98,

      // Linha 7: Grupos 14-15 (Compassos 27-30)
      [t('q'), n('8'), t('8', 2), n('32'), t('8'), n('8'), n('16', 1), n('32'), n('16', 1), n('32')],
      r98,
      [r('16'), n('8', 1), n('8'), r('16'), n('8', 1), n('8'), ...tup([n('32'), n('32'), n('32'), n('32'), n('32'), n('32')], 6, 12)],
      r98,
    ],
  },

  '17ª Série::Exercício 06 [12/8]': {
    key: '17ª Série::Exercício 06 [12/8]',
    title: 'Exercício 06 [12/8]',
    category: '17ª Série',
    timeSignature: [12, 8],
    defaultBpm: 60,
    countInBeats: 12,
    measures: [
      // Linha 1: Grupos 1-2 (Compassos 1-4)
      [t('q', 1), n('8'), ...f8, t('q', 1), n('8'), n('16', 1), n('32'), n('16', 1), n('32')],
      r128,
      [t('q', 1), n('8'), ...f4, n('8'), t('q', 1), n('8', 2), n('32'), n('16', 1), n('32')],
      r128,

      // Linha 2: Grupos 3-4 (Compassos 5-8)
      [n('q', 1), ...f8, n('8'), t('q', 1), n('8'), ...f8],
      r128,
      [n('q'), ...f4, ...f4, n('8'), t('8'), n('8'), ...f8, ...f8, ...f4],
      r128,

      // Linha 3: Grupos 5-6 (Compassos 9-12)
      [t('q', 1), ...tup([n('16'), n('16'), n('16')], 3, 2), ...tup([n('16'), n('16'), n('16')], 3, 2), ...tup([n('16'), n('16'), n('16')], 3, 2), t('q', 1), n('8'), n('16'), n('32'), n('32'), n('16'), n('32'), n('32')],
      r128,
      [t('h'), ...f4, t('8'), n('8'), ...f4, n('8'), ...tup([n('16'), n('16'), n('16')], 3, 2), ...tup([n('16'), n('16'), n('16')], 3, 2), ...tup([n('16'), n('16'), n('16')], 3, 2)],
      r128,

      // Linha 4: Grupos 7-8 (Compassos 13-16)
      [r('8', 2), n('32'), n('16', 1), n('32'), n('8', 2), n('32'), n('16', 1), n('32'), t('q', 1), n('8'), ...tup([n('16'), n('16'), n('16')], 3, 2), n('8')],
      r128,
      [r('8'), ...tup([n('16'), n('16'), n('16')], 3, 2), n('8'), r('8'), ...f8, r('16'), n('32'), n('32'), ...f4, n('8'), n('8', 2), n('32'), n('16', 1), n('32')],
      r128,

      // Linha 5: Grupos 9-11 (Compassos 17-22)
      [t('q', 1), n('q'), ...tup([n('16'), n('16'), n('16')], 3, 2), t('q', 1), n('q'), ...f4],
      r128,
      [t('h', 1), n('8'), n('8'), n('8'), n('8'), ...tup([n('16'), n('16'), n('16')], 3, 2), ...tup([n('16'), n('16'), n('16')], 3, 2)],
      r128,
      [t('q', 1), t('q'), n('16'), n('32'), n('32'), t('q', 1), n('q'), ...f4],
      r128,

      // Linha 6: Grupos 12-13 (Compassos 23-26)
      [r('8', 1), n('32'), n('32'), ...f4, t('8'), n('8', 1), n('16'), r('8'), r('8'), r('8', 1), n('32'), n('32'), ...f4, n('8')],
      r128,
      [r('q'), r('8'), r('8', 1), n('16'), n('8'), r('8'), r('q'), r('32'), n('32'), n('32'), n('32'), n('q')],
      r128,

      // Linha 7: Grupos 14-15 (Compassos 27-30)
      [r('q'), r('8'), r('16', 1), n('32'), n('16', 1), n('32'), n('16', 1), n('32'), r('8'), r('8'), r('8', 1), ...f4, n('8'), n('32'), n('32')],
      r128,
      [t('h', 1), t('q', 1), n('8'), ...tup([n('16'), n('16'), n('16')], 3, 2), n('8')],
      r128,
    ],
  },
};

export function getInteractiveExercise(
  category: string,
  title: string,
): InteractiveExercise | undefined {
  const key = `${category.trim()}::${title.trim()}`;
  return INTERACTIVE_EXERCISES[key];
}
