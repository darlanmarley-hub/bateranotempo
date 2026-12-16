export type EchoBeatCell = '16ths' | '8ths' | 'rest8_8' | '8_16_16' | '16_16_8';

export interface EchoColorTheme {
  note: string;
  glow: string;
  badgeBg: string;
  badgeText: string;
  border: string;
}

export interface EchoRhythm {
  number: number;
  beats: [EchoBeatCell, EchoBeatCell, EchoBeatCell, EchoBeatCell];
  theme: EchoColorTheme;
}

export const ECHO_BEAT_PATTERNS: Record<EchoBeatCell, [0 | 1, 0 | 1, 0 | 1, 0 | 1]> = {
  '16ths': [1, 1, 1, 1],
  '8ths': [1, 0, 1, 0],
  'rest8_8': [0, 0, 1, 0],
  '8_16_16': [1, 0, 1, 1],
  '16_16_8': [1, 1, 1, 0],
};

/**
 * Returns alternating R/L sticking for every 16th-note slot in the 4-beat bar.
 */
export function getEchoRhythmHands(
  beats: [EchoBeatCell, EchoBeatCell, EchoBeatCell, EchoBeatCell]
): Array<Array<'R' | 'L' | null>> {
  let hitCount = 0;
  return beats.map((cell) => {
    const pattern = ECHO_BEAT_PATTERNS[cell];
    return pattern.map((hit) => {
      if (hit === 0) return null;
      const hand: 'R' | 'L' = hitCount % 2 === 0 ? 'R' : 'L';
      hitCount += 1;
      return hand;
    });
  });
}

const ECHO_THEMES: EchoColorTheme[] = [
  {
    note: '#60a5fa', // sky/blue
    glow: 'rgba(96, 165, 250, 0.35)',
    badgeBg: 'rgba(96, 165, 250, 0.2)',
    badgeText: '#93c5fd',
    border: 'rgba(147, 197, 253, 0.75)',
  },
  {
    note: '#a78bfa', // purple
    glow: 'rgba(167, 139, 250, 0.35)',
    badgeBg: 'rgba(167, 139, 250, 0.2)',
    badgeText: '#c4b5fd',
    border: 'rgba(196, 181, 253, 0.75)',
  },
  {
    note: '#2dd4bf', // teal
    glow: 'rgba(45, 212, 191, 0.35)',
    badgeBg: 'rgba(45, 212, 191, 0.2)',
    badgeText: '#5eead4',
    border: 'rgba(94, 234, 212, 0.75)',
  },
  {
    note: '#fbbf24', // amber
    glow: 'rgba(251, 191, 36, 0.35)',
    badgeBg: 'rgba(251, 191, 36, 0.2)',
    badgeText: '#fcd34d',
    border: 'rgba(252, 211, 77, 0.75)',
  },
  {
    note: '#f472b6', // pink
    glow: 'rgba(244, 114, 182, 0.35)',
    badgeBg: 'rgba(244, 114, 182, 0.2)',
    badgeText: '#f9a8d4',
    border: 'rgba(249, 168, 212, 0.75)',
  },
];

