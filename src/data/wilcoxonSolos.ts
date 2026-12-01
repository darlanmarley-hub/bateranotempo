import type { CellValue } from '../components/DrumScoreCreator';

export interface WilcoxonNote {
  val: CellValue; // 0=rest, 1=normal, 4=flam, 5=drag
  hand: 'R' | 'L';
  acc?: boolean;
  /** Duration in 16th-note units: 1 = 16th, 2 = 8th, 4 = quarter */
  dur: 1 | 2 | 3 | 4;
  /** Explicit beam count (0 = un-beamed/quarter, 1 = eighth, 2 = 16th, 3 = 32nd/fusa) */
  beams?: 0 | 1 | 2 | 3;
  /** 1 = diddle slash, 2 = double slash / roll */
  diddle?: 1 | 2;
  /** Open/hollow notehead (e.g. half-note roll notation) */
  hollow?: boolean;
  /** Draw augmentation dot next to notehead */
  dotted?: boolean;
  /** Draw 2 or 3 tremolo/roll slashes on stem */
  rollSlashes?: 2 | 3;
  /** Draw tie/slur arching to the right */
  tieRight?: boolean;
  /** Custom multi-hand sticking label (e.g. 'RLRL') */
  stickingText?: string;
  /** Force '3  3' double-triplet marker in 2/2 */
  tuplet33?: boolean;
}

export interface WilcoxonMeasure {
  beat1: WilcoxonNote[]; // sums to 4 (in 16th units)
  beat2: WilcoxonNote[]; // sums to 4 (in 16th units)
  repeatStart?: boolean;
  repeatEnd?: boolean;
  label?: string;
}

export interface WilcoxonSolo {
  number: number;
  id: string;
  name: string;
  timeSignature: '2/4' | '6/8' | '3/8' | '2/2';
  defaultBpm: number;
  /** Keep secondary 16th-note beams even on 3-4 note groups (e.g. 2/4 Flam Beats) */
  keep16thBeams?: boolean;
  measures: WilcoxonMeasure[];
}

const n = (
  hand: 'R' | 'L',
  dur: 1 | 2 | 3 | 4,
  acc = false,
  val: CellValue = 1,
  diddle?: 1 | 2
): WilcoxonNote => (diddle ? { val, hand, acc, dur, diddle } : { val, hand, acc, dur });

const makePageMeasures = (patterns: Array<[number, string]>): WilcoxonMeasure[] =>
  patterns.flatMap(([num, pattern]) => {
    const letters = pattern.replace(/[^RL]/g, '').split('') as Array<'R' | 'L'>;
    const toBeat = (slice: Array<'R' | 'L'>): WilcoxonNote[] =>
      slice.map((hand) => n(hand, 1));
    return [
      {
        label: String(num),
        repeatStart: true,
        beat1: toBeat(letters.slice(0, 4)),
        beat2: toBeat(letters.slice(4, 8)),
      },
      {
        beat1: toBeat(letters.slice(8, 12)),
        beat2: toBeat(letters.slice(12, 16)),
        repeatEnd: true,
      },
    ];
  });

// George Lawrence Stone — Stick Control: Page 5 (Single Beat Combinations, 1–24)
const PAGE_5_PATTERNS: Array<[number, string]> = [
  [1, 'RLRL RLRL RLRL RLRL'],
  [2, 'LRLR LRLR LRLR LRLR'],
  [3, 'RRLL RRLL RRLL RRLL'],
  [4, 'LLRR LLRR LLRR LLRR'],
  [5, 'RLRR LRLL RLRR LRLL'],
  [6, 'RLLR LRRL RLLR LRRL'],
  [7, 'RRLR LLRL RRLR LLRL'],
  [8, 'RLRL LRLR RLRL LRLR'],
  [9, 'RRRL RRRL RRRL RRRL'],
  [10, 'LLLR LLLR LLLR LLLR'],
  [11, 'RLLL RLLL RLLL RLLL'],
  [12, 'LRRR LRRR LRRR LRRR'],
  [13, 'RRRR LLLL RRRR LLLL'],
  [14, 'RLRL RRLL RLRL RRLL'],
  [15, 'LRLR LLRR LRLR LLRR'],
  [16, 'RLRL RLRR LRLR LRLL'],
  [17, 'RLRL RLLR LRLR LRRL'],
  [18, 'RLRL RRLR LRLR LLRL'],
  [19, 'RLRL RRRL RLRL RRRL'],
  [20, 'LRLR LLLR LRLR LLLR'],
  [21, 'RLRL RLLL RLRL RLLL'],
  [22, 'LRLR LRRR LRLR LRRR'],
  [23, 'RLRL RRRR LRLR LLLL'],
  [24, 'RRLL RLRR LLRR LRLL'],
];

// George Lawrence Stone — Stick Control: Page 6 (Single Beat Combinations - Parte 2, 25–48)
const PAGE_6_PATTERNS: Array<[number, string]> = [
  [25, 'RRLL RLLR LLRR LRRL'],
  [26, 'RRLL RRLR LLRR LLRL'],
  [27, 'RRLL LLRR RRLL LLRR'],
  [28, 'RRLL RRRL RRLL RRRL'],
  [29, 'LLRR LLLR LLRR LLLR'],
  [30, 'RRLL RLLL RRLL RLLL'],
  [31, 'LLRR LRRR LLRR LRRR'],
  [32, 'RRLL RRRR LLRR LLLL'],
  [33, 'RLRR LRRL RLRR LRRL'],
  [34, 'LRLL RLLR LRLL RLLR'],
  [35, 'RLRR LLRL RLRR LLRL'],
  [36, 'LRLL RRLR LRLL RRLR'],
  [37, 'RLRR RLRR RLRR RLRR'],
  [38, 'LRLL LRLL LRLL LRLL'],
  [39, 'RLRR LLLR LRLL RRRL'],
  [40, 'RLRR LRRR LRLL RLLL'],
  [41, 'RLRR LLLL RLRR LLLL'],
  [42, 'LRLL RRRR LRLL RRRR'],
  [43, 'RLLR LLRL RLLR LLRL'],
  [44, 'LRRL RRLR LRRL RRLR'],
  [45, 'RLLR RLLR RLLR RLLR'],
  [46, 'LRRL LRRL LRRL LRRL'],
  [47, 'RLLR LLLR LRRL RRRL'],
  [48, 'RLLR LRRR LRRL RLLL'],
];

// George Lawrence Stone — Stick Control: Page 7 (Single Beat Combinations - Parte 3, 49–72)
const PAGE_7_PATTERNS: Array<[number, string]> = [
  [49, 'RLLR LLLL RLLR LLLL'],
  [50, 'LRRL RRRR LRRL RRRR'],
  [51, 'RRLR RRLR RRLR RRLR'],
  [52, 'LLRL LLRL LLRL LLRL'],
  [53, 'RRLR LLLR LLRL RRRL'],
  [54, 'RRLR LRRR LLRL RLLL'],
  [55, 'RRLR LLLL RRLR LLLL'],
  [56, 'LLRL RRRR LLRL RRRR'],
  [57, 'RRRL LLLR RRRL LLLR'],
  [58, 'RRRL RLLL RRRL RLLL'],
  [59, 'LLLR LRRR LLLR LRRR'],
  [60, 'RRRL RRRR LLLR LLLL'],
  [61, 'RLLL LRRR RLLL LRRR'],
  [62, 'RLLL RRRR LRRR LLLL'],
  [63, 'RRRL LLRR RLLL RRRL'],
  [64, 'LLLR RRLL LRRR LLLR'],
  [65, 'RRLR RLRR LRRL RLRL'],
  [66, 'LLRL LRLL RLLR LRLR'],
  [67, 'RLLR LLRL LRLL RLRL'],
  [68, 'LRRL RRLR RLRR LRLR'],
  [69, 'RLRR LLLL RRRR LRLL'],
  [70, 'RRLL RLRR LLLL RRRR'],
  [71, 'LLRR LRLL RRRR LLLL'],
  [72, 'RRRR LLRR LRRL RLRL'],
];

const rest = (dur: 1 | 2 | 4): WilcoxonNote => n('R', dur, false, 0);

const toBeatNotes = (lettersStr: string): WilcoxonNote[] =>
  (lettersStr.replace(/[^RL0]/g, '').split('') as Array<'R' | 'L' | '0'>).map((ch) =>
    ch === '0' ? rest(1) : n(ch, 1)
  );

const makeTriplet24Measures = (
  patterns: Array<[number, string, string, string, string]>
): WilcoxonMeasure[] =>
  patterns.flatMap(([num, b1, b2, b3, b4]) => [
    {
      label: String(num),
      repeatStart: true,
      beat1: toBeatNotes(b1),
      beat2: toBeatNotes(b2),
    },
    {
      beat1: toBeatNotes(b3),
      beat2: toBeatNotes(b4),
      repeatEnd: true,
    },
  ]);

const makeTripletPart2Measures = (
  exercises: Array<{ num: number; measures: Array<[string, string]> }>
): WilcoxonMeasure[] =>
  exercises.flatMap(({ num, measures }) =>
    measures.map(([b1, b2], idx) => ({
      label: idx === 0 ? String(num) : undefined,
      repeatStart: idx === 0,
      beat1: toBeatNotes(b1),
      beat2: toBeatNotes(b2),
      repeatEnd: idx === measures.length - 1,
    }))
  );

// Stick Control: Triplets - Parte 1 (Exercises 1–24)
const TRIPLETS_PART_1: Array<[number, string, string, string, string]> = [
  [1, 'RLRL', 'RLRLRL', 'RLRL', 'RLRLRL'],
  [2, 'LRLR', 'LRLRLR', 'LRLR', 'LRLRLR'],
  [3, 'RRLL', 'RLRLRL', 'RRLL', 'RLRLRL'],
  [4, 'LLRR', 'LRLRLR', 'LLRR', 'LRLRLR'],
  [5, 'RLRR', 'LRLRLR', 'LRLL', 'RLRLRL'],
  [6, 'RLLR', 'LRLRLR', 'LRRL', 'RLRLRL'],
  [7, 'RRLR', 'LRLRLR', 'LLRL', 'RLRLRL'],
  [8, 'RRRL', 'RLRLRL', 'RRRL', 'RLRLRL'],
  [9, 'LLLR', 'LRLRLR', 'LLLR', 'LRLRLR'],
  [10, 'RLLL', 'RLRLRL', 'RLLL', 'RLRLRL'],
  [11, 'LRRR', 'LRLRLR', 'LRRR', 'LRLRLR'],
  [12, 'RRRR', 'LRLRLR', 'LLLL', 'RLRLRL'],
  [13, 'RLRL', 'RRLRRL', 'RLRL', 'RRLRRL'],
  [14, 'LRLR', 'LLRLLR', 'LRLR', 'LLRLLR'],
  [15, 'RRLL', 'RRLRRL', 'RRLL', 'RRLRRL'],
  [16, 'LLRR', 'LLRLLR', 'LLRR', 'LLRLLR'],
  [17, 'RLRR', 'LLRLLR', 'LRLL', 'RRLRRL'],
  [18, 'RLLR', 'LLRLLR', 'LRRL', 'RRLRRL'],
  [19, 'RRLR', 'LLRLLR', 'LLRL', 'RRLRRL'],
  [20, 'RRRL', 'RRLRRL', 'RRRL', 'RRLRRL'],
  [21, 'LLLR', 'LLRLLR', 'LLLR', 'LLRLLR'],
  [22, 'RLLL', 'RRLRRL', 'RLLL', 'RRLRRL'],
  [23, 'LRRR', 'LLRLLR', 'LRRR', 'LLRLLR'],
  [24, 'RRRR', 'LLRLLR', 'LLLL', 'RRLRRL'],
];

// Stick Control: Triplets - Parte 2 (Exercises 1–9)
const TRIPLETS_PART_2: Array<{ num: number; measures: Array<[string, string]> }> = [
  {
    num: 1,
    measures: [
      ['RLRL', 'RLRLRL'],
      ['RLRL', 'RLRLRL'],
      ['RLRL', 'RLRLRL'],
      ['RLRLRL', 'RLRLRL'],
    ],
  },
  {
    num: 2,
    measures: [
      ['LRLR', 'LRLRLR'],
      ['LRLR', 'LRLRLR'],
      ['LRLR', 'LRLRLR'],
      ['LRLRLR', 'LRLRLR'],
    ],
  },
  {
    num: 3,
    measures: [
      ['RRLL', 'RLRLRL'],
      ['RRLL', 'RLRLRL'],
      ['RRLL', 'RLRLRL'],
      ['RLRLRL', 'RLRLRL'],
    ],
  },
  {
    num: 4,
    measures: [
      ['LLRR', 'LRLRLR'],
      ['LLRR', 'LRLRLR'],
      ['LLRR', 'LRLRLR'],
      ['LRLRLR', 'LRLRLR'],
    ],
  },
  {
    num: 5,
    measures: [
      ['RLRR', 'LRLRLR'],
      ['LRLL', 'RLRLRL'],
      ['RLRR', 'LRLRLR'],
      ['RLRLRL', 'RLRLRL'],
      ['LRLL', 'RLRLRL'],
      ['RLRR', 'LRLRLR'],
      ['LRLL', 'RLRLRL'],
      ['RLRLRL', 'RLRLRL'],
    ],
  },
  {
    num: 6,
    measures: [
      ['RLLR', 'LRLRLR'],
      ['LRRL', 'RLRLRL'],
      ['RLLR', 'LRLRLR'],
      ['LRLRLR', 'LRLRLR'],
      ['LRRL', 'RLRLRL'],
      ['RLLR', 'LRLRLR'],
      ['LRRL', 'RLRLRL'],
      ['RLRLRL', 'RLRLRL'],
    ],
  },
  {
    num: 7,
    measures: [
      ['RRLR', 'LRLRLR'],
      ['LLRL', 'RLRLRL'],
      ['RRLR', 'LRLRLR'],
      ['LRLRLR', 'LRLRLR'],
      ['LLRL', 'RLRLRL'],
      ['RRLR', 'LRLRLR'],
      ['LLRL', 'RLRLRL'],
      ['RLRLRL', 'RLRLRL'],
    ],
  },
  {
    num: 8,
    measures: [
      ['RLLL', 'RLRLRL'],
      ['RLLL', 'RLRLRL'],
      ['RLLL', 'RLRLRL'],
      ['RLRLRL', 'RLRLRL'],
    ],
  },
  {
    num: 9,
    measures: [
      ['LRRR', 'LRLRLR'],
      ['LRRR', 'LRLRLR'],
      ['LRRR', 'LRLRLR'],
      ['LRLRLR', 'LRLRLR'],
    ],
  },
];

// Stick Control: Page 10 (Short Roll Combinations - Single Beat Rolls, 1–24)
const SHORT_ROLL_COMBINATIONS: Array<[number, string, string, string, string]> = [
  [1, 'RLRL', 'RLRLRLRL', 'RLRL', 'RLRLRLRL'],
  [2, 'LRLR', 'LRLRLRLR', 'LRLR', 'LRLRLRLR'],
  [3, 'RRLL', 'RLRLRLRL', 'RRLL', 'RLRLRLRL'],
  [4, 'LLRR', 'LRLRLRLR', 'LLRR', 'LRLRLRLR'],
  [5, 'RLRR', 'LRLRLRLR', 'LRLL', 'RLRLRLRL'],
  [6, 'RLLR', 'LRLRLRLR', 'LRRL', 'RLRLRLRL'],
  [7, 'RRLR', 'LRLRLRLR', 'LLRL', 'RLRLRLRL'],
  [8, 'RRRL', 'RLRLRLRL', 'RRRL', 'RLRLRLRL'],
  [9, 'LLLR', 'LRLRLRLR', 'LLLR', 'LRLRLRLR'],
  [10, 'RLLL', 'RLRLRLRL', 'RLLL', 'RLRLRLRL'],
  [11, 'LRRR', 'LRLRLRLR', 'LRRR', 'LRLRLRLR'],
  [12, 'RRRR', 'LRLRLRLR', 'LLLL', 'RLRLRLRL'],
  [13, 'RLRL', 'RLRLRLR0', 'RLRL', 'RLRLRLR0'],
  [14, 'LRLR', 'LRLRLRL0', 'LRLR', 'LRLRLRL0'],
  [15, 'RRLL', 'RLRLRLR0', 'RRLL', 'RLRLRLR0'],
  [16, 'LLRR', 'LRLRLRL0', 'LLRR', 'LRLRLRL0'],
  [17, 'RLRR', 'LRLRLRL0', 'LRLL', 'RLRLRLR0'],
  [18, 'RLLR', 'LRLRLRL0', 'LRRL', 'RLRLRLR0'],
  [19, 'RRLR', 'LRLRLRL0', 'LLRL', 'RLRLRLR0'],
  [20, 'RRRL', 'RLRLRLR0', 'RRRL', 'RLRLRLR0'],
  [21, 'LLLR', 'LRLRLRL0', 'LLLR', 'LRLRLRL0'],
  [22, 'RLLL', 'RLRLRLR0', 'RLLL', 'RLRLRLR0'],
  [23, 'LRRR', 'LRLRLRL0', 'LRRR', 'LRLRLRL0'],
  [24, 'RRRR', 'LRLRLRL0', 'LLLL', 'RLRLRLR0'],
];

