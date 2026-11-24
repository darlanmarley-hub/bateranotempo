export type NoteFig = 'q' | '8' | '16' | '32';

export interface ReadingNote {
  /** Duration in beats (e.g. 1 = quarter, 0.5 = 8th, 0.25 = 16th, 0.125 = 32nd, 1/3 = 8th triplet, 1/6 = 16th triplet) */
  dur: number;
  /** Visual rhythmic figure */
  fig: NoteFig;
  /** True if rest */
  isRest?: boolean;
  /** Augmentation dot */
  dotted?: boolean;
  /** Accent mark '>' */
  accent?: boolean;
  /** Tie curve to the next non-rest note (skips triggering audio on the tied target) */
  tiedToNext?: boolean;
  /** Sub-beat tuplet label (e.g. 3 for a 16th triplet inside a mixed beat) */
  subTuplet?: 3;
  /** Sub-tuplet group ID within the beat so adjacent sub-tuplets stay distinct */
  subTupletId?: number;
  /** Beam group ID within the beat; omit for unbeamed notes/rests */
  beam?: number;
}

export interface ReadingBeat {
  /** Whole-beat tuplet number shown above the beam/bracket */
  tuplet?: 2 | 3 | 4 | 5 | 6;
  notes: ReadingNote[];
}

export interface ReadingLine {
  repeat?: boolean;
  beats: [ReadingBeat, ReadingBeat, ReadingBeat, ReadingBeat];
}

export interface ReadingExercise {
  id: string;
  number: number;
  name: string;
  ptName: string;
  timeSignature: '4/4' | '12/8';
  defaultBpm: number;
  lines: ReadingLine[];
}

// Compact rhythmic beat builders (each beat sums to 1.0 beat)
const n = (
  dur: number,
  fig: NoteFig,
  opts?: Omit<ReadingNote, 'dur' | 'fig'>
): ReadingNote => ({ dur, fig, ...opts });

const r = (
  dur: number,
  fig: NoteFig,
  opts?: Omit<ReadingNote, 'dur' | 'fig' | 'isRest'>
): ReadingNote => ({ dur, fig, isRest: true, ...opts });

const beat = (
  notes: ReadingNote[],
  tuplet?: ReadingBeat['tuplet']
): ReadingBeat => (tuplet ? { tuplet, notes } : { notes });

// Common beats
const Q = (): ReadingBeat => beat([n(1, 'q')]);
const QR = (): ReadingBeat => beat([r(1, 'q')]);
const E2 = (): ReadingBeat => beat([n(0.5, '8', { beam: 1 }), n(0.5, '8', { beam: 1 })]);
const S4 = (): ReadingBeat =>
  beat([
    n(0.25, '16', { beam: 1 }),
    n(0.25, '16', { beam: 1 }),
    n(0.25, '16', { beam: 1 }),
    n(0.25, '16', { beam: 1 }),
  ]);
const E_SS = (): ReadingBeat =>
  beat([
    n(0.5, '8', { beam: 1 }),
    n(0.25, '16', { beam: 1 }),
    n(0.25, '16', { beam: 1 }),
  ]);
const SS_E = (): ReadingBeat =>
  beat([
    n(0.25, '16', { beam: 1 }),
    n(0.25, '16', { beam: 1 }),
    n(0.5, '8', { beam: 1 }),
  ]);
const S_E_S = (): ReadingBeat =>
  beat([
    n(0.25, '16', { beam: 1 }),
    n(0.5, '8', { beam: 1 }),
    n(0.25, '16', { beam: 1 }),
  ]);
const D8_S = (): ReadingBeat =>
  beat([
    n(0.75, '8', { dotted: true, beam: 1 }),
    n(0.25, '16', { beam: 1 }),
  ]);
const S_D8 = (): ReadingBeat =>
  beat([
    n(0.25, '16', { beam: 1 }),
    n(0.75, '8', { dotted: true, beam: 1 }),
  ]);
const TRIP8 = (): ReadingBeat =>
  beat(
    [
      n(1 / 3, '8', { beam: 1 }),
      n(1 / 3, '8', { beam: 1 }),
      n(1 / 3, '8', { beam: 1 }),
    ],
    3
  );