const RAW_RHYTHMS: Array<[EchoBeatCell, EchoBeatCell, EchoBeatCell, EchoBeatCell]> = [
  // 1–10: Fundamentos (semicolcheias, colcheias e contratempos)
  ['16ths', '8ths', '8ths', '8ths'],
  ['rest8_8', '16ths', '8ths', '16ths'],
  ['8ths', 'rest8_8', '8ths', '8ths'],
  ['16ths', 'rest8_8', '16ths', '8ths'],
  ['16ths', '16ths', 'rest8_8', 'rest8_8'],
  ['16ths', 'rest8_8', '8ths', '8ths'],
  ['8ths', '16ths', '8ths', 'rest8_8'],
  ['16ths', 'rest8_8', '8ths', '16ths'],
  ['rest8_8', '8ths', '8ths', '8ths'],
  ['8ths', '16ths', 'rest8_8', '16ths'],

  // 11–20: Combinações intermediárias com pausas e semicolcheias
  ['8ths', '8ths', '8ths', '16ths'],
  ['16ths', '8ths', 'rest8_8', '16ths'],
  ['16ths', '8ths', 'rest8_8', '8ths'],
  ['rest8_8', 'rest8_8', 'rest8_8', '8ths'],
  ['rest8_8', '8ths', '16ths', 'rest8_8'],
  ['rest8_8', '16ths', '16ths', '8ths'],
  ['8ths', 'rest8_8', '16ths', 'rest8_8'],
  ['rest8_8', '8ths', '16ths', '8ths'],
  ['rest8_8', '16ths', '8ths', 'rest8_8'],
  ['16ths', 'rest8_8', '8ths', 'rest8_8'],

  // 21–30: Galopes (colcheia + 2 semicolcheias) e inversões
  ['8_16_16', '8ths', '8_16_16', '8ths'],
  ['16_16_8', '8ths', '16_16_8', '8ths'],
  ['8_16_16', '16ths', 'rest8_8', '8ths'],
  ['16_16_8', 'rest8_8', '8_16_16', '8ths'],
  ['8ths', '8_16_16', '16_16_8', 'rest8_8'],
  ['16ths', '8_16_16', '8ths', '16_16_8'],
  ['rest8_8', '8_16_16', '8ths', '16ths'],
  ['8_16_16', 'rest8_8', '16_16_8', '16ths'],
  ['16_16_8', '16_16_8', 'rest8_8', '8ths'],
  ['8_16_16', '8_16_16', '16ths', 'rest8_8'],

  // 31–40: Síncopes e leitura ágil
  ['rest8_8', '16_16_8', '8_16_16', 'rest8_8'],
  ['16ths', 'rest8_8', '8_16_16', '16_16_8'],
  ['8_16_16', '8ths', 'rest8_8', '16ths'],
  ['16_16_8', '16ths', '8_16_16', 'rest8_8'],
  ['rest8_8', 'rest8_8', '8_16_16', '16ths'],
  ['8ths', '16_16_8', 'rest8_8', '8_16_16'],
  ['16ths', '8_16_16', '16_16_8', '8ths'],
  ['rest8_8', '8_16_16', '16_16_8', '16ths'],
  ['8_16_16', '16ths', '8_16_16', 'rest8_8'],
  ['16_16_8', 'rest8_8', '16ths', '8_16_16'],

  // 41–50: Desafio completo de leitura e coordenação
  ['16ths', '16ths', '8_16_16', 'rest8_8'],
  ['rest8_8', '16_16_8', '16ths', '8_16_16'],
  ['8_16_16', 'rest8_8', '16ths', '16_16_8'],
  ['16_16_8', '8_16_16', 'rest8_8', '16ths'],
  ['8ths', 'rest8_8', '8_16_16', '16_16_8'],
  ['16ths', '8_16_16', 'rest8_8', '8_16_16'],
  ['rest8_8', '16ths', '16_16_8', '8_16_16'],
  ['8_16_16', '16_16_8', '8_16_16', 'rest8_8'],
  ['16_16_8', 'rest8_8', '8_16_16', '16ths'],
  ['16ths', '8_16_16', '16_16_8', '16ths'],
];

export const ECHO_PLAYING_RHYTHMS: EchoRhythm[] = RAW_RHYTHMS.map((beats, idx) => ({
  number: idx + 1,
  beats,
  theme: ECHO_THEMES[idx % ECHO_THEMES.length],
}));

const ALL_CELLS: EchoBeatCell[] = ['16ths', '8ths', 'rest8_8', '8_16_16', '16_16_8'];

/**
 * Generates an endless stream of varied 4/4 rhythms, avoiding consecutive duplicates
 * and avoiding bars composed solely of rests.
 */
export function generateNextEchoRhythm(
  number: number,
  prevBeats?: [EchoBeatCell, EchoBeatCell, EchoBeatCell, EchoBeatCell]
): EchoRhythm {
  // Use curated starter on Rhythm 1, then vary continuously
  if (number === 1) {
    return ECHO_PLAYING_RHYTHMS[0];
  }

  let beats: [EchoBeatCell, EchoBeatCell, EchoBeatCell, EchoBeatCell];
  let attempts = 0;
  do {
    // Gradually unlock gallop cells after the first few rhythms
    const pool: EchoBeatCell[] =
      number <= 6 ? ['16ths', '8ths', 'rest8_8'] : ALL_CELLS;

    beats = [
      pool[Math.floor(Math.random() * pool.length)],
      pool[Math.floor(Math.random() * pool.length)],
      pool[Math.floor(Math.random() * pool.length)],
      pool[Math.floor(Math.random() * pool.length)],
    ];
    attempts += 1;
  } while (
    attempts < 10 &&
    ((prevBeats && beats.every((b, i) => b === prevBeats[i])) ||
      beats.every((b) => b === 'rest8_8'))
  );

  return {
    number,
    beats,
    theme: ECHO_THEMES[(number - 1) % ECHO_THEMES.length],
  };
}