// Stick Control: Page 11 (Short Roll Combinations - Double Beat Rolls, 1–24)
const SHORT_ROLL_COMBINATIONS_2: Array<[number, string, string, string, string]> = [
  [1, 'RLRL', 'RRLLRRLL', 'RLRL', 'RRLLRRLL'],
  [2, 'LRLR', 'LLRRLLRR', 'LRLR', 'LLRRLLRR'],
  [3, 'RRLL', 'RRLLRRLL', 'RRLL', 'RRLLRRLL'],
  [4, 'LLRR', 'LLRRLLRR', 'LLRR', 'LLRRLLRR'],
  [5, 'RLRR', 'LLRRLLRR', 'LRLL', 'RRLLRRLL'],
  [6, 'RLLR', 'LLRRLLRR', 'LRRL', 'RRLLRRLL'],
  [7, 'RRLR', 'LLRRLLRR', 'LLRL', 'RRLLRRLL'],
  [8, 'RRRL', 'RRLLRRLL', 'RRRL', 'RRLLRRLL'],
  [9, 'LLLR', 'LLRRLLRR', 'LLLR', 'LLRRLLRR'],
  [10, 'RLLL', 'RRLLRRLL', 'RLLL', 'RRLLRRLL'],
  [11, 'LRRR', 'LLRRLLRR', 'LRRR', 'LLRRLLRR'],
  [12, 'RRRR', 'LLRRLLRR', 'LLLL', 'RRLLRRLL'],
  [13, 'RLRL', 'RRLLRRL0', 'RLRL', 'RRLLRRL0'],
  [14, 'LRLR', 'LLRRLLR0', 'LRLR', 'LLRRLLR0'],
  [15, 'RRLL', 'RRLLRRL0', 'RRLL', 'RRLLRRL0'],
  [16, 'LLRR', 'LLRRLLR0', 'LLRR', 'LLRRLLR0'],
  [17, 'RLRR', 'LLRRLLR0', 'LRLL', 'RRLLRRL0'],
  [18, 'RLLR', 'LLRRLLR0', 'LRRL', 'RRLLRRL0'],
  [19, 'RRLR', 'LLRRLLR0', 'LLRL', 'RRLLRRL0'],
  [20, 'RRRL', 'RRLLRRL0', 'RRRL', 'RRLLRRL0'],
  [21, 'LLLR', 'LLRRLLR0', 'LLLR', 'LLRRLLR0'],
  [22, 'RLLL', 'RRLLRRL0', 'RLLL', 'RRLLRRL0'],
  [23, 'LRRR', 'LLRRLLR0', 'LRRR', 'LLRRLLR0'],
  [24, 'RRRR', 'LLRRLLR0', 'LLLL', 'RRLLRRL0'],
];

// Stick Control: Page 12 (Short Roll Combinations - Closed Rolls, 1–24)
const SHORT_ROLL_COMBINATIONS_3: Array<[number, string, 'R' | 'L', string, 'R' | 'L']> = [
  [1, 'RLRL', 'R', 'RLRL', 'R'],
  [2, 'LRLR', 'L', 'LRLR', 'L'],
  [3, 'RRLL', 'R', 'RRLL', 'R'],
  [4, 'LLRR', 'L', 'LLRR', 'L'],
  [5, 'RLRR', 'L', 'LRLL', 'R'],
  [6, 'RLLR', 'L', 'LRRL', 'R'],
  [7, 'RRLR', 'L', 'LLRL', 'R'],
  [8, 'RRRL', 'R', 'RRRL', 'R'],
  [9, 'LLLR', 'L', 'LLLR', 'L'],
  [10, 'RLLL', 'R', 'RLLL', 'R'],
  [11, 'LRRR', 'L', 'LRRR', 'L'],
  [12, 'RRRR', 'L', 'LLLL', 'R'],
  [13, 'RLRL', 'R', 'RLRL', 'R'],
  [14, 'LRLR', 'L', 'LRLR', 'L'],
  [15, 'RRLL', 'R', 'RRLL', 'R'],
  [16, 'LLRR', 'L', 'LLRR', 'L'],
  [17, 'RLRR', 'L', 'LRLL', 'R'],
  [18, 'RLLR', 'L', 'LRRL', 'R'],
  [19, 'RRLR', 'L', 'LLRL', 'R'],
  [20, 'RRRL', 'R', 'RRRL', 'R'],
  [21, 'LLLR', 'L', 'LLLR', 'L'],
  [22, 'RLLL', 'R', 'RLLL', 'R'],
  [23, 'LRRR', 'L', 'LRRR', 'L'],
  [24, 'RRRR', 'L', 'LLLL', 'R'],
];

const makeClosedRoll24Measures = (
  items: Array<[number, string, 'R' | 'L', string, 'R' | 'L']>
): WilcoxonMeasure[] => {
  const toBeat = (s: string): WilcoxonNote[] =>
    (s.split('') as Array<'R' | 'L'>).map((hand) => n(hand, 1));
  const rollNote = (hand: 'R' | 'L', tieRight: boolean): WilcoxonNote => ({
    val: 1,
    hand,
    dur: 4,
    diddle: 2,
    hollow: true,
    rollSlashes: 3,
    tieRight,
    stickingText: hand === 'R' ? 'RLRL' : 'LRLR',
  });
  return items.flatMap(([num, m1b1, m1b2, m2b1, m2b2]) => {
    const hasTie = num <= 12;
    return [
      {
        label: `${num}.`,
        repeatStart: true,
        beat1: toBeat(m1b1),
        beat2: [rollNote(m1b2, hasTie)],
      },
      {
        repeatEnd: true,
        beat1: toBeat(m2b1),
        beat2: [rollNote(m2b2, hasTie)],
      },
    ];
  });
};

type BeatSpec = string | { roll: 'R' | 'L'; tie: boolean };

const beatFromSpec = (spec: BeatSpec): WilcoxonNote[] => {
  if (typeof spec !== 'string') {
    return [
      {
        val: 1,
        hand: spec.roll,
        dur: 4,
        diddle: 2,
        hollow: true,
        rollSlashes: 3,
        tieRight: spec.tie,
        stickingText: spec.roll === 'R' ? 'RLRL' : 'LRLR',
      },
    ];
  }
  return spec.split('').map((ch) => {
    if (ch === '0') return n('R', 1, false, 0);
    return n(ch as 'R' | 'L', 1);
  });
};

const makeMultiMeasureRows = (
  rows: Array<[number, Array<[BeatSpec, BeatSpec]>]>
): WilcoxonMeasure[] =>
  rows.flatMap(([num, measures]) =>
    measures.map(([b1, b2], mIdx) => ({
      ...(mIdx === 0 ? { label: `${num}.`, repeatStart: true } : {}),
      ...(mIdx === measures.length - 1 ? { repeatEnd: true } : {}),
      beat1: beatFromSpec(b1),
      beat2: beatFromSpec(b2),
    }))
  );

const makeReviewShortRollMeasures = (): WilcoxonMeasure[] =>
  makeMultiMeasureRows([
    [1, [['RLRL', 'RLRLRLRL'], ['RLRL', 'RLRLRLRL'], ['RLRL', 'RLRLRLRL'], ['RLRLRLRL', 'RLRLRLRL']]],
    [2, [['LRLR', 'LRLRLRLR'], ['LRLR', 'LRLRLRLR'], ['LRLR', 'LRLRLRLR'], ['LRLRLRLR', 'LRLRLRLR']]],
    [3, [['RLRL', 'RLRLRLR0'], ['RLRL', 'RLRLRLR0'], ['RLRL', 'RLRLRLR0'], ['RLRLRLR0', 'RLRLRLR0']]],
    [4, [['LRLR', 'LRLRLRL0'], ['LRLR', 'LRLRLRL0'], ['LRLR', 'LRLRLRL0'], ['LRLRLRL0', 'LRLRLRL0']]],
    [5, [['RLRL', 'RRLLRRLL'], ['RLRL', 'RRLLRRLL'], ['RLRL', 'RRLLRRLL'], ['RRLLRRLL', 'RRLLRRLL']]],
    [6, [['LRLR', 'LLRRLLRR'], ['LRLR', 'LLRRLLRR'], ['LRLR', 'LLRRLLRR'], ['LLRRLLRR', 'LLRRLLRR']]],
    [7, [['RLRL', 'RRLLRRL0'], ['RLRL', 'RRLLRRL0'], ['RLRL', 'RRLLRRL0'], ['RRLLRRL0', 'RRLLRRL0']]],
    [8, [['LRLR', 'LLRRLLR0'], ['LRLR', 'LLRRLLR0'], ['LRLR', 'LLRRLLR0'], ['LLRRLLR0', 'LLRRLLR0']]],
    [9, [['RLRL', { roll: 'R', tie: true }], ['RLRL', { roll: 'R', tie: true }], ['RLRL', { roll: 'R', tie: true }], [{ roll: 'R', tie: true }, { roll: 'R', tie: true }]]],
    [10, [['LRLR', { roll: 'L', tie: true }], ['LRLR', { roll: 'L', tie: true }], ['LRLR', { roll: 'L', tie: true }], [{ roll: 'L', tie: true }, { roll: 'L', tie: true }]]],
    [11, [['RLRL', { roll: 'R', tie: false }], ['RLRL', { roll: 'R', tie: false }], ['RLRL', { roll: 'R', tie: false }], [{ roll: 'R', tie: false }, { roll: 'R', tie: false }]]],
    [12, [['LRLR', { roll: 'L', tie: false }], ['LRLR', { roll: 'L', tie: false }], ['LRLR', { roll: 'L', tie: false }], [{ roll: 'L', tie: false }, { roll: 'L', tie: false }]]],
  ]);

// Stick Control: Page 14 (Short Rolls and Triplets, 1–24)
const makeShortRollsAndTripletsMeasures = (): WilcoxonMeasure[] =>
  makeMultiMeasureRows([
    [1, [['RLRL', 'RLRLRLRL'], ['RLRL', 'RLRLRL']]],
    [2, [['LRLR', 'LRLRLRLR'], ['LRLR', 'LRLRLR']]],
    [3, [['RLRL', 'RLRLRLR0'], ['RLRL', 'RLRLRL']]],
    [4, [['LRLR', 'LRLRLRL0'], ['LRLR', 'LRLRLR']]],
    [5, [['RLRL', 'RRLLRRLL'], ['RLRL', 'RLRLRL']]],
    [6, [['LRLR', 'LLRRLLRR'], ['LRLR', 'LRLRLR']]],
    [7, [['RLRL', 'RRLLRRL0'], ['RLRL', 'RLRLRL']]],
    [8, [['LRLR', 'LLRRLLR0'], ['LRLR', 'LRLRLR']]],
    [9, [['RLRL', { roll: 'R', tie: true }], ['RLRL', 'RLRLRL']]],
    [10, [['LRLR', { roll: 'L', tie: true }], ['LRLR', 'LRLRLR']]],
    [11, [['RLRL', { roll: 'R', tie: false }], ['RLRL', 'RLRLRL']]],
    [12, [['LRLR', { roll: 'L', tie: false }], ['LRLR', 'LRLRLR']]],
    [13, [['RRLL', 'RLRLRLRL'], ['RRLL', 'RRLRRL']]],
    [14, [['LLRR', 'LRLRLRLR'], ['LLRR', 'LLRLLR']]],
    [15, [['RRLL', 'RLRLRLR0'], ['RRLL', 'RRLRRL']]],
    [16, [['LLRR', 'LRLRLRL0'], ['LLRR', 'LLRLLR']]],
    [17, [['RRLL', 'RRLLRRLL'], ['RRLL', 'RRLRRL']]],
    [18, [['LLRR', 'LLRRLLRR'], ['LLRR', 'LLRLLR']]],
    [19, [['RRLL', 'RRLLRRL0'], ['RRLL', 'RRLRRL']]],
    [20, [['LLRR', 'LLRRLLR0'], ['LLRR', 'LLRLLR']]],
    [21, [['RRLL', { roll: 'R', tie: true }], ['RRLL', 'RRLRRL']]],
    [22, [['LLRR', { roll: 'L', tie: true }], ['LLRR', 'LLRLLR']]],
    [23, [['RRLL', { roll: 'R', tie: false }], ['RRLL', 'RRLRRL']]],
    [24, [['LLRR', { roll: 'L', tie: false }], ['LLRR', 'LLRLLR']]],
  ]);

// Stick Control: Pages 16–17 (Flam Beats, 1–48)
const makeFlamBeatsMeasures = (
  rows: Array<[number, string, string, string, string]>
): WilcoxonMeasure[] => {
  const toFlamBeat = (pattern: string): WilcoxonNote[] => {
    const tokens = pattern.split('');
    const isThreeNote = tokens.length === 3;
    return tokens.map((ch, idx) => {
      const dur: 1 | 2 = isThreeNote && idx === 0 ? 2 : 1;
      if (ch === 'F') {
        return { val: 4, hand: 'R', dur, stickingText: 'F' };
      }
      if (ch === 'f') {
        return { val: 4, hand: 'L', dur, stickingText: 'Ⓕ' };
      }
      return n(ch as 'R' | 'L', dur);
    });
  };

  return rows.flatMap(([num, m1b1, m1b2, m2b1, m2b2]) => [
    {
      label: `${num}.`,
      repeatStart: true,
      beat1: toFlamBeat(m1b1),
      beat2: toFlamBeat(m1b2),
    },
    {
      repeatEnd: true,
      beat1: toFlamBeat(m2b1),
      beat2: toFlamBeat(m2b2),
    },
  ]);
};

const FLAM_BEATS_PART_1: Array<[number, string, string, string, string]> = [
  [1, 'FLL', 'FLL', 'FLL', 'FLL'],
  [2, 'fRR', 'fRR', 'fRR', 'fRR'],
  [3, 'FRR', 'fLL', 'FRR', 'fLL'],
  [4, 'FLR', 'fRL', 'FLR', 'fRL'],
  [5, 'FRL', 'FRL', 'FRL', 'FRL'],
  [6, 'fLR', 'fLR', 'fLR', 'fLR'],
  [7, 'FRL', 'fLR', 'FRL', 'fLR'],
  [8, 'FLRL', 'FLRL', 'FLRL', 'FLRL'],
  [9, 'fRLR', 'fRLR', 'fRLR', 'fRLR'],
  [10, 'FLRR', 'fRLL', 'FLRR', 'fRLL'],
  [11, 'FRfL', 'FRfL', 'FRfL', 'FRfL'],
  [12, 'FLRL', 'fRLR', 'FLRL', 'fRLR'],
  [13, 'FRLL', 'FRLL', 'FRLL', 'FRLL'],
  [14, 'fLRR', 'fLRR', 'fLRR', 'fLRR'],
  [15, 'FRLR', 'fLRL', 'FRLR', 'fLRL'],
  [16, 'FRLL', 'fLRR', 'FRLL', 'fLRR'],
  [17, 'FLLR', 'fRRL', 'FLLR', 'fRRL'],
  [18, 'FRRR', 'fLLL', 'FRRR', 'fLLL'],
  [19, 'FLL', 'FLL', 'FRR', 'fLL'],
  [20, 'FLL', 'FLL', 'FLR', 'fRL'],
  [21, 'FLL', 'FLL', 'FRL', 'FRL'],
  [22, 'FLL', 'FLL', 'FRL', 'fLR'],
  [23, 'FLL', 'FLL', 'FLRL', 'FLRL'],
  [24, 'FLL', 'FLL', 'FLRR', 'fRLL'],
];

const FLAM_BEATS_PART_2: Array<[number, string, string, string, string]> = [
  [25, 'FLL', 'FLL', 'FRfL', 'FRfL'],
  [26, 'FLL', 'FLL', 'FLRL', 'fRLR'],
  [27, 'FLL', 'FLL', 'FRLL', 'FRLL'],
  [28, 'FLL', 'FLL', 'FRLR', 'fLRL'],
  [29, 'FLL', 'FLL', 'FRLL', 'fLRR'],
  [30, 'FLL', 'FLL', 'FLLR', 'fRRL'],
  [31, 'FLL', 'FLL', 'FRRR', 'fLLL'],
  [32, 'FRR', 'fLL', 'FLR', 'fRL'],
  [33, 'FRR', 'fLL', 'FRL', 'FRL'],
  [34, 'FRR', 'fLL', 'FRL', 'fLR'],
  [35, 'FRR', 'fLL', 'FLRL', 'FLRL'],
  [36, 'FRR', 'fLL', 'FLRR', 'fRLL'],
  [37, 'FRR', 'fLL', 'FRfL', 'FRfL'],
  [38, 'FRR', 'fLL', 'FLRL', 'fRLR'],
  [39, 'FRR', 'fLL', 'FRLL', 'FRLL'],
  [40, 'FRR', 'fLL', 'FRLR', 'fLRL'],
  [41, 'FRR', 'fLL', 'FRLL', 'fLRR'],
  [42, 'FRR', 'fLL', 'FLLR', 'fRRL'],
  [43, 'FRR', 'fLL', 'FRRR', 'fLLL'],
  [44, 'FLR', 'fRL', 'FRL', 'FRL'],
  [45, 'FLR', 'fRL', 'FRL', 'fLR'],
  [46, 'FLR', 'fRL', 'FLRL', 'FLRL'],
  [47, 'FLR', 'fRL', 'FLRR', 'fRLL'],
  [48, 'FLR', 'fRL', 'FRfL', 'FRfL'],
];