const SEXT16 = (): ReadingBeat =>
  beat(
    [
      n(1 / 6, '16', { beam: 1 }),
      n(1 / 6, '16', { beam: 1 }),
      n(1 / 6, '16', { beam: 1 }),
      n(1 / 6, '16', { beam: 1 }),
      n(1 / 6, '16', { beam: 1 }),
      n(1 / 6, '16', { beam: 1 }),
    ],
    6
  );

// 12/8 compound beat (3 eighth notes = 1 dotted-quarter beat)
const E3_12_8 = (): ReadingBeat =>
  beat([
    n(1 / 3, '8', { beam: 1 }),
    n(1 / 3, '8', { beam: 1 }),
    n(1 / 3, '8', { beam: 1 }),
  ]);

// Triplet-16th + 8th (1/6*3 + 1/2 = 1) and 8th + Triplet-16th
const T16_E = (): ReadingBeat =>
  beat([
    n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 1 }),
    n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 1 }),
    n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 1 }),
    n(0.5, '8', { beam: 1 }),
  ]);
const E_T16 = (): ReadingBeat =>
  beat([
    n(0.5, '8', { beam: 1 }),
    n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 1 }),
    n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 1 }),
    n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 1 }),
  ]);
const T16_SS = (): ReadingBeat =>
  beat([
    n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 1 }),
    n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 1 }),
    n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 1 }),
    n(0.25, '16', { beam: 1 }),
    n(0.25, '16', { beam: 1 }),
  ]);
const SS_T16 = (): ReadingBeat =>
  beat([
    n(0.25, '16', { beam: 1 }),
    n(0.25, '16', { beam: 1 }),
    n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 1 }),
    n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 1 }),
    n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 1 }),
  ]);

