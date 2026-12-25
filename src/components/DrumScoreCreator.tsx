import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Play,
  Square,
  Plus,
  Minus,
  Trash2,
  Save,
  Download,
  Volume2,
  VolumeX,
  RotateCcw,
  FolderOpen,
  Check,
  Crown,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Monitor,
  Smartphone,
  ArrowLeft,
  Eraser,
  Copy,
  SlidersHorizontal,
  Repeat,
  BookOpen,
  X,
} from 'lucide-react';
import jsPDF from 'jspdf';
import { safeStorage } from '../utils/safeStorage';
import {
  deleteCloudScore,
  fetchCloudScores,
  fetchUserStudyState,
  saveDrumEqToCloud,
  upsertCloudScore,
} from '../utils/cloudSync';
import {
  ACOUSTIC_STUDY_KITS,
  getActiveAcousticKit,
  getAllDrumEqByKit,
  getDrumEq,
  hydrateDrumEqByKit,
  playBpmStepBeep,
  preloadAcousticKitSamples,
  resetDrumEq,
  setActiveAcousticKit,
  setPieceEq,
  triggerAcousticDrumStep,
  triggerRudimentAudioStep,
  type AcousticStudyKitId,
  type DrumEqByKitMap,
  type DrumEqMap,
  type DrumPieceEqKey,
} from '../utils/acousticDrumSynth';

export type SubdivisionType = 4 | 8 | 12 | 16 | 24 | 32;
export type TimeSignatureId = '4/4' | '3/4' | '2/4' | '5/4' | '6/8' | '7/8';

export const TIME_SIGNATURES: { id: TimeSignatureId; label: string }[] = [
  { id: '4/4', label: '4/4' },
  { id: '3/4', label: '3/4' },
  { id: '2/4', label: '2/4' },
  { id: '5/4', label: '5/4' },
  { id: '6/8', label: '6/8' },
  { id: '7/8', label: '7/8' },
];

export function getStepsCountForSub(
  sub: SubdivisionType,
  isEighthMeter = false,
  eighthBaseLen = 3
): number {
  if (isEighthMeter) {
    const mult = sub === 32 ? 4 : sub === 16 ? 2 : 1;
    return eighthBaseLen * mult;
  }
  return sub === 32 ? 8 : sub === 24 ? 6 : sub === 16 ? 4 : sub === 12 ? 3 : sub === 8 ? 2 : 1;
}

export function getBeatStructure(timeSig: TimeSignatureId, subdivision: SubdivisionType) {
  const [topStr, bottomStr] = timeSig.split('/');
  const top = Number(topStr);
  const bottom = Number(bottomStr);
  const isEighthMeter = bottom === 8;

  let beatGroups: number[];
  let stepsPerBeat: number;

  if (isEighthMeter) {
    const mult = subdivision === 32 ? 4 : subdivision === 16 ? 2 : 1;
    beatGroups = timeSig === '6/8' ? [3 * mult, 3 * mult] : [2 * mult, 2 * mult, 3 * mult];
    stepsPerBeat = subdivision === 32 ? 8 : subdivision === 16 ? 4 : 2;
  } else {
    stepsPerBeat =
      subdivision === 32
        ? 8
        : subdivision === 24
          ? 6
          : subdivision === 16
            ? 4
            : subdivision === 12
              ? 3
              : subdivision === 8
                ? 2
                : 1;
    beatGroups = Array(top).fill(stepsPerBeat);
  }

  const beatOffsets: number[] = [];
  let acc = 0;
  for (const g of beatGroups) {
    beatOffsets.push(acc);
    acc += g;
  }

  return {
    top,
    bottom,
    isEighthMeter,
    stepsPerBeat,
    beatGroups,
    beatOffsets,
    totalSteps: acc,
  };
}

export type DrumInstrumentId =
  | 'kick'
  | 'hihat'
  | 'snare'
  | 'rim'
  | 'crash'
  | 'ride'
  | 'tom1'
  | 'tom2'
  | 'floortom'
  | 'hhfoot';

// Cell values:
// 0 = off
// 1 = normal note
// 2 = accent (>) or open hi-hat (o)
// 3 = ghost note ((o))
// 4 = flam (grace note + main note)
// 5 = drag (double grace note + main note)
export type CellValue = 0 | 1 | 2 | 3 | 4 | 5;

export type GridState = Record<DrumInstrumentId, CellValue[]>;

export type MeasureStartBarline = 'default' | 'repeat-start';
export type MeasureEndBarline = 'auto' | 'single' | 'double' | 'final' | 'repeat-end';
export type MeasureReturnSign = 'none' | 'D.C.' | 'D.S.' | 'Segno' | 'Coda' | 'Fine';

export interface MeasureDecoration {
  startBarline?: MeasureStartBarline;
  endBarline?: MeasureEndBarline;
  returnSign?: MeasureReturnSign;
}

export interface SavedGroove {
  id: string;
  name: string;
  bpm: number;
  timeSignature?: TimeSignatureId;
  subdivision: SubdivisionType;
  beatSubdivisions?: SubdivisionType[];
  measureCount?: number;
  measureDecorations?: Record<number, MeasureDecoration>;
  grid: GridState;
  sticking: string[];
  createdAt: string;
}

interface ScoreManualTopic {
  id: string;
  title: string;
  subtitle: string;
  steps: string[];
  tip?: string;
}

const SCORE_MANUAL_TOPICS: ScoreManualTopic[] = [
  {
    id: 'copy-paste',
    title: 'Selecionar, Copiar e Colar na Pauta',
    subtitle: 'Duplique frases, viradas e compassos em segundos',
    steps: [
      'Botão direito + arrastar na pauta: segure o botão direito do mouse em qualquer ponto da pauta e arraste por cima das notas que deseja copiar (ou arraste com o botão esquerdo a partir de um espaço em branco).',
      'Depois de copiar, clique com o botão esquerdo em qualquer espaço ou compasso em branco da pauta para colar exatamente o que você selecionou (incluindo pausas, acentos e subdivisões).',
      'Você também pode usar o botão "Copiar" na barra de ferramentas: clique em "Copiar", arraste em volta das notas de um compasso e depois clique no compasso de destino para colar mantendo a posição nos tempos.',
      'Para apagar todas as notas selecionadas de uma vez, aperte a tecla Delete (ou Backspace) ou clique em "Deletar selecionadas".',
    ],
    tip: 'Para cancelar a seleção, clique fora da área de notas ou clique no botão "Cancelar".',
  },
  {
    id: 'notes-edit',
    title: 'Inserir, Mover e Apagar Notas',
    subtitle: 'Escreva diretamente no pentagrama ou no Drum Grid',
    steps: [
      'Inserir nota: passe o mouse sobre qualquer linha ou espaço da pauta e clique para escrever a nota no tempo desejado.',
      'Mover nota: clique sobre uma nota já escrita, segure e arraste até outra posição horizontal (tempo) ou vertical (outra peça da bateria).',
      'Apagar nota individual: clique em uma nota para selecioná-la e aperte Delete/Backspace, ou clique novamente para removê-la.',
    ],
    tip: 'Se quiser editar apenas uma linha específica sem errar a peça, mude "Peça na Pauta" de Automático para a peça desejada.',
  },
  {
    id: 'eraser-clear',
    title: 'Borracha e Limpar',
    subtitle: 'Remova notas rapidamente ou recomece do zero',
    steps: [
      'Borracha: ative o botão "Borracha" e clique (ou arraste) sobre qualquer nota da pauta ou letra R/L para apagar instantaneamente.',
      'Limpar peça no Grid: no Drum Grid, passe o mouse no nome da peça e clique no ícone de lixeira para limpar apenas aquela peça.',
      'Limpar tudo: o botão "Limpar" apaga todas as notas, manulações (R/L) e marcações de barras da partitura atual.',
    ],
  },
  {
    id: 'details-pieces',
    title: 'Detalhes (Acento, Ghost, Flam, Drag) e Peça',
    subtitle: 'Controle a dinâmica, articulação e posição na pauta',
    steps: [
      'Em "Detalhes", escolha o tipo de nota antes de clicar na pauta: Normal, > Acento (ou Chimbal Aberto), (o) Ghost Note (nota fantasma), Flam (apojatura simples) ou Drag (duas notas fracas antes da principal).',
      'Em "Peça na Pauta (Linha/Espaço)", deixe em "Automático" para identificar a peça pela linha/espaço clicado, ou trave em Bumbo, Caixa, Chimbal, Aro, Crash, Condução, Tons ou Chimbal no Pé.',
    ],
    tip: 'O som reproduzido pelo player já respeita automaticamente acentos, ghost notes, chimbal aberto, flam e drag.',
  },
  {
    id: 'sticking',
    title: 'Mãos (R / L na Pauta)',
    subtitle: 'Adicione manulação R (Direita) e L (Esquerda) acima das notas',
    steps: [
      'Em "Mão (R / L na Pauta)", escolha "R (Mão Direita)", "L (Mão Esquerda)" ou "Alternar R / L".',
      'Com o modo ativo, clique na pauta no tempo desejado para colocar ou alternar a letra R / L acima do pentagrama.',
      'Para voltar a escrever notas normalmente, mude o seletor de volta para "Desativado (Editar notas)". Use o ícone de lixeira ao lado para remover todas as letras R / L.',
    ],
  },
  {
    id: 'measures-grid',
    title: 'Compassos, Subdivisões e Drum Grid',
    subtitle: 'Configure fórmula de compasso, figuras rítmicas e grade visual',
    steps: [
      'Fórmula de compasso: alterne entre 4/4, 3/4, 2/4, 6/8 e 7/8 no seletor da barra superior.',
      'Subdivisão: escolha Semínimas, Colcheias, Tercinas, Semicolcheias, Sextinas ou Fusas. Você também pode clicar no número de cada tempo no Drum Grid para usar subdivisões diferentes dentro do mesmo compasso.',
      'Compassos (+ / -): use os botões "-" e "+" ao lado de "Compasso" para adicionar ou remover compassos.',
      'Drum Grid: use os botões coloridos por peça e tempo para programar grooves rapidamente, ou clique em "Ocultar Grid" para focar apenas na partitura.',
    ],
  },
  {
    id: 'barlines-return',
    title: 'Barras de Compasso e Sinais de Retorno',
    subtitle: 'Personalize ritornellos, barra final, D.C., D.S., Segno, Coda e Fine',
    steps: [
      'Clique no botão "Barras / Retorno" na barra superior (ao lado de Equalizador).',
      'Escolha o compasso desejado (Compasso 1, Compasso 2, etc.).',
      'Defina a Barra Inicial (Padrão ou Início Ritornello ||:), a Barra Final (Automática, Simples |, Dupla ||, Barra Final 𝄂 ou Fim Ritornello :||) e o Sinal de Retorno (D.C., D.S., Segno 𝄋, Coda ⊕ ou Fine).',
    ],
    tip: 'Todas as barras e sinais aparecem automaticamente na pauta e também saem impressos ao baixar o PDF.',
  },
  {
    id: 'kits-eq',
    title: 'Kits de Bateria e Equalizador',
    subtitle: 'Troque o timbre acústico e ajuste cada peça ao seu gosto',
    steps: [
      'Kit de Bateria: clique no menu do kit no topo para alternar entre Estúdio Maple, Jazz Vintage e Funk Fusion.',
      'Equalizador: clique em "Equalizador" ao lado do Kit de Bateria para ajustar Graves, Médios, Agudos e Volume de Bumbo, Caixa, Chimbal e Tons.',
      'Cada kit mantém sua própria equalização salva automaticamente na sua conta.',
    ],
  },
  {
    id: 'player-save-pdf',
    title: 'Player, Salvar na Nuvem, PDF e Papel Branco',
    subtitle: 'Estude com metrônomo, salve seus grooves e exporte partituras',
    steps: [
      'Tocar / BPM / Click: use "Tocar" para ouvir sua partitura em loop, ajuste o andamento no controle de BPM e ative ou desative o metrônomo em "Click".',
      'Salvar e Pasta: clique em "Salvar" para guardar sua partitura na nuvem (acessível no computador e no celular) e clique no ícone da pasta para abrir ou excluir partituras salvas.',
      'PDF: clique em "PDF" para gerar e baixar a partitura completa com todos os compassos em alta qualidade.',
      'Papel Branco / Modo Escuro: alterne o fundo da partitura no botão no canto superior direito da pauta.',
    ],
  },
];

interface InstrumentRowConfig {
  id: DrumInstrumentId;
  label: string;
  shortLabel: string;
  color: string;
  activeBg: string;
  staffY: number; // Y position on SVG staff (5 lines: 35, 49, 63, 77, 91)
  notehead: 'x' | 'circle-x' | 'oval';
  stemGroup: 'up' | 'down';
}

const INSTRUMENTS: InstrumentRowConfig[] = [
  {
    id: 'hihat',
    label: 'Chimbal (Hi-Hat)',
    shortLabel: 'HH',
    color: 'text-yellow-400',
    activeBg: 'bg-yellow-500 border-yellow-300 text-black shadow-[0_0_12px_rgba(234,179,8,0.4)]',
    staffY: 23,
    notehead: 'x',
    stemGroup: 'up',
  },
  {
    id: 'snare',
    label: 'Caixa (Snare)',
    shortLabel: 'CX',
    color: 'text-rose-400',
    activeBg: 'bg-rose-500 border-rose-300 text-white shadow-[0_0_12px_rgba(244,63,94,0.4)]',
    staffY: 70,
    notehead: 'oval',
    stemGroup: 'up',
  },
  {
    id: 'kick',
    label: 'Bumbo (Kick)',
    shortLabel: 'BU',
    color: 'text-emerald-400',
    activeBg: 'bg-emerald-500 border-emerald-300 text-black shadow-[0_0_12px_rgba(16,185,129,0.4)]',
    staffY: 116,
    notehead: 'oval',
    stemGroup: 'down',
  },
  {
    id: 'rim',
    label: 'Aro de Caixa',
    shortLabel: 'AR',
    color: 'text-pink-400',
    activeBg: 'bg-pink-500 border-pink-300 text-white shadow-[0_0_12px_rgba(236,72,153,0.4)]',
    staffY: 70,
    notehead: 'x',
    stemGroup: 'up',
  },
  {
    id: 'crash',
    label: 'Ataque (Crash)',
    shortLabel: 'CR',
    color: 'text-amber-400',
    activeBg: 'bg-amber-500 border-amber-300 text-black shadow-[0_0_12px_rgba(245,158,11,0.4)]',
    staffY: 12,
    notehead: 'circle-x',
    stemGroup: 'up',
  },
  {
    id: 'ride',
    label: 'Condução (Ride)',
    shortLabel: 'RD',
    color: 'text-sky-400',
    activeBg: 'bg-sky-500 border-sky-300 text-black shadow-[0_0_12px_rgba(14,165,233,0.4)]',
    staffY: 35,
    notehead: 'x',
    stemGroup: 'up',
  },
  {
    id: 'tom1',
    label: 'Tom 1 (Agudo)',
    shortLabel: 'T1',
    color: 'text-purple-400',
    activeBg: 'bg-purple-500 border-purple-300 text-white shadow-[0_0_12px_rgba(168,85,247,0.4)]',
    staffY: 46,
    notehead: 'oval',
    stemGroup: 'up',
  },
  {
    id: 'tom2',
    label: 'Tom 2 (Médio)',
    shortLabel: 'T2',
    color: 'text-indigo-400',
    activeBg: 'bg-indigo-500 border-indigo-300 text-white shadow-[0_0_12px_rgba(99,102,241,0.4)]',
    staffY: 58,
    notehead: 'oval',
    stemGroup: 'up',
  },
  {
    id: 'floortom',
    label: 'Surdo (Floor)',
    shortLabel: 'SU',
    color: 'text-orange-400',
    activeBg: 'bg-orange-500 border-orange-300 text-black shadow-[0_0_12px_rgba(249,115,22,0.4)]',
    staffY: 93,
    notehead: 'oval',
    stemGroup: 'up',
  },
  {
    id: 'hhfoot',
    label: 'Chimbal no Pé',
    shortLabel: 'HP',
    color: 'text-teal-400',
    activeBg: 'bg-teal-500 border-teal-300 text-black shadow-[0_0_12px_rgba(20,184,166,0.4)]',
    staffY: 138,
    notehead: 'x',
    stemGroup: 'down',
  },
];

const createEmptyGrid = (steps: number): GridState => ({
  kick: Array(steps).fill(0),
  hihat: Array(steps).fill(0),
  snare: Array(steps).fill(0),
  rim: Array(steps).fill(0),
  crash: Array(steps).fill(0),
  ride: Array(steps).fill(0),
  tom1: Array(steps).fill(0),
  tom2: Array(steps).fill(0),
  floortom: Array(steps).fill(0),
  hhfoot: Array(steps).fill(0),
});

const resizeGrid = (prev: GridState, steps: number): GridState => {
  const next = createEmptyGrid(steps);
  (Object.keys(next) as DrumInstrumentId[]).forEach((key) => {
    const oldRow = prev[key] || [];
    for (let i = 0; i < Math.min(oldRow.length, steps); i++) {
      next[key][i] = oldRow[i];
    }
  });
  return next;
};

interface PresetGroove {
  id: string;
  name: string;
  bpm: number;
  timeSignature?: TimeSignatureId;
  subdivision: SubdivisionType;
  build: () => { grid: GridState; sticking: string[] };
}

const PRESETS: PresetGroove[] = [
  {
    id: 'rock-basic',
    name: 'Groove Rock Clássico (Colcheias)',
    bpm: 95,
    subdivision: 16,
    build: () => {
      const g = createEmptyGrid(16);
      g.hihat = [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0];
      g.snare = [0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0];
      g.kick = [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0];
      return {
        grid: g,
        sticking: Array(16).fill(''),
      };
    },
  },
  {
    id: 'funk-ghost',
    name: 'Groove Funk com Ghost Notes',
    bpm: 92,
    subdivision: 16,
    build: () => {
      const g = createEmptyGrid(16);
      g.hihat = [1, 0, 1, 0, 1, 0, 2, 0, 1, 0, 1, 0, 1, 0, 1, 0];
      g.snare = [0, 3, 0, 0, 2, 0, 0, 3, 0, 3, 0, 0, 2, 0, 0, 3];
      g.kick = [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0];
      return {
        grid: g,
        sticking: Array(16).fill(''),
      };
    },
  },
  {
    id: 'baiao-groove',
    name: 'Levada Baião na Bateria',
    bpm: 100,
    subdivision: 16,
    build: () => {
      const g = createEmptyGrid(16);
      g.ride = [2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 0];
      g.snare = [0, 0, 3, 0, 0, 0, 2, 0, 0, 0, 3, 0, 0, 0, 2, 0];
      g.kick = [1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0];
      g.hhfoot = [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0];
      return {
        grid: g,
        sticking: Array(16).fill(''),
      };
    },
  },
  {
    id: 'paradiddle-groove',
    name: 'Groove Paradiddle (Chimbal + Caixa)',
    bpm: 88,
    subdivision: 16,
    build: () => {
      const g = createEmptyGrid(16);
      g.hihat = [2, 0, 1, 1, 0, 1, 0, 0, 2, 0, 1, 1, 0, 1, 0, 0];
      g.snare = [0, 3, 0, 0, 2, 0, 3, 3, 0, 3, 0, 0, 2, 0, 3, 3];
      g.kick = [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0];
      return {
        grid: g,
        sticking: ['R', 'L', 'R', 'R', 'L', 'R', 'L', 'L', 'R', 'L', 'R', 'R', 'L', 'R', 'L', 'L'],
      };
    },
  },
  {
    id: 'tom-fill',
    name: 'Virada Completa nos Tons (16th)',
    bpm: 85,
    subdivision: 16,
    build: () => {
      const g = createEmptyGrid(16);
      g.snare = [2, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      g.tom1 = [0, 0, 0, 0, 2, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0];
      g.tom2 = [0, 0, 0, 0, 0, 0, 0, 0, 2, 1, 1, 1, 0, 0, 0, 0];
      g.floortom = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 1, 1, 1];
      g.kick = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
      return {
        grid: g,
        sticking: ['R', 'L', 'R', 'L', 'R', 'L', 'R', 'L', 'R', 'L', 'R', 'L', 'R', 'L', 'R', 'L'],
      };
    },
  },
  {
    id: 'waltz-3-4',
    name: 'Groove 3/4 (Valsa Rock)',
    bpm: 105,
    timeSignature: '3/4',
    subdivision: 8,
    build: () => {
      const g = createEmptyGrid(6);
      g.hihat = [2, 1, 1, 1, 1, 1];
      g.snare = [0, 0, 2, 0, 2, 0];
      g.kick = [1, 0, 0, 1, 0, 0];
      return {
        grid: g,
        sticking: Array(6).fill(''),
      };
    },
  },
  {
    id: 'slow-6-8',
    name: 'Balada 6/8 (Soul / Gospel)',
    bpm: 72,
    timeSignature: '6/8',
    subdivision: 8,
    build: () => {
      const g = createEmptyGrid(6);
      g.ride = [2, 1, 1, 2, 1, 1];
      g.snare = [0, 0, 0, 2, 0, 0];
      g.kick = [1, 0, 1, 0, 0, 1];
      return {
        grid: g,
        sticking: Array(6).fill(''),
      };
    },
  },
];

export interface DrumScoreCreatorProps {
  onClose?: () => void;
}