const FLAM_BEATS_PART_3: Array<[number, string, string, string, string]> = [
  [49, 'FLR', 'fRL', 'FLRL', 'fRLR'],
  [50, 'FLR', 'fRL', 'FRLL', 'FRLL'],
  [51, 'FLR', 'fRL', 'FRLR', 'fLRL'],
  [52, 'FLR', 'fRL', 'FRLL', 'fLRR'],
  [53, 'FLR', 'fRL', 'FLLR', 'fRRL'],
  [54, 'FLR', 'fRL', 'FRRR', 'fLLL'],
  [55, 'FRL', 'FRL', 'FRL', 'fLR'],
  [56, 'FRL', 'FRL', 'FLRL', 'FLRL'],
  [57, 'FRL', 'FRL', 'FLRR', 'fRLL'],
  [58, 'FRL', 'FRL', 'FRfL', 'FRfL'],
  [59, 'FRL', 'FRL', 'FLRL', 'fRLR'],
  [60, 'FRL', 'FRL', 'FRLL', 'FRLL'],
  [61, 'FRL', 'FRL', 'FRLR', 'fLRL'],
  [62, 'FRL', 'FRL', 'FRLL', 'fLRR'],
  [63, 'FRL', 'FRL', 'FLLR', 'fRRL'],
  [64, 'FRL', 'FRL', 'FRRR', 'fLLL'],
  [65, 'FRL', 'fLR', 'FLRL', 'FLRL'],
  [66, 'FRL', 'fLR', 'FLRR', 'fRLL'],
  [67, 'FRL', 'fLR', 'FRfL', 'FRfL'],
  [68, 'FRL', 'fLR', 'FLRL', 'fRLR'],
  [69, 'FRL', 'fLR', 'FRLL', 'FRLL'],
  [70, 'FRL', 'fLR', 'FRLR', 'fLRL'],
  [71, 'FRL', 'fLR', 'FRLL', 'fLRR'],
  [72, 'FRL', 'fLR', 'FLLR', 'fRRL'],
];

const FLAM_BEATS_PART_4: Array<[number, string, string, string, string]> = [
  [73, 'FRL', 'fLR', 'FRRR', 'fLLL'],
  [74, 'fRR', 'fRR', 'fLL', 'FRR'],
  [75, 'fRR', 'fRR', 'fRL', 'FLR'],
  [76, 'fRR', 'fRR', 'fLR', 'fLR'],
  [77, 'fRR', 'fRR', 'fLR', 'FRL'],
  [78, 'fRR', 'fRR', 'fRLR', 'fRLR'],
  [79, 'fRR', 'fRR', 'fRLL', 'FLRR'],
  [80, 'fRR', 'fRR', 'fLFR', 'fLFR'],
  [81, 'fRR', 'fRR', 'fRLR', 'FLRL'],
  [82, 'fRR', 'fRR', 'fLRR', 'fLRR'],
  [83, 'fRR', 'fRR', 'fLRL', 'FRLR'],
  [84, 'fRR', 'fRR', 'fLRR', 'FRLL'],
  [85, 'fRR', 'fRR', 'fRRL', 'FLLR'],
  [86, 'fRR', 'fRR', 'fLLL', 'FRRR'],
  [87, 'fLL', 'FRR', 'fRL', 'FLR'],
  [88, 'fLL', 'FRR', 'fLR', 'fLR'],
  [89, 'fLL', 'FRR', 'fLR', 'FRL'],
  [90, 'fLL', 'FRR', 'fRLR', 'fRLR'],
  [91, 'fLL', 'FRR', 'fRLL', 'FLRR'],
  [92, 'fLL', 'FRR', 'fLFR', 'fLFR'],
  [93, 'fLL', 'FRR', 'fRLR', 'FLRL'],
  [94, 'fLL', 'FRR', 'fLRR', 'fLRR'],
  [95, 'fLL', 'FRR', 'fLRL', 'FRLR'],
  [96, 'fLL', 'FRR', 'fLRR', 'FRLL'],
];

const FLAM_BEATS_PART_5: Array<[number, string, string, string, string]> = [
  [97, 'fLL', 'FRR', 'fRRL', 'FLLR'],
  [98, 'fLL', 'FRR', 'fLLL', 'FRRR'],
  [99, 'fRL', 'FLR', 'fLR', 'fLR'],
  [100, 'fRL', 'FLR', 'fLR', 'FRL'],
  [101, 'fRL', 'FLR', 'fRLR', 'fRLR'],
  [102, 'fRL', 'FLR', 'fRLL', 'FLRR'],
  [103, 'fRL', 'FLR', 'fLFR', 'fLFR'],
  [104, 'fRL', 'FLR', 'fRLR', 'FLRL'],
  [105, 'fRL', 'FLR', 'fLRR', 'fLRR'],
  [106, 'fRL', 'FLR', 'fLRL', 'FRLR'],
  [107, 'fRL', 'FLR', 'fLRR', 'FRLL'],
  [108, 'fRL', 'FLR', 'fRRL', 'FLLR'],
  [109, 'fRL', 'FLR', 'fLLL', 'FRRR'],
  [110, 'fLR', 'fLR', 'fLR', 'FRL'],
  [111, 'fLR', 'fLR', 'fRLR', 'fRLR'],
  [112, 'fLR', 'fLR', 'fRLL', 'FLRR'],
  [113, 'fLR', 'fLR', 'fLFR', 'fLFR'],
  [114, 'fLR', 'fLR', 'fRLR', 'FLRL'],
  [115, 'fLR', 'fLR', 'fLRR', 'fLRR'],
  [116, 'fLR', 'fLR', 'fLRL', 'FRLR'],
  [117, 'fLR', 'fLR', 'fLRR', 'FRLL'],
  [118, 'fLR', 'fLR', 'fRRL', 'FLLR'],
  [119, 'fLR', 'fLR', 'fLLL', 'FRRR'],
  [120, 'fLR', 'FRL', 'fRLR', 'fRLR'],
];

const FLAM_BEATS_PART_6: Array<[number, string, string, string, string]> = [
  [121, 'fLR', 'FRL', 'fRLL', 'FLRR'],
  [122, 'fLR', 'FRL', 'fLFR', 'fLFR'],
  [123, 'fLR', 'FRL', 'fRLR', 'FLRL'],
  [124, 'fLR', 'FRL', 'fLRR', 'fLRR'],
  [125, 'fLR', 'FRL', 'fLRL', 'FRLR'],
  [126, 'fLR', 'FRL', 'fLRR', 'FRLL'],
  [127, 'fLR', 'FRL', 'fRRL', 'FLLR'],
  [128, 'fLR', 'FRL', 'fLLL', 'FRRR'],
  [129, 'FLRL', 'FLRL', 'FLRR', 'fRLL'],
  [130, 'FLRL', 'FLRL', 'FRfL', 'FRfL'],
  [131, 'FLRL', 'FLRL', 'FLRL', 'fRLR'],
  [132, 'FLRL', 'FLRL', 'FRLL', 'FRLL'],
  [133, 'FLRL', 'FLRL', 'FRLR', 'fLRL'],
  [134, 'FLRL', 'FLRL', 'FRLL', 'fLRR'],
  [135, 'FLRL', 'FLRL', 'FLLR', 'fRRL'],
  [136, 'FLRL', 'FLRL', 'FRRR', 'fLLL'],
  [137, 'FLRR', 'fRLL', 'FRfL', 'FRfL'],
  [138, 'FLRR', 'fRLL', 'FLRL', 'fRLR'],
  [139, 'FLRR', 'fRLL', 'FRLL', 'FRLL'],
  [140, 'FLRR', 'fRLL', 'FRLR', 'fLRL'],
  [141, 'FLRR', 'fRLL', 'FRLL', 'fLRR'],
  [142, 'FLRR', 'fRLL', 'FLLR', 'fRRL'],
  [143, 'FLRR', 'fRLL', 'FRRR', 'fLLL'],
  [144, 'FRfL', 'FRfL', 'FLRL', 'fRLR'],
];

const FLAM_BEATS_PART_7: Array<[number, string, string, string, string]> = [
  [145, 'FRfL', 'FRfL', 'FRLL', 'FRLL'],
  [146, 'FRfL', 'FRfL', 'FRLR', 'fLRL'],
  [147, 'FRfL', 'FRfL', 'FRLL', 'fLRR'],
  [148, 'FRfL', 'FRfL', 'FLLR', 'fRRL'],
  [149, 'FRfL', 'FRfL', 'FRRR', 'fLLL'],
  [150, 'FLRL', 'fRLR', 'FRLL', 'FRLL'],
  [151, 'FLRL', 'fRLR', 'FRLR', 'fLRL'],
  [152, 'FLRL', 'fRLR', 'FRLL', 'fLRR'],
  [153, 'FLRL', 'fRLR', 'FLLR', 'fRRL'],
  [154, 'FLRL', 'fRLR', 'FRRR', 'fLLL'],
  [155, 'FRLL', 'FRLL', 'FRLR', 'fLRL'],
  [156, 'FRLL', 'FRLL', 'FRLL', 'fLRR'],
  [157, 'FRLL', 'FRLL', 'FLLR', 'fRRL'],
  [158, 'FRLL', 'FRLL', 'FRRR', 'fLLL'],
  [159, 'FRLR', 'fLRL', 'FRLL', 'fLRR'],
  [160, 'FRLR', 'fLRL', 'FLLR', 'fRRL'],
  [161, 'FRLR', 'fLRL', 'FRRR', 'fLLL'],
  [162, 'FRLL', 'fLRR', 'FLLR', 'fRRL'],
  [163, 'FRLL', 'fLRR', 'FRRR', 'fLLL'],
  [164, 'FLLR', 'fRRL', 'FRRR', 'fLLL'],
  [165, 'fRLR', 'fRLR', 'fRLL', 'FLRR'],
  [166, 'fRLR', 'fRLR', 'fLFR', 'fLFR'],
  [167, 'fRLR', 'fRLR', 'fRLR', 'FLRL'],
  [168, 'fRLR', 'fRLR', 'fLRR', 'fLRR'],
];

const FLAM_BEATS_PART_8: Array<[number, string, string, string, string]> = [
  [169, 'fRLR', 'fRLR', 'fLRL', 'FRLR'],
  [170, 'fRLR', 'fRLR', 'fLRR', 'FRLL'],
  [171, 'fRLR', 'fRLR', 'fRRL', 'FLLR'],
  [172, 'fRLR', 'fRLR', 'fLLL', 'FRRR'],
  [173, 'fRLL', 'FLRR', 'fLFR', 'fLFR'],
  [174, 'fRLL', 'FLRR', 'fRLR', 'FLRL'],
  [175, 'fRLL', 'FLRR', 'fLRR', 'fLRR'],
  [176, 'fRLL', 'FLRR', 'fLRL', 'FRLR'],
  [177, 'fRLL', 'FLRR', 'fLRR', 'FRLL'],
  [178, 'fRLL', 'FLRR', 'fRRL', 'FLLR'],
  [179, 'fRLL', 'FLRR', 'fLLL', 'FRRR'],
  [180, 'fLFR', 'fLFR', 'fRLR', 'FLRL'],
  [181, 'fLFR', 'fLFR', 'fLRR', 'fLRR'],
  [182, 'fLFR', 'fLFR', 'fLRL', 'FRLR'],
  [183, 'fLFR', 'fLFR', 'fLRR', 'FRLL'],
  [184, 'fLFR', 'fLFR', 'fRRL', 'FLLR'],
  [185, 'fLFR', 'fLFR', 'fLLL', 'FRRR'],
  [186, 'fRLR', 'FLRL', 'fLRR', 'fLRR'],
  [187, 'fRLR', 'FLRL', 'fLRL', 'FRLR'],
  [188, 'fRLR', 'FLRL', 'fLRR', 'FRLL'],
  [189, 'fRLR', 'FLRL', 'fRRL', 'FLLR'],
  [190, 'fRLR', 'FLRL', 'fLLL', 'FRRR'],
  [191, 'fLRR', 'fLRR', 'fLRL', 'FRLR'],
  [192, 'fLRR', 'fLRR', 'fLRR', 'FRLL'],
];

// Stick Control: Page 15 (Short Rolls and Triplets - Parte 2, 1–24)
const makeShortRollsAndTripletsPart2Measures = (): WilcoxonMeasure[] =>
  makeMultiMeasureRows([
    [1, [['RLRR', 'LRLRLRLR'], ['LRLL', 'RLRLRL']]],
    [2, [['LRLL', 'RLRLRLRL'], ['RLRR', 'LRLRLR']]],
    [3, [['RLRR', 'LRLRLRL0'], ['LRLL', 'RLRLRL']]],
    [4, [['LRLL', 'RLRLRLR0'], ['RLRR', 'LRLRLR']]],
    [5, [['RLRR', 'LLRRLLRR'], ['LRLL', 'RLRLRL']]],
    [6, [['LRLL', 'RRLLRRLL'], ['RLRR', 'LRLRLR']]],
    [7, [['RLRR', 'LLRRLLR0'], ['LRLL', 'RLRLRL']]],
    [8, [['LRLL', 'RRLLRRL0'], ['RLRR', 'LRLRLR']]],
    [9, [['RLRR', { roll: 'L', tie: true }], ['LRLL', 'RLRLRL']]],
    [10, [['LRLL', { roll: 'R', tie: true }], ['RLRR', 'LRLRLR']]],
    [11, [['RLRR', { roll: 'L', tie: false }], ['LRLL', 'RLRLRL']]],
    [12, [['LRLL', { roll: 'R', tie: false }], ['RLRR', 'LRLRLR']]],
    [13, [['RLLR', 'LRLRLRLR'], ['LRRL', 'RRLRRL']]],
    [14, [['LRRL', 'RLRLRLRL'], ['RLLR', 'LLRLLR']]],
    [15, [['RLLR', 'LRLRLRL0'], ['LRRL', 'RRLRRL']]],
    [16, [['LRRL', 'RLRLRLR0'], ['RLLR', 'LLRLLR']]],
    [17, [['RLLR', 'LLRRLLRR'], ['LRRL', 'RRLRRL']]],
    [18, [['LRRL', 'RRLLRRLL'], ['RLLR', 'LLRLLR']]],
    [19, [['RLLR', 'LLRRLLR0'], ['LRRL', 'RRLRRL']]],
    [20, [['LRRL', 'RRLLRRL0'], ['RLLR', 'LLRLLR']]],
    [21, [['RLLR', { roll: 'L', tie: true }], ['LRRL', 'RRLRRL']]],
    [22, [['LRRL', { roll: 'R', tie: true }], ['RLLR', 'LLRLLR']]],
    [23, [['RLLR', { roll: 'L', tie: false }], ['LRRL', 'RRLRRL']]],
    [24, [['LRRL', { roll: 'R', tie: false }], ['RLLR', 'LLRLLR']]],
  ]);

const SHORT_ROLLS_6_8: Array<[number, string, string, string, string]> = [
  [1, 'RLR', 'LRLRLR', 'LRL', 'RLRLRL'],
  [2, 'RRL', 'RLRLRL', 'RRL', 'RLRLRL'],
  [3, 'LLR', 'LRLRLR', 'LLR', 'LRLRLR'],
  [4, 'RLL', 'RLRLRL', 'RLL', 'RLRLRL'],
  [5, 'LRR', 'LRLRLR', 'LRR', 'LRLRLR'],
  [6, 'RRR', 'LRLRLR', 'LLL', 'RLRLRL'],
  [7, 'RLR', 'LRLRL0', 'RLR', 'LRLRL0'],
  [8, 'LRL', 'RLRLR0', 'LRL', 'RLRLR0'],
  [9, 'RRL', 'RLRLR0', 'LLR', 'LRLRL0'],
  [10, 'RLL', 'RLRLR0', 'LRR', 'LRLRL0'],
  [11, 'RRR', 'LRLRL0', 'RRR', 'LRLRL0'],
  [12, 'LLL', 'RLRLR0', 'LLL', 'RLRLR0'],
  [13, 'RLR', 'LLRRLL', 'RLR', 'LLRRLL'],
  [14, 'LRL', 'RRLLRR', 'LRL', 'RRLLRR'],
  [15, 'RRL', 'RRLLRR', 'LLR', 'LLRRLL'],
  [16, 'RLL', 'RRLLRR', 'LRR', 'LLRRLL'],
  [17, 'RRR', 'LLRRLL', 'RRR', 'LLRRLL'],
  [18, 'LLL', 'RRLLRR', 'LLL', 'RRLLRR'],
  [19, 'RLR', 'LLRRL0', 'RLR', 'LLRRL0'],
  [20, 'LRL', 'RRLLR0', 'LRL', 'RRLLR0'],
  [21, 'RRL', 'RRLLR0', 'LLR', 'LLRRL0'],
  [22, 'RLL', 'RRLLR0', 'LRR', 'LLRRL0'],
  [23, 'RRR', 'LLRRL0', 'RRR', 'LLRRL0'],
  [24, 'LLL', 'RRLLR0', 'LLL', 'RRLLR0'],
];