export const READING_EXERCISES: ReadingExercise[] = [
  // LEITURA 01
  {
    id: 'reading-01',
    number: 1,
    name: 'Leitura 01',
    ptName: 'Subdivisões com 2 Semicolcheias + Colcheia',
    timeSignature: '4/4',
    defaultBpm: 75,
    lines: [
      { repeat: true, beats: [Q(), SS_E(), Q(), SS_E()] },
      { repeat: true, beats: [E2(), SS_E(), E2(), SS_E()] },
      { repeat: true, beats: [TRIP8(), SS_E(), TRIP8(), SS_E()] },
      { repeat: true, beats: [S4(), SS_E(), S4(), SS_E()] },
      { repeat: true, beats: [E_SS(), SS_E(), E_SS(), SS_E()] },
    ],
  },

  // LEITURA 02
  {
    id: 'reading-02',
    number: 2,
    name: 'Leitura 02',
    ptName: 'Tercinas de Semicolcheia & Pausas',
    timeSignature: '4/4',
    defaultBpm: 70,
    lines: [
      { repeat: true, beats: [Q(), Q(), T16_E(), T16_E()] },
      { repeat: true, beats: [Q(), Q(), E_T16(), E_T16()] },
      { repeat: true, beats: [Q(), Q(), T16_SS(), T16_SS()] },
      { repeat: true, beats: [Q(), Q(), SS_T16(), SS_T16()] },
      {
        repeat: true,
        beats: [
          Q(),
          Q(),
          beat([
            r(0.25, '16'),
            n(0.25, '16', { beam: 1 }),
            n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 1 }),
            n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 1 }),
            n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 1 }),
          ]),
          beat([
            r(0.25, '16'),
            n(0.25, '16', { beam: 1 }),
            n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 1 }),
            n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 1 }),
            n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 1 }),
          ]),
        ],
      },
      {
        repeat: true,
        beats: [
          Q(),
          Q(),
          beat([
            n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 1 }),
            n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 1 }),
            n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 1 }),
            r(0.25, '16'),
            n(0.25, '16'),
          ]),
          beat([
            n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 1 }),
            n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 1 }),
            n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 1 }),
            r(0.25, '16'),
            n(0.25, '16'),
          ]),
        ],
      },
    ],
  },

  // LEITURA 03
  {
    id: 'reading-03',
    number: 3,
    name: 'Leitura 03',
    ptName: 'Tercinas com Pausas de Colcheia',
    timeSignature: '4/4',
    defaultBpm: 75,
    lines: [
      { beats: [TRIP8(), TRIP8(), TRIP8(), TRIP8()] },
      {
        beats: Array.from({ length: 4 }, () =>
          beat([n(1 / 3, '8', { beam: 1 }), n(1 / 3, '8', { beam: 1 }), r(1 / 3, '8')], 3)
        ) as [ReadingBeat, ReadingBeat, ReadingBeat, ReadingBeat],
      },
      {
        beats: Array.from({ length: 4 }, () =>
          beat([n(1 / 3, '8', { beam: 1 }), r(1 / 3, '8'), n(1 / 3, '8', { beam: 1 })], 3)
        ) as [ReadingBeat, ReadingBeat, ReadingBeat, ReadingBeat],
      },
      {
        beats: Array.from({ length: 4 }, () =>
          beat([r(1 / 3, '8'), n(1 / 3, '8', { beam: 1 }), n(1 / 3, '8', { beam: 1 })], 3)
        ) as [ReadingBeat, ReadingBeat, ReadingBeat, ReadingBeat],
      },
      {
        beats: Array.from({ length: 4 }, () =>
          beat([r(1 / 3, '8'), n(1 / 3, '8'), r(1 / 3, '8')], 3)
        ) as [ReadingBeat, ReadingBeat, ReadingBeat, ReadingBeat],
      },
      {
        beats: Array.from({ length: 4 }, () =>
          beat([r(1 / 3, '8'), r(1 / 3, '8'), n(1 / 3, '8')], 3)
        ) as [ReadingBeat, ReadingBeat, ReadingBeat, ReadingBeat],
      },
    ],
  },

  // LEITURA 04
  {
    id: 'reading-04',
    number: 4,
    name: 'Leitura 04',
    ptName: 'Sextinas e Variações',
    timeSignature: '4/4',
    defaultBpm: 70,
    lines: [
      { beats: [Q(), E2(), SEXT16(), SEXT16()] },
      {
        beats: [
          Q(),
          E2(),
          beat(
            [
              n(1 / 3, '8', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
            ],
            6
          ),
          beat(
            [
              n(1 / 3, '8', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
            ],
            6
          ),
        ],
      },
      {
        beats: [
          Q(),
          E2(),
          beat(
            [
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 3, '8', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
            ],
            6
          ),
          beat(
            [
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 3, '8', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
            ],
            6
          ),
        ],
      },
      {
        beats: [
          Q(),
          E2(),
          beat(
            [
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 3, '8', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
            ],
            6
          ),
          beat(
            [
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 3, '8', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
            ],
            6
          ),
        ],
      },
      {
        beats: [
          Q(),
          E2(),
          beat(
            [
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 3, '8', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
            ],
            6
          ),
          beat(
            [
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 3, '8', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
            ],
            6
          ),
        ],
      },
      {
        beats: [
          Q(),
          E2(),
          beat(
            [
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 3, '8', { beam: 1 }),
            ],
            6
          ),
          beat(
            [
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 3, '8', { beam: 1 }),
            ],
            6
          ),
        ],
      },
    ],
  },

  // LEITURA 05
  {
    id: 'reading-05',
    number: 5,
    name: 'Leitura 05',
    ptName: 'Fusas (32nd Notes) com Colcheias e Semicolcheias',
    timeSignature: '4/4',
    defaultBpm: 65,
    lines: [
      {
        repeat: true,
        beats: [
          Q(),
          Q(),
          beat([
            n(0.5, '8', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
          ]),
          beat([
            n(0.5, '8', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
          ]),
        ],
      },
      {
        repeat: true,
        beats: [
          Q(),
          Q(),
          beat([
            n(0.125, '32', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
            n(0.5, '8', { beam: 1 }),
          ]),
          beat([
            n(0.125, '32', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
            n(0.5, '8', { beam: 1 }),
          ]),
        ],
      },
      {
        repeat: true,
        beats: [
          Q(),
          Q(),
          beat([
            n(0.25, '16', { beam: 1 }),
            n(0.25, '16', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
          ]),
          beat([
            n(0.25, '16', { beam: 1 }),
            n(0.25, '16', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
          ]),
        ],
      },
      {
        repeat: true,
        beats: [
          Q(),
          Q(),
          beat([
            n(0.125, '32', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
            n(0.25, '16', { beam: 1 }),
            n(0.25, '16', { beam: 1 }),
          ]),
          beat([
            n(0.125, '32', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
            n(0.25, '16', { beam: 1 }),
            n(0.25, '16', { beam: 1 }),
          ]),
        ],
      },
      {
        repeat: true,
        beats: [
          Q(),
          Q(),
          beat([
            n(0.75, '8', { dotted: true, beam: 1 }),
            n(0.125, '32', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
          ]),
          beat([
            n(0.75, '8', { dotted: true, beam: 1 }),
            n(0.125, '32', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
          ]),
        ],
      },
      {
        repeat: true,
        beats: [
          Q(),
          Q(),
          beat([
            n(0.125, '32', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
            n(0.75, '8', { dotted: true, beam: 1 }),
          ]),
          beat([
            n(0.125, '32', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
            n(0.75, '8', { dotted: true, beam: 1 }),
          ]),
        ],
      },
    ],
  },

  // LEITURA 06
  {
    id: 'reading-06',
    number: 6,
    name: 'Leitura 06',
    ptName: 'Tercinas com Subdivisões em Semicolcheias',
    timeSignature: '4/4',
    defaultBpm: 70,
    lines: [
      { repeat: true, beats: [TRIP8(), TRIP8(), TRIP8(), TRIP8()] },
      {
        repeat: true,
        beats: [
          beat([n(1 / 6, '16', { beam: 1 }), n(1 / 6, '16', { beam: 1 }), n(1 / 3, '8', { beam: 1 }), n(1 / 3, '8', { beam: 1 })], 3),
          beat([n(1 / 3, '8', { beam: 1 }), n(1 / 6, '16', { beam: 1 }), n(1 / 6, '16', { beam: 1 }), n(1 / 3, '8', { beam: 1 })], 3),
          beat([n(1 / 3, '8', { beam: 1 }), n(1 / 3, '8', { beam: 1 }), n(1 / 6, '16', { beam: 1 }), n(1 / 6, '16', { beam: 1 })], 3),
          TRIP8(),
        ],
      },
      {
        repeat: true,
        beats: [
          beat([n(1 / 6, '16', { beam: 1 }), n(1 / 6, '16', { beam: 1 }), n(1 / 3, '8', { beam: 1 }), n(1 / 6, '16', { beam: 1 }), n(1 / 6, '16', { beam: 1 })], 3),
          beat([n(1 / 3, '8', { beam: 1 }), n(1 / 6, '16', { beam: 1 }), n(1 / 6, '16', { beam: 1 }), n(1 / 3, '8', { beam: 1 })], 3),
          beat([n(1 / 6, '16', { beam: 1 }), n(1 / 6, '16', { beam: 1 }), n(1 / 3, '8', { beam: 1 }), n(1 / 6, '16', { beam: 1 }), n(1 / 6, '16', { beam: 1 })], 3),
          beat([n(1 / 3, '8', { beam: 1 }), n(1 / 6, '16', { beam: 1 }), n(1 / 6, '16', { beam: 1 }), n(1 / 3, '8', { beam: 1 })], 3),
        ],
      },
      { repeat: true, beats: [TRIP8(), TRIP8(), TRIP8(), TRIP8()] },
      {
        repeat: true,
        beats: [
          beat([n(1 / 3, '8', { beam: 1 }), n(1 / 6, '16', { beam: 1 }), n(1 / 6, '16', { beam: 1 }), n(1 / 3, '8', { beam: 1 })], 3),
          beat([n(1 / 3, '8', { beam: 1 }), n(1 / 3, '8', { beam: 1 }), n(1 / 6, '16', { beam: 1 }), n(1 / 6, '16', { beam: 1 })], 3),
          TRIP8(),
          beat([n(1 / 6, '16', { beam: 1 }), n(1 / 6, '16', { beam: 1 }), n(1 / 3, '8', { beam: 1 }), n(1 / 3, '8', { beam: 1 })], 3),
        ],
      },
      {
        repeat: true,
        beats: [
          beat([n(1 / 3, '8', { beam: 1 }), n(1 / 6, '16', { beam: 1 }), n(1 / 6, '16', { beam: 1 }), n(1 / 3, '8', { beam: 1 })], 3),
          beat([n(1 / 6, '16', { beam: 1 }), n(1 / 6, '16', { beam: 1 }), n(1 / 3, '8', { beam: 1 }), n(1 / 6, '16', { beam: 1 }), n(1 / 6, '16', { beam: 1 })], 3),
          beat([n(1 / 3, '8', { beam: 1 }), n(1 / 6, '16', { beam: 1 }), n(1 / 6, '16', { beam: 1 }), n(1 / 3, '8', { beam: 1 })], 3),
          beat([n(1 / 6, '16', { beam: 1 }), n(1 / 6, '16', { beam: 1 }), n(1 / 3, '8', { beam: 1 }), n(1 / 6, '16', { beam: 1 }), n(1 / 6, '16', { beam: 1 })], 3),
        ],
      },
    ],
  },

  // LEITURA 07
  {
    id: 'reading-07',
    number: 7,
    name: 'Leitura 07',
    ptName: 'Escala de Velocidade: 4, 6, 8 e 9 Notas por Tempo',
    timeSignature: '4/4',
    defaultBpm: 65,
    lines: [
      { beats: [S4(), Q(), S4(), Q()] },
      {
        beats: [
          beat(
            [
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
            ],
            6
          ),
          Q(),
          beat(
            [
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
              n(1 / 6, '16', { beam: 1 }),
            ],
            6
          ),
          Q(),
        ],
      },
      {
        beats: [
          beat(Array.from({ length: 8 }, () => n(0.125, '32', { beam: 1 }))),
          Q(),
          beat(Array.from({ length: 8 }, () => n(0.125, '32', { beam: 1 }))),
          Q(),
        ],
      },
      {
        beats: [
          beat(
            Array.from({ length: 9 }, (_, i) =>
              n(1 / 9, '32', { beam: 1, subTuplet: 3, subTupletId: Math.floor(i / 3) + 1 })
            ),
            3
          ),
          Q(),
          beat(
            Array.from({ length: 9 }, (_, i) =>
              n(1 / 9, '32', { beam: 1, subTuplet: 3, subTupletId: Math.floor(i / 3) + 1 })
            ),
            3
          ),
          Q(),
        ],
      },
    ],
  },

  // LEITURA 08
  {
    id: 'reading-08',
    number: 8,
    name: 'Leitura 08',
    ptName: 'Síncopas, Quintina (5) e Pausas',
    timeSignature: '4/4',
    defaultBpm: 70,
    lines: [
      {
        beats: [
          S_E_S(),
          QR(),
          beat(Array.from({ length: 5 }, () => n(0.2, '16', { beam: 1 })), 5),
          Q(),
        ],
      },
      {
        beats: [
          S_E_S(),
          QR(),
          beat([r(0.25, '16'), n(0.5, '8', { beam: 1 }), n(0.25, '16', { beam: 1 })]),
          Q(),
        ],
      },
      { beats: [S_E_S(), QR(), TRIP8(), E2()] },
      { beats: [S_E_S(), QR(), S4(), S_D8()] },
    ],
  },

  // LEITURA 09
  {
    id: 'reading-09',
    number: 9,
    name: 'Leitura 09',
    ptName: 'Colcheia Pontuada, Semicolcheias e Contratempos',
    timeSignature: '4/4',
    defaultBpm: 75,
    lines: [
      { beats: [Q(), E2(), D8_S(), beat([r(0.5, '8'), n(0.5, '8')])] },
      { beats: [beat([r(0.5, '8'), n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 })]), E2(), D8_S(), Q()] },
      { beats: [S4(), E2(), D8_S(), beat([r(0.5, '8'), n(0.5, '8')])] },
      {
        beats: [
          beat([r(0.5, '8'), n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 })]),
          beat([n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 }), r(0.5, '8')]),
          D8_S(),
          Q(),
        ],
      },
    ],
  },

  // LEITURA 10 (12/8)
  {
    id: 'reading-10',
    number: 10,
    name: 'Leitura 10',
    ptName: 'Compasso Composto 12/8: Duinas (2) e Quártinas (4)',
    timeSignature: '12/8',
    defaultBpm: 70,
    lines: [
      { beats: [E3_12_8(), E3_12_8(), beat([n(0.5, '8', { beam: 1 }), n(0.5, '8', { beam: 1 })], 2), beat([n(0.5, '8', { beam: 1 }), n(0.5, '8', { beam: 1 })], 2)] },
      { beats: [E3_12_8(), E3_12_8(), beat([r(0.5, '8'), n(0.5, '8')], 2), beat([r(0.5, '8'), n(0.5, '8')], 2)] },
      { beats: [E3_12_8(), E3_12_8(), beat([n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 })], 4), beat([n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 })], 4)] },
      { beats: [E3_12_8(), E3_12_8(), beat([n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 }), r(0.25, '16')], 4), beat([n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 }), r(0.25, '16')], 4)] },
      { beats: [E3_12_8(), E3_12_8(), beat([n(0.25, '16', { beam: 1 }), r(0.25, '16'), n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 })], 4), beat([n(0.25, '16', { beam: 1 }), r(0.25, '16'), n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 })], 4)] },
      { beats: [E3_12_8(), E3_12_8(), beat([r(0.5, '8'), n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 })], 4), beat([r(0.5, '8'), n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 })], 4)] },
    ],
  },

  // LEITURA 11
  {
    id: 'reading-11',
    number: 11,
    name: 'Leitura 11',
    ptName: 'Combinação de Semicolcheias, Síncopas e Tercinas',
    timeSignature: '4/4',
    defaultBpm: 75,
    lines: [
      { beats: [Q(), Q(), E2(), Q()] },
      { beats: [E2(), S_E_S(), E_T16(), S4()] },
      { beats: [E2(), E2(), S_E_S(), E_SS()] },
      { beats: [T16_E(), Q(), S_E_S(), beat([r(0.25, '16'), n(0.25, '16', { beam: 1 }), n(0.5, '8', { beam: 1 })])] },
    ],
  },

  // LEITURA 12
  {
    id: 'reading-12',
    number: 12,
    name: 'Leitura 12',
    ptName: 'Tercinas Mistas e Grupos de 5 Notas',
    timeSignature: '4/4',
    defaultBpm: 75,
    lines: [
      { beats: [T16_E(), Q(), TRIP8(), Q()] },
      { beats: [T16_SS(), Q(), S_E_S(), E2()] },
      { beats: [E2(), T16_SS(), T16_SS(), Q()] },
      { beats: [TRIP8(), T16_SS(), Q(), S4()] },
      { beats: [E2(), T16_SS(), E2(), T16_SS()] },
      { beats: [T16_SS(), T16_SS(), D8_S(), Q()] },
    ],
  },

  // LEITURA 13
  {
    id: 'reading-13',
    number: 13,
    name: 'Leitura 13',
    ptName: 'Tercinas, Pontos de Aumento e Pausas de Semicolcheia',
    timeSignature: '4/4',
    defaultBpm: 75,
    lines: [
      { beats: [TRIP8(), D8_S(), D8_S(), Q()] },
      { beats: [TRIP8(), D8_S(), beat([n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 }), r(0.25, '16'), n(0.25, '16', { beam: 1 })]), Q()] },
      { beats: [TRIP8(), S4(), TRIP8(), E_SS()] },
      { beats: [D8_S(), D8_S(), TRIP8(), Q()] },
    ],
  },

  // LEITURA 14
  {
    id: 'reading-14',
    number: 14,
    name: 'Leitura 14',
    ptName: 'Pausas de Semicolcheia, Ligaduras e Acento Final',
    timeSignature: '4/4',
    defaultBpm: 75,
    lines: [
      {
        beats: [
          S4(),
          beat([r(0.25, '16'), n(0.5, '8', { beam: 1 }), n(0.25, '16', { beam: 1 })]),
          beat([n(0.5, '8'), r(0.5, '8')]),
          E2(),
        ],
      },
      {
        beats: [
          S4(),
          beat([r(0.25, '16'), n(0.5, '8', { beam: 1 }), n(0.25, '16', { beam: 1 })]),
          beat([r(0.25, '16'), n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 })]),
          Q(),
        ],
      },
      {
        beats: [
          S4(),
          beat([r(0.25, '16'), n(0.5, '8', { beam: 1 }), n(0.25, '16', { beam: 1 })]),
          beat([n(0.5, '8'), r(0.5, '8')]),
          TRIP8(),
        ],
      },
      {
        beats: [
          beat([n(0.75, '8', { dotted: true, beam: 1 }), n(0.25, '16', { beam: 1, tiedToNext: true })]),
          beat([n(0.5, '8', { beam: 1 }), n(0.5, '8', { beam: 1, tiedToNext: true })]),
          S_E_S(),
          beat([n(0.5, '8', { beam: 1 }), n(0.5, '8', { beam: 1, accent: true })]),
        ],
      },
    ],
  },

  // LEITURA 15
  {
    id: 'reading-15',
    number: 15,
    name: 'Leitura 15',
    ptName: 'Alternância entre Semicolcheias e Tercinas de Semicolcheia',
    timeSignature: '4/4',
    defaultBpm: 70,
    lines: [
      { beats: [S4(), Q(), S4(), Q()] },
      { beats: [T16_SS(), Q(), T16_SS(), Q()] },
      { beats: [SS_T16(), Q(), SS_T16(), Q()] },
      {
        beats: [
          beat([
            n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 1 }),
            n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 1 }),
            n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 1 }),
            n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 2 }),
            n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 2 }),
            n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 2 }),
          ]),
          Q(),
          beat([
            n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 1 }),
            n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 1 }),
            n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 1 }),
            n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 2 }),
            n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 2 }),
            n(1 / 6, '16', { beam: 1, subTuplet: 3, subTupletId: 2 }),
          ]),
          Q(),
        ],
      },
    ],
  },

  // LEITURA 16
  {
    id: 'reading-16',
    number: 16,
    name: 'Leitura 16',
    ptName: 'Tercinas Alternadas com Semínimas e Pausas',
    timeSignature: '4/4',
    defaultBpm: 75,
    lines: [
      { beats: [TRIP8(), Q(), TRIP8(), Q()] },
      {
        beats: [
          beat([r(1 / 3, '8'), n(1 / 3, '8', { beam: 1 }), n(1 / 3, '8', { beam: 1 })], 3),
          Q(),
          beat([r(1 / 3, '8'), n(1 / 3, '8', { beam: 1 }), n(1 / 3, '8', { beam: 1 })], 3),
          Q(),
        ],
      },
      {
        beats: [
          beat([n(1 / 3, '8', { beam: 1 }), r(1 / 3, '8'), n(1 / 3, '8', { beam: 1 })], 3),
          Q(),
          beat([n(1 / 3, '8', { beam: 1 }), r(1 / 3, '8'), n(1 / 3, '8', { beam: 1 })], 3),
          Q(),
        ],
      },
      {
        beats: [
          beat([n(1 / 3, '8', { beam: 1 }), n(1 / 3, '8', { beam: 1 }), r(1 / 3, '8')], 3),
          Q(),
          beat([n(1 / 3, '8', { beam: 1 }), n(1 / 3, '8', { beam: 1 }), r(1 / 3, '8')], 3),
          Q(),
        ],
      },
    ],
  },

  // LEITURA 17
  {
    id: 'reading-17',
    number: 17,
    name: 'Leitura 17',
    ptName: 'Pausas Pontuadas, Colcheias Pontuadas e Contratempos',
    timeSignature: '4/4',
    defaultBpm: 70,
    lines: [
      { beats: [beat([n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 }), r(0.5, '8')]), D8_S(), D8_S(), E_SS()] },
      { beats: [beat([r(0.5, '8'), n(0.5, '8')]), S4(), beat([n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 }), r(0.5, '8')]), beat([r(0.5, '8'), n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 })])] },
      { beats: [S_E_S(), E_SS(), beat([r(0.75, '8', { dotted: true }), n(0.25, '16')]), SS_E()] },
      { beats: [D8_S(), D8_S(), E_SS(), Q()] },
    ],
  },

  // LEITURA 18
  {
    id: 'reading-18',
    number: 18,
    name: 'Leitura 18',
    ptName: 'Pausas de Semicolcheia, Fusas e Tercina Final',
    timeSignature: '4/4',
    defaultBpm: 70,
    lines: [
      {
        beats: [
          E2(),
          D8_S(),
          beat([r(0.25, '16'), n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 })]),
          beat([r(0.25, '16'), n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 })]),
        ],
      },
      {
        beats: [
          E2(),
          D8_S(),
          beat([r(0.25, '16'), n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 })]),
          Q(),
        ],
      },
      {
        beats: [
          E2(),
          D8_S(),
          beat([
            r(0.25, '16'),
            n(0.125, '32', { beam: 1 }),
            n(0.125, '32', { beam: 1 }),
            n(0.25, '16', { beam: 1 }),
            n(0.25, '16', { beam: 1 }),
          ]),
          SS_E(),
        ],
      },
      {
        beats: [
          TRIP8(),
          Q(),
          beat([r(0.25, '16'), n(0.5, '8', { beam: 1 }), n(0.25, '16', { beam: 1 })]),
          Q(),
        ],
      },
    ],
  },

  // LEITURA 19
  {
    id: 'reading-19',
    number: 19,
    name: 'Leitura 19',
    ptName: 'Tercina com Semicolcheia + Colcheia Pontuada',
    timeSignature: '4/4',
    defaultBpm: 65,
    lines: [
      {
        beats: [
          Q(),
          Q(),
          TRIP8(),
          beat([n(1 / 6, '16', { beam: 1 }), n(0.5, '8', { dotted: true, beam: 1 }), n(1 / 3, '8', { beam: 1 })], 3),
        ],
      },
      {
        beats: [
          TRIP8(),
          Q(),
          beat([n(1 / 6, '16', { beam: 1 }), n(0.5, '8', { dotted: true, beam: 1 }), n(1 / 3, '8', { beam: 1 })], 3),
          Q(),
        ],
      },
      {
        beats: [
          beat([n(1 / 6, '16', { beam: 1 }), n(0.5, '8', { dotted: true, beam: 1 }), n(1 / 3, '8', { beam: 1 })], 3),
          TRIP8(),
          E2(),
          E2(),
        ],
      },
      {
        beats: [
          beat([n(1 / 6, '16', { beam: 1 }), n(0.5, '8', { dotted: true, beam: 1 }), n(1 / 3, '8', { beam: 1 })], 3),
          beat([n(1 / 6, '16', { beam: 1 }), n(0.5, '8', { dotted: true, beam: 1 }), n(1 / 3, '8', { beam: 1 })], 3),
          TRIP8(),
          E2(),
        ],
      },
      {
        beats: [
          S4(),
          S4(),
          beat([n(1 / 6, '16', { beam: 1 }), n(0.5, '8', { dotted: true, beam: 1 }), n(1 / 3, '8', { beam: 1 })], 3),
          Q(),
        ],
      },
      {
        beats: [
          TRIP8(),
          beat([n(1 / 6, '16', { beam: 1 }), n(0.5, '8', { dotted: true, beam: 1 }), n(1 / 3, '8', { beam: 1 })], 3),
          S4(),
          Q(),
        ],
      },
    ],
  },

  // LEITURA 20
  {
    id: 'reading-20',
    number: 20,
    name: 'Leitura 20',
    ptName: 'Leitura Avançada: Síncopas, Pausas e Tercinas',
    timeSignature: '4/4',
    defaultBpm: 75,
    lines: [
      {
        beats: [
          E_SS(),
          E_SS(),
          beat([r(0.25, '16'), n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 })]),
          E2(),
        ],
      },
      {
        beats: [
          S_E_S(),
          beat([r(0.25, '16'), n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 })]),
          E2(),
          Q(),
        ],
      },
      {
        beats: [
          S_E_S(),
          beat([n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 }), r(0.5, '8')]),
          S_E_S(),
          beat([n(0.25, '16', { beam: 1 }), n(0.25, '16', { beam: 1 }), r(0.5, '8')]),
        ],
      },
      {
        beats: [
          E_T16(),
          E2(),
          TRIP8(),
          Q(),
        ],
      },
    ],
  },
];
