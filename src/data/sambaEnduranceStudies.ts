import type { PasRudiment, RudimentStep } from './pas40Rudiments';
import type { EnduranceGoal } from './enduranceStudies';

const R = (accent = false): RudimentStep => ({ val: accent ? 2 : 1, hand: 'R' });

export const SAMBA_ENDURANCE_STUDIES: PasRudiment[] = [
  {
    id: 'samba-clave-01',
    number: 1,
    name: 'Samba Suing 1',
    ptName: 'Samba Suing 1',
    family: 'rolls',
    timeSignature: '4/4',
    beats: 4,
    stepsPerBeat: 4,
    defaultBpm: 90,
    steps: [
      // Tempo 1: 1 e + a (acentos em 1 e a)
      R(true), R(), R(), R(true),
      // Tempo 2: 2 e + a (acento em +)
      R(), R(), R(true), R(),
      // Tempo 3: 3 e + a (acento em +)
      R(), R(), R(true), R(),
      // Tempo 4: 4 e + a (acento em e)
      R(), R(true), R(), R(),
    ],
    tip: 'Mantenha todas as semicolcheias contínuas na mesma altura e destaque apenas os acentos (>) da Clave 1.',
  },
  {
    id: 'samba-clave-02',
    number: 2,
    name: 'Samba Suing 2',
    ptName: 'Samba Suing 2',
    family: 'rolls',
    timeSignature: '4/4',
    beats: 4,
    stepsPerBeat: 4,
    defaultBpm: 90,
    steps: [
      // Tempo 1: 1 e + a (acentos em 1 e a)
      R(true), R(), R(), R(true),
      // Tempo 2: 2 e + a (acento em +)
      R(), R(), R(true), R(),
      // Tempo 3: 3 e + a (acento em e)
      R(), R(true), R(), R(),
      // Tempo 4: 4 e + a (acentos em 4 e +)
      R(true), R(), R(true), R(),
    ],
    tip: 'Mantenha todas as semicolcheias contínuas na mesma altura e destaque apenas os acentos (>) de Samba Suing 2.',
  },
  {
    id: 'samba-clave-03',
    number: 3,
    name: 'Samba Suing 3',
    ptName: 'Samba Suing 3',
    family: 'rolls',
    timeSignature: '4/4',
    beats: 4,
    stepsPerBeat: 4,
    defaultBpm: 90,
    steps: [
      // Tempo 1: 1 e + a (acentos em 1 e +)
      R(true), R(), R(true), R(),
      // Tempo 2: 2 e + a (acento em e)
      R(), R(true), R(), R(),
      // Tempo 3: 3 e + a (acento em +)
      R(), R(), R(true), R(),
      // Tempo 4: 4 e + a (acento em e)
      R(), R(true), R(), R(),
    ],
    tip: 'Mantenha todas as semicolcheias contínuas na mesma altura e destaque apenas os acentos (>) de Samba Suing 3.',
  },
  {
    id: 'samba-clave-04',
    number: 4,
    name: 'Samba Suing 4',
    ptName: 'Samba Suing 4',
    family: 'rolls',
    timeSignature: '4/4',
    beats: 4,
    stepsPerBeat: 4,
    defaultBpm: 90,
    steps: [
      // Tempo 1: 1 e + a (acentos em 1 e +)
      R(true), R(), R(true), R(),
      // Tempo 2: 2 e + a (acento em e)
      R(), R(true), R(), R(),
      // Tempo 3: 3 e + a (acento em e)
      R(), R(true), R(), R(),
      // Tempo 4: 4 e + a (acentos em e e +)
      R(), R(true), R(true), R(),
    ],
    tip: 'Mantenha todas as semicolcheias contínuas na mesma altura e destaque apenas os acentos (>) de Samba Suing 4.',
  },
  {
    id: 'samba-clave-05',
    number: 5,
    name: 'Samba Suing 5',
    ptName: 'Samba Suing 5',
    family: 'rolls',
    timeSignature: '4/4',
    beats: 4,
    stepsPerBeat: 4,
    defaultBpm: 90,
    steps: [
      // Tempo 1: 1 e + a (acento em e)
      R(), R(true), R(), R(),
      // Tempo 2: 2 e + a (acentos em e e +)
      R(), R(true), R(true), R(),
      // Tempo 3: 3 e + a (acentos em 3 e +)
      R(true), R(), R(true), R(),
      // Tempo 4: 4 e + a (acentos em e e a)
      R(), R(true), R(), R(true),
    ],
    tip: 'Mantenha todas as semicolcheias contínuas na mesma altura e destaque apenas os acentos (>) de Samba Suing 5.',
  },
  {
    id: 'samba-clave-06',
    number: 6,
    name: 'Samba Suing 6',
    ptName: 'Samba Suing 6',
    family: 'rolls',
    timeSignature: '4/4',
    beats: 4,
    stepsPerBeat: 4,
    defaultBpm: 90,
    steps: [
      // Tempo 1: 1 e + a (acentos em 1 e +)
      R(true), R(), R(true), R(),
      // Tempo 2: 2 e + a (acentos em 2 e e)
      R(true), R(true), R(), R(),
      // Tempo 3: 3 e + a (acento em e)
      R(), R(true), R(), R(),
      // Tempo 4: 4 e + a (acentos em e e +)
      R(), R(true), R(true), R(),
    ],
    tip: 'Mantenha todas as semicolcheias contínuas na mesma altura e destaque apenas os acentos (>) de Samba Suing 6.',
  },
  {
    id: 'samba-clave-07',
    number: 7,
    name: 'Samba Suing 7',
    ptName: 'Samba Suing 7',
    family: 'rolls',
    timeSignature: '4/4',
    beats: 4,
    stepsPerBeat: 4,
    defaultBpm: 90,
    steps: [
      // Tempo 1: 1 e + a (acento em e)
      R(), R(true), R(), R(),
      // Tempo 2: 2 e + a (acentos em e e +)
      R(), R(true), R(true), R(),
      // Tempo 3: 3 e + a (acentos em 3 e +)
      R(true), R(), R(true), R(),
      // Tempo 4: 4 e + a (acentos em 4, e e a)
      R(true), R(true), R(), R(true),
    ],
    tip: 'Mantenha todas as semicolcheias contínuas na mesma altura e destaque apenas os acentos (>) de Samba Suing 7.',
  },
  {
    id: 'samba-clave-08',
    number: 8,
    name: 'Samba Suing 8',
    ptName: 'Samba Suing 8',
    family: 'rolls',
    timeSignature: '4/4',
    beats: 4,
    stepsPerBeat: 4,
    defaultBpm: 90,
    steps: [
      // Tempo 1: 1 e + a (acentos em 1 e +)
      R(true), R(), R(true), R(),
      // Tempo 2: 2 e + a (acentos em 2 e a)
      R(true), R(), R(), R(true),
      // Tempo 3: 3 e + a (acentos em e e a)
      R(), R(true), R(), R(true),
      // Tempo 4: 4 e + a (acento em e)
      R(), R(true), R(), R(),
    ],
    tip: 'Mantenha todas as semicolcheias contínuas na mesma altura e destaque apenas os acentos (>) de Samba Suing 8.',
  },
  {
    id: 'samba-clave-09',
    number: 9,
    name: 'Samba Suing 9',
    ptName: 'Samba Suing 9',
    family: 'rolls',
    timeSignature: '4/4',
    beats: 4,
    stepsPerBeat: 4,
    defaultBpm: 90,
    steps: [
      // Tempo 1: 1 e + a (acentos em 1 e +)
      R(true), R(), R(true), R(),
      // Tempo 2: 2 e + a (acentos em 2 e a)
      R(true), R(), R(), R(true),
      // Tempo 3: 3 e + a (acentos em e e a)
      R(), R(true), R(), R(true),
      // Tempo 4: 4 e + a (acento em +)
      R(), R(), R(true), R(),
    ],
    tip: 'Mantenha todas as semicolcheias contínuas na mesma altura e destaque apenas os acentos (>) de Samba Suing 9.',
  },
  {
    id: 'samba-clave-10',
    number: 10,
    name: 'Samba Suing 10',
    ptName: 'Samba Suing 10',
    family: 'rolls',
    timeSignature: '4/4',
    beats: 4,
    stepsPerBeat: 4,
    defaultBpm: 90,
    steps: [
      // Tempo 1: 1 e + a (acento em e)
      R(), R(true), R(), R(),
      // Tempo 2: 2 e + a (acentos em 2 e +)
      R(true), R(), R(true), R(),
      // Tempo 3: 3 e + a (acentos em 3 e +)
      R(true), R(), R(true), R(),
      // Tempo 4: 4 e + a (acentos em e e a)
      R(), R(true), R(), R(true),
    ],
    tip: 'Mantenha todas as semicolcheias contínuas na mesma altura e destaque apenas os acentos (>) de Samba Suing 10.',
  },
  {
    id: 'samba-clave-11',
    number: 11,
    name: 'Samba Suing 11',
    ptName: 'Samba Suing 11',
    family: 'rolls',
    timeSignature: '4/4',
    beats: 4,
    stepsPerBeat: 4,
    defaultBpm: 90,
    steps: [
      // Tempo 1: 1 e + a (acentos em 1 e +)
      R(true), R(), R(true), R(),
      // Tempo 2: 2 e + a (acentos em e e a)
      R(), R(true), R(), R(true),
      // Tempo 3: 3 e + a (acento em e)
      R(), R(true), R(), R(),
      // Tempo 4: 4 e + a (acentos em 4 e +)
      R(true), R(), R(true), R(),
    ],
    tip: 'Mantenha todas as semicolcheias contínuas na mesma altura e destaque apenas os acentos (>) de Samba Suing 11.',
  },
  {
    id: 'samba-clave-12',
    number: 12,
    name: 'Samba Suing 12',
    ptName: 'Samba Suing 12',
    family: 'rolls',
    timeSignature: '4/4',
    beats: 4,
    stepsPerBeat: 4,
    defaultBpm: 90,
    steps: [
      // Tempo 1: 1 e + a (acentos em e e a)
      R(), R(true), R(), R(true),
      // Tempo 2: 2 e + a (acento em +)
      R(), R(), R(true), R(),
      // Tempo 3: 3 e + a (acentos em 3 e +)
      R(true), R(), R(true), R(),
      // Tempo 4: 4 e + a (acentos em 4 e a)
      R(true), R(), R(), R(true),
    ],
    tip: 'Mantenha todas as semicolcheias contínuas na mesma altura e destaque apenas os acentos (>) de Samba Suing 12.',
  },
];

export const SAMBA_ENDURANCE_GOALS_STORAGE_KEY = 'batera_samba_endurance_goals';

export const DEFAULT_SAMBA_ENDURANCE_GOALS: EnduranceGoal[] = SAMBA_ENDURANCE_STUDIES.map((study) => {
  const durationSec = 120;
  const mins = Math.round(durationSec / 60);
  return {
    id: `samba-end-goal-${study.number}`,
    title: study.ptName || study.name,
    target: `${study.defaultBpm} BPM • ${mins} min`,
    durationSec,
    studyNumber: study.number,
    targetBpm: study.defaultBpm,
    level: 1,
    bpmStep: 5,
    savedElapsedSec: 0,
    completed: false,
    isDefault: true,
  };
});