const makeShortRolls68Measures = (
  rows: Array<[number, string, string, string, string]>
): WilcoxonMeasure[] => {
  const toEighths = (pattern: string): WilcoxonNote[] =>
    pattern.split('').map((ch) => n(ch as 'R' | 'L', 2));
  const toSixteenths = (pattern: string): WilcoxonNote[] =>
    pattern.split('').map((ch) => (ch === '0' ? rest(1) : n(ch as 'R' | 'L', 1)));

  return rows.flatMap(([num, m1b1, m1b2, m2b1, m2b2]) => [
    {
      label: `${num}.`,
      repeatStart: true,
      beat1: toEighths(m1b1),
      beat2: toSixteenths(m1b2),
    },
    {
      repeatEnd: true,
      beat1: toEighths(m2b1),
      beat2: toSixteenths(m2b2),
    },
  ]);
};

type ShortRoll68Beat2 =
  | string
  | {
    roll:
      | 'RL'
      | 'LR'
      | 'LRL'
      | 'RLR'
      | 'LRLR'
      | 'RLRL'
      | 'LRLRL'
      | 'RLRLR'
      | 'RLRLRL'
      | 'LRLRLR'
      | 'RLRLRLR'
      | 'LRLRLRL';
    tie: boolean;
  };

const SHORT_ROLLS_6_8_PART_2: Array<
  [number, string, ShortRoll68Beat2, string, ShortRoll68Beat2]
> = [
    [1, 'RLR', { roll: 'LRL', tie: true }, 'RLR', { roll: 'LRL', tie: true }],
    [2, 'LRL', { roll: 'RLR', tie: true }, 'LRL', { roll: 'RLR', tie: true }],
    [3, 'RRL', { roll: 'RLR', tie: true }, 'LLR', { roll: 'LRL', tie: true }],
    [4, 'RLL', { roll: 'RLR', tie: true }, 'LRR', { roll: 'LRL', tie: true }],
    [5, 'RRR', { roll: 'LRL', tie: true }, 'RRR', { roll: 'LRL', tie: true }],
    [6, 'LLL', { roll: 'RLR', tie: true }, 'LLL', { roll: 'RLR', tie: true }],
    [7, 'RLR', { roll: 'LRL', tie: false }, 'RLR', { roll: 'LRL', tie: false }],
    [8, 'LRL', { roll: 'RLR', tie: false }, 'LRL', { roll: 'RLR', tie: false }],
    [9, 'RRL', { roll: 'RLR', tie: false }, 'LLR', { roll: 'LRL', tie: false }],
    [10, 'RLL', { roll: 'RLR', tie: false }, 'LRR', { roll: 'LRL', tie: false }],
    [11, 'RRR', { roll: 'LRL', tie: false }, 'RRR', { roll: 'LRL', tie: false }],
    [12, 'LLL', { roll: 'RLR', tie: false }, 'LLL', { roll: 'RLR', tie: false }],
    [13, 'RLR', 'LRLRLRLR', 'LRL', 'RLRLRLRL'],
    [14, 'RRL', 'RLRLRLRL', 'RRL', 'RLRLRLRL'],
    [15, 'LLR', 'LRLRLRLR', 'LLR', 'LRLRLRLR'],
    [16, 'RLL', 'RLRLRLRL', 'RLL', 'RLRLRLRL'],
    [17, 'LRR', 'LRLRLRLR', 'LRR', 'LRLRLRLR'],
    [18, 'RRR', 'LRLRLRLR', 'LLL', 'RLRLRLRL'],
    [19, 'RLR', 'LRLRLRL0', 'RLR', 'LRLRLRL0'],
    [20, 'LRL', 'RLRLRLR0', 'LRL', 'RLRLRLR0'],
    [21, 'RRL', 'RLRLRLR0', 'LLR', 'LRLRLRL0'],
    [22, 'RLL', 'RLRLRLR0', 'LRR', 'LRLRLRL0'],
    [23, 'RRR', 'LRLRLRL0', 'RRR', 'LRLRLRL0'],
    [24, 'LLL', 'RLRLRLR0', 'LLL', 'RLRLRLR0'],
  ];

const makeShortRolls68Part2Measures = (
  rows: Array<[number, string, ShortRoll68Beat2, string, ShortRoll68Beat2]>
): WilcoxonMeasure[] => {
  const toEighths = (pattern: string): WilcoxonNote[] =>
    pattern.split('').map((ch) => n(ch as 'R' | 'L', 2));
  const toBeat2 = (spec: ShortRoll68Beat2): WilcoxonNote[] => {
    if (typeof spec !== 'string') {
      return [
        {
          val: 1,
          hand: spec.roll[0] as 'R' | 'L',
          dur: 4,
          diddle: 2,
          rollSlashes: 3,
          tieRight: spec.tie,
          stickingText: spec.roll,
        },
      ];
    }
    return spec.split('').map((ch) => (ch === '0' ? rest(1) : n(ch as 'R' | 'L', 1)));
  };

  return rows.flatMap(([num, m1b1, m1b2, m2b1, m2b2]) => [
    {
      label: `${num}.`,
      repeatStart: true,
      beat1: toEighths(m1b1),
      beat2: toBeat2(m1b2),
    },
    {
      repeatEnd: true,
      beat1: toEighths(m2b1),
      beat2: toBeat2(m2b2),
    },
  ]);
};

const SHORT_ROLLS_6_8_PART_3: Array<
  [number, string, ShortRoll68Beat2, string, ShortRoll68Beat2]
> = [
    [1, 'RLR', 'LLRRLLRR', 'LRL', 'RRLLRRLL'],
    [2, 'RRL', 'RRLLRRLL', 'RRL', 'RRLLRRLL'],
    [3, 'LLR', 'LLRRLLRR', 'LLR', 'LLRRLLRR'],
    [4, 'RLL', 'RRLLRRLL', 'RLL', 'RRLLRRLL'],
    [5, 'LRR', 'LLRRLLRR', 'LRR', 'LLRRLLRR'],
    [6, 'RRR', 'LLRRLLRR', 'LLL', 'RRLLRRLL'],
    [7, 'RLR', 'LLRRLLR0', 'LRL', 'RRLLRRL0'],
    [8, 'RRL', 'RRLLRRL0', 'RRL', 'RRLLRRL0'],
    [9, 'LLR', 'LLRRLLR0', 'LLR', 'LLRRLLR0'],
    [10, 'RLL', 'RRLLRRL0', 'RLL', 'RRLLRRL0'],
    [11, 'LRR', 'LLRRLLR0', 'LRR', 'LLRRLLR0'],
    [12, 'RRR', 'LLRRLLR0', 'LLL', 'RRLLRRL0'],
    [13, 'RLR', { roll: 'LRLR', tie: true }, 'LRL', { roll: 'RLRL', tie: true }],
    [14, 'RRL', { roll: 'RLRL', tie: true }, 'RRL', { roll: 'RLRL', tie: true }],
    [15, 'LLR', { roll: 'LRLR', tie: true }, 'LLR', { roll: 'LRLR', tie: true }],
    [16, 'RLL', { roll: 'RLRL', tie: true }, 'RLL', { roll: 'RLRL', tie: true }],
    [17, 'LRR', { roll: 'LRLR', tie: true }, 'LRR', { roll: 'LRLR', tie: true }],
    [18, 'RRR', { roll: 'LRLR', tie: true }, 'LLL', { roll: 'RLRL', tie: true }],
    [19, 'RLR', { roll: 'LRLR', tie: false }, 'LRL', { roll: 'RLRL', tie: false }],
    [20, 'RRL', { roll: 'RLRL', tie: false }, 'RRL', { roll: 'RLRL', tie: false }],
    [21, 'LLR', { roll: 'LRLR', tie: false }, 'LLR', { roll: 'LRLR', tie: false }],
    [22, 'RLL', { roll: 'RLRL', tie: false }, 'RLL', { roll: 'RLRL', tie: false }],
    [23, 'LRR', { roll: 'LRLR', tie: false }, 'LRR', { roll: 'LRLR', tie: false }],
    [24, 'RRR', { roll: 'LRLR', tie: false }, 'LLL', { roll: 'RLRL', tie: false }],
  ];

const SHORT_ROLLS_6_8_PART_4: Array<
  [number, string, ShortRoll68Beat2, string, ShortRoll68Beat2]
> = [
    [1, 'RLR', 'LLRRLLRRLL', 'RLR', 'LLRRLLRRLL'],
    [2, 'LRL', 'RRLLRRLLRR', 'LRL', 'RRLLRRLLRR'],
    [3, 'RRL', 'RRLLRRLLRR', 'LLR', 'LLRRLLRRLL'],
    [4, 'RLL', 'RRLLRRLLRR', 'LRR', 'LLRRLLRRLL'],
    [5, 'RRR', 'LLRRLLRRLL', 'RRR', 'LLRRLLRRLL'],
    [6, 'LLL', 'RRLLRRLLRR', 'LLL', 'RRLLRRLLRR'],
    [7, 'RLR', 'LLRRLLRRL0', 'RLR', 'LLRRLLRRL0'],
    [8, 'LRL', 'RRLLRRLLR0', 'LRL', 'RRLLRRLLR0'],
    [9, 'RRL', 'RRLLRRLLR0', 'LLR', 'LLRRLLRRL0'],
    [10, 'RLL', 'RRLLRRLLR0', 'LRR', 'LLRRLLRRL0'],
    [11, 'RRR', 'LLRRLLRRL0', 'RRR', 'LLRRLLRRL0'],
    [12, 'LLL', 'RRLLRRLLR0', 'LLL', 'RRLLRRLLR0'],
    [13, 'RLR', { roll: 'LRLRL', tie: true }, 'RLR', { roll: 'LRLRL', tie: true }],
    [14, 'LRL', { roll: 'RLRLR', tie: true }, 'LRL', { roll: 'RLRLR', tie: true }],
    [15, 'RRL', { roll: 'RLRLR', tie: true }, 'LLR', { roll: 'LRLRL', tie: true }],
    [16, 'RLL', { roll: 'RLRLR', tie: true }, 'LRR', { roll: 'LRLRL', tie: true }],
    [17, 'RRR', { roll: 'LRLRL', tie: true }, 'RRR', { roll: 'LRLRL', tie: true }],
    [18, 'LLL', { roll: 'RLRLR', tie: true }, 'LLL', { roll: 'RLRLR', tie: true }],
    [19, 'RLR', { roll: 'LRLRL', tie: false }, 'RLR', { roll: 'LRLRL', tie: false }],
    [20, 'LRL', { roll: 'RLRLR', tie: false }, 'LRL', { roll: 'RLRLR', tie: false }],
    [21, 'RRL', { roll: 'RLRLR', tie: false }, 'LLR', { roll: 'LRLRL', tie: false }],
    [22, 'RLL', { roll: 'RLRLR', tie: false }, 'LRR', { roll: 'LRLRL', tie: false }],
    [23, 'RRR', { roll: 'LRLRL', tie: false }, 'RRR', { roll: 'LRLRL', tie: false }],
    [24, 'LLL', { roll: 'RLRLR', tie: false }, 'LLL', { roll: 'RLRLR', tie: false }],
  ];

const makeReviewShortRolls68Rows = (
  rows: Array<[number, Array<[ShortRoll68Beat2, ShortRoll68Beat2]>]>
): WilcoxonMeasure[] => {
  const toBeat = (spec: ShortRoll68Beat2): WilcoxonNote[] => {
    if (typeof spec !== 'string') {
      return [
        {
          val: 1,
          hand: spec.roll[0] as 'R' | 'L',
          dur: 4,
          diddle: 2,
          rollSlashes: 3,
          tieRight: spec.tie,
          stickingText: spec.roll,
        },
      ];
    }
    if (spec.length === 3) {
      return spec.split('').map((ch) => n(ch as 'R' | 'L', 2));
    }
    return spec.split('').map((ch) => (ch === '0' ? rest(1) : n(ch as 'R' | 'L', 1)));
  };

  return rows.flatMap(([num, measures]) =>
    measures.map(([b1, b2], mIdx) => ({
      ...(mIdx === 0 ? { label: `${num}.`, repeatStart: true } : {}),
      ...(mIdx === measures.length - 1 ? { repeatEnd: true } : {}),
      beat1: toBeat(b1),
      beat2: toBeat(b2),
    }))
  );
};

const makeReviewShortRolls68Measures = (): WilcoxonMeasure[] =>
  makeReviewShortRolls68Rows([
    [1, [['RLR', 'LRLRLR'], ['LRL', 'RLRLRL'], ['RLRLRL', 'RLRLRL'], ['RLRLRL', 'RLRLRL']]],
    [2, [['LRL', 'RLRLRL'], ['RLR', 'LRLRLR'], ['LRLRLR', 'LRLRLR'], ['LRLRLR', 'LRLRLR']]],
    [3, [['RLR', 'LRLRL0'], ['RLR', 'LRLRL0'], ['LRLRL0', 'LRLRL0'], ['LRLRL0', 'LRLRL0']]],
    [4, [['LRL', 'RLRLR0'], ['LRL', 'RLRLR0'], ['RLRLR0', 'RLRLR0'], ['RLRLR0', 'RLRLR0']]],
    [5, [['RLR', 'LRLRL0'], ['RLR', 'LRLRL0'], ['RLRLR0', 'LRLRL0'], ['RLRLR0', 'LRLRL0']]],
    [6, [['RLR', 'LLRRLL'], ['RLR', 'LLRRLL'], ['RRLLRR', 'LLRRLL'], ['RRLLRR', 'LLRRLL']]],
    [7, [['LRL', 'RRLLRR'], ['LRL', 'RRLLRR'], ['LLRRLL', 'RRLLRR'], ['LLRRLL', 'RRLLRR']]],
    [8, [['RLR', 'LLRRL0'], ['RLR', 'LLRRL0'], ['LLRRL0', 'LLRRL0'], ['LLRRL0', 'LLRRL0']]],
    [9, [['LRL', 'RRLLR0'], ['LRL', 'RRLLR0'], ['RRLLR0', 'RRLLR0'], ['RRLLR0', 'RRLLR0']]],
    [10, [['RLR', 'LLRRL0'], ['RLR', 'LLRRL0'], ['RRLLR0', 'LLRRL0'], ['RRLLR0', 'LLRRL0']]],
    [
      11,
      [
        ['RLR', { roll: 'LRL', tie: true }],
        ['RLR', { roll: 'LRL', tie: true }],
        [{ roll: 'RLR', tie: true }, { roll: 'LRL', tie: true }],
        [{ roll: 'RLR', tie: true }, { roll: 'LRL', tie: true }],
      ],
    ],
    [
      12,
      [
        ['LRL', { roll: 'RLR', tie: true }],
        ['LRL', { roll: 'RLR', tie: true }],
        [{ roll: 'LRL', tie: true }, { roll: 'RLR', tie: true }],
        [{ roll: 'LRL', tie: true }, { roll: 'RLR', tie: true }],
      ],
    ],
  ]);