export default function DrumScoreCreator({ onClose }: DrumScoreCreatorProps = {}) {
  const [timeSignature, setTimeSignature] = useState<TimeSignatureId>('4/4');
  const [subdivision, setSubdivision] = useState<SubdivisionType>(16);
  const [measureCount, setMeasureCount] = useState<number>(1);
  const [beatSubdivisions, setBeatSubdivisions] = useState<SubdivisionType[]>([16, 16, 16, 16]);
  const [bpm, setBpm] = useState<number>(90);
  const [grid, setGrid] = useState<GridState>(() => PRESETS[0].build().grid);
  const [sticking, setSticking] = useState<string[]>(() => PRESETS[0].build().sticking);
  const [activeTool, setActiveTool] = useState<CellValue>(1); // 1=Normal, 2=Accent/Open, 3=Ghost
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentStep, setCurrentStep] = useState<number>(-1);
  const [clickEnabled, setClickEnabled] = useState<boolean>(true);
  const [grooveTitle, setGrooveTitle] = useState<string>('Meu Groove 01');
  const [savedGrooves, setSavedGrooves] = useState<SavedGroove[]>(() => {
    try {
      const raw = safeStorage.getItem('batera_custom_grooves');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [saveMessage, setSaveMessage] = useState<string>('');
  const [isSavingGroove, setIsSavingGroove] = useState<boolean>(false);
  const [acousticKit, setAcousticKit] = useState<AcousticStudyKitId>(() => getActiveAcousticKit());
  const [isKitMenuOpen, setIsKitMenuOpen] = useState<boolean>(false);
  const [showEqPanel, setShowEqPanel] = useState<boolean>(false);
  const [drumEq, setDrumEq] = useState<DrumEqMap>(() => getDrumEq());
  const eqSaveTimerRef = useRef<number | null>(null);
  const [measureDecorations, setMeasureDecorations] = useState<Record<number, MeasureDecoration>>({});
  const [showBarlinesPanel, setShowBarlinesPanel] = useState<boolean>(false);
  const [barlineTargetMeasure, setBarlineTargetMeasure] = useState<number>(0);
  const [isManualMenuOpen, setIsManualMenuOpen] = useState<boolean>(false);
  const [activeManualTopicId, setActiveManualTopicId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetchUserStudyState();
      const cloudEq = (
        res?.state?.drum_tunings as
          | { eq?: Partial<DrumEqByKitMap> | Partial<DrumEqMap> }
          | undefined
      )?.eq;
      if (!cancelled && cloudEq) {
        const hydrated = hydrateDrumEqByKit(cloudEq);
        setDrumEq(hydrated);
      }
    })();
    return () => {
      cancelled = true;
      if (eqSaveTimerRef.current !== null) {
        window.clearTimeout(eqSaveTimerRef.current);
      }
    };
  }, []);

  const scheduleCloudEqSave = () => {
    if (eqSaveTimerRef.current !== null) {
      window.clearTimeout(eqSaveTimerRef.current);
    }
    eqSaveTimerRef.current = window.setTimeout(() => {
      void saveDrumEqToCloud(getAllDrumEqByKit());
    }, 350);
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetchCloudScores();
      if (cancelled || !res.ok) return;

      const cloudMap = new Map<string, SavedGroove>();
      for (const s of res.scores) {
        cloudMap.set(s.id, {
          id: s.id,
          name: s.name,
          bpm: s.bpm,
          timeSignature: s.timeSignature as TimeSignatureId,
          subdivision: s.subdivision as SubdivisionType,
          beatSubdivisions: s.beatSubdivisions as SubdivisionType[] | undefined,
          measureCount: s.measureCount,
          grid: s.grid as GridState,
          sticking: s.sticking as Record<number, StickingVal>,
          createdAt: s.createdAt,
        });
      }

      // Upload any local-only grooves that are not yet in Supabase
      let localList: SavedGroove[] = [];
      try {
        const raw = safeStorage.getItem('batera_custom_grooves');
        localList = raw ? JSON.parse(raw) : [];
      } catch {
        localList = [];
      }

      for (const localItem of localList) {
        if (!cloudMap.has(localItem.id)) {
          cloudMap.set(localItem.id, localItem);
          void upsertCloudScore(localItem);
        }
      }

      const merged = Array.from(cloudMap.values());
      if (!cancelled) {
        setSavedGrooves(merged);
        safeStorage.setItem('batera_custom_grooves', JSON.stringify(merged));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  const [showSavedList, setShowSavedList] = useState<boolean>(false);
  const [gridMeasureIdx, setGridMeasureIdx] = useState<number>(0);
  const [paperMode, setPaperMode] = useState<'light' | 'dark'>('light');
  const [showDrumGrid, setShowDrumGrid] = useState<boolean>(true);
  const [gridMaxHeight, setGridMaxHeight] = useState<number>(380);
  const gridBodyRef = useRef<HTMLDivElement | null>(null);
  const gridResizeRef = useRef<{ startY: number; startH: number } | null>(null);
  const [scoreZoomed, setScoreZoomed] = useState<boolean>(false);
  const [isMobileDevice, setIsMobileDevice] = useState<boolean>(() =>
    typeof window !== 'undefined' ? Math.min(window.innerWidth, window.innerHeight) < 600 : false
  );
  const [mobileMeasureNotice, setMobileMeasureNotice] = useState<string>('');

  useEffect(() => {
    const checkOrientation = () => {
      setIsMobileDevice(Math.min(window.innerWidth, window.innerHeight) < 600);
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);
  const [selectedPieceMode, setSelectedPieceMode] = useState<'auto' | DrumInstrumentId>('auto');
  const [selectedHandMode, setSelectedHandMode] = useState<'none' | 'R' | 'L' | 'cycle'>('none');
  const [isEraserMode, setIsEraserMode] = useState(false);
  const [isSelectCopyMode, setIsSelectCopyMode] = useState(false);
  const [selectedNotes, setSelectedNotes] = useState<
    Array<{ instId: DrumInstrumentId; stepIdx: number }>
  >([]);
  const dragSelectOriginRef = useRef<{
    measureIdx: number;
    x: number;
    y: number;
    isRightDrag?: boolean;
  } | null>(null);
  const [selectionBox, setSelectionBox] = useState<{
    measureIdx: number;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);
  type CopiedBeatPayload = {
    notes: Array<{
      instId: DrumInstrumentId;
      relBeat: number;
      stepInBeat: number;
      val: CellValue;
    }>;
    stickings: Array<{
      relBeat: number;
      stepInBeat: number;
      hand: string;
    }>;
    beatSubs: SubdivisionType[];
    sourceMeasureIdx: number;
    anchorBeatInMeasure: number;
    beatSpan: number;
  };
  const [selectedPastePayload, setSelectedPastePayload] = useState<CopiedBeatPayload | null>(null);
  const [copiedNotes, setCopiedNotes] = useState<CopiedBeatPayload | null>(null);
  const [hoverStaffSlot, setHoverStaffSlot] = useState<{
    stepIdx: number;
    inst: InstrumentRowConfig;
  } | null>(null);

  const singleMeasure = getBeatStructure(timeSignature, subdivision);
  const { top, bottom, isEighthMeter, stepsPerBeat } = singleMeasure;
  const beatsPerMeasure = singleMeasure.beatGroups.length;
  const totalBeats = beatsPerMeasure * measureCount;
  const resolvedBeatSubs: SubdivisionType[] = Array.from({ length: totalBeats }, (_, i) =>
    beatSubdivisions[i] ?? subdivision
  );
  const eighthBaseGroups =
    timeSignature === '6/8' ? [3, 3] : timeSignature === '7/8' ? [2, 2, 3] : [];
  const beatGroups = resolvedBeatSubs.map((sub, bIdx) =>
    getStepsCountForSub(
      sub,
      isEighthMeter,
      eighthBaseGroups[bIdx % beatsPerMeasure] ?? 3
    )
  );
  const beatOffsets: number[] = [];
  {
    let acc = 0;
    beatGroups.forEach((g) => {
      beatOffsets.push(acc);
      acc += g;
    });
  }
  const totalSteps = beatOffsets.length > 0 ? beatOffsets[beatOffsets.length - 1] + beatGroups[beatGroups.length - 1] : 0;
  const measureOffsets = Array.from(
    { length: measureCount },
    (_, mIdx) => beatOffsets[mIdx * beatsPerMeasure] ?? 0
  );
  const measureStepCounts = Array.from({ length: measureCount }, (_, mIdx) => {
    const start = measureOffsets[mIdx];
    const end =
      mIdx + 1 < measureCount ? measureOffsets[mIdx + 1] : totalSteps;
    return end - start;
  });

  const measureSvgRefs = useRef<Array<SVGSVGElement | null>>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const snareForteBufferRef = useRef<AudioBuffer | null>(null);
  const snareLeveBufferRef = useRef<AudioBuffer | null>(null);
  const noiseBufferRef = useRef<AudioBuffer | null>(null);

  // Refs for real-time audio scheduler
  const gridRef = useRef<GridState>(grid);
  const bpmRef = useRef<number>(bpm);
  const subdivisionRef = useRef<SubdivisionType>(subdivision);
  const totalStepsRef = useRef<number>(totalSteps);
  const beatOffsetsRef = useRef<number[]>(beatOffsets);
  const beatGroupsRef = useRef<number[]>(beatGroups);
  const resolvedBeatSubsRef = useRef<SubdivisionType[]>(resolvedBeatSubs);
  const isEighthMeterRef = useRef<boolean>(isEighthMeter);
  const clickEnabledRef = useRef<boolean>(clickEnabled);
  const stepIndexRef = useRef<number>(0);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    gridRef.current = grid;
  }, [grid]);

  useEffect(() => {
    bpmRef.current = bpm;
  }, [bpm]);

  useEffect(() => {
    subdivisionRef.current = subdivision;
  }, [subdivision]);

  useEffect(() => {
    totalStepsRef.current = totalSteps;
    beatOffsetsRef.current = beatOffsets;
    beatGroupsRef.current = beatGroups;
    resolvedBeatSubsRef.current = resolvedBeatSubs;
    isEighthMeterRef.current = isEighthMeter;
  }, [totalSteps, beatOffsets, beatGroups, resolvedBeatSubs, isEighthMeter]);

  const historyStackRef = useRef<
    Array<{
      grid: GridState;
      sticking: string[];
      timeSignature: TimeSignatureId;
      subdivision: SubdivisionType;
      measureCount: number;
      beatSubdivisions: SubdivisionType[];
    }>
  >([]);
  const isUndoingRef = useRef<boolean>(false);
  const lastSnapshotKeyRef = useRef<string>('');

  useEffect(() => {
    const key = JSON.stringify({
      grid,
      sticking,
      timeSignature,
      subdivision,
      measureCount,
      beatSubdivisions,
    });
    if (isUndoingRef.current) {
      isUndoingRef.current = false;
      lastSnapshotKeyRef.current = key;
      return;
    }
    if (key !== lastSnapshotKeyRef.current) {
      const clonedGrid = { ...grid };
      (Object.keys(clonedGrid) as DrumInstrumentId[]).forEach((k) => {
        clonedGrid[k] = [...(grid[k] || [])];
      });
      historyStackRef.current.push({
        grid: clonedGrid,
        sticking: [...sticking],
        timeSignature,
        subdivision,
        measureCount,
        beatSubdivisions: [...beatSubdivisions],
      });
      if (historyStackRef.current.length > 50) {
        historyStackRef.current.shift();
      }
      lastSnapshotKeyRef.current = key;
    }
  }, [grid, sticking, timeSignature, subdivision, measureCount, beatSubdivisions]);

  useEffect(() => {
    const handleUndoKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== 'z') return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (historyStackRef.current.length <= 1) return;
      e.preventDefault();
      historyStackRef.current.pop();
      const prev = historyStackRef.current[historyStackRef.current.length - 1];
      if (!prev) return;
      isUndoingRef.current = true;
      const restoredGrid = { ...prev.grid };
      (Object.keys(restoredGrid) as DrumInstrumentId[]).forEach((k) => {
        restoredGrid[k] = [...(prev.grid[k] || [])];
      });
      gridRef.current = restoredGrid;
      setGrid(restoredGrid);
      setSticking([...prev.sticking]);
      setTimeSignature(prev.timeSignature);
      setSubdivision(prev.subdivision);
      setMeasureCount(prev.measureCount);
      setBeatSubdivisions([...prev.beatSubdivisions]);
      setSelectedNoteSlot(null);
    };
    window.addEventListener('keydown', handleUndoKey);
    return () => window.removeEventListener('keydown', handleUndoKey);
  }, []);

  useEffect(() => {
    clickEnabledRef.current = clickEnabled;
  }, [clickEnabled]);

  // Initialize AudioContext and preload real snare samples in background (non-blocking for mobile)
  const snarePreloadStartedRef = useRef<boolean>(false);
  const ensureAudioContext = useCallback(async () => {
    try {
      if (!audioCtxRef.current) {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtx) return null;
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        try {
          await ctx.resume();
        } catch {
          // ignore resume errors on restricted mobile browsers
        }
      }

      // iOS Safari unlock: play a 1-sample silent buffer inside the user gesture
      try {
        const unlockBuf = ctx.createBuffer(1, 1, 22050);
        const unlockSrc = ctx.createBufferSource();
        unlockSrc.buffer = unlockBuf;
        unlockSrc.connect(ctx.destination);
        unlockSrc.start(0);
      } catch {
        // ignore unlock errors
      }

      if (!noiseBufferRef.current) {
        const bufferSize = Math.floor(ctx.sampleRate * 1.5);
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        noiseBufferRef.current = buffer;
      }

      if (!snarePreloadStartedRef.current) {
        snarePreloadStartedRef.current = true;
        void (async () => {
          if (!snareForteBufferRef.current) {
            try {
              const res = await fetch('/inward-paradiddle/caixa-forte.wav');
              if (res.ok) {
                const ab = await res.arrayBuffer();
                snareForteBufferRef.current = await ctx.decodeAudioData(ab);
              }
            } catch { }
          }
          if (!snareLeveBufferRef.current) {
            try {
              const res = await fetch('/inward-paradiddle/caixa-leve.wav');
              if (res.ok) {
                const ab = await res.arrayBuffer();
                snareLeveBufferRef.current = await ctx.decodeAudioData(ab);
              }
            } catch { }
          }
        })();
      }
      return ctx;
    } catch {
      return null;
    }
  }, []);

  // Synthesize + play acoustic drum kit sounds at a given step
  const triggerStepAudio = useCallback((stepIdx: number) => {
    const ctx = audioCtxRef.current;
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => { });
    }
    triggerAcousticDrumStep({
      ctx,
      grid: gridRef.current,
      stepIdx,
      clickEnabled: clickEnabledRef.current,
      isBeatStart: beatOffsetsRef.current.includes(stepIdx),
      snareForteBuffer: snareForteBufferRef.current,
      snareLeveBuffer: snareLeveBufferRef.current,
    });
  }, []);

  // Playback loop controller (supports mixed subdivisions per beat)
  useEffect(() => {
    if (!isPlaying) {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setCurrentStep(-1);
      return;
    }

    let cancelled = false;
    stepIndexRef.current = 0;

    const scheduleStep = () => {
      if (cancelled) return;
      const stepIdx = stepIndexRef.current % Math.max(1, totalStepsRef.current);
      setCurrentStep(stepIdx);
      triggerStepAudio(stepIdx);

      // Determine duration of this specific step based on its beat's subdivision
      const offsets = beatOffsetsRef.current;
      let bIdx = 0;
      for (let b = offsets.length - 1; b >= 0; b--) {
        if (stepIdx >= offsets[b]) {
          bIdx = b;
          break;
        }
      }
      const beatSub = resolvedBeatSubsRef.current[bIdx] ?? subdivisionRef.current;
      const subDivisor = isEighthMeterRef.current
        ? beatSub === 32
          ? 4
          : beatSub === 16
            ? 2
            : 1
        : beatGroupsRef.current[bIdx] || 1;
      const stepDurationMs = (60 / bpmRef.current / Math.max(1, subDivisor)) * 1000;

      stepIndexRef.current = (stepIdx + 1) % Math.max(1, totalStepsRef.current);
      timerRef.current = window.setTimeout(scheduleStep, stepDurationMs);
    };

    scheduleStep();

    return () => {
      cancelled = true;
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isPlaying, triggerStepAudio]);

  const handleTogglePlay = async () => {
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      await ensureAudioContext();
      setIsPlaying(true);
    }
  };

  useEffect(() => {
    const handleSpacePlay = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.key !== ' ') return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      e.preventDefault();
      if (isPlaying) {
        setIsPlaying(false);
      } else {
        void ensureAudioContext().then(() => setIsPlaying(true));
      }
    };
    window.addEventListener('keydown', handleSpacePlay);
    return () => window.removeEventListener('keydown', handleSpacePlay);
  }, [isPlaying, ensureAudioContext]);

  const applyStructureChange = (
    nextSig: TimeSignatureId,
    nextSub: SubdivisionType,
    nextMeasures = measureCount,
    nextBeatSubsOverride?: SubdivisionType[]
  ) => {
    setIsPlaying(false);
    const nextStruct = getBeatStructure(nextSig, nextSub);
    const nextBeatsPerMeasure = nextStruct.beatGroups.length;
    const nextTotalBeats = nextBeatsPerMeasure * nextMeasures;
    const nextEighth = nextSig.endsWith('/8');
    const nextEighthBase = nextSig === '6/8' ? [3, 3] : nextSig === '7/8' ? [2, 2, 3] : [];

    const nextBeatSubs: SubdivisionType[] = Array.from({ length: nextTotalBeats }, (_, i) =>
      nextBeatSubsOverride ? (nextBeatSubsOverride[i] ?? nextSub) : nextSub
    );
    const nextTotalSteps = nextBeatSubs.reduce((sum, sub, bIdx) => {
      return sum + getStepsCountForSub(sub, nextEighth, nextEighthBase[bIdx % nextBeatsPerMeasure] ?? 3);
    }, 0);

    setTimeSignature(nextSig);
    setSubdivision(nextSub);
    setMeasureCount(nextMeasures);
    setBeatSubdivisions(nextBeatSubs);
    setGrid((prev) => resizeGrid(prev, nextTotalSteps));
    setSticking((prev) => {
      const next = Array(nextTotalSteps).fill('');
      for (let i = 0; i < Math.min(prev.length, next.length); i++) next[i] = prev[i];
      return next;
    });
  };

  const handleChangeBeatSubdivision = (
    beatIdx: number,
    nextSub: SubdivisionType,
    placeNote?: { instId: DrumInstrumentId; subIdx: number; val: CellValue }
  ) => {
    setIsPlaying(false);
    const oldLen = beatGroups[beatIdx] || 1;
    const oldStart = beatOffsets[beatIdx] || 0;
    const newLen = getStepsCountForSub(
      nextSub,
      isEighthMeter,
      eighthBaseGroups[beatIdx % beatsPerMeasure] ?? 3
    );

    setBeatSubdivisions((prev) => {
      const copy = Array.from({ length: totalBeats }, (_, i) => prev[i] ?? subdivision);
      copy[beatIdx] = nextSub;
      return copy;
    });

    const spliceArr = <T,>(arr: T[], fillVal: T): T[] => {
      const before = arr.slice(0, oldStart);
      const mid = arr.slice(oldStart, oldStart + oldLen);
      const after = arr.slice(oldStart + oldLen);
      const resizedMid = Array.from({ length: newLen }, (_, i) =>
        i < mid.length ? mid[i] : fillVal
      );
      return [...before, ...resizedMid, ...after];
    };

    setGrid((prev) => {
      const nextGrid = { ...prev };
      (Object.keys(nextGrid) as DrumInstrumentId[]).forEach((key) => {
        nextGrid[key] = spliceArr(nextGrid[key] || [], 0 as CellValue);
      });
      if (placeNote) {
        const clampedSub = Math.max(0, Math.min(newLen - 1, placeNote.subIdx));
        const targetStep = oldStart + clampedSub;
        nextGrid[placeNote.instId] = [...(nextGrid[placeNote.instId] || [])];
        nextGrid[placeNote.instId][targetStep] = placeNote.val;
      }
      gridRef.current = nextGrid;
      return nextGrid;
    });

    setSticking((prev) => spliceArr(prev, ''));
  };

  const handleChangeMeasureCount = (nextCount: number) => {
    const safeCount = Math.max(1, nextCount);
    if (isMobileDevice && safeCount > 1) {
      setMobileMeasureNotice(
        'Adicionar mais compassos está disponível apenas no computador ou tablet, pois exige uma tela maior.'
      );
      return;
    }
    if (safeCount === measureCount) return;
    const nextTotalBeats = beatsPerMeasure * safeCount;
    const preservedBeatSubs = Array.from({ length: nextTotalBeats }, (_, i) =>
      resolvedBeatSubs[i] ?? subdivision
    );
    applyStructureChange(timeSignature, subdivision, safeCount, preservedBeatSubs);
  };

  const handleChangeTimeSignature = (newSig: TimeSignatureId) => {
    if (newSig === timeSignature) return;
    // In 6/8 or 7/8, Tercinas (12), Sextinas (24), and Semínimas (4) don't apply; fallback to Colcheias (8)
    const safeSub =
      newSig.endsWith('/8') && (subdivision === 12 || subdivision === 24 || subdivision === 4)
        ? 8
        : subdivision;
    applyStructureChange(newSig, safeSub);
  };

  const handleChangeSubdivision = (newSub: SubdivisionType) => {
    if (newSub === subdivision) return;
    setSubdivision(newSub);
  };

  const handleToggleCell = async (instId: DrumInstrumentId, stepIdx: number) => {
    await ensureAudioContext();
    setGrid((prev) => {
      const currentVal = prev[instId][stepIdx];
      let nextVal: CellValue = 0;

      const supportsRudiments =
        instId === 'snare' ||
        instId === 'tom1' ||
        instId === 'tom2' ||
        instId === 'floortom' ||
        instId === 'rim';

      if (instId === 'snare') {
        nextVal = currentVal === activeTool ? 0 : activeTool;
      } else if (supportsRudiments) {
        const target: CellValue = activeTool === 3 ? 1 : activeTool;
        nextVal = currentVal === target ? 0 : target;
      } else if (instId === 'hihat' && activeTool === 2 && selectedPieceMode !== 'hihat') {
        const target: CellValue = 6;
        nextVal = currentVal === target ? 0 : target;
      } else {
        const target: CellValue = activeTool === 2 ? 2 : 1;
        nextVal = currentVal === target ? 0 : target;
      }

      const updatedRow = [...prev[instId]];
      updatedRow[stepIdx] = nextVal;
      const nextGrid = { ...prev, [instId]: updatedRow };
      gridRef.current = nextGrid;
      if (nextVal > 0 && !isPlaying) {
        triggerStepAudio(stepIdx);
      }
      return nextGrid;
    });
  };

  const getCellSymbol = (inst: InstrumentRowConfig, cellVal: CellValue): string => {
    if (cellVal === 0) return '';
    if (inst.id === 'hihat' && cellVal === 2) return 'O';
    if (cellVal === 2 || cellVal === 6) return '>';
    if (cellVal === 3) return '(●)';
    if (cellVal === 4) return '♪●';
    if (cellVal === 5) return '♫●';
    return inst.notehead === 'x' || inst.notehead === 'circle-x' ? '✕' : '●';
  };

  const handleCycleSticking = (stepIdx: number) => {
    setSticking((prev) => {
      const copy = [...prev];
      const cur = copy[stepIdx] || '';
      copy[stepIdx] = cur === '' ? 'R' : cur === 'R' ? 'L' : '';
      return copy;
    });
  };

  const handleClearGrid = () => {
    setIsPlaying(false);
    const empty = createEmptyGrid(totalSteps);
    setGrid(empty);
    gridRef.current = empty;
    setSticking(Array(totalSteps).fill(''));
    setMeasureDecorations({});
  };

  const updateMeasureDecoration = (mIdx: number, patch: Partial<MeasureDecoration>) => {
    setMeasureDecorations((prev) => {
      const current = prev[mIdx] || {};
      const nextDec: MeasureDecoration = { ...current, ...patch };
      if (nextDec.startBarline === 'default') delete nextDec.startBarline;
      if (nextDec.endBarline === 'auto') delete nextDec.endBarline;
      if (nextDec.returnSign === 'none') delete nextDec.returnSign;
      const next = { ...prev };
      if (!nextDec.startBarline && !nextDec.endBarline && !nextDec.returnSign) {
        delete next[mIdx];
      } else {
        next[mIdx] = nextDec;
      }
      return next;
    });
  };

  const handleClearInstrument = (instId: DrumInstrumentId) => {
    setGrid((prev) => {
      const nextGrid = {
        ...prev,
        [instId]: Array(totalSteps).fill(0),
      };
      gridRef.current = nextGrid;
      return nextGrid;
    });
  };

  const handleLoadPreset = (preset: PresetGroove) => {
    setIsPlaying(false);
    const nextSig = preset.timeSignature || '4/4';
    setTimeSignature(nextSig);
    setSubdivision(preset.subdivision);
    setMeasureCount(1);
    const pBeats = getBeatStructure(nextSig, preset.subdivision).beatGroups.length;
    setBeatSubdivisions(Array(pBeats).fill(preset.subdivision));
    setBpm(preset.bpm);
    const built = preset.build();
    setGrid(built.grid);
    setSticking(built.sticking);
    setGrooveTitle(preset.name);
  };

  const handleSaveGroove = async () => {
    if (isSavingGroove) return;
    setIsSavingGroove(true);
    const cleanName = grooveTitle.trim() || `Groove ${savedGrooves.length + 1}`;
    const newItem: SavedGroove = {
      id: `groove-${Date.now()}`,
      name: cleanName,
      bpm,
      timeSignature,
      subdivision,
      beatSubdivisions: resolvedBeatSubs,
      measureCount,
      measureDecorations,
      grid,
      sticking,
      createdAt: new Date().toLocaleDateString('pt-BR'),
    };
    const updated = [newItem, ...savedGrooves];
    setSavedGrooves(updated);
    safeStorage.setItem('batera_custom_grooves', JSON.stringify(updated));
    const savedToCloud = await upsertCloudScore(newItem);
    setIsSavingGroove(false);
    setSaveMessage(
      savedToCloud
        ? 'Partitura salva na nuvem!'
        : 'Partitura salva no dispositivo!'
    );
    setTimeout(() => setSaveMessage(''), 3000);
  };

  const handleDeleteSavedGroove = (id: string) => {
    const updated = savedGrooves.filter((g) => g.id !== id);
    setSavedGrooves(updated);
    safeStorage.setItem('batera_custom_grooves', JSON.stringify(updated));
    void deleteCloudScore(id);
  };

  const handleExportPDF = async () => {
    const svgs = measureSvgRefs.current
      .slice(0, measureCount)
      .filter((el): el is SVGSVGElement => Boolean(el));
    if (svgs.length === 0) return;

    const serializer = new XMLSerializer();

    const renderMeasureToImage = (svgElement: SVGSVGElement) =>
      new Promise<{ dataUrl: string; aspect: number }>((resolve, reject) => {
        const vb = (svgElement.getAttribute('viewBox') || '0 0 800 180')
          .trim()
          .split(/\s+/)
          .map(Number);
        const vbW = vb[2] && vb[2] > 0 ? vb[2] : 800;
        const vbH = vb[3] && vb[3] > 0 ? vb[3] : 180;
        const aspect = vbH / vbW;

        let svgString = serializer.serializeToString(svgElement);
        // Ensure crisp black-on-white notation for PDF printing regardless of light/dark mode
        svgString = svgString
          .replace(/style="[^"]*filter:[^"]*"/gi, '')
          .replace(/#ffffff/gi, '#111111')
          .replace(/#f4f4f5/gi, '#111111')
          .replace(/#e4e4e7/gi, '#111111')
          .replace(/#d4d4d8/gi, '#222222')
          .replace(/#a1a1aa/gi, '#444444')
          .replace(/#71717a/gi, '#555555')
          .replace(/#52525b/gi, '#666666')
          .replace(/#3f3f46/gi, '#888888')
          .replace(/#27272a/gi, '#bbbbbb');

        const svgBlob = new Blob([svgString], {
          type: 'image/svg+xml;charset=utf-8',
        });
        const url = URL.createObjectURL(svgBlob);
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = 1600;
          canvas.height = Math.max(220, Math.round(1600 * aspect));
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve({ dataUrl: canvas.toDataURL('image/png'), aspect });
          } else {
            reject(new Error('Canvas context unavailable'));
          }
          URL.revokeObjectURL(url);
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          reject(new Error('Failed to render measure SVG'));
        };
        img.src = url;
      });

    try {
      const rendered = await Promise.all(svgs.map(renderMeasureToImage));
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      const pageWidth = 297;
      const pageHeight = 210;
      const marginX = 12;
      const usableWidth = pageWidth - marginX * 2; // 273mm
      const cols = rendered.length === 1 ? 1 : 2;
      const colGap = cols === 2 ? 5 : 0;
      const colWidth = (usableWidth - colGap) / cols;
      const rowGap = 5;

      const drawHeader = (isFirstPage: boolean) => {
        pdf.setTextColor(20, 20, 20);
        if (isFirstPage) {
          pdf.setFontSize(17);
          pdf.text(grooveTitle || 'Partitura de Bateria - Batera no Tempo', marginX, 16);
          pdf.setFontSize(10);
          pdf.setTextColor(100, 100, 100);
          pdf.text(
            `Andamento: ${bpm} BPM  |  Compasso: ${timeSignature}  |  ${measureCount} ${measureCount === 1 ? 'Compasso' : 'Compassos'}  |  Batera no Tempo`,
            marginX,
            23
          );
          return 29;
        }
        pdf.setFontSize(11);
        pdf.setTextColor(90, 90, 90);
        pdf.text(`${grooveTitle || 'Partitura de Bateria'} (continuação)`, marginX, 13);
        return 18;
      };

      let cursorY = drawHeader(true);

      for (let i = 0; i < rendered.length; i += cols) {
        const rowItems = rendered.slice(i, i + cols);
        const rowHeights = rowItems.map((item) => colWidth * item.aspect);
        const rowH = Math.max(...rowHeights);

        if (cursorY + rowH > pageHeight - 10) {
          pdf.addPage();
          cursorY = drawHeader(false);
        }

        rowItems.forEach((item, colIdx) => {
          const x = marginX + colIdx * (colWidth + colGap);
          const h = colWidth * item.aspect;
          pdf.addImage(item.dataUrl, 'PNG', x, cursorY, colWidth, h);
        });

        cursorY += rowH + rowGap;
      }

      pdf.save(
        `${(grooveTitle || 'partitura-bateria').toLowerCase().replace(/\s+/g, '-')}.pdf`
      );
    } catch (err) {
      console.error('Erro ao exportar PDF:', err);
    }
  };

  const getBeatIndexForStep = (idx: number) => {
    for (let b = beatOffsets.length - 1; b >= 0; b--) {
      if (idx >= beatOffsets[b]) return b;
    }
    return 0;
  };

  // Helper labels for subdivisions (uses each beat's own subdivision)
  const getStepLabel = (idx: number): string => {
    const globalBeatIdx = getBeatIndexForStep(idx);
    const beatSub = resolvedBeatSubs[globalBeatIdx] ?? subdivision;
    const localBeatIdx = globalBeatIdx % beatsPerMeasure;
    const sub = idx - (beatOffsets[globalBeatIdx] ?? 0);

    if (isEighthMeter) {
      return `${sub + 1}`;
    }
    if (beatSub === 4) {
      return `${localBeatIdx + 1}`;
    }
    if (beatSub === 16) {
      return sub === 0 ? `${localBeatIdx + 1}` : sub === 1 ? 'e' : sub === 2 ? '+' : 'a';
    }
    if (beatSub === 12) {
      return sub === 0 ? `${localBeatIdx + 1}` : sub === 1 ? 'e' : 'a';
    }
    if (beatSub === 24 || beatSub === 32) {
      return sub === 0 ? `${localBeatIdx + 1}` : `${sub + 1}`;
    }
    return sub === 0 ? `${localBeatIdx + 1}` : '+';
  };

  // --- SVG SHEET MUSIC GEOMETRY (PER MEASURE ROW, PROPORTIONAL PER BEAT) ---
  const svgWidth = 920;
  const svgMinY = -30;
  const svgHeight = 158;
  const svgViewHeight = svgHeight - svgMinY;
  const staffLeft = 10;
  const staffRight = 910;
  const lastNoteX = 892;
  const getMeasureFirstNoteX = (measureIdx: number) => (measureIdx === 0 ? 86 : 44);

  const getGlobalStepX = (stepIdx: number): number => {
    const globalBeatIdx = getBeatIndexForStep(stepIdx);
    const measureIdx = Math.floor(globalBeatIdx / beatsPerMeasure);
    const localBeatIdx = globalBeatIdx % beatsPerMeasure;
    const firstX = getMeasureFirstNoteX(measureIdx);
    const beatWidth = (lastNoteX - firstX + 26) / Math.max(1, beatsPerMeasure);
    const beatStartX = firstX + localBeatIdx * beatWidth;
    const beatLen = Math.max(1, beatGroups[globalBeatIdx] || 1);
    const subIdx = stepIdx - (beatOffsets[globalBeatIdx] ?? 0);
    return beatStartX + (subIdx / beatLen) * (beatWidth - 8);
  };

  const getStepMeasureIdx = (stepIdx: number): number => {
    const globalBeatIdx = getBeatIndexForStep(stepIdx);
    return Math.floor(globalBeatIdx / beatsPerMeasure);
  };

  const staffLinesY = [35, 58, 81, 104, 127];

  const getStepActiveInstruments = (stepIdx: number) => {
    return INSTRUMENTS.filter((inst) => (grid[inst.id]?.[stepIdx] || 0) > 0);
  };

  const getStaffSlotFromEvent = (
    e: React.MouseEvent<SVGSVGElement>,
    measureIdx: number
  ): { stepIdx: number; inst: InstrumentRowConfig } | null => {
    const svg = e.currentTarget;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    const svgX = ((e.clientX - rect.left) / rect.width) * svgWidth;
    const svgY = svgMinY + ((e.clientY - rect.top) / rect.height) * svgViewHeight;
    const firstX = getMeasureFirstNoteX(measureIdx);

    const minAllowedY = selectedHandMode !== 'none' || isEraserMode ? svgMinY : 0;
    if (svgX < firstX - 18 || svgX > lastNoteX + 26 || svgY < minAllowedY || svgY > 150) {
      return null;
    }

    const mStart = measureOffsets[measureIdx] ?? 0;
    const mCount = measureStepCounts[measureIdx] ?? 0;
    let stepIdx = mStart;
    let minXDist = Infinity;
    for (let s = mStart; s < mStart + mCount; s++) {
      const dist = Math.abs(svgX - getGlobalStepX(s));
      if (dist < minXDist) {
        minXDist = dist;
        stepIdx = s;
      }
    }

    if (selectedPieceMode !== 'auto') {
      const forced = INSTRUMENTS.find((i) => i.id === selectedPieceMode);
      if (forced) return { stepIdx, inst: forced };
    }

    let bestInst = INSTRUMENTS[0];
    let bestDist = Infinity;
    for (const inst of INSTRUMENTS) {
      if (inst.id === 'rim') continue;
      const d = Math.abs(svgY - inst.staffY);
      if (d < bestDist) {
        bestDist = d;
        bestInst = inst;
      }
    }
    if (
      bestInst.id === 'snare' &&
      (grid.rim?.[stepIdx] || 0) > 0 &&
      (grid.snare?.[stepIdx] || 0) === 0
    ) {
      const rimInst = INSTRUMENTS.find((i) => i.id === 'rim');
      if (rimInst) bestInst = rimInst;
    }

    return { stepIdx, inst: bestInst };
  };

  const handleApplyHandAtStep = (stepIdx: number) => {
    setSticking((prev) => {
      const copy = [...prev];
      const cur = copy[stepIdx] || '';
      if (selectedHandMode === 'R') {
        copy[stepIdx] = cur === 'R' ? '' : 'R';
      } else if (selectedHandMode === 'L') {
        copy[stepIdx] = cur === 'L' ? '' : 'L';
      } else if (selectedHandMode === 'cycle') {
        copy[stepIdx] = cur === '' ? 'R' : cur === 'R' ? 'L' : '';
      }
      return copy;
    });
  };

  const [selectedNoteSlot, setSelectedNoteSlot] = useState<{
    instId: DrumInstrumentId;
    stepIdx: number;
    val: CellValue;
  } | null>(null);

  const dragNoteRef = useRef<{
    instId: DrumInstrumentId;
    stepIdx: number;
    val: CellValue;
    moved: boolean;
  } | null>(null);
  const [isDraggingNote, setIsDraggingNote] = useState(false);

  const eraseNoteAtSlot = (instId: DrumInstrumentId, stepIdx: number) => {
    setGrid((prev) => {
      if ((prev[instId]?.[stepIdx] || 0) === 0) return prev;
      const next = { ...prev };
      next[instId] = [...(prev[instId] || [])];
      next[instId][stepIdx] = 0;
      return next;
    });
  };

  const eraseStickingAtStep = (stepIdx: number) => {
    setSticking((prev) => {
      if (!prev[stepIdx]) return prev;
      const copy = [...prev];
      copy[stepIdx] = '';
      return copy;
    });
  };

  const handleClearAllStickings = () => {
    setSticking((prev) => prev.map(() => ''));
  };

  const deleteSelectedNotes = () => {
    if (selectedNotes.length === 0) return;
    setGrid((prev) => {
      const next = { ...prev };
      selectedNotes.forEach(({ instId, stepIdx }) => {
        if (next[instId]) {
          if (next[instId] === prev[instId]) {
            next[instId] = [...prev[instId]];
          }
          next[instId][stepIdx] = 0;
        }
      });
      gridRef.current = next;
      return next;
    });
    setSelectedNotes([]);
    setSelectedPastePayload(null);
    setSelectedNoteSlot(null);
  };

  useEffect(() => {
    if (!selectedNoteSlot && selectedNotes.length === 0) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'Escape') {
        setSelectedNotes([]);
        setSelectedPastePayload(null);
        setSelectedNoteSlot(null);
        return;
      }
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;
      e.preventDefault();
      if (selectedNotes.length > 0) {
        deleteSelectedNotes();
      } else if (selectedNoteSlot) {
        eraseNoteAtSlot(selectedNoteSlot.instId, selectedNoteSlot.stepIdx);
        setSelectedNoteSlot(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedNoteSlot, selectedNotes]);

  useEffect(() => {
    if (selectedNotes.length === 0 && !selectedNoteSlot) return;
    const handleOutsidePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (
        target.closest('[data-score-area="true"]') ||
        target.closest('[data-selection-bar="true"]')
      ) {
        return;
      }
      setSelectedNotes([]);
      setSelectedPastePayload(null);
      setSelectedNoteSlot(null);
    };
    window.addEventListener('pointerdown', handleOutsidePointerDown);
    return () => window.removeEventListener('pointerdown', handleOutsidePointerDown);
  }, [selectedNotes.length, selectedNoteSlot]);

  const getSvgPoint = (e: React.PointerEvent<SVGSVGElement>): { x: number; y: number } | null => {
    const rect = e.currentTarget?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((e.clientX - rect.left) / rect.width) * svgWidth,
      y: svgMinY + ((e.clientY - rect.top) / rect.height) * svgViewHeight,
    };
  };

  const captureSelectionPayload = (
    measureIdx: number,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number
  ): {
    payload: CopiedBeatPayload | null;
    picked: Array<{ instId: DrumInstrumentId; stepIdx: number }>;
  } => {
    const mOffset = measureOffsets[measureIdx] ?? 0;
    const mStepCount = measureStepCounts[measureIdx] ?? 0;
    const picked: Array<{ instId: DrumInstrumentId; stepIdx: number }> = [];
    const rawNotes: Array<{
      instId: DrumInstrumentId;
      beatInMeasure: number;
      stepInBeat: number;
      val: CellValue;
    }> = [];
    let minBeatInMeasure = Infinity;
    let maxBeatInMeasure = -1;

    for (let s = mOffset; s < mOffset + mStepCount; s++) {
      const sx = getGlobalStepX(s);
      if (sx < minX - 10 || sx > maxX + 10) continue;
      const gBeat = getBeatIndexForStep(s);
      const beatInMeasure = gBeat % beatsPerMeasure;
      const stepInBeat = s - (beatOffsets[gBeat] ?? 0);
      for (const inst of INSTRUMENTS) {
        const val = (grid[inst.id]?.[s] || 0) as CellValue;
        if (val > 0 && inst.staffY >= minY - 12 && inst.staffY <= maxY + 12) {
          picked.push({ instId: inst.id, stepIdx: s });
          minBeatInMeasure = Math.min(minBeatInMeasure, beatInMeasure);
          maxBeatInMeasure = Math.max(maxBeatInMeasure, beatInMeasure);
          rawNotes.push({ instId: inst.id, beatInMeasure, stepInBeat, val });
        }
      }
    }

    if (rawNotes.length === 0) {
      return { payload: null, picked };
    }

    const firstX = getMeasureFirstNoteX(measureIdx);
    const beatWidth = (lastNoteX - firstX + 26) / Math.max(1, beatsPerMeasure);
    const boxStartBeat = Math.max(
      0,
      Math.min(beatsPerMeasure - 1, Math.floor((minX - firstX + 10) / beatWidth))
    );
    const boxEndBeat = Math.max(
      0,
      Math.min(beatsPerMeasure - 1, Math.floor((maxX - firstX + 10) / beatWidth))
    );

    const anchorBeatInMeasure = Math.min(minBeatInMeasure, boxStartBeat);
    const endBeatInMeasure = Math.max(maxBeatInMeasure, boxEndBeat);
    const beatSpan = endBeatInMeasure - anchorBeatInMeasure + 1;

    const beatSubs: SubdivisionType[] = Array.from({ length: beatSpan }, (_, r) => {
      const gBeat = measureIdx * beatsPerMeasure + anchorBeatInMeasure + r;
      return resolvedBeatSubs[gBeat] ?? subdivision;
    });

    const capturedStickings: Array<{ relBeat: number; stepInBeat: number; hand: string }> = [];
    for (let r = 0; r < beatSpan; r++) {
      const gBeat = measureIdx * beatsPerMeasure + anchorBeatInMeasure + r;
      const bStart = beatOffsets[gBeat] ?? 0;
      const bLen = beatGroups[gBeat] || 1;
      for (let sb = 0; sb < bLen; sb++) {
        const hand = sticking[bStart + sb];
        if (hand) {
          capturedStickings.push({ relBeat: r, stepInBeat: sb, hand });
        }
      }
    }

    return {
      picked,
      payload: {
        notes: rawNotes.map((n) => ({
          instId: n.instId,
          relBeat: n.beatInMeasure - anchorBeatInMeasure,
          stepInBeat: n.stepInBeat,
          val: n.val,
        })),
        stickings: capturedStickings,
        beatSubs,
        sourceMeasureIdx: measureIdx,
        anchorBeatInMeasure,
        beatSpan,
      },
    };
  };

  const pasteCopiedNotesToMeasure = (
    targetMeasureIdx: number,
    clickedBeatInMeasure: number,
    payloadOverride?: CopiedBeatPayload | null
  ) => {
    const payload = payloadOverride ?? copiedNotes;
    if (!payload) return;

    const startDestBeat =
      payload.beatSpan >= beatsPerMeasure
        ? 0
        : Math.max(0, Math.min(beatsPerMeasure - payload.beatSpan, clickedBeatInMeasure));

    const nextBeatSubs: SubdivisionType[] = Array.from(
      { length: totalBeats },
      (_, i) => resolvedBeatSubs[i] ?? subdivision
    );
    for (let r = 0; r < payload.beatSpan; r++) {
      const destBeatInMeasure = startDestBeat + r;
      if (destBeatInMeasure < 0 || destBeatInMeasure >= beatsPerMeasure) continue;
      const destGlobalBeat = targetMeasureIdx * beatsPerMeasure + destBeatInMeasure;
      nextBeatSubs[destGlobalBeat] = payload.beatSubs[r] ?? subdivision;
    }

    const nextBeatGroups = nextBeatSubs.map((sub, idx) =>
      getStepsCountForSub(sub, isEighthMeter, eighthBaseGroups[idx % beatsPerMeasure] ?? 3)
    );
    const nextBeatOffsets: number[] = [];
    let accSteps = 0;
    for (const gLen of nextBeatGroups) {
      nextBeatOffsets.push(accSteps);
      accSteps += gLen;
    }

    const remapArrByBeat = <T,>(oldArr: T[], fillVal: T): T[] => {
      const out = Array<T>(accSteps).fill(fillVal);
      for (let b = 0; b < totalBeats; b++) {
        const oldStart = beatOffsets[b] ?? 0;
        const oldLen = beatGroups[b] || 1;
        const newStart = nextBeatOffsets[b] ?? 0;
        const newLen = nextBeatGroups[b] || 1;
        const copyLen = Math.min(oldLen, newLen);
        for (let k = 0; k < copyLen; k++) {
          if (oldStart + k < oldArr.length) {
            out[newStart + k] = oldArr[oldStart + k];
          }
        }
      }
      return out;
    };

    setBeatSubdivisions(nextBeatSubs);

    setGrid((prev) => {
      const next = { ...prev };
      (Object.keys(next) as DrumInstrumentId[]).forEach((key) => {
        next[key] = remapArrByBeat(prev[key] || [], 0 as CellValue);
      });

      for (let r = 0; r < payload.beatSpan; r++) {
        const destBeatInMeasure = startDestBeat + r;
        if (destBeatInMeasure < 0 || destBeatInMeasure >= beatsPerMeasure) continue;
        const destGlobalBeat = targetMeasureIdx * beatsPerMeasure + destBeatInMeasure;
        const destStart = nextBeatOffsets[destGlobalBeat] ?? 0;
        const destLen = nextBeatGroups[destGlobalBeat] || 1;

        (Object.keys(next) as DrumInstrumentId[]).forEach((key) => {
          for (let k = 0; k < destLen; k++) {
            next[key][destStart + k] = 0;
          }
        });
      }

      for (const note of payload.notes) {
        const destBeatInMeasure = startDestBeat + note.relBeat;
        if (destBeatInMeasure < 0 || destBeatInMeasure >= beatsPerMeasure) continue;
        const destGlobalBeat = targetMeasureIdx * beatsPerMeasure + destBeatInMeasure;
        const destStart = nextBeatOffsets[destGlobalBeat] ?? 0;
        const destLen = nextBeatGroups[destGlobalBeat] || 1;
        const clampedSub = Math.max(0, Math.min(destLen - 1, note.stepInBeat));
        const destStep = destStart + clampedSub;
        if (destStep >= 0 && next[note.instId]) {
          next[note.instId][destStep] = note.val;
        }
      }

      gridRef.current = next;
      return next;
    });

    setSticking((prev) => {
      const nextStick = remapArrByBeat(prev, '');
      for (let r = 0; r < payload.beatSpan; r++) {
        const destBeatInMeasure = startDestBeat + r;
        if (destBeatInMeasure < 0 || destBeatInMeasure >= beatsPerMeasure) continue;
        const destGlobalBeat = targetMeasureIdx * beatsPerMeasure + destBeatInMeasure;
        const destStart = nextBeatOffsets[destGlobalBeat] ?? 0;
        const destLen = nextBeatGroups[destGlobalBeat] || 1;
        for (let k = 0; k < destLen; k++) {
          nextStick[destStart + k] = '';
        }
      }
      for (const st of payload.stickings) {
        const destBeatInMeasure = startDestBeat + st.relBeat;
        if (destBeatInMeasure < 0 || destBeatInMeasure >= beatsPerMeasure) continue;
        const destGlobalBeat = targetMeasureIdx * beatsPerMeasure + destBeatInMeasure;
        const destStart = nextBeatOffsets[destGlobalBeat] ?? 0;
        const destLen = nextBeatGroups[destGlobalBeat] || 1;
        const clampedSub = Math.max(0, Math.min(destLen - 1, st.stepInBeat));
        nextStick[destStart + clampedSub] = st.hand;
      }
      return nextStick;
    });
  };

  useEffect(() => {
    if (!isSelectCopyMode && !copiedNotes) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectionBox(null);
        setCopiedNotes(null);
        setIsSelectCopyMode(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isSelectCopyMode, copiedNotes]);

  const getClickedBeatInMeasure = (e: React.PointerEvent<SVGSVGElement>, measureIdx: number) => {
    const pt = getSvgPoint(e);
    if (!pt) return 0;
    const firstX = getMeasureFirstNoteX(measureIdx);
    const beatWidth = (lastNoteX - firstX + 26) / Math.max(1, beatsPerMeasure);
    return Math.max(
      0,
      Math.min(beatsPerMeasure - 1, Math.floor((pt.x - firstX + 10) / beatWidth))
    );
  };

  const handleStaffPointerDown = (e: React.PointerEvent<SVGSVGElement>, measureIdx: number) => {
    e.stopPropagation();
    if (e.button === 2) {
      e.preventDefault();
      const pt = getSvgPoint(e);
      if (!pt) return;
      setSelectedNoteSlot(null);
      setSelectedNotes([]);
      setSelectedPastePayload(null);
      dragSelectOriginRef.current = { measureIdx, x: pt.x, y: pt.y, isRightDrag: true };
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {
        // ignore capture errors
      }
      return;
    }
    if (copiedNotes) {
      const clickedBeatInMeasure = getClickedBeatInMeasure(e, measureIdx);
      pasteCopiedNotesToMeasure(measureIdx, clickedBeatInMeasure);
      return;
    }
    if (selectedNotes.length > 0 && selectedPastePayload) {
      const clickedBeatInMeasure = getClickedBeatInMeasure(e, measureIdx);
      pasteCopiedNotesToMeasure(measureIdx, clickedBeatInMeasure, selectedPastePayload);
      setSelectedNotes([]);
      setSelectedPastePayload(null);
      return;
    }
    if (isSelectCopyMode) {
      const pt = getSvgPoint(e);
      if (!pt) return;
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {
        // ignore capture errors
      }
      setSelectionBox({
        measureIdx,
        x1: pt.x,
        y1: pt.y,
        x2: pt.x,
        y2: pt.y,
      });
      return;
    }
    const slot = getStaffSlotFromEvent(e, measureIdx);
    if (!slot) {
      if (selectedNoteSlot) setSelectedNoteSlot(null);
      if (!isEraserMode && selectedHandMode === 'none' && activeTool === 1) {
        const pt = getSvgPoint(e);
        if (pt) {
          dragSelectOriginRef.current = { measureIdx, x: pt.x, y: pt.y };
          try {
            e.currentTarget.setPointerCapture?.(e.pointerId);
          } catch {
            // ignore capture errors
          }
        }
      }
      return;
    }
    if (isEraserMode) {
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {
        // ignore capture errors
      }
      const pt = getSvgPoint(e);
      if (pt && pt.y < 10) {
        eraseStickingAtStep(slot.stepIdx);
      } else {
        eraseNoteAtSlot(slot.inst.id, slot.stepIdx);
      }
      dragNoteRef.current = {
        instId: slot.inst.id,
        stepIdx: slot.stepIdx,
        val: 0,
        moved: true,
      };
      setHoverStaffSlot(slot);
      return;
    }
    if (selectedHandMode !== 'none') {
      handleApplyHandAtStep(slot.stepIdx);
      return;
    }
    if (activeTool === 2 && selectedPieceMode !== 'hihat') {
      const targetOrder: DrumInstrumentId[] = [
        slot.inst.id,
        'hihat',
        'snare',
        'tom1',
        'tom2',
        'floortom',
        'rim',
        'kick',
        'ride',
        'crash',
      ];
      const targetInst = targetOrder.find(
        (id) => (grid[id]?.[slot.stepIdx] || 0) > 0
      );
      if (targetInst) {
        const cur = grid[targetInst][slot.stepIdx];
        const accentVal: CellValue = targetInst === 'hihat' ? 6 : 2;
        const nextVal: CellValue = cur === accentVal ? 1 : accentVal;
        setGrid((prev) => {
          const updatedRow = [...prev[targetInst]];
          updatedRow[slot.stepIdx] = nextVal;
          const nextGrid = { ...prev, [targetInst]: updatedRow };
          gridRef.current = nextGrid;
          return nextGrid;
        });
        if (!isPlaying) {
          triggerStepAudio(slot.stepIdx);
        }
      }
      return;
    }
    if (activeTool === 2 && selectedPieceMode === 'hihat') {
      const cur = grid.hihat?.[slot.stepIdx] || 0;
      const nextVal: CellValue = cur === 2 ? 1 : 2;
      setGrid((prev) => {
        const updatedRow = [...prev.hihat];
        updatedRow[slot.stepIdx] = nextVal;
        const nextGrid = { ...prev, hihat: updatedRow };
        gridRef.current = nextGrid;
        return nextGrid;
      });
      if (!isPlaying) {
        triggerStepAudio(slot.stepIdx);
      }
      return;
    }
    if (activeTool === 3 || activeTool === 4 || activeTool === 5) {
      const rudimentInsts: DrumInstrumentId[] = [
        'snare',
        'tom1',
        'tom2',
        'floortom',
        'rim',
      ];
      const targetOrder: DrumInstrumentId[] = rudimentInsts.includes(slot.inst.id)
        ? [slot.inst.id, ...rudimentInsts.filter((id) => id !== slot.inst.id)]
        : rudimentInsts;
      const targetInst = targetOrder.find(
        (id) => (grid[id]?.[slot.stepIdx] || 0) > 0
      );
      if (targetInst) {
        const cur = grid[targetInst][slot.stepIdx];
        const nextVal: CellValue = cur === activeTool ? 1 : activeTool;
        setGrid((prev) => {
          const updatedRow = [...prev[targetInst]];
          updatedRow[slot.stepIdx] = nextVal;
          const nextGrid = { ...prev, [targetInst]: updatedRow };
          gridRef.current = nextGrid;
          return nextGrid;
        });
        if (!isPlaying) {
          triggerStepAudio(slot.stepIdx);
        }
      }
      return;
    }
    const existingVal = (grid[slot.inst.id]?.[slot.stepIdx] || 0) as CellValue;
    if (existingVal === 0 && selectedNoteSlot) {
      setSelectedNoteSlot(null);
    }
    if (existingVal === 0 && !selectedNoteSlot) {
      const pt = getSvgPoint(e);
      dragSelectOriginRef.current = pt
        ? { measureIdx, x: pt.x, y: pt.y }
        : null;
    } else {
      dragSelectOriginRef.current = null;
    }
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // ignore capture errors
    }
    dragNoteRef.current = {
      instId: slot.inst.id,
      stepIdx: slot.stepIdx,
      val: existingVal,
      moved: false,
    };
    setIsDraggingNote(existingVal > 0);
    setHoverStaffSlot(slot);
  };

  const handleStaffPointerMove = (e: React.PointerEvent<SVGSVGElement>, measureIdx: number) => {
    if (isSelectCopyMode && selectionBox && selectionBox.measureIdx === measureIdx) {
      const pt = getSvgPoint(e);
      if (pt) {
        setSelectionBox((prev) => (prev ? { ...prev, x2: pt.x, y2: pt.y } : null));
      }
      return;
    }
    if (
      !isSelectCopyMode &&
      dragSelectOriginRef.current &&
      dragSelectOriginRef.current.measureIdx === measureIdx
    ) {
      const pt = getSvgPoint(e);
      const orig = dragSelectOriginRef.current;
      if (pt && (selectionBox || Math.hypot(pt.x - orig.x, pt.y - orig.y) > 6)) {
        setSelectionBox({
          measureIdx,
          x1: orig.x,
          y1: orig.y,
          x2: pt.x,
          y2: pt.y,
        });
        return;
      }
    }
    const slot = getStaffSlotFromEvent(e, measureIdx);
    setHoverStaffSlot(slot);
    if (isEraserMode && dragNoteRef.current && slot) {
      const pt = getSvgPoint(e);
      if (pt && pt.y < 10) {
        eraseStickingAtStep(slot.stepIdx);
      } else {
        eraseNoteAtSlot(slot.inst.id, slot.stepIdx);
      }
      return;
    }
    if (dragNoteRef.current && slot) {
      if (
        slot.inst.id !== dragNoteRef.current.instId ||
        slot.stepIdx !== dragNoteRef.current.stepIdx
      ) {
        dragNoteRef.current.moved = true;
      }
    }
  };

  const handleStaffPointerUp = async (e: React.PointerEvent<SVGSVGElement>, measureIdx: number) => {
    try {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    } catch {
      // ignore
    }
    if (!isSelectCopyMode && selectionBox && selectionBox.measureIdx === measureIdx) {
      const minX = Math.min(selectionBox.x1, selectionBox.x2);
      const maxX = Math.max(selectionBox.x1, selectionBox.x2);
      const minY = Math.min(selectionBox.y1, selectionBox.y2);
      const maxY = Math.max(selectionBox.y1, selectionBox.y2);
      const wasRightDrag = Boolean(dragSelectOriginRef.current?.isRightDrag);
      const { payload, picked } = captureSelectionPayload(measureIdx, minX, maxX, minY, maxY);
      setSelectionBox(null);
      dragSelectOriginRef.current = null;
      dragNoteRef.current = null;
      setHoverStaffSlot(null);
      setIsDraggingNote(false);
      if (wasRightDrag) {
        if (payload) {
          setCopiedNotes(payload);
        }
      } else {
        setSelectedNotes(picked);
        setSelectedPastePayload(payload);
      }
      return;
    }
    dragSelectOriginRef.current = null;
    if (isSelectCopyMode && selectionBox && selectionBox.measureIdx === measureIdx) {
      const minX = Math.min(selectionBox.x1, selectionBox.x2);
      const maxX = Math.max(selectionBox.x1, selectionBox.x2);
      const minY = Math.min(selectionBox.y1, selectionBox.y2);
      const maxY = Math.max(selectionBox.y1, selectionBox.y2);
      const { payload } = captureSelectionPayload(measureIdx, minX, maxX, minY, maxY);
      setSelectionBox(null);
      if (payload) {
        setCopiedNotes(payload);
      }
      return;
    }
    setHoverStaffSlot(null);
    setIsDraggingNote(false);
    const src = dragNoteRef.current;
    dragNoteRef.current = null;
    if (isEraserMode) return;
    if (!src) return;

    const target = getStaffSlotFromEvent(e, measureIdx);
    const moveNote = async (
      fromInst: DrumInstrumentId,
      fromStep: number,
      val: CellValue,
      toInst: DrumInstrumentId,
      toStep: number
    ) => {
      const next = { ...grid };
      next[fromInst] = [...grid[fromInst]];
      next[fromInst][fromStep] = 0;
      next[toInst] = [...(next[toInst] || grid[toInst])];
      next[toInst][toStep] = val;
      setGrid(next);
      setSelectedNoteSlot({ instId: toInst, stepIdx: toStep, val });
      const ctx = await ensureAudioContext();
      if (ctx) {
        triggerAcousticDrumStep({
          ctx,
          grid: next,
          stepIdx: toStep,
          clickEnabled: false,
          isBeatStart: false,
          snareForteBuffer: snareForteBufferRef.current,
          snareLeveBuffer: snareLeveBufferRef.current,
        });
      }
    };

    if (!src.moved || !target) {
      if (selectedNotes.length > 0) {
        const minStep = Math.min(...selectedNotes.map((n) => n.stepIdx));
        const maxSteps = Math.max(
          totalSteps,
          ...Object.values(grid).map((arr) => arr.length)
        );
        const next = { ...grid };
        selectedNotes.forEach(({ instId, stepIdx }) => {
          const val = (grid[instId]?.[stepIdx] || 0) as CellValue;
          if (val > 0) {
            const destStep = src.stepIdx + (stepIdx - minStep);
            if (destStep >= 0 && destStep < maxSteps) {
              if (next[instId] === grid[instId]) {
                next[instId] = [...grid[instId]];
              }
              next[instId][destStep] = val;
            }
          }
        });
        gridRef.current = next;
        setGrid(next);
        setSelectedNotes([]);
        const ctx = await ensureAudioContext();
        if (ctx) {
          triggerAcousticDrumStep({
            ctx,
            grid: next,
            stepIdx: src.stepIdx,
            clickEnabled: false,
            isBeatStart: false,
            snareForteBuffer: snareForteBufferRef.current,
            snareLeveBuffer: snareLeveBufferRef.current,
          });
        }
        return;
      }
      if (src.val > 0) {
        // Clicked on an existing note
        if (
          selectedNoteSlot &&
          selectedNoteSlot.instId === src.instId &&
          selectedNoteSlot.stepIdx === src.stepIdx
        ) {
          // Second tap on already-selected note: toggle/remove it
          setSelectedNoteSlot(null);
          void handleToggleCell(src.instId, src.stepIdx);
        } else {
          // First tap on note: select it so user can drag or tap destination
          setSelectedNoteSlot({ instId: src.instId, stepIdx: src.stepIdx, val: src.val });
          const ctx = await ensureAudioContext();
          if (ctx) {
            triggerAcousticDrumStep({
              ctx,
              grid,
              stepIdx: src.stepIdx,
              clickEnabled: false,
              isBeatStart: false,
              snareForteBuffer: snareForteBufferRef.current,
              snareLeveBuffer: snareLeveBufferRef.current,
            });
          }
        }
      } else if (selectedNoteSlot) {
        // Tapped empty spot while a note is selected: move selected note here
        await moveNote(
          selectedNoteSlot.instId,
          selectedNoteSlot.stepIdx,
          selectedNoteSlot.val,
          src.instId,
          src.stepIdx
        );
      } else {
        const beatIdx = getBeatIndexForStep(src.stepIdx);
        const beatCurrentSub = resolvedBeatSubs[beatIdx] ?? subdivision;
        if (beatCurrentSub !== subdivision) {
          const svg = e.currentTarget;
          const rect = svg?.getBoundingClientRect();
          const localBeatIdx = beatIdx % beatsPerMeasure;
          const firstX = getMeasureFirstNoteX(measureIdx);
          const beatWidth = (lastNoteX - firstX + 26) / Math.max(1, beatsPerMeasure);
          const beatStartX = firstX + localBeatIdx * beatWidth;
          const newLen = getStepsCountForSub(
            subdivision,
            isEighthMeter,
            eighthBaseGroups[localBeatIdx] ?? 3
          );
          let subIdx = 0;
          if (rect && rect.width > 0) {
            const svgX = ((e.clientX - rect.left) / rect.width) * svgWidth;
            subIdx = Math.max(
              0,
              Math.min(newLen - 1, Math.round(((svgX - beatStartX) / Math.max(1, beatWidth - 8)) * newLen))
            );
          }
          const noteVal: CellValue =
            src.instId === 'hihat'
              ? activeTool === 2
                ? 2
                : 1
              : src.instId === 'snare'
                ? activeTool
                : activeTool === 2
                  ? 2
                  : 1;
          handleChangeBeatSubdivision(beatIdx, subdivision, {
            instId: src.instId,
            subIdx,
            val: noteVal,
          });
          const ctx = await ensureAudioContext();
          if (ctx) {
            const tempGrid = { ...grid, [src.instId]: [...(grid[src.instId] || [])] };
            const placedStep = (beatOffsets[beatIdx] ?? 0) + Math.min(subIdx, (beatGroups[beatIdx] || 1) - 1);
            tempGrid[src.instId][placedStep] = noteVal;
            triggerAcousticDrumStep({
              ctx,
              grid: tempGrid,
              stepIdx: placedStep,
              clickEnabled: false,
              isBeatStart: false,
              snareForteBuffer: snareForteBufferRef.current,
              snareLeveBuffer: snareLeveBufferRef.current,
            });
          }
        } else {
          void handleToggleCell(src.instId, src.stepIdx);
        }
      }
      return;
    }

    if (src.val > 0) {
      // Dragged an existing note to target
      await moveNote(src.instId, src.stepIdx, src.val, target.inst.id, target.stepIdx);
    } else if (selectedNoteSlot) {
      // Dragged from empty spot while a note was selected -> move selected note
      await moveNote(
        selectedNoteSlot.instId,
        selectedNoteSlot.stepIdx,
        selectedNoteSlot.val,
        target.inst.id,
        target.stepIdx
      );
    } else {
      // Place new note where finger/mouse was released
      const next = { ...grid };
      next[target.inst.id] = [...grid[target.inst.id]];
      next[target.inst.id][target.stepIdx] = activeTool;
      setGrid(next);
      const ctx = await ensureAudioContext();
      if (ctx) {
        triggerAcousticDrumStep({
          ctx,
          grid: next,
          stepIdx: target.stepIdx,
          clickEnabled: false,
          isBeatStart: false,
          snareForteBuffer: snareForteBufferRef.current,
          snareLeveBuffer: snareLeveBufferRef.current,
        });
      }
    }
  };

  const handleStaffPointerCancel = () => {
    dragNoteRef.current = null;
    setIsDraggingNote(false);
    setHoverStaffSlot(null);
    setSelectionBox(null);
  };

  const renderBeatStepsGrid = (beatIdx: number, rowInst?: InstrumentRowConfig) => {
    const groupLen = beatGroups[beatIdx] || stepsPerBeat;
    const offset = beatOffsets[beatIdx] || 0;
    return (
      <div
        className={`grid gap-1.5 p-1 rounded-xl border ${beatIdx % 2 === 0
          ? 'bg-zinc-950/70 border-zinc-800/70'
          : 'bg-zinc-950/30 border-zinc-800/40'
          }`}
        style={{ gridTemplateColumns: `repeat(${groupLen}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: groupLen }).map((_, subIdx) => {
          const stepIdx = offset + subIdx;
          const isBeat = subIdx === 0;
          const isCurrent = currentStep === stepIdx;

          if (!rowInst) {
            return (
              <div
                key={`hdr-${stepIdx}`}
                className={`text-center py-1 rounded-lg font-mono text-[11px] font-black transition-colors ${isCurrent
                  ? 'bg-red-500 text-white shadow-[0_0_10px_rgba(239,68,68,0.6)]'
                  : isBeat
                    ? 'bg-zinc-800 text-yellow-400 border border-yellow-500/30'
                    : 'bg-zinc-950/80 text-zinc-400 border border-zinc-800/60'
                  }`}
              >
                {getStepLabel(stepIdx)}
              </div>
            );
          }

          const cellVal = grid[rowInst.id][stepIdx];
          return (
            <button
              key={`${rowInst.id}-cell-${stepIdx}`}
              type="button"
              onClick={() => handleToggleCell(rowInst.id, stepIdx)}
              className={`h-10 md:h-9 rounded-lg border font-black text-xs flex items-center justify-center transition-all transform active:scale-90 cursor-pointer ${cellVal > 0
                ? `${rowInst.activeBg}`
                : isCurrent
                  ? 'bg-red-500/25 border-red-500/60 text-zinc-300'
                  : isBeat
                    ? 'bg-zinc-900/90 border-zinc-700 hover:border-yellow-500/50 text-zinc-500'
                    : 'bg-zinc-900/40 border-zinc-800/80 hover:border-zinc-600 text-zinc-600'
                }`}
            >
              {getCellSymbol(rowInst, cellVal)}
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div
      onPointerDown={() => {
        if (selectedNoteSlot) setSelectedNoteSlot(null);
      }}
      className="fixed inset-0 z-50 bg-zinc-950 overflow-y-auto p-0 md:p-2"
    >
      <div className="w-full max-w-full mx-auto space-y-1 sm:space-y-2">
        {/* 1. HEADER & COMPACT TOOLBAR */}
        <div className="relative z-40 bg-gradient-to-br from-zinc-900 via-indigo-950/35 to-zinc-900 border border-indigo-500/30 rounded-xl p-1.5 sm:p-2.5 shadow-lg space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 flex-1 min-w-[180px]">
              {onClose && (
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    onClose();
                  }}
                  className="h-8 px-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-white font-bold text-xs flex items-center gap-1 shrink-0 transition-colors"
                  title="Sair do Criador de Partitura"
                >
                  <ArrowLeft size={14} />
                  <span>Voltar</span>
                </button>
              )}
              <div className="w-8 h-8 rounded-lg bg-yellow-500/15 border border-yellow-500/30 flex items-center justify-center text-yellow-400 shrink-0">
                <Crown size={15} />
              </div>
              <input
                type="text"
                value={grooveTitle}
                onChange={(e) => setGrooveTitle(e.target.value)}
                placeholder="Nome da Partitura..."
                className="h-8 bg-zinc-950 border border-zinc-800 focus:border-yellow-500 rounded-lg px-2.5 text-white font-bold text-xs sm:text-sm w-full min-w-0 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={handleSaveGroove}
                className="h-8 inline-flex items-center gap-1 bg-zinc-800 hover:bg-zinc-700 text-yellow-400 border border-yellow-500/30 font-bold text-xs px-2.5 rounded-lg transition-colors"
                title="Salvar no App"
              >
                <Save size={14} />
                <span>Salvar</span>
              </button>

              <button
                onClick={() => setShowSavedList((v) => !v)}
                className="h-8 inline-flex items-center gap-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 font-bold text-xs px-2.5 rounded-lg transition-colors"
              >
                <FolderOpen size={14} />
                <span>({savedGrooves.length})</span>
              </button>

              <button
                onClick={handleExportPDF}
                className="h-8 inline-flex items-center gap-1 bg-zinc-800 hover:bg-zinc-700 text-emerald-400 border border-emerald-500/30 font-bold text-xs px-2.5 rounded-lg transition-colors"
                title="Baixar Partitura em PDF"
              >
                <Download size={14} />
                <span>PDF</span>
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsKitMenuOpen((v) => !v)}
                  className="h-8 inline-flex items-center gap-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-700 font-bold text-xs px-2.5 rounded-lg transition-colors"
                  title="Escolher kit de bateria acústica"
                >
                  <Volume2 size={14} className="text-yellow-400 shrink-0" />
                  <span className="hidden sm:inline">
                    Kit de Bateria: {ACOUSTIC_STUDY_KITS.find((k) => k.id === acousticKit)?.label || 'Estúdio Maple'}
                  </span>
                  <span className="sm:hidden">Kit de Bateria</span>
                  <ChevronDown size={13} className={`text-zinc-400 transition-transform ${isKitMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                {isKitMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setIsKitMenuOpen(false)}
                    />
                    <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-zinc-900 border border-zinc-700 shadow-2xl p-1.5 z-50 space-y-1">
                      <div className="px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-zinc-400">
                        Kit de Bateria Acústica
                      </div>
                      {ACOUSTIC_STUDY_KITS.map((kit) => {
                        const selected = kit.id === acousticKit;
                        return (
                          <button
                            key={kit.id}
                            type="button"
                            onClick={async () => {
                              setAcousticKit(kit.id);
                              setActiveAcousticKit(kit.id);
                              setDrumEq(getDrumEq(kit.id));
                              setIsKitMenuOpen(false);
                              const ctx = await ensureAudioContext();
                              if (ctx) {
                                await preloadAcousticKitSamples(ctx, kit.id);
                                triggerRudimentAudioStep({
                                  ctx,
                                  val: 2,
                                  accented: true,
                                  stepDurationSec: 0.15,
                                  clickEnabled: false,
                                  isBeatStart: false,
                                  isDownbeat: false,
                                  snareForteBuffer: null,
                                  snareLeveBuffer: null,
                                });
                              }
                            }}
                            className={`w-full text-left px-3 py-2 rounded-xl flex items-center justify-between gap-2 transition-colors ${
                              selected
                                ? 'bg-yellow-500/15 border border-yellow-500/40 text-yellow-300'
                                : 'hover:bg-zinc-800 text-zinc-200 border border-transparent'
                            }`}
                          >
                            <div>
                              <div className="text-xs font-black">{kit.label}</div>
                              <div className="text-[11px] text-zinc-400">{kit.subtitle}</div>
                            </div>
                            {selected && <Check size={15} className="text-yellow-400 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setBarlineTargetMeasure(Math.max(0, Math.min(measureCount - 1, gridMeasureIdx)));
                  setShowBarlinesPanel((v) => !v);
                }}
                className={`h-8 inline-flex items-center gap-1.5 border font-bold text-xs px-2.5 rounded-lg transition-colors ${
                  showBarlinesPanel
                    ? 'bg-yellow-500 text-black border-yellow-400'
                    : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border-zinc-700'
                }`}
                title="Escolher barras de compasso, ritornello e sinais de retorno (D.C., D.S., Segno, Coda, Fine)"
              >
                <Repeat size={14} className="shrink-0" />
                <span>Barras / Retorno</span>
                {Object.keys(measureDecorations).length > 0 && (
                  <span
                    className={`w-2 h-2 rounded-full ${
                      showBarlinesPanel ? 'bg-black' : 'bg-yellow-400'
                    }`}
                  />
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowEqPanel((v) => !v)}
                className={`h-8 inline-flex items-center gap-1.5 border font-bold text-xs px-2.5 rounded-lg transition-colors ${
                  showEqPanel
                    ? 'bg-yellow-500 text-black border-yellow-400'
                    : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border-zinc-700'
                }`}
                title="Abrir Equalizador de Bateria (Bumbo, Caixa, Chimbal, Tons)"
              >
                <SlidersHorizontal size={14} className="shrink-0" />
                <span>Equalizador</span>
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsManualMenuOpen((v) => !v)}
                  className={`h-8 inline-flex items-center gap-1.5 border font-bold text-xs px-2.5 rounded-lg transition-colors ${
                    isManualMenuOpen || activeManualTopicId
                      ? 'bg-sky-500 text-black border-sky-400'
                      : 'bg-zinc-800 hover:bg-zinc-700 text-sky-300 border-sky-500/30'
                  }`}
                  title="Manual de uso do Criador de Partitura"
                >
                  <BookOpen size={14} className="shrink-0" />
                  <span>Manual</span>
                  <ChevronDown size={13} className={`transition-transform ${isManualMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                {isManualMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setIsManualMenuOpen(false)}
                    />
                    <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-zinc-950 border border-zinc-700 rounded-2xl shadow-2xl p-2 z-50 space-y-1">
                      <div className="px-2.5 py-1.5 border-b border-zinc-800/80 flex items-center justify-between">
                        <span className="text-[11px] font-black uppercase tracking-wider text-sky-400">
                          Manual • Recursos da Partitura
                        </span>
                        <button
                          type="button"
                          onClick={() => setIsManualMenuOpen(false)}
                          className="text-zinc-400 hover:text-white p-0.5"
                        >
                          <X size={14} />
                        </button>
                      </div>
                      <div className="max-h-80 overflow-y-auto space-y-1 pr-0.5">
                        {SCORE_MANUAL_TOPICS.map((topic, idx) => (
                          <button
                            key={topic.id}
                            type="button"
                            onClick={() => {
                              setActiveManualTopicId(topic.id);
                              setIsManualMenuOpen(false);
                            }}
                            className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-zinc-800/90 border border-transparent hover:border-sky-500/30 transition-colors"
                          >
                            <div className="text-xs font-bold text-zinc-100">
                              {idx + 1}. {topic.title}
                            </div>
                            <div className="text-[11px] text-zinc-400 line-clamp-1">
                              {topic.subtitle}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {activeManualTopicId && (() => {
            const topicIdx = SCORE_MANUAL_TOPICS.findIndex((t) => t.id === activeManualTopicId);
            const topic = topicIdx >= 0 ? SCORE_MANUAL_TOPICS[topicIdx] : SCORE_MANUAL_TOPICS[0];
            const prevTopic = topicIdx > 0 ? SCORE_MANUAL_TOPICS[topicIdx - 1] : null;
            const nextTopic =
              topicIdx >= 0 && topicIdx < SCORE_MANUAL_TOPICS.length - 1
                ? SCORE_MANUAL_TOPICS[topicIdx + 1]
                : null;

            return (
              <div
                className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
                onClick={() => setActiveManualTopicId(null)}
              >
                <div
                  className="w-full max-w-lg bg-zinc-950 border border-sky-500/40 rounded-2xl shadow-2xl overflow-hidden"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="px-4 py-3 bg-zinc-900/90 border-b border-zinc-800 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-400 flex items-center justify-center shrink-0 mt-0.5">
                        <BookOpen size={16} />
                      </div>
                      <div>
                        <p className="text-[11px] font-black uppercase tracking-wider text-sky-400">
                          Manual do Criador de Partitura ({topicIdx + 1}/{SCORE_MANUAL_TOPICS.length})
                        </p>
                        <h3 className="text-sm sm:text-base font-black text-white">
                          {topic.title}
                        </h3>
                        <p className="text-xs text-zinc-400">{topic.subtitle}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveManualTopicId(null)}
                      className="text-zinc-400 hover:text-white p-1 rounded-lg hover:bg-zinc-800 transition-colors"
                      aria-label="Fechar manual"
                    >
                      <X size={16} />
                    </button>
                  </div>

                  <div className="p-4 space-y-3 max-h-[65vh] overflow-y-auto">
                    <ol className="space-y-2.5">
                      {topic.steps.map((step, sIdx) => (
                        <li key={sIdx} className="flex items-start gap-2.5 text-xs sm:text-sm text-zinc-200 leading-relaxed">
                          <span className="w-5 h-5 rounded-full bg-sky-500/20 border border-sky-500/40 text-sky-300 text-[11px] font-black flex items-center justify-center shrink-0 mt-0.5">
                            {sIdx + 1}
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>

                    {topic.tip && (
                      <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-xl px-3 py-2 text-xs text-yellow-200">
                        <span className="font-black text-yellow-400">Dica: </span>
                        {topic.tip}
                      </div>
                    )}
                  </div>

                  <div className="px-4 py-3 bg-zinc-900/70 border-t border-zinc-800 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={!prevTopic}
                      onClick={() => prevTopic && setActiveManualTopicId(prevTopic.id)}
                      className="inline-flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 disabled:pointer-events-none text-zinc-200 transition-colors"
                    >
                      <ChevronLeft size={14} />
                      <span>Anterior</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveManualTopicId(null)}
                      className="text-xs font-black px-4 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-black transition-colors"
                    >
                      Entendi
                    </button>
                    <button
                      type="button"
                      disabled={!nextTopic}
                      onClick={() => nextTopic && setActiveManualTopicId(nextTopic.id)}
                      className="inline-flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 disabled:pointer-events-none text-zinc-200 transition-colors"
                    >
                      <span>Próximo</span>
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

          {saveMessage && (
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-xl">
              <Check size={14} />
              <span>{saveMessage}</span>
            </div>
          )}

          {/* Saved Grooves Drawer */}
          {showSavedList && (
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-zinc-400">
                  Minhas Partituras Salvas
                </span>
                <button
                  onClick={() => setShowSavedList(false)}
                  className="text-xs text-zinc-400 hover:text-white font-bold"
                >
                  Fechar
                </button>
              </div>
              {savedGrooves.length === 0 ? (
                <p className="text-zinc-500 text-xs py-1.5">
                  Nenhuma partitura salva ainda. Clique em "Salvar" para guardar seus exercícios.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {savedGrooves.map((item) => (
                    <div
                      key={item.id}
                      className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <button
                        onClick={() => {
                          setIsPlaying(false);
                          const loadedSig = item.timeSignature || '4/4';
                          const loadedMeasures = item.measureCount || 1;
                          const loadedStruct = getBeatStructure(loadedSig, item.subdivision);
                          const loadedBeats = loadedStruct.beatGroups.length * loadedMeasures;
                          const loadedBeatSubs =
                            item.beatSubdivisions && item.beatSubdivisions.length > 0
                              ? Array.from({ length: loadedBeats }, (_, i) => item.beatSubdivisions![i] ?? item.subdivision)
                              : Array(loadedBeats).fill(item.subdivision);
                          const loadedEighth = loadedSig.endsWith('/8');
                          const loadedEighthBase = loadedSig === '6/8' ? [3, 3] : loadedSig === '7/8' ? [2, 2, 3] : [];
                          const loadedTotal = loadedBeatSubs.reduce(
                            (sum, sub, idx) =>
                              sum + getStepsCountForSub(sub, loadedEighth, loadedEighthBase[idx % loadedStruct.beatGroups.length] ?? 3),
                            0
                          );
                          setGrooveTitle(item.name);
                          setBpm(item.bpm);
                          setTimeSignature(loadedSig);
                          setSubdivision(item.subdivision);
                          setMeasureCount(loadedMeasures);
                          setBeatSubdivisions(loadedBeatSubs);
                          setMeasureDecorations(item.measureDecorations || {});
                          setGrid(resizeGrid(item.grid, loadedTotal));
                          setSticking(item.sticking || Array(loadedTotal).fill(''));
                          setShowSavedList(false);
                        }}
                        className="text-left flex-1 min-w-0"
                      >
                        <p className="text-white font-bold text-xs sm:text-sm truncate hover:text-yellow-400">
                          {item.name}
                        </p>
                        <p className="text-zinc-500 text-[11px]">
                          {item.bpm} BPM • {item.timeSignature || '4/4'} • {item.createdAt}
                        </p>
                      </button>
                      <button
                        onClick={() => handleDeleteSavedGroove(item.id)}
                        className="text-zinc-500 hover:text-red-400 p-1.5"
                        title="Excluir"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Barlines & Return Signs Drawer */}
          {showBarlinesPanel && (() => {
            const safeTarget = Math.max(0, Math.min(measureCount - 1, barlineTargetMeasure));
            const currentDec = measureDecorations[safeTarget] || {};
            const currentStart: MeasureStartBarline = currentDec.startBarline || 'default';
            const currentEnd: MeasureEndBarline = currentDec.endBarline || 'auto';
            const currentReturn: MeasureReturnSign = currentDec.returnSign || 'none';

            return (
              <div className="bg-zinc-950 border border-yellow-500/35 rounded-2xl p-3 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Repeat size={15} className="text-yellow-400" />
                    <span className="text-xs font-black uppercase tracking-wider text-white">
                      Barras de Compasso & Retorno na Pauta
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateMeasureDecoration(safeTarget, {
                          startBarline: 'default',
                          endBarline: 'auto',
                          returnSign: 'none',
                        })
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-zinc-300 hover:text-white bg-zinc-800 hover:bg-zinc-700 px-2.5 py-1 rounded-lg transition-colors"
                    >
                      <RotateCcw size={12} />
                      <span>Limpar Compasso {safeTarget + 1}</span>
                    </button>
                    {Object.keys(measureDecorations).length > 0 && (
                      <button
                        type="button"
                        onClick={() => setMeasureDecorations({})}
                        className="text-[11px] font-bold text-red-300 hover:text-red-200 bg-red-500/15 hover:bg-red-500/25 px-2.5 py-1 rounded-lg transition-colors"
                      >
                        Limpar Todos
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowBarlinesPanel(false)}
                      className="text-[11px] font-bold text-zinc-400 hover:text-white px-2 py-1"
                    >
                      Fechar
                    </button>
                  </div>
                </div>

                {/* Measure selector */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-bold text-zinc-400 mr-1">Aplicar no compasso:</span>
                  {Array.from({ length: measureCount }, (_, mIdx) => {
                    const isSelected = mIdx === safeTarget;
                    const hasCustom = Boolean(measureDecorations[mIdx]);
                    return (
                      <button
                        key={mIdx}
                        type="button"
                        onClick={() => setBarlineTargetMeasure(mIdx)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-extrabold border transition-colors ${
                          isSelected
                            ? 'bg-yellow-500 text-black border-yellow-400'
                            : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border-zinc-700'
                        }`}
                      >
                        <span>Compasso {mIdx + 1}</span>
                        {hasCustom && (
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isSelected ? 'bg-black' : 'bg-yellow-400'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {/* Start Barline */}
                  <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-2.5 space-y-2">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-400">
                      Barra Inicial (Esquerda)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          { id: 'default', label: 'Padrão' },
                          { id: 'repeat-start', label: 'Início Ritornello (||:)' },
                        ] as { id: MeasureStartBarline; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            updateMeasureDecoration(safeTarget, { startBarline: opt.id })
                          }
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                            currentStart === opt.id
                              ? 'bg-yellow-500/20 border-yellow-400 text-yellow-300'
                              : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* End Barline */}
                  <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-2.5 space-y-2">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-400">
                      Barra Final (Direita)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          { id: 'auto', label: 'Automática' },
                          { id: 'single', label: 'Simples (|)' },
                          { id: 'double', label: 'Dupla (||)' },
                          { id: 'final', label: 'Barra Final (𝄂)' },
                          { id: 'repeat-end', label: 'Fim Ritornello (:||)' },
                        ] as { id: MeasureEndBarline; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            updateMeasureDecoration(safeTarget, { endBarline: opt.id })
                          }
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                            currentEnd === opt.id
                              ? 'bg-yellow-500/20 border-yellow-400 text-yellow-300'
                              : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Return Sign */}
                  <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-2.5 space-y-2">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-400">
                      Sinal de Retorno / Forma
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          { id: 'none', label: 'Nenhum' },
                          { id: 'D.C.', label: 'D.C.' },
                          { id: 'D.S.', label: 'D.S.' },
                          { id: 'Segno', label: 'Segno (𝄋)' },
                          { id: 'Coda', label: 'Coda (⊕)' },
                          { id: 'Fine', label: 'Fine' },
                        ] as { id: MeasureReturnSign; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            updateMeasureDecoration(safeTarget, { returnSign: opt.id })
                          }
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                            currentReturn === opt.id
                              ? 'bg-yellow-500/20 border-yellow-400 text-yellow-300'
                              : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Drum Equalizer Drawer */}
          {showEqPanel && (
            <div className="bg-zinc-950 border border-indigo-500/35 rounded-2xl p-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal size={15} className="text-yellow-400" />
                  <span className="text-xs font-black uppercase tracking-wider text-white">
                    Equalizador • {ACOUSTIC_STUDY_KITS.find((k) => k.id === acousticKit)?.label || 'Estúdio Maple'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = resetDrumEq(acousticKit);
                      setDrumEq(next);
                      scheduleCloudEqSave();
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-zinc-300 hover:text-white bg-zinc-800 hover:bg-zinc-700 px-2.5 py-1 rounded-lg transition-colors"
                  >
                    <RotateCcw size={12} />
                    <span>Resetar EQ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowEqPanel(false)}
                    className="text-xs text-zinc-400 hover:text-white font-bold px-2 py-1"
                  >
                    Fechar
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {(
                  [
                    { key: 'kick', label: 'Bumbo', testInst: 'kick' as const },
                    { key: 'snare', label: 'Caixa', testInst: 'snare' as const },
                    { key: 'hihat', label: 'Chimbal', testInst: 'hihat' as const },
                    { key: 'toms', label: 'Tons & Pratos', testInst: 'tom1' as const },
                  ] as Array<{ key: DrumPieceEqKey; label: string; testInst: 'kick' | 'snare' | 'hihat' | 'tom1' }>
                ).map((piece) => {
                  const s = drumEq[piece.key];
                  const updateBand = (patch: Partial<typeof s>) => {
                    const next = setPieceEq(piece.key, patch, acousticKit);
                    setDrumEq(next);
                    scheduleCloudEqSave();
                  };
                  return (
                    <div
                      key={piece.key}
                      className="bg-zinc-900/90 border border-zinc-800 rounded-xl p-2.5 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-yellow-400">{piece.label}</span>
                        <button
                          type="button"
                          onClick={async () => {
                            const ctx = await ensureAudioContext();
                            if (!ctx) return;
                            const testGrid = {
                              ...gridRef.current,
                              kick: [0],
                              hihat: [0],
                              snare: [0],
                              rim: [0],
                              crash: [0],
                              ride: [0],
                              tom1: [0],
                              tom2: [0],
                              floortom: [0],
                              hhfoot: [0],
                              [piece.testInst]: [1],
                            };
                            triggerAcousticDrumStep({
                              ctx,
                              grid: testGrid as GridState,
                              stepIdx: 0,
                              clickEnabled: false,
                              isBeatStart: false,
                              snareForteBuffer: snareForteBufferRef.current,
                              snareLeveBuffer: snareLeveBufferRef.current,
                            });
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-[10px] font-bold text-zinc-200"
                          title={`Testar som de ${piece.label}`}
                        >
                          <Volume2 size={11} />
                          <span>Testar</span>
                        </button>
                      </div>

                      {[
                        { id: 'lowGain' as const, label: 'Graves', val: s.lowGain },
                        { id: 'midGain' as const, label: 'Médios', val: s.midGain },
                        { id: 'highGain' as const, label: 'Agudos', val: s.highGain },
                      ].map((band) => (
                        <div key={band.id} className="space-y-0.5">
                          <div className="flex justify-between text-[10px] font-bold text-zinc-400">
                            <span>{band.label}</span>
                            <span className="tabular-nums text-zinc-200">
                              {band.val > 0 ? `+${band.val}` : band.val} dB
                            </span>
                          </div>
                          <input
                            type="range"
                            min={-12}
                            max={12}
                            step={1}
                            value={band.val}
                            onChange={(e) => updateBand({ [band.id]: Number(e.target.value) })}
                            className="w-full h-1.5 accent-yellow-400 cursor-pointer"
                          />
                        </div>
                      ))}

                      <div className="space-y-0.5 pt-0.5 border-t border-zinc-800/80">
                        <div className="flex justify-between text-[10px] font-bold text-zinc-400">
                          <span>Volume</span>
                          <span className="tabular-nums text-emerald-300">
                            {Math.round(s.volume * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.2}
                          max={1.6}
                          step={0.05}
                          value={s.volume}
                          onChange={(e) => updateBand({ volume: Number(e.target.value) })}
                          className="w-full h-1.5 accent-emerald-400 cursor-pointer"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* PLAYBACK, BPM & SUBDIVISION CONTROLS */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1.5 border-t border-zinc-800/80">
            <div className="order-2 md:order-1 w-full md:w-auto flex flex-nowrap md:flex-wrap items-center gap-1.5 overflow-x-auto md:overflow-visible">
              <button
                onClick={handleTogglePlay}
                className={`h-8 shrink-0 inline-flex items-center gap-1.5 font-black text-xs px-3 rounded-lg transition-all transform active:scale-95 shadow-lg ${isPlaying
                  ? 'bg-red-500 hover:bg-red-400 text-white shadow-red-500/20'
                  : 'bg-yellow-500 hover:bg-yellow-400 text-black shadow-yellow-500/25'
                  }`}
              >
                {isPlaying ? (
                  <>
                    <Square size={13} fill="currentColor" />
                    <span>Parar</span>
                  </>
                ) : (
                  <>
                    <Play size={13} fill="currentColor" />
                    <span>Tocar</span>
                  </>
                )}
              </button>

              {/* BPM Control */}
              <div className="h-10 md:h-8 shrink-0 flex items-center gap-1.5 bg-zinc-950 border border-zinc-800 rounded-xl md:rounded-lg px-1.5 md:px-2">
                <button
                  onClick={async () => {
                    setBpm((b) => Math.max(20, b - 1));
                    const ctx = await ensureAudioContext();
                    playBpmStepBeep(ctx, false);
                  }}
                  className="w-8 h-8 md:w-auto md:h-auto md:p-1 flex items-center justify-center text-zinc-300 hover:text-white bg-zinc-900 active:bg-zinc-800 rounded-lg md:rounded shrink-0"
                  title="-1 BPM"
                >
                  <Minus size={15} className="md:w-3 md:h-3" />
                </button>
                <div className="text-center min-w-[60px] md:min-w-[50px] shrink-0">
                  <span className="text-yellow-400 font-mono font-black text-sm md:text-xs">
                    {bpm}
                  </span>
                  <span className="text-zinc-500 text-[11px] md:text-[10px] font-bold uppercase ml-1 md:ml-0.5">BPM</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={220}
                  value={bpm}
                  onChange={(e) => setBpm(Number(e.target.value))}
                  aria-label="Ajustar BPM"
                  title="Arraste para ajustar o BPM"
                  className="w-14 sm:w-20 md:w-28 h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-yellow-400"
                />
                <button
                  onClick={async () => {
                    setBpm((b) => Math.min(220, b + 1));
                    const ctx = await ensureAudioContext();
                    playBpmStepBeep(ctx, true);
                  }}
                  className="w-8 h-8 md:w-auto md:h-auto md:p-1 flex items-center justify-center text-zinc-300 hover:text-white bg-zinc-900 active:bg-zinc-800 rounded-lg md:rounded shrink-0"
                  title="+1 BPM"
                >
                  <Plus size={15} className="md:w-3 md:h-3" />
                </button>
              </div>

              {/* Metronome Click Toggle */}
              <button
                onClick={() => setClickEnabled((v) => !v)}
                className={`h-8 shrink-0 inline-flex items-center gap-1 px-2.5 rounded-lg text-xs font-extrabold border transition-all ${clickEnabled
                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40'
                  : 'bg-zinc-950 text-zinc-500 border-zinc-800'
                  }`}
                title="Ligar/Desligar Click do Metrônomo"
              >
                {clickEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
                <span>Click</span>
              </button>

              {/* Mobile-only: Detalhes, Peça na Pauta & Mão ao lado do Click */}
              <div className="flex md:hidden flex-nowrap items-center gap-1.5 shrink-0">
                {/* Detalhes */}
                <div className="relative">
                  <select
                    aria-label="Detalhes"
                    value={
                      selectedPieceMode === 'rim'
                        ? 'rim'
                        : activeTool === 2 && selectedPieceMode === 'hihat'
                          ? 'open-hh'
                          : activeTool === 2
                            ? 'accent'
                            : activeTool === 3
                              ? 'ghost'
                              : activeTool === 4
                                ? 'flam'
                                : activeTool === 5
                                  ? 'drag'
                                  : 'normal'
                    }
                    onChange={(e) => {
                      setIsEraserMode(false);
                      const val = e.target.value;
                      if (val === 'rim') {
                        setSelectedPieceMode('rim');
                        setActiveTool(1);
                      } else if (val === 'open-hh') {
                        setActiveTool(2);
                        setSelectedPieceMode('hihat');
                      } else if (val === 'accent') {
                        setActiveTool(2);
                        if (selectedPieceMode === 'rim' || selectedPieceMode === 'hihat') {
                          setSelectedPieceMode('auto');
                        }
                      } else {
                        const toolNum = val === 'ghost' ? 3 : val === 'flam' ? 4 : val === 'drag' ? 5 : 1;
                        setActiveTool(toolNum as CellValue);
                        if (selectedPieceMode === 'rim') setSelectedPieceMode('auto');
                      }
                    }}
                    className="h-8 max-w-[92px] appearance-none bg-zinc-950 border border-zinc-800 focus:border-yellow-500 text-yellow-400 text-[11px] font-extrabold rounded-lg pl-2 pr-5 focus:outline-none cursor-pointer truncate"
                  >
                    <option value="normal" className="bg-zinc-900 text-white">● Normal</option>
                    <option value="accent" className="bg-zinc-900 text-white">&gt; Acento</option>
                    <option value="open-hh" className="bg-zinc-900 text-white">O Chimbal Aberto</option>
                    <option value="ghost" className="bg-zinc-900 text-white">(●) Ghost</option>
                    <option value="flam" className="bg-zinc-900 text-white">♪● Flam</option>
                    <option value="drag" className="bg-zinc-900 text-white">♫● Drag</option>
                    <option value="rim" className="bg-zinc-900 text-white">✕ Aro de Caixa</option>
                  </select>
                  <span className="pointer-events-none absolute inset-y-0 right-1.5 flex items-center text-yellow-400 text-[9px]">
                    ▼
                  </span>
                </div>

                {/* Peça na Pauta */}
                <div className="flex items-center gap-1">
                  <div className="relative">
                    <select
                      aria-label="Peça na Pauta"
                      value={selectedPieceMode}
                      onChange={(e) =>
                        setSelectedPieceMode(e.target.value as 'auto' | DrumInstrumentId)
                      }
                      className="h-8 max-w-[106px] appearance-none bg-zinc-950 border border-zinc-800 focus:border-yellow-500 text-white text-[11px] font-extrabold rounded-lg pl-2 pr-5 focus:outline-none cursor-pointer truncate"
                    >
                      <option value="auto" className="bg-zinc-900 text-white">
                        ✨ Peça: Auto
                      </option>
                      {INSTRUMENTS.filter(
                        (inst) => inst.id !== 'hihat' && inst.id !== 'snare' && inst.id !== 'kick'
                      ).map((inst) => {
                        const count = (grid[inst.id] || []).filter((v) => v > 0).length;
                        return (
                          <option key={inst.id} value={inst.id} className="bg-zinc-900 text-white">
                            {inst.shortLabel} — {inst.label}{count > 0 ? ` (${count})` : ''}
                          </option>
                        );
                      })}
                    </select>
                    <span className="pointer-events-none absolute inset-y-0 right-1.5 flex items-center text-zinc-400 text-[9px]">
                      ▼
                    </span>
                  </div>
                  {selectedPieceMode !== 'auto' &&
                    (grid[selectedPieceMode] || []).some((v) => v > 0) && (
                      <button
                        type="button"
                        onClick={() => handleClearInstrument(selectedPieceMode)}
                        className="h-8 w-8 shrink-0 rounded-lg bg-zinc-950 hover:bg-red-500/20 border border-zinc-800 text-zinc-400 hover:text-red-400 flex items-center justify-center"
                        title="Excluir todas as notas desta peça"
                        aria-label="Excluir todas as notas desta peça"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                </div>

                {/* Mão (R / L) */}
                <div className="flex items-center gap-1">
                  <div className="relative">
                    <select
                      aria-label="Mão (R / L na pauta)"
                      value={selectedHandMode}
                      onChange={(e) =>
                        setSelectedHandMode(e.target.value as 'none' | 'R' | 'L' | 'cycle')
                      }
                      className={`h-8 max-w-[88px] appearance-none bg-zinc-950 border border-zinc-800 focus:border-yellow-500 text-[11px] font-extrabold rounded-lg pl-2 pr-5 focus:outline-none cursor-pointer truncate ${selectedHandMode === 'R'
                        ? 'text-yellow-400'
                        : selectedHandMode === 'L'
                          ? 'text-sky-400'
                          : selectedHandMode === 'cycle'
                            ? 'text-emerald-400'
                            : 'text-zinc-300'
                        }`}
                    >
                      <option value="none" className="bg-zinc-900 text-white">
                        Mão: Off
                      </option>
                      <option value="R" className="bg-zinc-900 text-yellow-400">
                        R — Direita
                      </option>
                      <option value="L" className="bg-zinc-900 text-sky-400">
                        L — Esquerda
                      </option>
                      <option value="cycle" className="bg-zinc-900 text-emerald-400">
                        R ↔ L — Alternar
                      </option>
                    </select>
                    <span className="pointer-events-none absolute inset-y-0 right-1.5 flex items-center text-zinc-400 text-[9px]">
                      ▼
                    </span>
                  </div>
                  {sticking.some((h) => h !== '') && (
                    <button
                      type="button"
                      onClick={handleClearAllStickings}
                      className="h-8 w-8 shrink-0 rounded-lg bg-zinc-950 hover:bg-red-500/20 border border-zinc-800 text-zinc-400 hover:text-red-400 flex items-center justify-center"
                      title="Remover todas as letras R / L"
                      aria-label="Remover todas as letras R / L"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Time Signature, Subdivision & Clear */}
            <div className="order-1 md:order-2 flex flex-wrap items-center gap-1.5">
              {/* Compasso Dropdown */}
              <div className="relative">
                <select
                  aria-label="Compasso"
                  value={timeSignature}
                  onChange={(e) => handleChangeTimeSignature(e.target.value as TimeSignatureId)}
                  className="h-8 appearance-none bg-zinc-950 border border-zinc-800 hover:border-emerald-500/50 focus:border-emerald-500 text-emerald-400 text-xs font-black rounded-lg pl-2.5 pr-6 focus:outline-none cursor-pointer"
                >
                  {TIME_SIGNATURES.map((ts) => (
                    <option key={ts.id} value={ts.id} className="bg-zinc-900 text-white">
                      {ts.label}
                    </option>
                  ))}
                </select>
                <span className="pointer-events-none absolute inset-y-0 right-1.5 flex items-center text-emerald-400 text-[9px]">
                  ▼
                </span>
              </div>

              {/* Subdivision Dropdown */}
              <div className="relative min-w-0 max-w-full">
                <select
                  aria-label="Figura / Subdivisão"
                  value={subdivision}
                  onChange={(e) => handleChangeSubdivision(Number(e.target.value) as SubdivisionType)}
                  className="h-8 max-w-full appearance-none bg-zinc-950 border border-zinc-800 hover:border-yellow-500/50 focus:border-yellow-500 text-yellow-400 text-xs font-black rounded-lg pl-2.5 pr-6 focus:outline-none cursor-pointer truncate"
                >
                  {!isEighthMeter && (
                    <option value={4} className="bg-zinc-900 text-white">
                      Semínimas (1/tempo)
                    </option>
                  )}
                  <option value={8} className="bg-zinc-900 text-white">
                    Colcheias (2/tempo)
                  </option>
                  {!isEighthMeter && (
                    <option value={12} className="bg-zinc-900 text-white">
                      Tercinas (3/tempo)
                    </option>
                  )}
                  <option value={16} className="bg-zinc-900 text-white">
                    Semicolcheias (4/tempo)
                  </option>
                  {!isEighthMeter && (
                    <option value={24} className="bg-zinc-900 text-white">
                      Sextinas (6/tempo)
                    </option>
                  )}
                  <option value={32} className="bg-zinc-900 text-white">
                    Fusas (8/tempo)
                  </option>
                </select>
                <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-yellow-400 text-[10px]">
                  ▼
                </span>
              </div>

              {/* Measure Count Stepper (- / +) */}
              <div className="inline-flex items-center gap-1 bg-zinc-950 border border-zinc-800 rounded-xl px-1.5 py-1">
                <button
                  type="button"
                  onClick={() => handleChangeMeasureCount(measureCount - 1)}
                  disabled={measureCount <= 1}
                  className="w-6 h-6 rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:opacity-35 text-zinc-200 flex items-center justify-center"
                  title="Diminuir compassos"
                  aria-label="Diminuir compassos"
                >
                  <Minus size={12} />
                </button>
                <span className="text-[11px] font-black text-sky-400 px-1 whitespace-nowrap tabular-nums">
                  {measureCount} {measureCount === 1 ? 'Compasso' : 'Compassos'}
                </span>
                <button
                  type="button"
                  onClick={() => handleChangeMeasureCount(measureCount + 1)}
                  className="w-6 h-6 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-200 flex items-center justify-center"
                  title="Adicionar compasso"
                  aria-label="Adicionar compasso"
                >
                  <Plus size={12} />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsEraserMode((prev) => {
                    const next = !prev;
                    if (next) {
                      setIsSelectCopyMode(false);
                      setSelectionBox(null);
                      setCopiedNotes(null);
                      setSelectedNoteSlot(null);
                      setSelectedHandMode('none');
                    }
                    return next;
                  });
                }}
                className={`inline-flex items-center gap-1 font-bold text-xs px-2.5 py-2 rounded-xl border transition-colors ${isEraserMode
                  ? 'bg-rose-500 text-white border-rose-300 shadow-[0_0_12px_rgba(244,63,94,0.45)]'
                  : 'bg-zinc-950 hover:bg-rose-500/15 text-zinc-300 hover:text-rose-300 border-zinc-800 hover:border-rose-500/30'
                  }`}
                title={isEraserMode ? 'Desativar Borracha' : 'Borracha (apagar notas clicando)'}
                aria-pressed={isEraserMode}
              >
                <Eraser size={14} />
                <span className="hidden sm:inline">Borracha</span>
              </button>

              <button
                onClick={handleClearGrid}
                className="inline-flex items-center gap-1 bg-zinc-950 hover:bg-red-500/15 text-zinc-400 hover:text-red-400 border border-zinc-800 hover:border-red-500/30 font-bold text-xs px-2.5 py-2 rounded-xl transition-colors"
                title="Limpar Grade"
              >
                <RotateCcw size={14} />
                <span className="hidden sm:inline">Limpar</span>
              </button>
            </div>
          </div>
        </div>

        {selectedNotes.length > 0 && (
          <div
            data-selection-bar="true"
            className="bg-rose-500/15 border border-rose-500/40 text-rose-100 rounded-xl px-3 py-1.5 text-xs font-semibold flex items-center justify-between gap-2"
          >
            <span>
              {selectedNotes.length} nota(s) selecionada(s) — clique no pentagrama para colar (originais permanecem), aperte Delete para apagar ou clique fora para desselecionar.
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={deleteSelectedNotes}
                className="px-2.5 py-1 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-black transition-colors cursor-pointer"
              >
                Deletar selecionadas
              </button>
              <button
                type="button"
                onClick={() => setSelectedNotes([])}
                className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold transition-colors cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        {(isSelectCopyMode || copiedNotes) && (
          <div className="bg-sky-500/15 border border-sky-500/40 text-sky-200 rounded-xl px-3 py-1.5 text-xs font-semibold flex items-center justify-between gap-2">
            <span>
              {copiedNotes
                ? `${copiedNotes.notes.length} nota(s) copiada(s) — clique no compasso de destino para colar.`
                : 'Arraste em volta das notas de um compasso para selecioná-las e copiar.'}
            </span>
            <button
              type="button"
              onClick={() => {
                setCopiedNotes(null);
                setSelectionBox(null);
                setIsSelectCopyMode(false);
              }}
              className="px-2.5 py-0.5 rounded-lg bg-sky-500/25 hover:bg-sky-500/40 text-sky-100 font-bold shrink-0"
            >
              Concluir
            </button>
          </div>
        )}

        {mobileMeasureNotice && (
          <div className="bg-amber-500/15 border border-amber-500/40 text-amber-200 rounded-xl px-3 py-2 text-xs font-semibold flex items-center justify-between gap-2">
            <span>{mobileMeasureNotice}</span>
            <button
              type="button"
              onClick={() => setMobileMeasureNotice('')}
              className="px-2 py-0.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 font-bold shrink-0"
            >
              OK
            </button>
          </div>
        )}

        {/* 3. DETALHES DA PARTITURA, PEÇA NA PAUTA E MÃO (COMPACTO EM 3 COLUNAS — DESKTOP/TABLET) */}
        <div className="hidden md:block bg-gradient-to-br from-zinc-900 via-indigo-950/35 to-zinc-900 border border-indigo-500/30 rounded-xl p-2 shadow-lg overflow-hidden">
          <div className="grid grid-cols-3 gap-2">
            {/* A. Detalhes da Partitura (dropdown com seta) */}
            <div className="space-y-1">
              <label
                htmlFor="score-detail-select"
                className="block text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-zinc-400 truncate"
              >
                Detalhes
              </label>
              <div className="relative">
                <select
                  id="score-detail-select"
                  value={
                    selectedPieceMode === 'rim'
                      ? 'rim'
                      : activeTool === 2 && selectedPieceMode === 'hihat'
                        ? 'open-hh'
                        : activeTool === 2
                          ? 'accent'
                          : activeTool === 3
                            ? 'ghost'
                            : activeTool === 4
                              ? 'flam'
                              : activeTool === 5
                                ? 'drag'
                                : 'normal'
                  }
                  onChange={(e) => {
                    setIsEraserMode(false);
                    const val = e.target.value;
                    if (val === 'rim') {
                      setSelectedPieceMode('rim');
                      setActiveTool(1);
                    } else if (val === 'open-hh') {
                      setActiveTool(2);
                      setSelectedPieceMode('hihat');
                    } else if (val === 'accent') {
                      setActiveTool(2);
                      if (selectedPieceMode === 'rim' || selectedPieceMode === 'hihat') {
                        setSelectedPieceMode('auto');
                      }
                    } else {
                      const toolNum = val === 'ghost' ? 3 : val === 'flam' ? 4 : val === 'drag' ? 5 : 1;
                      setActiveTool(toolNum as CellValue);
                      if (selectedPieceMode === 'rim') setSelectedPieceMode('auto');
                    }
                  }}
                  className="w-full appearance-none bg-zinc-950 border border-zinc-800 hover:border-yellow-500/40 focus:border-yellow-500 text-yellow-400 text-xs sm:text-sm font-extrabold rounded-xl pl-3 pr-8 py-2 focus:outline-none cursor-pointer"
                >
                  <option value="normal" className="bg-zinc-900 text-white">● Normal</option>
                  <option value="accent" className="bg-zinc-900 text-white">&gt; Acento</option>
                  <option value="open-hh" className="bg-zinc-900 text-white">O Chimbal Aberto</option>
                  <option value="ghost" className="bg-zinc-900 text-white">(●) Ghost</option>
                  <option value="flam" className="bg-zinc-900 text-white">♪● Flam</option>
                  <option value="drag" className="bg-zinc-900 text-white">♫● Drag</option>
                  <option value="rim" className="bg-zinc-900 text-white">✕ Aro de Caixa</option>
                </select>
                <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-yellow-400 text-xs">
                  ▼
                </span>
              </div>
            </div>

            {/* B. Peça na Pauta (dropdown com seta + lixeira individual) */}
            <div className="space-y-1">
              <label
                htmlFor="score-piece-select"
                className="block text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-zinc-400 truncate"
              >
                Peça na Pauta (linha/espaço)
              </label>
              <div className="flex items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <select
                    id="score-piece-select"
                    value={selectedPieceMode}
                    onChange={(e) =>
                      setSelectedPieceMode(e.target.value as 'auto' | DrumInstrumentId)
                    }
                    className="w-full appearance-none bg-zinc-950 border border-zinc-800 hover:border-yellow-500/40 focus:border-yellow-500 text-white text-xs sm:text-sm font-extrabold rounded-xl pl-3 pr-8 py-2 focus:outline-none cursor-pointer truncate"
                  >
                    <option value="auto" className="bg-zinc-900 text-white">
                      ✨ Automático (Linha/Espaço)
                    </option>
                    {INSTRUMENTS.filter(
                      (inst) => inst.id !== 'hihat' && inst.id !== 'snare' && inst.id !== 'kick'
                    ).map((inst) => {
                      const count = (grid[inst.id] || []).filter((v) => v > 0).length;
                      return (
                        <option key={inst.id} value={inst.id} className="bg-zinc-900 text-white">
                          {inst.shortLabel} — {inst.label}{count > 0 ? ` (${count})` : ''}
                        </option>
                      );
                    })}
                  </select>
                  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-zinc-400 text-xs">
                    ▼
                  </span>
                </div>
                {selectedPieceMode !== 'auto' &&
                  (grid[selectedPieceMode] || []).some((v) => v > 0) && (
                    <button
                      type="button"
                      onClick={() => handleClearInstrument(selectedPieceMode)}
                      className="h-9 w-9 shrink-0 rounded-xl bg-zinc-950 hover:bg-red-500/20 border border-zinc-800 hover:border-red-500/40 text-zinc-400 hover:text-red-400 flex items-center justify-center transition-colors"
                      title="Excluir todas as notas desta peça"
                      aria-label="Excluir todas as notas desta peça"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
              </div>
            </div>

            {/* C. Mão Direita / Esquerda (dropdown com seta — clique na pauta para marcar) */}
            <div className="space-y-1">
              <label
                htmlFor="score-hand-select"
                className="block text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-zinc-400 truncate"
              >
                Mão (R / L na pauta)
              </label>
              <div className="flex items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <select
                    id="score-hand-select"
                    value={selectedHandMode}
                    onChange={(e) =>
                      setSelectedHandMode(e.target.value as 'none' | 'R' | 'L' | 'cycle')
                    }
                    className={`w-full appearance-none bg-zinc-950 border border-zinc-800 hover:border-yellow-500/40 focus:border-yellow-500 text-xs sm:text-sm font-extrabold rounded-xl pl-3 pr-8 py-2 focus:outline-none cursor-pointer ${selectedHandMode === 'R'
                      ? 'text-yellow-400'
                      : selectedHandMode === 'L'
                        ? 'text-sky-400'
                        : selectedHandMode === 'cycle'
                          ? 'text-emerald-400'
                          : 'text-zinc-300'
                      }`}
                  >
                    <option value="none" className="bg-zinc-900 text-white">
                      Desativado (Editar notas)
                    </option>
                    <option value="R" className="bg-zinc-900 text-yellow-400">
                      R — Mão Direita
                    </option>
                    <option value="L" className="bg-zinc-900 text-sky-400">
                      L — Mão Esquerda
                    </option>
                    <option value="cycle" className="bg-zinc-900 text-emerald-400">
                      R ↔ L — Alternar na Nota
                    </option>
                  </select>
                  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-zinc-400 text-xs">
                    ▼
                  </span>
                </div>
                {sticking.some((h) => h !== '') && (
                  <button
                    type="button"
                    onClick={handleClearAllStickings}
                    className="h-9 w-9 shrink-0 rounded-xl bg-zinc-950 hover:bg-red-500/20 border border-zinc-800 hover:border-red-500/40 text-zinc-400 hover:text-red-400 flex items-center justify-center transition-colors"
                    title="Remover todas as letras R / L"
                    aria-label="Remover todas as letras R / L"
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 1. STUDIO DRUM GRID (inspirado no mockup batera.pro) */}
        {showDrumGrid && (() => {
          const safeGridMeasure = Math.max(0, Math.min(measureCount - 1, gridMeasureIdx));
          const gOffset = measureOffsets[safeGridMeasure] ?? 0;
          const gStepCount = measureStepCounts[safeGridMeasure] ?? 0;
          const firstBeatOfMeasure = safeGridMeasure * beatsPerMeasure;
          const orderedRowIds: DrumInstrumentId[] = [
            'hihat',
            'snare',
            'kick',
            'tom1',
            'tom2',
            'floortom',
            'crash',
            'ride',
            'rim',
            'hhfoot',
          ];
          const gridRows = orderedRowIds
            .map((id) => INSTRUMENTS.find((inst) => inst.id === id))
            .filter((inst): inst is InstrumentRowConfig => Boolean(inst));

          return (
            <div className="mb-3 bg-zinc-950/95 border border-zinc-800/90 rounded-2xl p-2.5 sm:p-3.5 shadow-xl space-y-2.5">
              {/* Drum Grid Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/80 pb-2">
                <div className="flex items-center gap-2.5">
                  <span className="text-[11px] font-black uppercase tracking-widest text-sky-400">
                    DRUM GRID
                  </span>
                  {measureCount > 1 && (
                    <div className="flex items-center gap-1">
                      {Array.from({ length: measureCount }).map((_, mIdx) => (
                        <button
                          key={`gm-${mIdx}`}
                          type="button"
                          onClick={() => setGridMeasureIdx(mIdx)}
                          className={`px-2 py-0.5 rounded-lg text-[11px] font-black transition-colors ${safeGridMeasure === mIdx
                            ? 'bg-sky-500 text-zinc-950 shadow-sm'
                            : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-400'
                            }`}
                        >
                          C.{mIdx + 1}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 text-[11px] font-bold text-zinc-400">
                  <span className="hidden sm:inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-sky-500 inline-block" /> Normal
                  </span>
                  <span className="hidden sm:inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" /> Acento
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowDrumGrid(false)}
                    className="ml-1 px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[11px] font-bold text-zinc-200 transition-colors"
                  >
                    Ocultar Grid
                  </button>
                </div>
              </div>

              {/* Drum Grid Matrix */}
              <div
                ref={gridBodyRef}
                className="overflow-x-auto overflow-y-auto pb-1 transition-[max-height] duration-75"
                style={{ maxHeight: `${gridMaxHeight}px` }}
              >
                <div className="min-w-[680px] space-y-1">
                  {/* Beat & Subdivision Header */}
                  <div className="flex items-center gap-2">
                    <div className="w-28 sm:w-32 shrink-0 text-[10px] font-black uppercase tracking-wider text-zinc-500 pl-1">
                      Peça
                    </div>
                    <div
                      className="flex-1 grid gap-1"
                      style={{ gridTemplateColumns: `repeat(${Math.max(1, gStepCount)}, minmax(0, 1fr))` }}
                    >
                      {Array.from({ length: gStepCount }).map((_, localIdx) => {
                        const stepIdx = gOffset + localIdx;
                        const beatLocal = Math.floor(localIdx / Math.max(1, stepsPerBeat));
                        const isBeatStart = localIdx % Math.max(1, stepsPerBeat) === 0;
                        const isCurrent = currentStep === stepIdx;
                        return (
                          <div
                            key={`dg-hdr-${stepIdx}`}
                            className={`text-center py-0.5 rounded text-[10px] font-mono font-black transition-colors ${isBeatStart && localIdx > 0 ? 'ml-0.5' : ''
                              } ${isCurrent
                                ? 'bg-yellow-400 text-zinc-950 shadow-[0_0_8px_rgba(234,179,8,0.6)]'
                                : isBeatStart
                                  ? 'bg-zinc-800/90 text-sky-300'
                                  : 'bg-zinc-900/50 text-zinc-500'
                              }`}
                          >
                            {isBeatStart ? firstBeatOfMeasure + beatLocal + 1 : getStepLabel(stepIdx)}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Instrument Rows */}
                  {gridRows.map((inst) => (
                    <div key={`dg-row-${inst.id}`} className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedPieceMode((prev) => (prev === inst.id ? 'auto' : inst.id))
                        }
                        className={`w-28 sm:w-32 shrink-0 flex items-center justify-between px-2 py-1 rounded-lg text-left text-[11px] font-bold transition-colors ${selectedPieceMode === inst.id
                          ? 'bg-sky-500/20 border border-sky-400/50 text-sky-200'
                          : 'bg-zinc-900/60 hover:bg-zinc-900 border border-zinc-800/60 text-zinc-300'
                          }`}
                      >
                        <span className="truncate">{inst.label.split(' (')[0]}</span>
                        <span className="text-[9px] font-black text-zinc-500 ml-1">{inst.shortLabel}</span>
                      </button>

                      <div
                        className="flex-1 grid gap-1"
                        style={{ gridTemplateColumns: `repeat(${Math.max(1, gStepCount)}, minmax(0, 1fr))` }}
                      >
                        {Array.from({ length: gStepCount }).map((_, localIdx) => {
                          const stepIdx = gOffset + localIdx;
                          const cellVal = grid[inst.id]?.[stepIdx] || 0;
                          const isBeatStart = localIdx % Math.max(1, stepsPerBeat) === 0;
                          const isCurrent = currentStep === stepIdx;

                          const activePadClass =
                            cellVal === 2 || cellVal === 6
                              ? 'bg-emerald-500 border-emerald-300 text-zinc-950 shadow-[0_0_8px_rgba(16,185,129,0.5)]'
                              : cellVal === 3
                                ? 'bg-indigo-500/45 border-indigo-400 text-indigo-100'
                                : cellVal === 4 || cellVal === 5
                                  ? 'bg-amber-400 border-amber-200 text-zinc-950'
                                  : 'bg-sky-500 border-sky-300 text-white shadow-[0_0_8px_rgba(14,165,233,0.45)]';

                          return (
                            <button
                              key={`dg-${inst.id}-${stepIdx}`}
                              type="button"
                              onClick={() => void handleToggleCell(inst.id, stepIdx)}
                              className={`h-6 rounded-md border text-[10px] font-black flex items-center justify-center transition-all active:scale-90 cursor-pointer ${isBeatStart && localIdx > 0 ? 'ml-0.5' : ''
                                } ${cellVal > 0
                                  ? activePadClass
                                  : isCurrent
                                    ? 'bg-yellow-400/20 border-yellow-400/60'
                                    : isBeatStart
                                      ? 'bg-zinc-900 border-zinc-700/80 hover:border-sky-500/60'
                                      : 'bg-zinc-900/45 border-zinc-800/70 hover:border-sky-500/50'
                                }`}
                              title={`${inst.label} • Tempo ${Math.floor(localIdx / Math.max(1, stepsPerBeat)) + 1}`}
                            >
                              {cellVal === 2 || cellVal === 6 ? '>' : cellVal === 3 ? '()' : cellVal === 4 ? 'f' : cellVal === 5 ? 'd' : ''}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        })()}

        {/* DRAGGABLE SPLITTER BETWEEN DRUM GRID & SHEET MUSIC */}
        <div
          role="separator"
          aria-orientation="horizontal"
          aria-label="Arraste para redimensionar ou fechar o Drum Grid"
          title="Arraste para cima para fechar ou para baixo para abrir o Drum Grid (duplo clique alterna)"
          onPointerDown={(e) => {
            e.preventDefault();
            const currentH = showDrumGrid
              ? (gridBodyRef.current?.getBoundingClientRect().height ?? gridMaxHeight)
              : 0;
            gridResizeRef.current = { startY: e.clientY, startH: currentH };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!gridResizeRef.current) return;
            const deltaY = e.clientY - gridResizeRef.current.startY;
            const nextH = Math.max(0, Math.min(520, Math.round(gridResizeRef.current.startH + deltaY)));
            if (nextH < 28) {
              setShowDrumGrid(false);
              setGridMaxHeight(0);
            } else {
              setShowDrumGrid(true);
              setGridMaxHeight(nextH);
            }
          }}
          onPointerUp={() => {
            gridResizeRef.current = null;
          }}
          onPointerCancel={() => {
            gridResizeRef.current = null;
          }}
          onDoubleClick={() => {
            if (showDrumGrid) {
              setShowDrumGrid(false);
              setGridMaxHeight(0);
            } else {
              setShowDrumGrid(true);
              setGridMaxHeight(380);
            }
          }}
          className="group my-1.5 py-1.5 flex items-center justify-center gap-2 cursor-ns-resize select-none touch-none"
        >
          <div className="h-px flex-1 bg-zinc-800/90 group-hover:bg-sky-500/40 transition-colors" />
          <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-zinc-900 border border-zinc-800 group-hover:border-sky-400/50 transition-colors">
            <span className="w-8 h-1 rounded-full bg-zinc-600 group-hover:bg-sky-400 transition-colors" />
          </div>
          <div className="h-px flex-1 bg-zinc-800/90 group-hover:bg-sky-500/40 transition-colors" />
        </div>

        {/* 2. PARTITURA & NOTAÇÃO EM TEMPO REAL */}
        <div className="mt-5 md:mt-0 bg-zinc-950/95 border-0 md:border border-zinc-800/90 rounded-none md:rounded-2xl p-0 md:p-3 shadow-xl overflow-hidden space-y-2">
          <div className="flex items-center justify-between gap-2 px-2 md:px-1 pt-2 md:pt-0">
            <span className="text-[11px] font-black uppercase tracking-widest text-zinc-300">
              PARTITURA &amp; NOTAÇÃO
            </span>
            <div className="flex items-center gap-2">
              {!showDrumGrid && (
                <button
                  type="button"
                  onClick={() => {
                    setShowDrumGrid(true);
                    setGridMaxHeight((h) => (h < 120 ? 380 : h));
                  }}
                  className="px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-[11px] font-bold text-sky-300 transition-colors"
                >
                  Mostrar Grid
                </button>
              )}
              <button
                type="button"
                onClick={() => setPaperMode((m) => (m === 'light' ? 'dark' : 'light'))}
                className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[11px] font-bold text-zinc-200 transition-colors"
              >
                {paperMode === 'light' ? 'Modo Escuro' : 'Papel Branco'}
              </button>
            </div>
          </div>
          <div
            className={`border-0 md:border rounded-none md:rounded-xl px-0 py-0 md:p-2 overflow-x-auto overflow-y-auto max-h-[58vh] transition-colors ${paperMode === 'light'
              ? 'bg-white border-zinc-300 shadow-inner'
              : 'bg-zinc-950 border-zinc-800/90'
              }`}
          >
            <div
              data-score-area="true"
              className={
                measureCount > 1
                  ? 'w-full md:max-w-[1080px] xl:max-w-[1220px] mx-auto grid grid-cols-1 md:grid-cols-2 gap-x-0 gap-y-2'
                  : 'w-full md:max-w-[960px] lg:max-w-[1120px] xl:max-w-[1220px] mx-auto space-y-1'
              }
            >
              {Array.from({ length: measureCount }).map((_, measureIdx) => {
                const mOffset = measureOffsets[measureIdx] ?? 0;
                const mStepCount = measureStepCounts[measureIdx] ?? 0;
                const getStepX = getGlobalStepX;
                const isFirstMeasure = measureIdx === 0;
                const isLastMeasure = measureIdx === measureCount - 1;
                const showHoverHere =
                  hoverStaffSlot &&
                  getStepMeasureIdx(hoverStaffSlot.stepIdx) === measureIdx;
                const showCursorHere =
                  currentStep >= 0 &&
                  getStepMeasureIdx(currentStep) === measureIdx;
                const firstBeatGlobalIdx = measureIdx * beatsPerMeasure;
                const mFirstX = getMeasureFirstNoteX(measureIdx);
                const beatWidth = (lastNoteX - mFirstX + 26) / Math.max(1, beatsPerMeasure);
                const isLeftCol = measureIdx % 2 === 0;
                const connectsToRight = measureCount > 1 && isLeftCol && !isLastMeasure;
                const connectsFromLeft = measureCount > 1 && !isLeftCol;
                const lineX1 = connectsFromLeft ? 0 : staffLeft;
                const lineX2 = connectsToRight ? svgWidth : staffRight;

                return (
                  <svg
                    key={`measure-svg-${measureIdx}`}
                    ref={(el) => {
                      measureSvgRefs.current[measureIdx] = el;
                    }}
                    viewBox={`0 ${svgMinY} ${svgWidth} ${svgViewHeight}`}
                    preserveAspectRatio="xMidYMid meet"
                    onPointerDown={(e) => handleStaffPointerDown(e, measureIdx)}
                    onPointerMove={(e) => handleStaffPointerMove(e, measureIdx)}
                    onPointerUp={(e) => void handleStaffPointerUp(e, measureIdx)}
                    onPointerCancel={handleStaffPointerCancel}
                    onContextMenu={(e) => e.preventDefault()}
                    onMouseLeave={() => {
                      if (!dragNoteRef.current) setHoverStaffSlot(null);
                    }}
                    className="w-full h-auto block select-none cursor-default touch-none"
                    style={
                      paperMode === 'light'
                        ? { filter: 'invert(0.95) hue-rotate(180deg)' }
                        : undefined
                    }
                  >
                    {/* Sticking Row (R / L) above the staff */}
                    {Array.from({ length: mStepCount }).map((_, localIdx) => {
                      const globalIdx = mOffset + localIdx;
                      const hand = sticking[globalIdx];
                      if (!hand) return null;
                      const x = getStepX(globalIdx);
                      return (
                        <text
                          key={`stick-${globalIdx}`}
                          x={x}
                          y={-7}
                          textAnchor="middle"
                          fontSize="13"
                          fontWeight="900"
                          fontFamily="Inter, system-ui, sans-serif"
                          fill={hand === 'R' ? '#eab308' : '#38bdf8'}
                        >
                          {hand}
                        </text>
                      );
                    })}

                    {/* 5 Horizontal Staff Lines */}
                    {staffLinesY.map((y, i) => (
                      <line
                        key={`line-${i}`}
                        x1={lineX1}
                        y1={y}
                        x2={lineX2}
                        y2={y}
                        stroke="#71717a"
                        strokeWidth="1.4"
                      />
                    ))}

                    {/* Start Barline + Percussion Clef & Time Signature (Measure 1) or Measure Number */}
                    {(() => {
                      const dec = measureDecorations[measureIdx] || {};
                      const startBar = dec.startBarline || 'default';
                      const rsX = isFirstMeasure
                        ? staffLeft + 54
                        : connectsFromLeft
                        ? 2
                        : staffLeft;

                      return (
                        <>
                          {!connectsFromLeft && (
                            <line x1={staffLeft} y1={35} x2={staffLeft} y2={127} stroke="#f4f4f5" strokeWidth="2.5" />
                          )}
                          {startBar === 'repeat-start' && (
                            <>
                              <rect x={rsX} y={35} width="4" height="92" fill="#f4f4f5" />
                              <line x1={rsX + 7} y1={35} x2={rsX + 7} y2={127} stroke="#f4f4f5" strokeWidth="1.6" />
                              <circle cx={rsX + 13} cy={69.5} r="2.7" fill="#f4f4f5" />
                              <circle cx={rsX + 13} cy={92.5} r="2.7" fill="#f4f4f5" />
                            </>
                          )}
                        </>
                      );
                    })()}
                    {isFirstMeasure ? (
                      <>
                        <rect x={staffLeft + 10} y={58} width="4" height="46" fill="#f4f4f5" />
                        <rect x={staffLeft + 18} y={58} width="4" height="46" fill="#f4f4f5" />
                        <text
                          x={staffLeft + 40}
                          y={72}
                          textAnchor="middle"
                          fontSize="30"
                          fontWeight="900"
                          fontFamily="serif"
                          fill="#f4f4f5"
                        >
                          {top}
                        </text>
                        <text
                          x={staffLeft + 40}
                          y={118}
                          textAnchor="middle"
                          fontSize="30"
                          fontWeight="900"
                          fontFamily="serif"
                          fill="#f4f4f5"
                        >
                          {bottom}
                        </text>
                      </>
                    ) : (
                      <text
                        x={staffLeft + 6}
                        y={28}
                        fontSize="11"
                        fontWeight="800"
                        fill="#71717a"
                      >
                        c.{measureIdx + 1}
                      </text>
                    )}

                    {/* Return / Form Sign above staff */}
                    {(() => {
                      const sign = measureDecorations[measureIdx]?.returnSign || 'none';
                      if (sign === 'none') return null;
                      if (sign === 'D.C.' || sign === 'D.S.' || sign === 'Fine') {
                        return (
                          <text
                            x={staffRight - 8}
                            y={-12}
                            textAnchor="end"
                            fontSize="15"
                            fontWeight="900"
                            fontStyle="italic"
                            fontFamily="serif"
                            fill="#f4f4f5"
                          >
                            {sign}
                          </text>
                        );
                      }
                      if (sign === 'Coda') {
                        const cx = staffRight - 18;
                        const cy = -16;
                        return (
                          <g>
                            <circle cx={cx} cy={cy} r="7" fill="none" stroke="#f4f4f5" strokeWidth="1.8" />
                            <line x1={cx} y1={cy - 10} x2={cx} y2={cy + 10} stroke="#f4f4f5" strokeWidth="1.8" />
                            <line x1={cx - 10} y1={cy} x2={cx + 10} y2={cy} stroke="#f4f4f5" strokeWidth="1.8" />
                          </g>
                        );
                      }
                      if (sign === 'Segno') {
                        const sx = isFirstMeasure ? staffLeft + 64 : staffLeft + 34;
                        const sy = -11;
                        return (
                          <g>
                            <text
                              x={sx}
                              y={sy}
                              textAnchor="middle"
                              fontSize="18"
                              fontWeight="900"
                              fontStyle="italic"
                              fontFamily="serif"
                              fill="#f4f4f5"
                            >
                              S
                            </text>
                            <line x1={sx - 7} y1={sy + 2} x2={sx + 7} y2={sy - 14} stroke="#f4f4f5" strokeWidth="1.6" />
                            <circle cx={sx - 6} cy={sy - 7} r="1.6" fill="#f4f4f5" />
                            <circle cx={sx + 6} cy={sy - 5} r="1.6" fill="#f4f4f5" />
                          </g>
                        );
                      }
                      return null;
                    })()}

                    {/* Subtle beat divider guide lines */}
                    {Array.from({ length: beatsPerMeasure }).slice(1).map((_, bIdx) => {
                      const x = mFirstX + (bIdx + 1) * beatWidth - 10;
                      return (
                        <line
                          key={`beat-guide-${bIdx}`}
                          x1={x}
                          y1={35}
                          x2={x}
                          y2={127}
                          stroke="#27272a"
                          strokeWidth="1"
                          strokeDasharray="3,3"
                        />
                      );
                    })}

                    {/* End Barline (Customizable per measure: single, double, final, repeat-end) */}
                    {(() => {
                      const endPref = measureDecorations[measureIdx]?.endBarline || 'auto';
                      const effectiveEnd =
                        endPref === 'auto' ? (isLastMeasure ? 'final' : 'single') : endPref;
                      const endX =
                        connectsToRight && effectiveEnd === 'single' ? svgWidth - 1 : staffRight;

                      if (effectiveEnd === 'repeat-end') {
                        return (
                          <>
                            <circle cx={endX - 13} cy={69.5} r="2.7" fill="#f4f4f5" />
                            <circle cx={endX - 13} cy={92.5} r="2.7" fill="#f4f4f5" />
                            <line x1={endX - 7} y1={35} x2={endX - 7} y2={127} stroke="#f4f4f5" strokeWidth="1.6" />
                            <rect x={endX - 4} y={35} width="4" height="92" fill="#f4f4f5" />
                          </>
                        );
                      }
                      if (effectiveEnd === 'final') {
                        return (
                          <>
                            <line x1={endX - 6} y1={35} x2={endX - 6} y2={127} stroke="#f4f4f5" strokeWidth="1.5" />
                            <line x1={endX} y1={35} x2={endX} y2={127} stroke="#f4f4f5" strokeWidth="4" />
                          </>
                        );
                      }
                      if (effectiveEnd === 'double') {
                        return (
                          <>
                            <line x1={endX - 5} y1={35} x2={endX - 5} y2={127} stroke="#f4f4f5" strokeWidth="1.8" />
                            <line x1={endX} y1={35} x2={endX} y2={127} stroke="#f4f4f5" strokeWidth="1.8" />
                          </>
                        );
                      }
                      return (
                        <line x1={endX} y1={35} x2={endX} y2={127} stroke="#f4f4f5" strokeWidth="2" />
                      );
                    })()}

                    {/* BEAMS & STEMS PER BEAT GROUP (each beat uses its own subdivision!) */}
                    {Array.from({ length: beatsPerMeasure }).map((_, localBeatIdx) => {
                      const globalBeatIdx = firstBeatGlobalIdx + localBeatIdx;
                      const groupLen = beatGroups[globalBeatIdx] || 1;
                      const startStep = beatOffsets[globalBeatIdx] ?? 0;
                      const beatSub = resolvedBeatSubs[globalBeatIdx] ?? subdivision;
                      const beatSteps = Array.from({ length: groupLen }, (_, i) => startStep + i);
                      const activeSteps = beatSteps.filter((s) => getStepActiveInstruments(s).length > 0);
                      const hasCrashInGroup = activeSteps.some((s) => (grid.crash?.[s] || 0) > 0);
                      const hasHihatOrRideInGroup = activeSteps.some(
                        (s) => (grid.hihat?.[s] || 0) > 0 || (grid.ride?.[s] || 0) > 0
                      );
                      const beamY = hasCrashInGroup ? -10 : hasHihatOrRideInGroup ? -4 : 8;

                      return (
                        <g key={`beat-group-${globalBeatIdx}`}>
                          {beatSteps.map((stepIdx) => {
                            const activeInsts = getStepActiveInstruments(stepIdx);
                            const x = getStepX(stepIdx);

                            if (activeInsts.length === 0) {
                              return (
                                <g key={`rest-${stepIdx}`} opacity="0.55">
                                  <line
                                    x1={x - 3}
                                    y1={69}
                                    x2={x + 4}
                                    y2={55}
                                    stroke="#a1a1aa"
                                    strokeWidth="1.8"
                                    strokeLinecap="round"
                                  />
                                  <circle cx={x + 4} cy={56} r="2.2" fill="#a1a1aa" />
                                  {(beatSub === 16 || beatSub === 24 || beatSub === 32) && (
                                    <circle cx={x + 2} cy={63} r="2.2" fill="#a1a1aa" />
                                  )}
                                </g>
                              );
                            }

                            const lowestY = Math.max(...activeInsts.map((inst) => inst.staffY));
                            const stemX = x + 8.5;
                            return (
                              <line
                                key={`stem-${stepIdx}`}
                                x1={stemX}
                                y1={lowestY}
                                x2={stemX}
                                y2={beamY}
                                stroke="#f4f4f5"
                                strokeWidth="2"
                              />
                            );
                          })}

                          {activeSteps.length >= 2 && (
                            <>
                              <line
                                x1={getStepX(activeSteps[0]) + 5}
                                y1={beamY}
                                x2={getStepX(activeSteps[activeSteps.length - 1]) + 7}
                                y2={beamY}
                                stroke="#f4f4f5"
                                strokeWidth="4.5"
                                strokeLinecap="butt"
                              />

                              {(beatSub === 16 || beatSub === 24 || beatSub === 32) &&
                                activeSteps.map((sIdx, idxInActive) => {
                                  const nextS = activeSteps[idxInActive + 1];
                                  const x1 = getStepX(sIdx) + 8.5;
                                  if (nextS !== undefined && nextS === sIdx + 1) {
                                    const x2 = getStepX(nextS) + 8.5;
                                    return (
                                      <g key={`subbeam-grp-${sIdx}`}>
                                        <line
                                          x1={x1}
                                          y1={beamY + 7}
                                          x2={x2}
                                          y2={beamY + 7}
                                          stroke="#f4f4f5"
                                          strokeWidth="3.5"
                                        />
                                        {beatSub === 32 && (
                                          <line
                                            x1={x1}
                                            y1={beamY + 13}
                                            x2={x2}
                                            y2={beamY + 13}
                                            stroke="#f4f4f5"
                                            strokeWidth="3"
                                          />
                                        )}
                                      </g>
                                    );
                                  }
                                  const posInBeat = sIdx - startStep;
                                  const prevS = activeSteps[idxInActive - 1];
                                  const hasAdjacent = prevS === sIdx - 1 || nextS === sIdx + 1;
                                  if (!hasAdjacent && posInBeat % 2 === 1) {
                                    const stubDir = posInBeat === groupLen - 1 ? -11 : 11;
                                    return (
                                      <g key={`stub-grp-${sIdx}`}>
                                        <line
                                          x1={x1}
                                          y1={beamY + 7}
                                          x2={x1 + stubDir}
                                          y2={beamY + 7}
                                          stroke="#f4f4f5"
                                          strokeWidth="3.5"
                                        />
                                        {beatSub === 32 && (
                                          <line
                                            x1={x1}
                                            y1={beamY + 13}
                                            x2={x1 + stubDir}
                                            y2={beamY + 13}
                                            stroke="#f4f4f5"
                                            strokeWidth="3"
                                          />
                                        )}
                                      </g>
                                    );
                                  }
                                  return null;
                                })}
                            </>
                          )}

                          {(beatSub === 12 || beatSub === 24) && activeSteps.length >= 2 && (
                            <text
                              x={(getStepX(activeSteps[0]) + getStepX(activeSteps[activeSteps.length - 1])) / 2 + 8.5}
                              y={beamY - 1}
                              textAnchor="middle"
                              fontSize="10"
                              fontWeight="900"
                              fill="#a1a1aa"
                            >
                              {beatSub === 12 ? '3' : '6'}
                            </text>
                          )}

                          {activeSteps.length === 1 && beatSub !== 4 && (
                            <path
                              d={`M ${getStepX(activeSteps[0]) + 8.5} ${beamY} Q ${getStepX(activeSteps[0]) + 20.5
                                } ${beamY + 6}, ${getStepX(activeSteps[0]) + 16.5} ${beamY + 18}`}
                              fill="none"
                              stroke="#f4f4f5"
                              strokeWidth="2.5"
                            />
                          )}
                        </g>
                      );
                    })}

                    {/* NOTEHEADS FOR ALL INSTRUMENTS IN THIS MEASURE */}
                    {Array.from({ length: mStepCount }).map((_, localStepIdx) => {
                      const stepIdx = mOffset + localStepIdx;
                      const x = getStepX(stepIdx);
                      const activeInsts = getStepActiveInstruments(stepIdx);
                      const hasAccent = activeInsts.some(
                        (inst) =>
                          (grid[inst.id][stepIdx] === 2 && inst.id !== 'hihat') ||
                          (inst.id === 'hihat' && grid.hihat[stepIdx] === 6)
                      );
                      const stepBeatIdx = getBeatIndexForStep(stepIdx);
                      const bStart = beatOffsets[stepBeatIdx] ?? stepIdx;
                      const bLen = beatGroups[stepBeatIdx] || 1;
                      let beatHasCrash = false;
                      let beatHasCymbal = false;
                      for (let bs = bStart; bs < bStart + bLen; bs++) {
                        if ((grid.crash?.[bs] || 0) > 0) beatHasCrash = true;
                        if ((grid.hihat?.[bs] || 0) > 0 || (grid.ride?.[bs] || 0) > 0) beatHasCymbal = true;
                      }
                      const accentTopY = beatHasCrash ? -21 : beatHasCymbal ? -15 : -1;

                      return (
                        <g key={`notes-step-${stepIdx}`}>
                          {hasAccent && (
                            <path
                              d={`M ${x + 1} ${accentTopY} L ${x + 11} ${accentTopY + 3.5} L ${x + 1} ${accentTopY + 7}`}
                              fill="none"
                              stroke="#eab308"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          )}

                          {activeInsts.map((inst) => {
                            const val = grid[inst.id][stepIdx];
                            const y = inst.staffY;
                            const isCurrent = currentStep === stepIdx;
                            const isSelectedNote =
                              (selectedNoteSlot?.instId === inst.id &&
                                selectedNoteSlot?.stepIdx === stepIdx) ||
                              selectedNotes.some(
                                (n) => n.instId === inst.id && n.stepIdx === stepIdx
                              );
                            const noteColor = isCurrent
                              ? '#eab308'
                              : isSelectedNote
                                ? '#38bdf8'
                                : '#f4f4f5';

                            const selectionHalo = isSelectedNote ? (
                              <circle
                                cx={x}
                                cy={y}
                                r={11.5}
                                fill="rgba(56, 189, 248, 0.22)"
                                stroke="#38bdf8"
                                strokeWidth="2"
                              />
                            ) : null;

                            if (inst.notehead === 'circle-x') {
                              return (
                                <g key={`${inst.id}-${stepIdx}`}>
                                  {selectionHalo}
                                  <line
                                    x1={x - 10}
                                    y1={y}
                                    x2={x + 10}
                                    y2={y}
                                    stroke="#a1a1aa"
                                    strokeWidth="1.5"
                                  />
                                  <circle
                                    cx={x}
                                    cy={y}
                                    r="7"
                                    fill="none"
                                    stroke={noteColor}
                                    strokeWidth="1.8"
                                  />
                                  <line
                                    x1={x - 4.5}
                                    y1={y - 4.5}
                                    x2={x + 4.5}
                                    y2={y + 4.5}
                                    stroke={noteColor}
                                    strokeWidth="2"
                                  />
                                  <line
                                    x1={x - 4.5}
                                    y1={y + 4.5}
                                    x2={x + 4.5}
                                    y2={y - 4.5}
                                    stroke={noteColor}
                                    strokeWidth="2"
                                  />
                                </g>
                              );
                            }

                            if (inst.notehead === 'x') {
                              return (
                                <g key={`${inst.id}-${stepIdx}`}>
                                  {selectionHalo}
                                  {inst.id === 'hihat' && val === 2 && (
                                    <circle
                                      cx={x + 6}
                                      cy={2}
                                      r="3.8"
                                      fill="none"
                                      stroke="#eab308"
                                      strokeWidth="1.8"
                                    />
                                  )}
                                  <line
                                    x1={x - 5.5}
                                    y1={y - 5}
                                    x2={x + 5.5}
                                    y2={y + 5}
                                    stroke={noteColor}
                                    strokeWidth="2.3"
                                    strokeLinecap="round"
                                  />
                                  <line
                                    x1={x - 5.5}
                                    y1={y + 5}
                                    x2={x + 5.5}
                                    y2={y - 5}
                                    stroke={noteColor}
                                    strokeWidth="2.3"
                                    strokeLinecap="round"
                                  />
                                </g>
                              );
                            }

                            const isGhost = inst.id === 'snare' && val === 3;
                            const isFlam = val === 4;
                            const isDrag = val === 5;
                            return (
                              <g key={`${inst.id}-${stepIdx}`}>
                                {selectionHalo}
                                {isFlam && (
                                  <g>
                                    {/* Grace notehead */}
                                    <ellipse
                                      cx={x - 10}
                                      cy={y - 2}
                                      rx={3.4}
                                      ry={2.4}
                                      transform={`rotate(-20 ${x - 10} ${y - 2})`}
                                      fill={noteColor}
                                    />
                                    {/* Grace stem + slash */}
                                    <line
                                      x1={x - 7.2}
                                      y1={y - 2}
                                      x2={x - 7.2}
                                      y2={y - 14}
                                      stroke={noteColor}
                                      strokeWidth="1.2"
                                    />
                                    <line
                                      x1={x - 10.5}
                                      y1={y - 7}
                                      x2={x - 4}
                                      y2={y - 12}
                                      stroke={noteColor}
                                      strokeWidth="1.2"
                                    />
                                    {/* Slur to main note */}
                                    <path
                                      d={`M ${x - 10} ${y + 2} Q ${x - 6} ${y + 6}, ${x - 2} ${y + 3}`}
                                      fill="none"
                                      stroke={noteColor}
                                      strokeWidth="1.1"
                                    />
                                  </g>
                                )}
                                {isDrag && (
                                  <g>
                                    {/* Double grace noteheads */}
                                    <ellipse
                                      cx={x - 15.5}
                                      cy={y - 2}
                                      rx={3}
                                      ry={2.1}
                                      transform={`rotate(-20 ${x - 15.5} ${y - 2})`}
                                      fill={noteColor}
                                    />
                                    <ellipse
                                      cx={x - 9.5}
                                      cy={y - 2}
                                      rx={3}
                                      ry={2.1}
                                      transform={`rotate(-20 ${x - 9.5} ${y - 2})`}
                                      fill={noteColor}
                                    />
                                    {/* Grace stems + double beam */}
                                    <line
                                      x1={x - 13}
                                      y1={y - 2}
                                      x2={x - 13}
                                      y2={y - 14}
                                      stroke={noteColor}
                                      strokeWidth="1.1"
                                    />
                                    <line
                                      x1={x - 7}
                                      y1={y - 2}
                                      x2={x - 7}
                                      y2={y - 14}
                                      stroke={noteColor}
                                      strokeWidth="1.1"
                                    />
                                    <line
                                      x1={x - 13}
                                      y1={y - 14}
                                      x2={x - 7}
                                      y2={y - 14}
                                      stroke={noteColor}
                                      strokeWidth="2.1"
                                    />
                                    <line
                                      x1={x - 13}
                                      y1={y - 10.5}
                                      x2={x - 7}
                                      y2={y - 10.5}
                                      stroke={noteColor}
                                      strokeWidth="1.8"
                                    />
                                    {/* Slur to main note */}
                                    <path
                                      d={`M ${x - 14} ${y + 2} Q ${x - 8} ${y + 6.5}, ${x - 2} ${y + 3}`}
                                      fill="none"
                                      stroke={noteColor}
                                      strokeWidth="1.1"
                                    />
                                  </g>
                                )}
                                <ellipse
                                  cx={x}
                                  cy={y}
                                  rx={isGhost ? 7 : 9.5}
                                  ry={isGhost ? 5.2 : 7.2}
                                  transform={`rotate(-20 ${x} ${y})`}
                                  fill={noteColor}
                                />
                                {isGhost && (
                                  <text
                                    x={x}
                                    y={y + 4}
                                    textAnchor="middle"
                                    fontSize="13"
                                    fontWeight="bold"
                                    fill="#a1a1aa"
                                  >
                                    ( &nbsp;&nbsp; )
                                  </text>
                                )}
                              </g>
                            );
                          })}

                          <text
                            x={x}
                            y={128}
                            textAnchor="middle"
                            fontSize="12"
                            fontWeight="800"
                            fontFamily="monospace"
                            fill={
                              currentStep === stepIdx
                                ? '#eab308'
                                : stepIdx % stepsPerBeat === 0
                                  ? '#f4f4f5'
                                  : '#71717a'
                            }
                          >
                            {getStepLabel(stepIdx)}
                          </text>
                        </g>
                      );
                    })}

                    {/* HOVER TARGET PREVIEW ON STAFF LINE / SPACE (X, Circle-X, Oval, Ghost, Flam, Drag, Open HH) */}
                    {showHoverHere && hoverStaffSlot && (() => {
                      const hx = getStepX(hoverStaffSlot.stepIdx);
                      const hy = hoverStaffSlot.inst.staffY;
                      const hInst = hoverStaffSlot.inst;
                      if (isEraserMode) {
                        return (
                          <g pointerEvents="none" opacity="0.9">
                            <circle cx={hx} cy={hy} r="10" fill="rgba(244, 63, 94, 0.22)" stroke="#fb7185" strokeWidth="1.8" />
                            <line x1={hx - 4.5} y1={hy - 4.5} x2={hx + 4.5} y2={hy + 4.5} stroke="#fb7185" strokeWidth="2" strokeLinecap="round" />
                            <line x1={hx - 4.5} y1={hy + 4.5} x2={hx + 4.5} y2={hy - 4.5} stroke="#fb7185" strokeWidth="2" strokeLinecap="round" />
                          </g>
                        );
                      }
                      const isDragBlue = isDraggingNote;
                      const previewColor = isDragBlue ? '#38bdf8' : '#eab308';
                      if (selectedHandMode !== 'none') {
                        const previewHand =
                          selectedHandMode === 'R'
                            ? 'R'
                            : selectedHandMode === 'L'
                              ? 'L'
                              : sticking[hoverStaffSlot.stepIdx] === 'R'
                                ? 'L'
                                : 'R';
                        return (
                          <g pointerEvents="none" opacity="0.8">
                            <line
                              x1={hx}
                              y1={2}
                              x2={hx}
                              y2={142}
                              stroke={previewHand === 'R' ? '#eab308' : '#38bdf8'}
                              strokeWidth="1"
                              strokeDasharray="2,2"
                            />
                            <text
                              x={hx}
                              y={-7}
                              textAnchor="middle"
                              fontSize="13"
                              fontWeight="900"
                              fontFamily="Inter, system-ui, sans-serif"
                              fill={previewHand === 'R' ? '#eab308' : '#38bdf8'}
                            >
                              {previewHand}
                            </text>
                          </g>
                        );
                      }
                      if (!isDragBlue && (activeTool !== 1 || selectedPieceMode === 'auto')) {
                        return null;
                      }
                      return (
                        <g pointerEvents="none" opacity={isDragBlue ? '0.95' : '0.72'}>
                          {isDragBlue && (
                            <circle
                              cx={hx}
                              cy={hy}
                              r={11.5}
                              fill="rgba(56, 189, 248, 0.25)"
                              stroke="#38bdf8"
                              strokeWidth="2"
                            />
                          )}
                          <line
                            x1={hx}
                            y1={16}
                            x2={hx}
                            y2={142}
                            stroke={previewColor}
                            strokeWidth="1"
                            strokeDasharray="2,2"
                          />
                          {activeTool === 2 && hInst.id !== 'hihat' && (
                            <path
                              d={`M ${hx + 1} -1 L ${hx + 11} 2.5 L ${hx + 1} 6`}
                              fill="none"
                              stroke={previewColor}
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          )}
                          {hInst.notehead === 'circle-x' ? (
                            <>
                              <line x1={hx - 10} y1={hy} x2={hx + 10} y2={hy} stroke={previewColor} strokeWidth="1.4" />
                              <circle cx={hx} cy={hy} r="7" fill="none" stroke={previewColor} strokeWidth="1.8" />
                              <line x1={hx - 4.5} y1={hy - 4.5} x2={hx + 4.5} y2={hy + 4.5} stroke={previewColor} strokeWidth="2" />
                              <line x1={hx - 4.5} y1={hy + 4.5} x2={hx + 4.5} y2={hy - 4.5} stroke={previewColor} strokeWidth="2" />
                            </>
                          ) : hInst.notehead === 'x' ? (
                            <>
                              <line x1={hx - 5} y1={hy - 5} x2={hx + 5} y2={hy + 5} stroke={previewColor} strokeWidth="2.2" strokeLinecap="round" />
                              <line x1={hx - 5} y1={hy + 5} x2={hx + 5} y2={hy - 5} stroke={previewColor} strokeWidth="2.2" strokeLinecap="round" />
                              {hInst.id === 'hihat' && activeTool === 2 && (
                                <circle cx={hx} cy={hy - 12} r="3.8" fill="none" stroke={previewColor} strokeWidth="1.8" />
                              )}
                            </>
                          ) : (
                            <>
                              {activeTool === 4 && (
                                <ellipse
                                  cx={hx - 10}
                                  cy={hy - 2}
                                  rx={3.2}
                                  ry={2.2}
                                  transform={`rotate(-20 ${hx - 10} ${hy - 2})`}
                                  fill={previewColor}
                                />
                              )}
                              {activeTool === 5 && (
                                <>
                                  <ellipse
                                    cx={hx - 15.5}
                                    cy={hy - 2}
                                    rx={2.8}
                                    ry={2}
                                    transform={`rotate(-20 ${hx - 15.5} ${hy - 2})`}
                                    fill={previewColor}
                                  />
                                  <ellipse
                                    cx={hx - 9.5}
                                    cy={hy - 2}
                                    rx={2.8}
                                    ry={2}
                                    transform={`rotate(-20 ${hx - 9.5} ${hy - 2})`}
                                    fill={previewColor}
                                  />
                                </>
                              )}
                              <ellipse
                                cx={hx}
                                cy={hy}
                                rx={activeTool === 3 ? 7 : 9.5}
                                ry={activeTool === 3 ? 5.2 : 7.2}
                                transform={`rotate(-20 ${hx} ${hy})`}
                                fill={isDragBlue ? 'rgba(56, 189, 248, 0.55)' : 'rgba(234, 179, 8, 0.35)'}
                                stroke={previewColor}
                                strokeWidth="1.6"
                              />
                              {activeTool === 3 && (
                                <text x={hx} y={hy + 4} textAnchor="middle" fontSize="13" fontWeight="bold" fill={previewColor}>
                                  ( &nbsp;&nbsp; )
                                </text>
                              )}
                            </>
                          )}
                        </g>
                      );
                    })()}

                    {selectionBox && selectionBox.measureIdx === measureIdx && (
                      <rect
                        x={Math.min(selectionBox.x1, selectionBox.x2)}
                        y={Math.min(selectionBox.y1, selectionBox.y2)}
                        width={Math.abs(selectionBox.x2 - selectionBox.x1)}
                        height={Math.abs(selectionBox.y2 - selectionBox.y1)}
                        rx={8}
                        fill="rgba(56, 189, 248, 0.14)"
                        stroke="#38bdf8"
                        strokeWidth="2"
                        strokeDasharray="5,4"
                        pointerEvents="none"
                      />
                    )}

                    {/* RED PLAYBACK CURSOR LINE */}
                    {showCursorHere && (
                      <line
                        x1={getStepX(currentStep)}
                        y1={6}
                        x2={getStepX(currentStep)}
                        y2={146}
                        stroke="#ef4444"
                        strokeWidth="4"
                        strokeLinecap="round"
                        opacity="0.9"
                      />
                    )}
                  </svg>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
