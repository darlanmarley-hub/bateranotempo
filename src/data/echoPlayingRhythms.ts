export type EchoBeatCell =
  | 'quarter'
  | '8ths'
  | 'rest8_8'
  | '16ths'
  | '8_16_16'
  | '16_16_8'
  | 'syncopa'
  | 'triplet'
  | 'sextuplet'
  | '32nds';

export type EchoDifficultyLevel = 'iniciante' | 'intermediario' | 'avancado';

export interface EchoColorTheme {
  note: string;
  glow: string;
  badgeBg: string;
  badgeText: string;
  border: string;
}

export interface EchoRhythm {
  number: number;
  level: EchoDifficultyLevel;
  beats: [EchoBeatCell, EchoBeatCell, EchoBeatCell, EchoBeatCell];
  theme: EchoColorTheme;
}

export const ECHO_LEVEL_CONFIG: Record<
  EchoDifficultyLevel,
  {
    label: string;
    description: string;
    pool: EchoBeatCell[];
    starter: [EchoBeatCell, EchoBeatCell, EchoBeatCell, EchoBeatCell];
  }
> = {
  iniciante: {
    label: 'Iniciante',
    description: 'Semínimas, colcheias, contratempos e semicolcheias',
    pool: ['quarter', '8ths', 'rest8_8', '16ths'],
    starter: ['quarter', '8ths', '8ths', 'quarter'],
  },
  intermediario: {
    label: 'Intermediário',
    description: 'Inversões de semicolcheia, síncopas e tercinas',
    pool: [
      '8ths',
      'rest8_8',
      '16ths',
      '8_16_16',
      '16_16_8',
      'syncopa',
      'triplet',
    ],
    starter: ['16ths', '8_16_16', 'syncopa', 'triplet'],
  },
  avancado: {
    label: 'Avançado',
    description: 'Síncopas, tercinas, sextinas e fusas combinadas',
    pool: [
      'rest8_8',
      '16ths',
      '8_16_16',
      '16_16_8',
      'syncopa',
      'triplet',
      'sextuplet',
      '32nds',
    ],
    starter: ['syncopa', 'triplet', 'sextuplet', '32nds'],
  },
};

/**
 * Exact fractional beat offsets [0..1) for every hit inside 1 beat.
 */
export const ECHO_BEAT_OFFSETS: Record<EchoBeatCell, number[]> = {
  quarter: [0],
  '8ths': [0, 0.5],
  rest8_8: [0.5],
  '16ths': [0, 0.25, 0.5, 0.75],
  '8_16_16': [0, 0.5, 0.75],
  '16_16_8': [0, 0.25, 0.5],
  syncopa: [0, 0.25, 0.75],
  triplet: [0, 1 / 3, 2 / 3],
  sextuplet: [0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6],
  '32nds': [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875],
};

/**
 * Returns alternating R/L sticking for each hit in each of the 4 beats.
 */
export function getEchoRhythmHands(
  beats: [EchoBeatCell, EchoBeatCell, EchoBeatCell, EchoBeatCell]
): Array<Array<'R' | 'L'>> {
  let hitCount = 0;
  return beats.map((cell) => {
    const offsets = ECHO_BEAT_OFFSETS[cell];
    return offsets.map(() => {
      const hand: 'R' | 'L' = hitCount % 2 === 0 ? 'R' : 'L';
      hitCount += 1;
      return hand;
    });
  });
}

const ECHO_THEMES: EchoColorTheme[] = [
  {
    note: '#60a5fa',
    glow: 'rgba(96, 165, 250, 0.35)',
    badgeBg: 'rgba(96, 165, 250, 0.2)',
    badgeText: '#93c5fd',
    border: 'rgba(147, 197, 253, 0.75)',
  },
  {
    note: '#a78bfa',
    glow: 'rgba(167, 139, 250, 0.35)',
    badgeBg: 'rgba(167, 139, 250, 0.2)',
    badgeText: '#c4b5fd',
    border: 'rgba(196, 181, 253, 0.75)',
  },
  {
    note: '#2dd4bf',
    glow: 'rgba(45, 212, 191, 0.35)',
    badgeBg: 'rgba(45, 212, 191, 0.2)',
    badgeText: '#5eead4',
    border: 'rgba(94, 234, 212, 0.75)',
  },
  {
    note: '#fbbf24',
    glow: 'rgba(251, 191, 36, 0.35)',
    badgeBg: 'rgba(251, 191, 36, 0.2)',
    badgeText: '#fcd34d',
    border: 'rgba(252, 211, 77, 0.75)',
  },
  {
    note: '#f472b6',
    glow: 'rgba(244, 114, 182, 0.35)',
    badgeBg: 'rgba(244, 114, 182, 0.2)',
    badgeText: '#f9a8d4',
    border: 'rgba(249, 168, 212, 0.75)',
  },
];

/**
 * Generates an endless stream of varied 4/4 rhythms according to the chosen level.
 */
export function generateNextEchoRhythm(
  number: number,
  level: EchoDifficultyLevel = 'iniciante',
  prevBeats?: [EchoBeatCell, EchoBeatCell, EchoBeatCell, EchoBeatCell]
): EchoRhythm {
  const cfg = ECHO_LEVEL_CONFIG[level];

  if (number === 1 && !prevBeats) {
    return {
      number,
      level,
      beats: cfg.starter,
      theme: ECHO_THEMES[0],
    };
  }

  // Within each level, gradually increase density of harder cells as number grows
  const pool = cfg.pool;
  let beats: [EchoBeatCell, EchoBeatCell, EchoBeatCell, EchoBeatCell];
  let attempts = 0;
  do {
    beats = [
      pool[Math.floor(Math.random() * pool.length)],
      pool[Math.floor(Math.random() * pool.length)],
      pool[Math.floor(Math.random() * pool.length)],
      pool[Math.floor(Math.random() * pool.length)],
    ];
    attempts += 1;
  } while (
    attempts < 14 &&
    ((prevBeats && beats.every((b, i) => b === prevBeats[i])) ||
      beats.every((b) => b === 'rest8_8' || b === 'quarter'))
  );

  return {
    number,
    level,
    beats,
    theme: ECHO_THEMES[(number - 1) % ECHO_THEMES.length],
  };
}