const makeReviewShortRolls68Part2Measures = (): WilcoxonMeasure[] =>
  makeReviewShortRolls68Rows([
    [
      13,
      [
        ['RLR', { roll: 'LRL', tie: false }],
        ['RLR', { roll: 'LRL', tie: false }],
        [{ roll: 'LRL', tie: false }, { roll: 'LRL', tie: false }],
        [{ roll: 'LRL', tie: false }, { roll: 'LRL', tie: false }],
      ],
    ],
    [
      14,
      [
        ['LRL', { roll: 'RLR', tie: false }],
        ['LRL', { roll: 'RLR', tie: false }],
        [{ roll: 'RLR', tie: false }, { roll: 'RLR', tie: false }],
        [{ roll: 'RLR', tie: false }, { roll: 'RLR', tie: false }],
      ],
    ],
    [
      15,
      [
        ['RLR', { roll: 'LRL', tie: false }],
        ['RLR', { roll: 'LRL', tie: false }],
        [{ roll: 'LRL', tie: false }, { roll: 'LRL', tie: false }],
        [{ roll: 'LRL', tie: false }, { roll: 'LRL', tie: false }],
      ],
    ],
    [16, [['RLR', 'LLRRLLRR'], ['LRL', 'RRLLRRLL'], ['RRLLRRLL', 'RRLLRRLL'], ['RRLLRRLL', 'RRLLRRLL']]],
    [17, [['LRL', 'RRLLRRLL'], ['RLR', 'LLRRLLRR'], ['LLRRLLRR', 'LLRRLLRR'], ['LLRRLLRR', 'LLRRLLRR']]],
    [18, [['RLR', 'LLRRLLR0'], ['LRL', 'RRLLRRL0'], ['RRLLRRL0', 'RRLLRRL0'], ['RRLLRRL0', 'RRLLRRL0']]],
    [19, [['LRL', 'RRLLRRL0'], ['RLR', 'LLRRLLR0'], ['LLRRLLR0', 'LLRRLLR0'], ['LLRRLLR0', 'LLRRLLR0']]],
    [
      20,
      [
        ['RLR', { roll: 'LRLR', tie: true }],
        ['LRL', { roll: 'RLRL', tie: true }],
        [{ roll: 'RLRL', tie: true }, { roll: 'RLRL', tie: true }],
        [{ roll: 'RLRL', tie: true }, { roll: 'RLRL', tie: true }],
      ],
    ],
    [
      21,
      [
        ['LRL', { roll: 'RLRL', tie: true }],
        ['RLR', { roll: 'LRLR', tie: true }],
        [{ roll: 'LRLR', tie: true }, { roll: 'LRLR', tie: true }],
        [{ roll: 'LRLR', tie: true }, { roll: 'LRLR', tie: true }],
      ],
    ],
    [
      22,
      [
        ['RLR', { roll: 'LRLR', tie: false }],
        ['LRL', { roll: 'RLRL', tie: false }],
        [{ roll: 'RLRL', tie: false }, { roll: 'RLRL', tie: false }],
        [{ roll: 'RLRL', tie: false }, { roll: 'RLRL', tie: false }],
      ],
    ],
    [
      23,
      [
        ['LRL', { roll: 'RLRL', tie: false }],
        ['RLR', { roll: 'LRLR', tie: false }],
        [{ roll: 'LRLR', tie: false }, { roll: 'LRLR', tie: false }],
        [{ roll: 'LRLR', tie: false }, { roll: 'LRLR', tie: false }],
      ],
    ],
    [
      24,
      [
        ['RLR', { roll: 'LRLR', tie: false }],
        ['LRL', { roll: 'RLRL', tie: false }],
        [{ roll: 'LRLR', tie: false }, { roll: 'RLRL', tie: false }],
        [{ roll: 'LRLR', tie: false }, { roll: 'RLRL', tie: false }],
      ],
    ],
  ]);

const COMBINATIONS_3_8: Array<
  [number, string, ShortRoll68Beat2, string, ShortRoll68Beat2]
> = [
    [1, 'RLRL', 'RLR', 'LRLR', 'LRL'],
    [2, 'RRLL', 'RLR', 'LLRR', 'LRL'],
    [3, 'RLRR', 'LRL', 'RLRR', 'LRL'],
    [4, 'LRLL', 'RLR', 'LRLL', 'RLR'],
    [5, 'RLLR', 'LRL', 'RLLR', 'LRL'],
    [6, 'LRRL', 'RLR', 'LRRL', 'RLR'],
    [7, 'RLLL', 'RLR', 'LRRR', 'LRL'],
    [8, 'RRRL', 'RLR', 'LLLR', 'LRL'],
    [9, 'RRRR', 'LRL', 'RRRR', 'LRL'],
    [10, 'LLLL', 'RLR', 'LLLL', 'RLR'],
    [11, 'RLRL', { roll: 'RLR', tie: true }, 'LRLR', { roll: 'LRL', tie: true }],
    [12, 'RRLL', { roll: 'RLR', tie: true }, 'LLRR', { roll: 'LRL', tie: true }],
    [13, 'RLRR', { roll: 'LRL', tie: true }, 'RLRR', { roll: 'LRL', tie: true }],
    [14, 'LRLL', { roll: 'RLR', tie: true }, 'LRLL', { roll: 'RLR', tie: true }],
    [15, 'RLLR', { roll: 'LRL', tie: true }, 'RLLR', { roll: 'LRL', tie: true }],
    [16, 'LRRL', { roll: 'RLR', tie: true }, 'LRRL', { roll: 'RLR', tie: true }],
    [17, 'RLLL', { roll: 'RLR', tie: true }, 'LRRR', { roll: 'LRL', tie: true }],
    [18, 'RLRL', 'RRL', 'RLRL', 'RRL'],
    [19, 'LRLR', 'LLR', 'LRLR', 'LLR'],
    [20, 'RRLL', 'RRL', 'RRLL', 'RRL'],
    [21, 'LLRR', 'LLR', 'LLRR', 'LLR'],
    [22, 'RLRR', 'LLR', 'LRLL', 'RRL'],
    [23, 'RLLR', 'LLR', 'LRRL', 'RRL'],
    [24, 'RRRR', 'LLR', 'LLLL', 'RRL'],
  ];

const COMBINATIONS_3_8_PART_2: Array<
  [number, string, ShortRoll68Beat2, string, ShortRoll68Beat2]
> = [
    [25, 'RLRL', 'RLRL', 'RLRL', 'RLRL'],
    [26, 'LRLR', 'LRLR', 'LRLR', 'LRLR'],
    [27, 'RRLL', 'RLRL', 'RRLL', 'RLRL'],
    [28, 'LLRR', 'LRLR', 'LLRR', 'LRLR'],
    [29, 'RLRR', 'LRLR', 'LRLL', 'RLRL'],
    [30, 'RLLR', 'LRLR', 'LRRL', 'RLRL'],
    [31, 'RLLL', 'RLRL', 'RLLL', 'RLRL'],
    [32, 'LRRR', 'LRLR', 'LRRR', 'LRLR'],
    [33, 'RRRL', 'RLRL', 'RRRL', 'RLRL'],
    [34, 'LLLR', 'LRLR', 'LLLR', 'LRLR'],
    [35, 'RRRR', 'LRLR', 'LLLL', 'RLRL'],
    [36, 'RLRL', 'RLR0', 'RLRL', 'RLR0'],
    [37, 'LRLR', 'LRL0', 'LRLR', 'LRL0'],
    [38, 'RRLL', 'RLR0', 'RRLL', 'RLR0'],
    [39, 'LLRR', 'LRL0', 'LLRR', 'LRL0'],
    [40, 'RLRR', 'LRL0', 'LRLL', 'RLR0'],
    [41, 'RLLR', 'LRL0', 'LRRL', 'RLR0'],
    [42, 'RLLL', 'RLR0', 'RLLL', 'RLR0'],
    [43, 'LRRR', 'LRL0', 'LRRR', 'LRL0'],
    [44, 'RRRL', 'RLR0', 'RRRL', 'RLR0'],
    [45, 'LLLR', 'LRL0', 'LLLR', 'LRL0'],
    [46, 'RLRL', 'RRLL', 'RLRL', 'RRLL'],
    [47, 'LRLR', 'LLRR', 'LRLR', 'LLRR'],
    [48, 'RRLL', 'RRLL', 'RRLL', 'RRLL'],
  ];

const COMBINATIONS_3_8_PART_3: Array<
  [number, string, ShortRoll68Beat2, string, ShortRoll68Beat2]
> = [
    [49, 'LLRR', 'LLRR', 'LLRR', 'LLRR'],
    [50, 'RLRR', 'LLRR', 'LRLL', 'RRLL'],
    [51, 'RLLR', 'LLRR', 'LRRL', 'RRLL'],
    [52, 'RLLL', 'RRLL', 'RLLL', 'RRLL'],
    [53, 'LRRR', 'LLRR', 'LRRR', 'LLRR'],
    [54, 'RRRL', 'RRLL', 'RRRL', 'RRLL'],
    [55, 'LLLR', 'LLRR', 'LLLR', 'LLRR'],
    [56, 'RLRL', 'RRL0', 'RLRL', 'RRL0'],
    [57, 'LRLR', 'LLR0', 'LRLR', 'LLR0'],
    [58, 'RRLL', 'RRL0', 'RRLL', 'RRL0'],
    [59, 'LLRR', 'LLR0', 'LLRR', 'LLR0'],
    [60, 'RLRR', 'LLR0', 'LRLL', 'RRL0'],
    [61, 'RLRL', { roll: 'RL', tie: true }, 'RLRL', { roll: 'RL', tie: true }],
    [62, 'LRLR', { roll: 'LR', tie: true }, 'LRLR', { roll: 'LR', tie: true }],
    [63, 'RRLL', { roll: 'RL', tie: true }, 'RRLL', { roll: 'RL', tie: true }],
    [64, 'LLRR', { roll: 'LR', tie: true }, 'LLRR', { roll: 'LR', tie: true }],
    [65, 'RLRR', { roll: 'LR', tie: true }, 'LRLL', { roll: 'RL', tie: true }],
    [66, 'RLLR', { roll: 'LR', tie: true }, 'LRRL', { roll: 'RL', tie: true }],
    [67, 'RLRL', { roll: 'RL', tie: false }, 'RLRL', { roll: 'RL', tie: false }],
    [68, 'LRLR', { roll: 'LR', tie: false }, 'LRLR', { roll: 'LR', tie: false }],
    [69, 'RRLL', { roll: 'RL', tie: false }, 'RRLL', { roll: 'RL', tie: false }],
    [70, 'LLRR', { roll: 'LR', tie: false }, 'LLRR', { roll: 'LR', tie: false }],
    [71, 'RLRR', { roll: 'LR', tie: false }, 'LRLL', { roll: 'RL', tie: false }],
    [72, 'RRRR', { roll: 'LR', tie: false }, 'LLLL', { roll: 'RL', tie: false }],
  ];

const makeCombinations38Measures = (
  rows: Array<[number, string, ShortRoll68Beat2, string, ShortRoll68Beat2]>
): WilcoxonMeasure[] => {
  const toSixteenths = (pattern: string): WilcoxonNote[] =>
    pattern.split('').map((ch) => n(ch as 'R' | 'L', 1));
  const toBeat2 = (spec: ShortRoll68Beat2): WilcoxonNote[] => {
    if (typeof spec !== 'string') {
      return [
        {
          val: 1,
          hand: spec.roll[0] as 'R' | 'L',
          dur: 2,
          diddle: 2,
          rollSlashes: 2,
          tieRight: spec.tie,
          stickingText: spec.roll,
        },
      ];
    }
    return spec.split('').map((ch) => (ch === '0' ? rest(1) : n(ch as 'R' | 'L', 1)));
  };

  return rows.flatMap(([num, m1b1, m1b2, m2b1, m2b2]) => [
    {
      label: `${num}.`,
      repeatStart: true,
      beat1: toSixteenths(m1b1),
      beat2: toBeat2(m1b2),
    },
    {
      repeatEnd: true,
      beat1: toSixteenths(m2b1),
      beat2: toBeat2(m2b2),
    },
  ]);
};

type Comb24BeatSpec =
  | [string, string]
  | [string, { roll: 'RL' | 'LR'; tie: boolean }];

const COMBINATIONS_2_4: Array<
  [number, Comb24BeatSpec, Comb24BeatSpec, Comb24BeatSpec, Comb24BeatSpec]
> = [
    [1, ['RL', 'RLR'], ['LR', 'LRL'], ['RL', 'RLR'], ['LR', 'LRL']],
    [2, ['RR', 'LRL'], ['RR', 'LRL'], ['RR', 'LRL'], ['RR', 'LRL']],
    [3, ['LL', 'RLR'], ['LL', 'RLR'], ['LL', 'RLR'], ['LL', 'RLR']],
    [4, ['RL', 'RRL'], ['RL', 'RRL'], ['RL', 'RRL'], ['RL', 'RRL']],
    [5, ['LR', 'LLR'], ['LR', 'LLR'], ['LR', 'LLR'], ['LR', 'LLR']],
    [6, ['RR', 'LLR'], ['LL', 'RRL'], ['RR', 'LLR'], ['LL', 'RRL']],
    [7, ['RL', 'RLRL'], ['RL', 'RLRL'], ['RL', 'RLRL'], ['RL', 'RLRL']],
    [8, ['LR', 'LRLR'], ['LR', 'LRLR'], ['LR', 'LRLR'], ['LR', 'LRLR']],
    [9, ['RR', 'LRLR'], ['LL', 'RLRL'], ['RR', 'LRLR'], ['LL', 'RLRL']],
    [10, ['RL', 'RLR0'], ['RL', 'RLR0'], ['RL', 'RLR0'], ['RL', 'RLR0']],
    [11, ['LR', 'LRL0'], ['LR', 'LRL0'], ['LR', 'LRL0'], ['LR', 'LRL0']],
    [12, ['RR', 'LRL0'], ['LL', 'RLR0'], ['RR', 'LRL0'], ['LL', 'RLR0']],
    [13, ['RL', 'RRLL'], ['RL', 'RRLL'], ['RL', 'RRLL'], ['RL', 'RRLL']],
    [14, ['LR', 'LLRR'], ['LR', 'LLRR'], ['LR', 'LLRR'], ['LR', 'LLRR']],
    [15, ['RR', 'LLRR'], ['LL', 'RRLL'], ['RR', 'LLRR'], ['LL', 'RRLL']],
    [16, ['RL', 'RRL0'], ['RL', 'RRL0'], ['RL', 'RRL0'], ['RL', 'RRL0']],
    [17, ['LR', 'LLR0'], ['LR', 'LLR0'], ['LR', 'LLR0'], ['LR', 'LLR0']],
    [18, ['RR', 'LLR0'], ['LL', 'RRL0'], ['RR', 'LLR0'], ['LL', 'RRL0']],
    [19, ['RL', { roll: 'RL', tie: true }], ['RL', { roll: 'RL', tie: true }], ['RL', { roll: 'RL', tie: true }], ['RL', { roll: 'RL', tie: true }]],
    [20, ['LR', { roll: 'LR', tie: true }], ['LR', { roll: 'LR', tie: true }], ['LR', { roll: 'LR', tie: true }], ['LR', { roll: 'LR', tie: true }]],
    [21, ['RR', { roll: 'LR', tie: true }], ['LL', { roll: 'RL', tie: true }], ['RR', { roll: 'LR', tie: true }], ['LL', { roll: 'RL', tie: true }]],
    [22, ['RL', { roll: 'RL', tie: false }], ['RL', { roll: 'RL', tie: false }], ['RL', { roll: 'RL', tie: false }], ['RL', { roll: 'RL', tie: false }]],
    [23, ['LR', { roll: 'LR', tie: false }], ['LR', { roll: 'LR', tie: false }], ['LR', { roll: 'LR', tie: false }], ['LR', { roll: 'LR', tie: false }]],
    [24, ['RR', { roll: 'LR', tie: false }], ['LL', { roll: 'RL', tie: false }], ['RR', { roll: 'LR', tie: false }], ['LL', { roll: 'RL', tie: false }]],
  ];

const makeCombinations24Measures = (
  rows: Array<
    [number, Comb24BeatSpec, Comb24BeatSpec, Comb24BeatSpec, Comb24BeatSpec]
  >
): WilcoxonMeasure[] => {
  const toBeat = ([firstHalf, secondHalf]: Comb24BeatSpec): WilcoxonNote[] => {
    if (typeof secondHalf !== 'string') {
      return [
        ...firstHalf
          .split('')
          .map((ch) => ({ ...n(ch as 'R' | 'L', 1), beams: 2 as const })),
        {
          val: 1,
          hand: secondHalf.roll[0] as 'R' | 'L',
          dur: 2,
          diddle: 2,
          rollSlashes: 2,
          tieRight: secondHalf.tie,
          stickingText: secondHalf.roll,
          beams: 1,
        },
      ];
    }
    if (secondHalf.length === 3) {
      return [
        ...firstHalf
          .split('')
          .map((ch) => ({ ...n(ch as 'R' | 'L', 3), beams: 2 as const })),
        ...secondHalf
          .split('')
          .map((ch) => ({ ...n(ch as 'R' | 'L', 2), beams: 2 as const })),
      ];
    }
    return [
      ...firstHalf
        .split('')
        .map((ch) => ({ ...n(ch as 'R' | 'L', 2), beams: 2 as const })),
      ...secondHalf
        .split('')
        .map((ch) =>
          ch === '0'
            ? { ...rest(1), beams: 3 as const }
            : { ...n(ch as 'R' | 'L', 1), beams: 3 as const }
        ),
    ];
  };

  return rows.flatMap(([num, m1b1, m1b2, m2b1, m2b2]) => [
    {
      label: `${num}.`,
      repeatStart: true,
      beat1: toBeat(m1b1),
      beat2: toBeat(m1b2),
    },
    {
      repeatEnd: true,
      beat1: toBeat(m2b1),
      beat2: toBeat(m2b2),
    },
  ]);
};

