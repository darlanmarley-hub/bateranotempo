import type { PasRudiment, RudimentStep } from './pas40Rudiments';

const R = (accent = false): RudimentStep => ({ val: accent ? 2 : 1, hand: 'R' });
const L = (accent = false): RudimentStep => ({ val: accent ? 2 : 1, hand: 'L' });

function makeEndurance(
  number: number,
  name: string,
  ptName: string,
  defaultBpm: number,
  beats: PasRudiment['beats'],
  stepsPerBeat: PasRudiment['stepsPerBeat'],
  steps: RudimentStep[],
  tip: string
): PasRudiment {
  return {
    id: `endurance-${number.toString().padStart(2, '0')}`,
    number,
    name,
    ptName,
    family: 'rolls',
    timeSignature: '4/4',
    beats,
    stepsPerBeat,
    defaultBpm,
    steps,
    tip,
  };
}

export const ENDURANCE_STUDIES: PasRudiment[] = [
  makeEndurance(
    1,
    'Resistência 01',
    'Toque Simples',
    90,
    4,
    4,
    [R(true), L(), R(), L(), R(), L(), R(), L(), R(true), L(), R(), L(), R(), L(), R(), L()],
    'Mantenha os pulsos relaxados e altura uniforme das baquetas por 2 a 5 minutos sem parar.'
  ),
  makeEndurance(
    2,
    'Resistência 02',
    '4x4 por Mão',
    85,
    4,
    4,
    [R(true), R(), R(), R(), L(true), L(), L(), L(), R(true), R(), R(), R(), L(true), L(), L(), L()],
    'Fortalece a resistência unilateral sem deixar a mão esquerda perder volume.'
  ),
  makeEndurance(
    3,
    'Resistência 03',
    '8x8 por Mão',
    80,
    4,
    4,
    [R(true), R(), R(), R(), R(), R(), R(), R(), L(true), L(), L(), L(), L(), L(), L(), L()],
    'Controle de rebote e dedos em séries de 8 notas seguidas por mão.'
  ),
  makeEndurance(
    4,
    'Resistência 04',
    'Stone Killer',
    80,
    4,
    4,
    [R(true), R(), R(), R(), L(true), L(), L(), L(), R(true), R(), R(), R(), R(), R(), R(), R()],
    'Clássico de resistência muscular: evite tensionar ombros e antebraços.'
  ),
  makeEndurance(
    5,
    'Resistência 05',
    'Toque Duplo',
    90,
    4,
    4,
    [R(true), R(), L(), L(), R(), R(), L(), L(), R(true), R(), L(), L(), R(), R(), L(), L()],
    'Use o rebote da pele no segundo toque de cada mão para ganhar resistência em andamentos altos.'
  ),
  makeEndurance(
    6,
    'Resistência 06',
    'Toque Triplo',
    85,
    4,
    3,
    [R(true), R(), R(), L(true), L(), L(), R(true), R(), R(), L(true), L(), L()],
    'Três golpes limpos por mão em tercinas, buscando igualdade sonora entre todos os toques.'
  ),
  makeEndurance(
    7,
    'Resistência 07',
    'Acentos 16th',
    85,
    4,
    4,
    [R(true), L(), R(), L(), R(), L(true), R(), L(), R(), L(), R(true), L(), R(), L(), R(), L(true)],
    'Desloca o acento a cada grupo mantendo as notas fantasmas baixas e relaxadas.'
  ),
  makeEndurance(
    8,
    'Resistência 08',
    'Paradiddle',
    90,
    4,
    4,
    [R(true), L(), R(), R(), L(true), R(), L(), L(), R(true), L(), R(), R(), L(true), R(), L(), L()],
    'Sustente o fluxo contínuo do paradiddle por 3 minutos sem perder a clareza dos toques duplos.'
  ),
  makeEndurance(
    9,
    'Resistência 09',
    'Sextinas Simples',
    75,
    4,
    6,
    Array.from({ length: 24 }, (_, i) => (i % 2 === 0 ? R(i % 6 === 0) : L())),
    '6 notas por tempo com toque simples alternado: ideal para resistência de velocidade.'
  ),
  makeEndurance(
    10,
    'Resistência 10',
    'Simples + Duplo',
    90,
    4,
    4,
    [R(true), L(), R(), L(), R(true), R(), L(), L(), R(true), L(), R(), L(), R(true), R(), L(), L()],
    'Transição contínua entre toque simples e toque duplo para resistência em viradas longas.'
  ),
];

export interface EnduranceGoal {
  id: string;
  title: string;
  target: string;
  durationSec?: number;
  studyNumber?: number;
  targetBpm?: number;
  level?: number;
  bpmStep?: number;
  savedElapsedSec?: number;
  completed: boolean;
  isDefault?: boolean;
}

export const ENDURANCE_GOALS_STORAGE_KEY = 'batera_endurance_goals';

export const DEFAULT_ENDURANCE_GOALS: EnduranceGoal[] = [
  {
    id: 'end-goal-1',
    title: 'Resistência 01 — Toque Simples',
    target: '90 BPM • 2 min',
    durationSec: 120,
    studyNumber: 1,
    targetBpm: 90,
    level: 1,
    bpmStep: 5,
    savedElapsedSec: 0,
    completed: false,
    isDefault: true,
  },
  {
    id: 'end-goal-2',
    title: 'Resistência 02 & 03 — 4x4 e 8x8',
    target: '85 BPM • 3 min',
    durationSec: 180,
    studyNumber: 2,
    targetBpm: 85,
    level: 1,
    bpmStep: 5,
    savedElapsedSec: 0,
    completed: false,
    isDefault: true,
  },
  {
    id: 'end-goal-3',
    title: 'Resistência 04 — Stone Killer',
    target: '80 BPM • 5 min',
    durationSec: 300,
    studyNumber: 4,
    targetBpm: 80,
    level: 1,
    bpmStep: 5,
    savedElapsedSec: 0,
    completed: false,
    isDefault: true,
  },
  {
    id: 'end-goal-4',
    title: 'Resistência 05 — Toque Duplo',
    target: '100 BPM • 4 min',
    durationSec: 240,
    studyNumber: 5,
    targetBpm: 100,
    level: 1,
    bpmStep: 5,
    savedElapsedSec: 0,
    completed: false,
    isDefault: true,
  },
  {
    id: 'end-goal-5',
    title: 'Treino diário de Resistência',
    target: '90 BPM • 10 min',
    durationSec: 600,
    targetBpm: 90,
    level: 1,
    bpmStep: 5,
    savedElapsedSec: 0,
    completed: false,
    isDefault: true,
  },
];