const makeFlamTripletsDottedRows = (
  rows: Array<[number, Array<[string, string]>]>
): WilcoxonMeasure[] => {
  const toFlamNote = (
    ch: string,
    dur: 1 | 2 | 3 | 4,
    beams: 1 | 2 | 3,
    dotted = false
  ): WilcoxonNote => {
    if (ch === 'F') {
      return { val: 4, hand: 'R', dur, beams, dotted, stickingText: 'F' };
    }
    if (ch === 'f') {
      return { val: 4, hand: 'L', dur, beams, dotted, stickingText: 'Ⓕ' };
    }
    return { ...n(ch as 'R' | 'L', dur), beams, dotted };
  };

  const toBeat = (spec: string): WilcoxonNote[] => {
    const [kind, pattern] = spec.split(':');
    const chars = pattern.split('');
    if (kind === '3') {
      return chars.map((ch) => toFlamNote(ch, 1, 1));
    }
    if (kind === 'D') {
      return [
        toFlamNote(chars[0], 3, 1, true),
        toFlamNote(chars[1], 1, 2, false),
      ];
    }
    return chars.map((ch) => toFlamNote(ch, 1, 1));
  };

  return rows.flatMap(([num, measures]) =>
    measures.map(([b1, b2], mIdx) => ({
      ...(mIdx === 0 ? { label: `${num}.`, repeatStart: true } : {}),
      ...(mIdx === measures.length - 1 ? { repeatEnd: true } : {}),
      beat1: toBeat(b1),
      beat2: toBeat(b2),
    }))
  );
};

const makeFlamTripletsDottedMeasures = (): WilcoxonMeasure[] =>
  makeFlamTripletsDottedRows([
    [1, [['3:FLR', '3:fRL'], ['3:FLR', '3:fRL']]],
    [2, [['3:FRL', '3:FRL'], ['3:FRL', '3:FRL']]],
    [3, [['3:FLL', '3:FLL'], ['3:FLL', '3:FLL']]],
    [4, [['3:fLR', '3:fLR'], ['3:fLR', '3:fLR']]],
    [5, [['3:fRR', '3:fRR'], ['3:fRR', '3:fRR']]],
    [6, [['3:FRR', '3:fLL'], ['3:FRR', '3:fLL']]],
    [7, [['D:FR', 'D:fL'], ['D:FR', 'D:fL']]],
    [8, [['D:FL', 'D:FL'], ['D:FL', 'D:FL']]],
    [9, [['D:fR', 'D:fR'], ['D:fR', 'D:fR']]],
    [10, [['E:FR', 'E:fL'], ['E:FR', 'E:fL']]],
    [11, [['E:FL', 'E:FL'], ['E:FL', 'E:FL']]],
    [12, [['E:fR', 'E:fR'], ['E:fR', 'E:fR']]],
    [13, [['3:FLR', '3:fRL'], ['3:FLR', '3:fRL'], ['3:FRL', '3:FRL'], ['3:FRL', '3:FRL']]],
    [14, [['3:FLR', '3:fRL'], ['3:FLR', '3:fRL'], ['3:FLL', '3:FLL'], ['3:FLL', '3:FLL']]],
    [15, [['3:FLR', '3:fRL'], ['3:FLR', '3:fRL'], ['3:FRR', '3:fLL'], ['3:FRR', '3:fLL']]],
    [16, [['3:FLR', '3:fRL'], ['3:FLR', '3:fRL'], ['D:FR', 'D:fL'], ['D:FR', 'D:fL']]],
    [17, [['3:FLR', '3:fRL'], ['3:FLR', '3:fRL'], ['D:FL', 'D:FL'], ['D:FL', 'D:FL']]],
    [18, [['3:FLR', '3:fRL'], ['3:FLR', '3:fRL'], ['E:FR', 'E:fL'], ['E:FR', 'E:fL']]],
  ]);

const makeFlamTripletsDottedPart2Measures = (): WilcoxonMeasure[] =>
  makeFlamTripletsDottedRows([
    [19, [['3:FLR', '3:fRL'], ['3:FLR', '3:fRL'], ['E:FL', 'E:FL'], ['E:FL', 'E:FL']]],
    [20, [['3:FRL', '3:FRL'], ['3:FRL', '3:FRL'], ['3:FLL', '3:FLL'], ['3:FLL', '3:FLL']]],
    [21, [['3:FRL', '3:FRL'], ['3:FRL', '3:FRL'], ['3:FRR', '3:fLL'], ['3:FRR', '3:fLL']]],
    [22, [['3:FRL', '3:FRL'], ['3:FRL', '3:FRL'], ['D:FR', 'D:fL'], ['D:FR', 'D:fL']]],
    [23, [['3:FRL', '3:FRL'], ['3:FRL', '3:FRL'], ['D:FL', 'D:FL'], ['D:FL', 'D:FL']]],
    [24, [['3:FRL', '3:FRL'], ['3:FRL', '3:FRL'], ['E:FR', 'E:fL'], ['E:FR', 'E:fL']]],
    [25, [['3:FRL', '3:FRL'], ['3:FRL', '3:FRL'], ['E:FL', 'E:FL'], ['E:FL', 'E:FL']]],
    [26, [['3:FLL', '3:FLL'], ['3:FLL', '3:FLL'], ['3:FRR', '3:fLL'], ['3:FRR', '3:fLL']]],
    [27, [['3:FLL', '3:FLL'], ['3:FLL', '3:FLL'], ['D:FR', 'D:fL'], ['D:FR', 'D:fL']]],
    [28, [['3:FLL', '3:FLL'], ['3:FLL', '3:FLL'], ['D:FL', 'D:FL'], ['D:FL', 'D:FL']]],
    [29, [['3:FLL', '3:FLL'], ['3:FLL', '3:FLL'], ['E:FR', 'E:fL'], ['E:FR', 'E:fL']]],
    [30, [['3:FLL', '3:FLL'], ['3:FLL', '3:FLL'], ['E:FL', 'E:FL'], ['E:FL', 'E:FL']]],
  ]);

const makeFlamTripletsDottedPart3Measures = (): WilcoxonMeasure[] =>
  makeFlamTripletsDottedRows([
    [31, [['3:FRR', '3:fLL'], ['3:FRR', '3:fLL'], ['D:FR', 'D:fL'], ['D:FR', 'D:fL']]],
    [32, [['3:FRR', '3:fLL'], ['3:FRR', '3:fLL'], ['D:FL', 'D:FL'], ['D:FL', 'D:FL']]],
    [33, [['3:FRR', '3:fLL'], ['3:FRR', '3:fLL'], ['E:FR', 'E:fL'], ['E:FR', 'E:fL']]],
    [34, [['3:FRR', '3:fLL'], ['3:FRR', '3:fLL'], ['E:FL', 'E:FL'], ['E:FL', 'E:FL']]],
    [35, [['3:fRL', '3:FLR'], ['3:fRL', '3:FLR'], ['3:fLR', '3:fLR'], ['3:fLR', '3:fLR']]],
    [36, [['3:fRL', '3:FLR'], ['3:fRL', '3:FLR'], ['3:fRR', '3:fRR'], ['3:fRR', '3:fRR']]],
    [37, [['3:fRL', '3:FLR'], ['3:fRL', '3:FLR'], ['3:fLL', '3:FRR'], ['3:fLL', '3:FRR']]],
    [38, [['3:fRL', '3:FLR'], ['3:fRL', '3:FLR'], ['D:fL', 'D:FR'], ['D:fL', 'D:FR']]],
    [39, [['3:fRL', '3:FLR'], ['3:fRL', '3:FLR'], ['D:fR', 'D:fR'], ['D:fR', 'D:fR']]],
    [40, [['3:fRL', '3:FLR'], ['3:fRL', '3:FLR'], ['E:fL', 'E:FR'], ['E:fL', 'E:FR']]],
    [41, [['3:fRL', '3:FLR'], ['3:fRL', '3:FLR'], ['E:fR', 'E:fR'], ['E:fR', 'E:fR']]],
    [42, [['3:fLR', '3:fLR'], ['3:fLR', '3:fLR'], ['3:fRR', '3:fRR'], ['3:fRR', '3:fRR']]],
  ]);

const makeFlamTripletsDottedPart4Measures = (): WilcoxonMeasure[] =>
  makeFlamTripletsDottedRows([
    [43, [['3:fLR', '3:fLR'], ['3:fLR', '3:fLR'], ['3:fLL', '3:FRR'], ['3:fLL', '3:FRR']]],
    [44, [['3:fLR', '3:fLR'], ['3:fLR', '3:fLR'], ['D:fL', 'D:FR'], ['D:fL', 'D:FR']]],
    [45, [['3:fLR', '3:fLR'], ['3:fLR', '3:fLR'], ['D:fR', 'D:fR'], ['D:fR', 'D:fR']]],
    [46, [['3:fLR', '3:fLR'], ['3:fLR', '3:fLR'], ['E:fL', 'E:FR'], ['E:fL', 'E:FR']]],
    [47, [['3:fLR', '3:fLR'], ['3:fLR', '3:fLR'], ['E:fR', 'E:fR'], ['E:fR', 'E:fR']]],
    [48, [['3:fRR', '3:fRR'], ['3:fRR', '3:fRR'], ['3:fLL', '3:FRR'], ['3:fLL', '3:FRR']]],
    [49, [['3:fRR', '3:fRR'], ['3:fRR', '3:fRR'], ['D:fL', 'D:FR'], ['D:fL', 'D:FR']]],
    [50, [['3:fRR', '3:fRR'], ['3:fRR', '3:fRR'], ['D:fR', 'D:fR'], ['D:fR', 'D:fR']]],
    [51, [['3:fRR', '3:fRR'], ['3:fRR', '3:fRR'], ['E:fL', 'E:FR'], ['E:fL', 'E:FR']]],
    [52, [['3:fRR', '3:fRR'], ['3:fRR', '3:fRR'], ['E:fR', 'E:fR'], ['E:fR', 'E:fR']]],
    [53, [['3:fLL', '3:FRR'], ['3:fLL', '3:FRR'], ['D:fL', 'D:FR'], ['D:fL', 'D:FR']]],
    [54, [['3:fLL', '3:FRR'], ['3:fLL', '3:FRR'], ['D:fR', 'D:fR'], ['D:fR', 'D:fR']]],
  ]);

const SHORT_ROLL_PROGRESSIONS: Array<
  [number, string, ShortRoll68Beat2, string, ShortRoll68Beat2]
> = [
    [1, 'RLRL', 'RLR', 'LRLR', 'LRL'],
    [2, 'RRLL', 'RLR', 'LLRR', 'LRL'],
    [3, 'RLRR', 'LRL', 'RLRR', 'LRL'],
    [4, 'LRLL', 'RLR', 'LRLL', 'RLR'],
    [5, 'RLRL', 'RRL', 'RLRL', 'RRL'],
    [6, 'LRLR', 'LLR', 'LRLR', 'LLR'],
    [7, 'RRLL', 'RRL', 'RRLL', 'RRL'],
    [8, 'LLRR', 'LLR', 'LLRR', 'LLR'],
    [9, 'RLRL', 'RRLLRR', 'LRLR', 'LLRRLL'],
    [10, 'RRLL', 'RRLLRR', 'LLRR', 'LLRRLL'],
    [11, 'RLRR', 'LLRRLL', 'RLRR', 'LLRRLL'],
    [12, 'LRLL', 'RRLLRR', 'LRLL', 'RRLLRR'],
    [13, 'RLRL', 'RRLLR0', 'LRLR', 'LLRRL0'],
    [14, 'RRLL', 'RRLLR0', 'LLRR', 'LLRRL0'],
    [15, 'RLRR', 'LLRRL0', 'RLRR', 'LLRRL0'],
    [16, 'LRLL', 'RRLLR0', 'LRLL', 'RRLLR0'],
    [17, 'RLRL', { roll: 'RLR', tie: true }, 'LRLR', { roll: 'LRL', tie: true }],
    [18, 'RRLL', { roll: 'RLR', tie: true }, 'LLRR', { roll: 'LRL', tie: true }],
    [19, 'RLRR', { roll: 'LRL', tie: true }, 'RLRR', { roll: 'LRL', tie: true }],
    [20, 'LRLL', { roll: 'RLR', tie: true }, 'LRLL', { roll: 'RLR', tie: true }],
    [21, 'RLRL', { roll: 'RLR', tie: false }, 'LRLR', { roll: 'LRL', tie: false }],
    [22, 'RRLL', { roll: 'RLR', tie: false }, 'LLRR', { roll: 'LRL', tie: false }],
    [23, 'RLRR', { roll: 'LRL', tie: false }, 'RLRR', { roll: 'LRL', tie: false }],
    [24, 'LRLL', { roll: 'RLR', tie: false }, 'LRLL', { roll: 'RLR', tie: false }],
  ];

const SHORT_ROLL_PROGRESSIONS_PART_2: Array<
  [number, string, ShortRoll68Beat2, string, ShortRoll68Beat2]
> = [
  [1, 'RLRL', 'RLRLR', 'LRLR', 'LRLRL'],
  [2, 'RRLL', 'RLRLR', 'LLRR', 'LRLRL'],
  [3, 'RLRR', 'LRLRL', 'RLRR', 'LRLRL'],
  [4, 'LRLL', 'RLRLR', 'LRLL', 'RLRLR'],
  [5, 'RLRL', 'RRLRL', 'RLRL', 'RRLRL'],
  [6, 'LRLR', 'LLRLR', 'LRLR', 'LLRLR'],
  [7, 'RLRR', 'LLRLR', 'LRLL', 'RRLRL'],
  [8, 'RLRR', 'LLRRL', 'LRLL', 'RRLLR'],
  [9, 'RLRL', 'RRLLRRLLRR', 'LRLR', 'LLRRLLRRLL'],
  [10, 'RRLL', 'RRLLRRLLRR', 'LLRR', 'LLRRLLRRLL'],
  [11, 'RLRR', 'LLRRLLRRLL', 'RLRR', 'LLRRLLRRLL'],
  [12, 'LRLL', 'RRLLRRLLRR', 'LRLL', 'RRLLRRLLRR'],
  [13, 'RLRL', { roll: 'RLRLR', tie: true }, 'LRLR', { roll: 'LRLRL', tie: true }],
  [14, 'RRLL', { roll: 'RLRLR', tie: true }, 'LLRR', { roll: 'LRLRL', tie: true }],
  [15, 'RLRR', { roll: 'LRLRL', tie: true }, 'RLRR', { roll: 'LRLRL', tie: true }],
  [16, 'LRLL', { roll: 'RLRLR', tie: true }, 'LRLL', { roll: 'RLRLR', tie: true }],
  [17, 'RLRL', { roll: 'RLRLR', tie: false }, 'LRLR', { roll: 'LRLRL', tie: false }],
  [18, 'RRLL', { roll: 'RLRLR', tie: false }, 'LLRR', { roll: 'LRLRL', tie: false }],
  [19, 'RLRR', { roll: 'LRLRL', tie: false }, 'RLRR', { roll: 'LRLRL', tie: false }],
  [20, 'LRLL', { roll: 'RLRLR', tie: false }, 'LRLL', { roll: 'RLRLR', tie: false }],
];

const SHORT_ROLL_PROGRESSIONS_PART_3: Array<
  [number, string, ShortRoll68Beat2, string, ShortRoll68Beat2]
> = [
  [1, 'RLRL', 'RLRLRL', 'RLRL', 'RLRLRL'],
  [2, 'LRLR', 'LRLRLR', 'LRLR', 'LRLRLR'],
  [3, 'RRLL', 'RLRLRL', 'RRLL', 'RLRLRL'],
  [4, 'RLRR', 'LRLRLR', 'LRLL', 'RLRLRL'],
  [5, 'RLRL', 'RRLLRR', 'LRLR', 'LLRRLL'],
  [6, 'RRLL', 'RRLLRR', 'LLRR', 'LLRRLL'],
  [7, 'RLRR', 'LLRRLL', 'RLRR', 'LLRRLL'],
  [8, 'LRLL', 'RRLLRR', 'LRLL', 'RRLLRR'],
  [9, 'RLRL', 'RRLLRRLLRRLL', 'RLRL', 'RRLLRRLLRRLL'],
  [10, 'LRLR', 'LLRRLLRRLLRR', 'LRLR', 'LLRRLLRRLLRR'],
  [11, 'RRLL', 'RRLLRRLLRRLL', 'RRLL', 'RRLLRRLLRRLL'],
  [12, 'RLRR', 'LLRRLLRRLLRR', 'LRLL', 'RRLLRRLLRRLL'],
  [13, 'RLRL', { roll: 'RLRLRL', tie: true }, 'RLRL', { roll: 'RLRLRL', tie: true }],
  [14, 'LRLR', { roll: 'LRLRLR', tie: true }, 'LRLR', { roll: 'LRLRLR', tie: true }],
  [15, 'RRLL', { roll: 'RLRLRL', tie: true }, 'RRLL', { roll: 'RLRLRL', tie: true }],
  [16, 'RLRR', { roll: 'LRLRLR', tie: true }, 'LRLL', { roll: 'RLRLRL', tie: true }],
  [17, 'RLRL', { roll: 'RLRLRL', tie: false }, 'RLRL', { roll: 'RLRLRL', tie: false }],
  [18, 'LRLR', { roll: 'LRLRLR', tie: false }, 'LRLR', { roll: 'LRLRLR', tie: false }],
  [19, 'RRLL', { roll: 'RLRLRL', tie: false }, 'RRLL', { roll: 'RLRLRL', tie: false }],
  [20, 'RLRR', { roll: 'LRLRLR', tie: false }, 'LRLL', { roll: 'RLRLRL', tie: false }],
];

const SHORT_ROLL_PROGRESSIONS_PART_4: Array<
  [number, string, ShortRoll68Beat2, string, ShortRoll68Beat2]
> = [
  [1, 'RLRL', 'RLRLRLR', 'LRLR', 'LRLRLRL'],
  [2, 'RRLL', 'RLRLRLR', 'LLRR', 'LRLRLRL'],
  [3, 'RLRR', 'LRLRLRL', 'RLRR', 'LRLRLRL'],
  [4, 'LRLL', 'RLRLRLR', 'LRLL', 'RLRLRLR'],
  [5, 'RLLR', 'LRLRLRL', 'RLLR', 'LRLRLRL'],
  [6, 'LRRL', 'RLRLRLR', 'LRRL', 'RLRLRLR'],
  [7, 'RLLL', 'RLRLRLR', 'LRRR', 'LRLRLRL'],
  [8, 'RRRL', 'RLRLRLR', 'LLLR', 'LRLRLRL'],
  [9, 'RLRL', 'RRLLRRLLRRLLRR', 'LRLR', 'LLRRLLRRLLRRLL'],
  [10, 'RRLL', 'RRLLRRLLRRLLRR', 'LLRR', 'LLRRLLRRLLRRLL'],
  [11, 'RLRR', 'LLRRLLRRLLRRLL', 'RLRR', 'LLRRLLRRLLRRLL'],
  [12, 'LRLL', 'RRLLRRLLRRLLRR', 'LRLL', 'RRLLRRLLRRLLRR'],
  [13, 'RLRL', { roll: 'RLRLRLR', tie: true }, 'LRLR', { roll: 'LRLRLRL', tie: true }],
  [14, 'RRLL', { roll: 'RLRLRLR', tie: true }, 'LLRR', { roll: 'LRLRLRL', tie: true }],
  [15, 'RLRR', { roll: 'LRLRLRL', tie: true }, 'RLRR', { roll: 'LRLRLRL', tie: true }],
  [16, 'LRLL', { roll: 'RLRLRLR', tie: true }, 'LRLL', { roll: 'RLRLRLR', tie: true }],
  [17, 'RLRL', { roll: 'RLRLRLR', tie: false }, 'LRLR', { roll: 'LRLRLRL', tie: false }],
  [18, 'RRLL', { roll: 'RLRLRLR', tie: false }, 'LLRR', { roll: 'LRLRLRL', tie: false }],
  [19, 'RLRR', { roll: 'LRLRLRL', tie: false }, 'RLRR', { roll: 'LRLRLRL', tie: false }],
  [20, 'LRLL', { roll: 'RLRLRLR', tie: false }, 'LRLL', { roll: 'RLRLRLR', tie: false }],
];

const SHORT_ROLL_PROGRESSIONS_PART_5: Array<
  [number, string, ShortRoll68Beat2, string, ShortRoll68Beat2]
> = [
  [1, 'RRLLRRLL', 'RLRLR', 'LLRRLLRR', 'LRLRL'],
  [2, 'RRLLRRLL', 'RRLLR', 'LLRRLLRR', 'LLRRL'],
  [3, 'RRLLRRLL', 'RLRRL', 'RRLLRRLL', 'RLRRL'],
  [4, 'LLRRLLRR', 'LRLLR', 'LLRRLLRR', 'LRLLR'],
  [5, 'RRLLRRL0', 'RLRLR', 'LLRRLLR0', 'LRLRL'],
  [6, 'RRLLRRL0', 'RRLLR', 'LLRRLLR0', 'LLRRL'],
  [7, 'RRLLRRL0', 'RLRRL', 'RRLLRRL0', 'RLRRL'],
  [8, 'LLRRLLR0', 'LRLLR', 'LLRRLLR0', 'LRLLR'],
  [9, 'RLRLR', { roll: 'LRLR', tie: true }, 'LRLRL', { roll: 'RLRL', tie: true }],
  [10, 'RRLLR', { roll: 'LRLR', tie: true }, 'LLRRL', { roll: 'RLRL', tie: true }],
  [11, 'RLRRL', { roll: 'RLRL', tie: true }, 'RLRRL', { roll: 'RLRL', tie: true }],
  [12, 'LRLLR', { roll: 'LRLR', tie: true }, 'LRLLR', { roll: 'LRLR', tie: true }],
  [13, 'RLRLR', { roll: 'LRLR', tie: false }, 'LRLRL', { roll: 'RLRL', tie: false }],
  [14, 'RRLLR', { roll: 'LRLR', tie: false }, 'LLRRL', { roll: 'RLRL', tie: false }],
  [15, 'RLRRL', { roll: 'RLRL', tie: false }, 'RLRRL', { roll: 'RLRL', tie: false }],
  [16, 'LRLLR', { roll: 'LRLR', tie: false }, 'LRLLR', { roll: 'LRLR', tie: false }],
  [17, 'RRLLRRLL', 'RLRLRL', 'RRLLRRLL', 'RLRLRL'],
  [18, 'LLRRLLRR', 'LRLRLR', 'LLRRLLRR', 'LRLRLR'],
  [19, 'RRLLRRLL', 'RRLLRR', 'LLRRLLRR', 'LLRRLL'],
  [20, 'RRLLRRLL', 'RRRLLL', 'RRLLRRLL', 'RRRLLL'],
  [21, 'RRLLRRL0', 'RLRLRL', 'RRLLRRL0', 'RLRLRL'],
  [22, 'LLRRLLR0', 'LRLRLR', 'LLRRLLR0', 'LRLRLR'],
  [23, 'RRLLRRL0', 'RRLLRR', 'LLRRLLR0', 'LLRRLL'],
  [24, 'RRLLRRL0', 'RRRLLL', 'RRLLRRL0', 'RRRLLL'],
];

const SHORT_ROLL_PROGRESSIONS_PART_6: Array<
  [number, string, ShortRoll68Beat2, string, ShortRoll68Beat2]
> = [
  [1, 'RLRLRL', { roll: 'RLRL', tie: true }, 'RLRLRL', { roll: 'RLRL', tie: true }],
  [2, 'LRLRLR', { roll: 'LRLR', tie: true }, 'LRLRLR', { roll: 'LRLR', tie: true }],
  [3, 'RRLLRR', { roll: 'LRLR', tie: true }, 'LLRRLL', { roll: 'RLRL', tie: true }],
  [4, 'RLRRLL', { roll: 'RLRL', tie: true }, 'RLRRLL', { roll: 'RLRL', tie: true }],
  [5, 'LRLLRR', { roll: 'LRLR', tie: true }, 'LRLLRR', { roll: 'LRLR', tie: true }],
  [6, 'RLLRRL', { roll: 'RLRL', tie: true }, 'RLLRRL', { roll: 'RLRL', tie: true }],
  [7, 'RLRLRL', { roll: 'RLRL', tie: false }, 'RLRLRL', { roll: 'RLRL', tie: false }],
  [8, 'LRLRLR', { roll: 'LRLR', tie: false }, 'LRLRLR', { roll: 'LRLR', tie: false }],
  [9, 'RRLLRR', { roll: 'LRLR', tie: false }, 'LLRRLL', { roll: 'RLRL', tie: false }],
  [10, 'RLRRLL', { roll: 'RLRL', tie: false }, 'RLRRLL', { roll: 'RLRL', tie: false }],
  [11, 'LRLLRR', { roll: 'LRLR', tie: false }, 'LRLLRR', { roll: 'LRLR', tie: false }],
  [12, 'RLLRRL', { roll: 'RLRL', tie: false }, 'RLLRRL', { roll: 'RLRL', tie: false }],
  [13, 'RRLLRRLL', 'RLRLRLR', 'LLRRLLRR', 'LRLRLRL'],
  [14, 'RRLLRRLL', 'RRLLRRL', 'RRLLRRLL', 'RRLLRRL'],
  [15, 'LLRRLLRR', 'LLRRLLR', 'LLRRLLRR', 'LLRRLLR'],
  [16, 'RRLLRRL0', 'RLRLRLR', 'LLRRLLR0', 'LRLRLRL'],
  [17, 'RRLLRRL0', 'RRLLRRL', 'RRLLRRL0', 'RRLLRRL'],
  [18, 'LLRRLLR0', 'LLRRLLR', 'LLRRLLR0', 'LLRRLLR'],
  [19, 'RLRLRLR', { roll: 'LRLR', tie: true }, 'LRLRLRL', { roll: 'RLRL', tie: true }],
  [20, 'RRLLRRL', { roll: 'RLRL', tie: true }, 'RRLLRRL', { roll: 'RLRL', tie: true }],
  [21, 'LLRRLLR', { roll: 'LRLR', tie: true }, 'LLRRLLR', { roll: 'LRLR', tie: true }],
  [22, 'RLRLRLR', { roll: 'LRLR', tie: false }, 'LRLRLRL', { roll: 'RLRL', tie: false }],
  [23, 'RRLLRRL', { roll: 'RLRL', tie: false }, 'RRLLRRL', { roll: 'RLRL', tie: false }],
  [24, 'LLRRLLR', { roll: 'LRLR', tie: false }, 'LLRRLLR', { roll: 'LRLR', tie: false }],
];

const makeShortRollProgressionsMeasures = (
  rows: Array<[number, string, ShortRoll68Beat2, string, ShortRoll68Beat2]>,
  sixNoteBeams: 1 | 2 = 2
): WilcoxonMeasure[] => {
  const toBeat1 = (pattern: string): WilcoxonNote[] => {
    const beams =
      pattern.length === 7 || pattern.length === 8 ? (2 as const) : (1 as const);
    return pattern.split('').map((ch) =>
      ch === '0'
        ? { ...rest(1), beams }
        : { ...n(ch as 'R' | 'L', 1), beams }
    );
  };
  const toBeat2 = (spec: ShortRoll68Beat2): WilcoxonNote[] => {
    if (typeof spec !== 'string') {
      return [
        {
          val: 1,
          hand: spec.roll[0] as 'R' | 'L',
          dur: 4,
          diddle: 2,
          hollow: true,
          rollSlashes: 3,
          tieRight: spec.tie,
          stickingText: spec.roll,
          beams: 1,
        },
      ];
    }
    const beams =
      spec.length === 3
        ? (0 as const)
        : spec.length === 5
          ? (1 as const)
          : spec.length === 6
            ? sixNoteBeams
            : spec.length === 14
              ? (3 as const)
              : (2 as const);
    return spec.split('').map((ch) =>
      ch === '0'
        ? { ...rest(1), beams }
        : { ...n(ch as 'R' | 'L', 1), beams }
    );
  };

  return rows.flatMap(([num, m1b1, m1b2, m2b1, m2b2]) => [
    {
      label: `${num}.`,
      repeatStart: true,
      beat1: toBeat1(m1b1),
      beat2: toBeat2(m1b2),
    },
    {
      repeatEnd: true,
      beat1: toBeat1(m2b1),
      beat2: toBeat2(m2b2),
    },
  ]);
};

const makeShortRollProgressionsTripletsRows = (
  rows: Array<[number, Array<[string, ShortRoll68Beat2]>]>,
  m1Beat2Beams: 1 | 2 = 1
): WilcoxonMeasure[] => {
  const toBeat1 = (pattern: string): WilcoxonNote[] =>
    pattern.split('').map((ch) => ({ ...n(ch as 'R' | 'L', 1), beams: 1 as const }));

  const toBeat2 = (
    spec: ShortRoll68Beat2,
    isDoubleTriplet = false
  ): WilcoxonNote[] => {
    if (typeof spec !== 'string') {
      return [
        {
          val: 1,
          hand: spec.roll[0] as 'R' | 'L',
          dur: 4,
          diddle: 2,
          hollow: true,
          rollSlashes: 3,
          tieRight: spec.tie,
          stickingText: spec.roll,
          beams: 1,
        },
      ];
    }
    if (isDoubleTriplet) {
      return spec
        .split('')
        .map((ch) => ({ ...n(ch as 'R' | 'L', 1), beams: 1 as const, tuplet33: true }));
    }
    const beams =
      spec.length === 3
        ? (0 as const)
        : spec.length === 14
          ? (3 as const)
          : m1Beat2Beams;
    return spec.split('').map((ch) =>
      ch === '0'
        ? { ...rest(1), beams }
        : { ...n(ch as 'R' | 'L', 1), beams }
    );
  };

  return rows.flatMap(([num, measures]) =>
    measures.map(([b1, b2], mIdx) => ({
      ...(mIdx === 0 ? { label: `${num}.`, repeatStart: true } : {}),
      ...(mIdx === measures.length - 1 ? { repeatEnd: true } : {}),
      beat1: toBeat1(b1),
      beat2: toBeat2(b2, mIdx === 1 || mIdx === 3),
    }))
  );
};

const makeShortRollProgressionsTripletsMeasures = (): WilcoxonMeasure[] =>
  makeShortRollProgressionsTripletsRows([
    [1, [['RLRL', 'RLR'], ['LRLR', 'LRLRLR'], ['LRLR', 'LRL'], ['RLRL', 'RLRLRL']]],
    [2, [['RLRR', 'LRL'], ['RLRR', 'LLRLLR'], ['LRLL', 'RLR'], ['LRLL', 'RRLRRL']]],
    [3, [['RLRL', 'RRLLRR'], ['LRLR', 'LRLRLR'], ['LRLR', 'LLRRLL'], ['RLRL', 'RLRLRL']]],
    [4, [['RLRR', 'LLRRLL'], ['RLRR', 'LLRLLR'], ['LRLL', 'RRLLRR'], ['LRLL', 'RRLRRL']]],
    [5, [['RLRL', 'RRLLR0'], ['LRLR', 'LRLRLR'], ['LRLR', 'LLRRL0'], ['RLRL', 'RLRLRL']]],
    [6, [['RLRR', 'LLRRL0'], ['RLRR', 'LLRLLR'], ['LRLL', 'RRLLR0'], ['LRLL', 'RRLRRL']]],
    [7, [['RLRL', { roll: 'RLR', tie: true }], ['LRLR', 'LRLRLR'], ['LRLR', { roll: 'LRL', tie: true }], ['RLRL', 'RLRLRL']]],
    [8, [['RLRR', { roll: 'LRL', tie: true }], ['RLRR', 'LLRLLR'], ['LRLL', { roll: 'RLR', tie: true }], ['LRLL', 'RRLRRL']]],
    [9, [['RLRL', { roll: 'RLR', tie: false }], ['LRLR', 'LRLRLR'], ['LRLR', { roll: 'LRL', tie: false }], ['RLRL', 'RLRLRL']]],
    [10, [['RLRR', { roll: 'LRL', tie: false }], ['RLRR', 'LLRLLR'], ['LRLL', { roll: 'RLR', tie: false }], ['LRLL', 'RRLRRL']]],
    [11, [['RLRL', 'RLRLR'], ['LRLR', 'LRLRLR'], ['LRLR', 'LRLRL'], ['RLRL', 'RLRLRL']]],
    [12, [['RLRR', 'LRLRL'], ['RLRR', 'LLRLLR'], ['LRLL', 'RLRLR'], ['LRLL', 'RRLRRL']]],
  ]);

const makeShortRollProgressionsTripletsPart2Measures = (): WilcoxonMeasure[] =>
  makeShortRollProgressionsTripletsRows(
    [
      [13, [['RLRL', 'RRLLRRLLRR'], ['LRLR', 'LRLRLR'], ['LRLR', 'LLRRLLRRLL'], ['RLRL', 'RLRLRL']]],
      [14, [['RLRR', 'LLRRLLRRLL'], ['RLRR', 'LLRLLR'], ['LRLL', 'RRLLRRLLRR'], ['LRLL', 'RRLRRL']]],
      [15, [['RLRL', 'RRLLRRLLR0'], ['LRLR', 'LRLRLR'], ['LRLR', 'LLRRLLRRL0'], ['RLRL', 'RLRLRL']]],
      [16, [['RLRR', 'LLRRLLRRL0'], ['RLRR', 'LLRLLR'], ['LRLL', 'RRLLRRLLR0'], ['LRLL', 'RRLRRL']]],
      [17, [['RLRL', { roll: 'RLRLR', tie: true }], ['LRLR', 'LRLRLR'], ['LRLR', { roll: 'LRLRL', tie: true }], ['RLRL', 'RLRLRL']]],
      [18, [['RLRR', { roll: 'LRLRL', tie: true }], ['RLRR', 'LLRLLR'], ['LRLL', { roll: 'RLRLR', tie: true }], ['LRLL', 'RRLRRL']]],
      [19, [['RLRL', { roll: 'RLRLR', tie: false }], ['LRLR', 'LRLRLR'], ['LRLR', { roll: 'LRLRL', tie: false }], ['RLRL', 'RLRLRL']]],
      [20, [['RLRR', { roll: 'LRLRL', tie: false }], ['RLRR', 'LLRLLR'], ['LRLL', { roll: 'RLRLR', tie: false }], ['LRLL', 'RRLRRL']]],
      [21, [['RLRL', 'RRLLRRLLRRLL'], ['RLRL', 'RLRLRL'], ['RLRL', 'RRLLRRLLRRLL'], ['RLRL', 'RLRLRL']]],
      [22, [['LRLR', 'LLRRLLRRLLRR'], ['LRLR', 'LRLRLR'], ['LRLR', 'LLRRLLRRLLRR'], ['LRLR', 'LRLRLR']]],
      [23, [['RLRL', 'RRLLRRLLRRL0'], ['RLRL', 'RLRLRL'], ['RLRL', 'RRLLRRLLRRL0'], ['RLRL', 'RLRLRL']]],
      [24, [['LRLR', 'LLRRLLRRLLR0'], ['LRLR', 'LRLRLR'], ['LRLR', 'LLRRLLRRLLR0'], ['LRLR', 'LRLRLR']]],
    ],
    2
  );

const makeShortRollProgressionsTripletsPart3Measures = (): WilcoxonMeasure[] =>
  makeShortRollProgressionsTripletsRows(
    [
      [25, [['RLRL', { roll: 'RLRLRL', tie: true }], ['RLRL', 'RLRLRL'], ['RLRL', { roll: 'RLRLRL', tie: true }], ['RLRL', 'RLRLRL']]],
      [26, [['LRLR', { roll: 'LRLRLR', tie: true }], ['LRLR', 'LRLRLR'], ['LRLR', { roll: 'LRLRLR', tie: true }], ['LRLR', 'LRLRLR']]],
      [27, [['RLRL', { roll: 'RLRLRL', tie: false }], ['RLRL', 'RLRLRL'], ['RLRL', { roll: 'RLRLRL', tie: false }], ['RLRL', 'RLRLRL']]],
      [28, [['LRLR', { roll: 'LRLRLR', tie: false }], ['LRLR', 'LRLRLR'], ['LRLR', { roll: 'LRLRLR', tie: false }], ['LRLR', 'LRLRLR']]],
      [29, [['RLRL', 'RLRLRLR'], ['LRLR', 'LRLRLR'], ['LRLR', 'RLRLRLR'], ['RLRL', 'RLRLRL']]],
      [30, [['RLRL', 'RLRLRL0'], ['LRLR', 'LRLRLR'], ['LRLR', 'RLRLRL0'], ['RLRL', 'RLRLRL']]],
      [31, [['RLRL', 'RRLLRRLLRRLLRR'], ['LRLR', 'LRLRLR'], ['LRLR', 'LLRRLLRRLLRRLL'], ['RLRL', 'RLRLRL']]],
      [32, [['RLRL', 'RRLLRRLLRRLLR0'], ['LRLR', 'LRLRLR'], ['LRLR', 'LLRRLLRRLLRRL0'], ['RLRL', 'RLRLRL']]],
      [33, [['RLRL', { roll: 'RLRLRLR', tie: true }], ['LRLR', 'LRLRLR'], ['LRLR', { roll: 'LRLRLRL', tie: true }], ['RLRL', 'RLRLRL']]],
      [34, [['RLRR', { roll: 'LRLRLRL', tie: true }], ['RLRR', 'LLRLLR'], ['LRLL', { roll: 'RLRLRLR', tie: true }], ['LRLL', 'RRLRRL']]],
      [35, [['RLRL', { roll: 'RLRLRLR', tie: false }], ['LRLR', 'LRLRLR'], ['LRLR', { roll: 'LRLRLRL', tie: false }], ['RLRL', 'RLRLRL']]],
      [36, [['RLRR', { roll: 'LRLRLRL', tie: false }], ['RLRR', 'LLRLLR'], ['LRLL', { roll: 'RLRLRLR', tie: false }], ['LRLL', 'RRLRRL']]],
    ],
    2
  );

export const WILCOXON_SOLOS: WilcoxonSolo[] = [
  {
    number: 1,
    id: 'stick-control-p05-single-beat',
    name: 'Single Beat Combinations - Parte 1',
    timeSignature: '2/4',
    defaultBpm: 80,
    measures: makePageMeasures(PAGE_5_PATTERNS),
  },
  {
    number: 2,
    id: 'stick-control-p06-single-beat-2',
    name: 'Single Beat Combinations - Parte 2',
    timeSignature: '2/4',
    defaultBpm: 80,
    measures: makePageMeasures(PAGE_6_PATTERNS),
  },
  {
    number: 3,
    id: 'stick-control-p07-single-beat-3',
    name: 'Single Beat Combinations - Parte 3',
    timeSignature: '2/4',
    defaultBpm: 80,
    measures: makePageMeasures(PAGE_7_PATTERNS),
  },
  {
    number: 4,
    id: 'stick-control-triplets-1',
    name: 'Triplets - Parte 1',
    timeSignature: '2/4',
    defaultBpm: 75,
    measures: makeTriplet24Measures(TRIPLETS_PART_1),
  },
  {
    number: 5,
    id: 'stick-control-triplets-2',
    name: 'Triplets - Parte 2',
    timeSignature: '2/4',
    defaultBpm: 75,
    measures: makeTripletPart2Measures(TRIPLETS_PART_2),
  },
  {
    number: 6,
    id: 'stick-control-p10-short-rolls',
    name: 'Short Roll Combinations - Parte 1',
    timeSignature: '2/4',
    defaultBpm: 70,
    measures: makeTriplet24Measures(SHORT_ROLL_COMBINATIONS),
  },
  {
    number: 7,
    id: 'stick-control-p11-short-rolls-2',
    name: 'Short Roll Combinations - Parte 2',
    timeSignature: '2/4',
    defaultBpm: 70,
    measures: makeTriplet24Measures(SHORT_ROLL_COMBINATIONS_2),
  },
  {
    number: 8,
    id: 'stick-control-p12-short-rolls-3',
    name: 'Short Roll Combinations - Parte 3',
    timeSignature: '2/4',
    defaultBpm: 70,
    measures: makeClosedRoll24Measures(SHORT_ROLL_COMBINATIONS_3),
  },
  {
    number: 9,
    id: 'stick-control-p13-review-short-rolls',
    name: 'Review of Short Roll Combinations',
    timeSignature: '2/4',
    defaultBpm: 70,
    measures: makeReviewShortRollMeasures(),
  },
  {
    number: 10,
    id: 'stick-control-p14-short-rolls-triplets',
    name: 'Short Rolls and Triplets - Parte 1',
    timeSignature: '2/4',
    defaultBpm: 70,
    measures: makeShortRollsAndTripletsMeasures(),
  },
  {
    number: 11,
    id: 'stick-control-p15-short-rolls-triplets-2',
    name: 'Short Rolls and Triplets - Parte 2',
    timeSignature: '2/4',
    defaultBpm: 70,
    measures: makeShortRollsAndTripletsPart2Measures(),
  },
  {
    number: 12,
    id: 'stick-control-p16-flam-beats',
    name: 'Flam Beats - Parte 1',
    timeSignature: '2/4',
    defaultBpm: 75,
    keep16thBeams: true,
    measures: makeFlamBeatsMeasures(FLAM_BEATS_PART_1),
  },
  {
    number: 13,
    id: 'stick-control-p17-flam-beats-2',
    name: 'Flam Beats - Parte 2',
    timeSignature: '2/4',
    defaultBpm: 75,
    keep16thBeams: true,
    measures: makeFlamBeatsMeasures(FLAM_BEATS_PART_2),
  },
  {
    number: 14,
    id: 'stick-control-p18-flam-beats-3',
    name: 'Flam Beats - Parte 3',
    timeSignature: '2/4',
    defaultBpm: 75,
    keep16thBeams: true,
    measures: makeFlamBeatsMeasures(FLAM_BEATS_PART_3),
  },
  {
    number: 15,
    id: 'stick-control-p19-flam-beats-4',
    name: 'Flam Beats - Parte 4',
    timeSignature: '2/4',
    defaultBpm: 75,
    keep16thBeams: true,
    measures: makeFlamBeatsMeasures(FLAM_BEATS_PART_4),
  },
  {
    number: 16,
    id: 'stick-control-p20-flam-beats-5',
    name: 'Flam Beats - Parte 5',
    timeSignature: '2/4',
    defaultBpm: 75,
    keep16thBeams: true,
    measures: makeFlamBeatsMeasures(FLAM_BEATS_PART_5),
  },
  {
    number: 17,
    id: 'stick-control-p21-flam-beats-6',
    name: 'Flam Beats - Parte 6',
    timeSignature: '2/4',
    defaultBpm: 75,
    keep16thBeams: true,
    measures: makeFlamBeatsMeasures(FLAM_BEATS_PART_6),
  },
  {
    number: 18,
    id: 'stick-control-p22-flam-beats-7',
    name: 'Flam Beats - Parte 7',
    timeSignature: '2/4',
    defaultBpm: 75,
    keep16thBeams: true,
    measures: makeFlamBeatsMeasures(FLAM_BEATS_PART_7),
  },
  {
    number: 19,
    id: 'stick-control-p23-flam-beats-8',
    name: 'Flam Beats - Parte 8',
    timeSignature: '2/4',
    defaultBpm: 75,
    keep16thBeams: true,
    measures: makeFlamBeatsMeasures(FLAM_BEATS_PART_8),
  },
  {
    number: 20,
    id: 'stick-control-p24-short-rolls-6-8',
    name: 'Short Rolls in 6/8 - Parte 1',
    timeSignature: '6/8',
    defaultBpm: 70,
    keep16thBeams: true,
    measures: makeShortRolls68Measures(SHORT_ROLLS_6_8),
  },
  {
    number: 21,
    id: 'stick-control-p25-short-rolls-6-8-2',
    name: 'Short Rolls in 6/8 - Parte 2',
    timeSignature: '6/8',
    defaultBpm: 70,
    keep16thBeams: true,
    measures: makeShortRolls68Part2Measures(SHORT_ROLLS_6_8_PART_2),
  },
  {
    number: 22,
    id: 'stick-control-p26-short-rolls-6-8-3',
    name: 'Short Rolls in 6/8 - Parte 3',
    timeSignature: '6/8',
    defaultBpm: 70,
    keep16thBeams: true,
    measures: makeShortRolls68Part2Measures(SHORT_ROLLS_6_8_PART_3),
  },
  {
    number: 23,
    id: 'stick-control-p27-short-rolls-6-8-4',
    name: 'Short Rolls in 6/8 - Parte 4',
    timeSignature: '6/8',
    defaultBpm: 70,
    keep16thBeams: true,
    measures: makeShortRolls68Part2Measures(SHORT_ROLLS_6_8_PART_4),
  },
  {
    number: 24,
    id: 'stick-control-p28-review-short-rolls-6-8',
    name: 'Review of Short Rolls in 6/8 - Parte 1',
    timeSignature: '6/8',
    defaultBpm: 70,
    keep16thBeams: true,
    measures: makeReviewShortRolls68Measures(),
  },
  {
    number: 25,
    id: 'stick-control-p29-review-short-rolls-6-8-2',
    name: 'Review of Short Rolls in 6/8 - Parte 2',
    timeSignature: '6/8',
    defaultBpm: 70,
    keep16thBeams: true,
    measures: makeReviewShortRolls68Part2Measures(),
  },
  {
    number: 26,
    id: 'stick-control-p30-combinations-3-8',
    name: 'Combinations in 3/8 - Parte 1',
    timeSignature: '3/8',
    defaultBpm: 110,
    keep16thBeams: true,
    measures: makeCombinations38Measures(COMBINATIONS_3_8),
  },
  {
    number: 27,
    id: 'stick-control-p31-combinations-3-8-2',
    name: 'Combinations in 3/8 - Parte 2',
    timeSignature: '3/8',
    defaultBpm: 110,
    keep16thBeams: true,
    measures: makeCombinations38Measures(COMBINATIONS_3_8_PART_2),
  },
  {
    number: 28,
    id: 'stick-control-p32-combinations-3-8-3',
    name: 'Combinations in 3/8 - Parte 3',
    timeSignature: '3/8',
    defaultBpm: 110,
    keep16thBeams: true,
    measures: makeCombinations38Measures(COMBINATIONS_3_8_PART_3),
  },
  {
    number: 29,
    id: 'stick-control-p33-combinations-2-4',
    name: 'Combinations in 2/4',
    timeSignature: '2/4',
    defaultBpm: 70,
    keep16thBeams: true,
    measures: makeCombinations24Measures(COMBINATIONS_2_4),
  },
  {
    number: 30,
    id: 'stick-control-p34-flam-triplets-dotted',
    name: 'Flam Triplets and Dotted Notes - Parte 1',
    timeSignature: '2/4',
    defaultBpm: 75,
    keep16thBeams: true,
    measures: makeFlamTripletsDottedMeasures(),
  },
  {
    number: 31,
    id: 'stick-control-p35-flam-triplets-dotted-2',
    name: 'Flam Triplets and Dotted Notes - Parte 2',
    timeSignature: '2/4',
    defaultBpm: 75,
    keep16thBeams: true,
    measures: makeFlamTripletsDottedPart2Measures(),
  },
  {
    number: 32,
    id: 'stick-control-p36-flam-triplets-dotted-3',
    name: 'Flam Triplets and Dotted Notes - Parte 3',
    timeSignature: '2/4',
    defaultBpm: 75,
    keep16thBeams: true,
    measures: makeFlamTripletsDottedPart3Measures(),
  },
  {
    number: 33,
    id: 'stick-control-p37-flam-triplets-dotted-4',
    name: 'Flam Triplets and Dotted Notes - Parte 4',
    timeSignature: '2/4',
    defaultBpm: 75,
    keep16thBeams: true,
    measures: makeFlamTripletsDottedPart4Measures(),
  },
  {
    number: 34,
    id: 'stick-control-p38-short-roll-progressions',
    name: 'Short Roll Progressions - Parte 1',
    timeSignature: '2/2',
    defaultBpm: 75,
    keep16thBeams: true,
    measures: makeShortRollProgressionsMeasures(SHORT_ROLL_PROGRESSIONS),
  },
  {
    number: 35,
    id: 'stick-control-p39-short-roll-progressions-2',
    name: 'Short Roll Progressions - Parte 2',
    timeSignature: '2/2',
    defaultBpm: 75,
    keep16thBeams: true,
    measures: makeShortRollProgressionsMeasures(SHORT_ROLL_PROGRESSIONS_PART_2),
  },
  {
    number: 36,
    id: 'stick-control-p40-short-roll-progressions-3',
    name: 'Short Roll Progressions - Parte 3',
    timeSignature: '2/2',
    defaultBpm: 75,
    keep16thBeams: true,
    measures: makeShortRollProgressionsMeasures(SHORT_ROLL_PROGRESSIONS_PART_3, 1),
  },
  {
    number: 37,
    id: 'stick-control-p41-short-roll-progressions-4',
    name: 'Short Roll Progressions - Parte 4',
    timeSignature: '2/2',
    defaultBpm: 75,
    keep16thBeams: true,
    measures: makeShortRollProgressionsMeasures(SHORT_ROLL_PROGRESSIONS_PART_4),
  },
  {
    number: 38,
    id: 'stick-control-p42-short-roll-progressions-5',
    name: 'Short Roll Progressions - Parte 5',
    timeSignature: '2/2',
    defaultBpm: 75,
    keep16thBeams: true,
    measures: makeShortRollProgressionsMeasures(SHORT_ROLL_PROGRESSIONS_PART_5, 1),
  },
  {
    number: 39,
    id: 'stick-control-p43-short-roll-progressions-6',
    name: 'Short Roll Progressions - Parte 6',
    timeSignature: '2/2',
    defaultBpm: 75,
    keep16thBeams: true,
    measures: makeShortRollProgressionsMeasures(SHORT_ROLL_PROGRESSIONS_PART_6, 1),
  },
  {
    number: 40,
    id: 'stick-control-p44-short-roll-progressions-triplets',
    name: 'Short Roll Progressions and Triplets - Parte 1',
    timeSignature: '2/2',
    defaultBpm: 75,
    keep16thBeams: true,
    measures: makeShortRollProgressionsTripletsMeasures(),
  },
  {
    number: 41,
    id: 'stick-control-p45-short-roll-progressions-triplets-2',
    name: 'Short Roll Progressions and Triplets - Parte 2',
    timeSignature: '2/2',
    defaultBpm: 75,
    keep16thBeams: true,
    measures: makeShortRollProgressionsTripletsPart2Measures(),
  },
  {
    number: 42,
    id: 'stick-control-p46-short-roll-progressions-triplets-3',
    name: 'Short Roll Progressions and Triplets - Parte 3',
    timeSignature: '2/2',
    defaultBpm: 75,
    keep16thBeams: true,
    measures: makeShortRollProgressionsTripletsPart3Measures(),
  },
];
