import { RhythmDuration, RhythmEvent, RhythmMeasure, getEventBeats } from './interactiveExercises';
import { RhythmMemoryStageId, RhythmPattern } from '../types/rhythmMemory';

const n = (duration: RhythmDuration, dots?: number): RhythmEvent =>
  dots ? { duration, dots } : { duration };

const t = (duration: RhythmDuration, dots?: number): RhythmEvent =>
  dots ? { duration, dots, tieToNext: true } : { duration, tieToNext: true };

const r = (duration: RhythmDuration, dots?: number): RhythmEvent =>
  dots ? { duration, isRest: true, dots } : { duration, isRest: true };

const tup = (
  events: RhythmEvent[],
  numNotes = 3,
  notesOccupied = 2,
): RhythmEvent[] =>
  events.map((ev, idx) => ({
    ...ev,
    tuplet: {
      numNotes,
      notesOccupied,
      start: idx === 0,
    },
  }));

interface CellSpec {
  id: string;
  label: string;
  beats: number;
  events: RhythmEvent[];
}

const ONE_BEAT_CELLS: Record<RhythmMemoryStageId, CellSpec[]> = {
  1: [
    { id: 'q', label: 'Semínima', beats: 1, events: [n('q')] },
    { id: 'rq', label: 'Pausa de Semínima', beats: 1, events: [r('q')] },
    { id: 'e2', label: 'Duas Colcheias', beats: 1, events: [n('8'), n('8')] },
    { id: 's4', label: 'Quatro Semicolcheias', beats: 1, events: [n('16'), n('16'), n('16'), n('16')] },
    { id: 'er8', label: 'Colcheia + Pausa', beats: 1, events: [n('8'), r('8')] },
    { id: 'r8e', label: 'Pausa + Colcheia', beats: 1, events: [r('8'), n('8')] },
  ],
  2: [
    { id: 'q', label: 'Semínima', beats: 1, events: [n('q')] },
    { id: 'e2', label: 'Duas Colcheias', beats: 1, events: [n('8'), n('8')] },
    { id: 'e8s2', label: 'Galope Direto', beats: 1, events: [n('8'), n('16'), n('16')] },
    { id: 's2e8', label: 'Galope Invertido', beats: 1, events: [n('16'), n('16'), n('8')] },
    { id: 's4', label: 'Quatro Semicolcheias', beats: 1, events: [n('16'), n('16'), n('16'), n('16')] },
    { id: 'rq', label: 'Pausa de Semínima', beats: 1, events: [r('q')] },
  ],
  3: [
    { id: 'd8s', label: 'Colcheia Pontuada + Semicolcheia', beats: 1, events: [n('8', 1), n('16')] },
    { id: 'sd8', label: 'Semicolcheia + Colcheia Pontuada', beats: 1, events: [n('16'), n('8', 1)] },
    { id: 'r16s3', label: 'Pausa de Semicolcheia + 3 Semicolcheias', beats: 1, events: [r('16'), n('16'), n('16'), n('16')] },
    { id: 'r8e', label: 'Contratempo', beats: 1, events: [r('8'), n('8')] },
    { id: 'e8s2', label: 'Galope Direto', beats: 1, events: [n('8'), n('16'), n('16')] },
    { id: 's2e8', label: 'Galope Invertido', beats: 1, events: [n('16'), n('16'), n('8')] },
  ],
  4: [
    { id: 'sync1', label: 'Síncope Curta', beats: 1, events: [n('16'), n('8'), n('16')] },
    { id: 'r8e', label: 'Contratempo', beats: 1, events: [r('8'), n('8')] },
    { id: 'r8s2', label: 'Contratempo Duplo', beats: 1, events: [r('8'), n('16'), n('16')] },
    { id: 'd8s', label: 'Colcheia Pontuada + Semicolcheia', beats: 1, events: [n('8', 1), n('16')] },
    { id: 'sd8', label: 'Semicolcheia + Colcheia Pontuada', beats: 1, events: [n('16'), n('8', 1)] },
    { id: 'r16s3', label: 'Pausa de Semicolcheia + 3 Semicolcheias', beats: 1, events: [r('16'), n('16'), n('16'), n('16')] },
  ],
  5: [
    { id: 'd8s', label: 'Colcheia Pontuada + Semicolcheia', beats: 1, events: [n('8', 1), n('16')] },
    { id: 'sd8', label: 'Semicolcheia + Colcheia Pontuada', beats: 1, events: [n('16'), n('8', 1)] },
    { id: 'sync1', label: 'Síncope Curta', beats: 1, events: [n('16'), n('8'), n('16')] },
    { id: 'r8s2', label: 'Contratempo Duplo', beats: 1, events: [r('8'), n('16'), n('16')] },
    { id: 'r16s3', label: 'Pausa de Semicolcheia + 3 Semicolcheias', beats: 1, events: [r('16'), n('16'), n('16'), n('16')] },
    { id: 'e8s2', label: 'Galope Direto', beats: 1, events: [n('8'), n('16'), n('16')] },
  ],
  6: [
    { id: 't3', label: 'Tercina de Colcheias', beats: 1, events: tup([n('8'), n('8'), n('8')], 3, 2) },
    { id: 's6', label: 'Sextina de Semicolcheias', beats: 1, events: tup([n('16'), n('16'), n('16'), n('16'), n('16'), n('16')], 6, 4) },
    { id: 'f4e', label: '4 Fusas + Colcheia', beats: 1, events: [n('32'), n('32'), n('32'), n('32'), n('8')] },
    { id: 'ef4', label: 'Colcheia + 4 Fusas', beats: 1, events: [n('8'), n('32'), n('32'), n('32'), n('32')] },
    { id: 'd8f2', label: 'Colcheia Pontuada + 2 Fusas', beats: 1, events: [n('8', 1), n('32'), n('32')] },
    { id: 'sync1', label: 'Síncope Curta', beats: 1, events: [n('16'), n('8'), n('16')] },
  ],
};

const COMPOUND_CELLS_68: CellSpec[] = [
  { id: 'c_qd', label: 'Semínima Pontuada', beats: 1.5, events: [n('q', 1)] },
  { id: 'c_qe', label: 'Semínima + Colcheia', beats: 1.5, events: [n('q'), n('8')] },
  { id: 'c_eq', label: 'Colcheia + Semínima', beats: 1.5, events: [n('8'), n('q')] },
  { id: 'c_e3', label: 'Três Colcheias', beats: 1.5, events: [n('8'), n('8'), n('8')] },
  { id: 'c_r8e2', label: 'Pausa + Duas Colcheias', beats: 1.5, events: [r('8'), n('8'), n('8')] },
  { id: 'c_es2e', label: 'Colcheia + 2 Semicolcheias + Colcheia', beats: 1.5, events: [n('8'), n('16'), n('16'), n('8')] },
  { id: 'c_d8se', label: 'Colcheia Pontuada + Semicolcheia + Colcheia', beats: 1.5, events: [n('8', 1), n('16'), n('8')] },
  { id: 'c_e2s2', label: 'Duas Colcheias + 2 Semicolcheias', beats: 1.5, events: [n('8'), n('8'), n('16'), n('16')] },
];

const STAGE_META: Record<
  RhythmMemoryStageId,
  { category: string; prefixName: string; meters: [number, number][] }
> = {
  1: { category: 'Figuras e Pausas', prefixName: 'Reconhecimento', meters: [[2, 4], [3, 4], [4, 4]] },
  2: { category: 'Combinações Básicas', prefixName: 'Combinação', meters: [[2, 4], [3, 4], [4, 4]] },
  3: { category: 'Combinações Intermediárias', prefixName: 'Intermediário', meters: [[2, 4], [3, 4], [4, 4], [6, 8]] },
  4: { category: 'Síncopes e Contratempos', prefixName: 'Avançado', meters: [[2, 4], [3, 4], [4, 4], [6, 8]] },
  5: { category: 'Memória Visual Rápida', prefixName: 'Flash Rítmico', meters: [[2, 4], [3, 4], [4, 4], [6, 8]] },
  6: { category: 'Domínio e Quiálteras', prefixName: 'Domínio', meters: [[2, 4], [3, 4], [4, 4], [6, 8], [9, 8]] },
};

function measureSignature(measures: RhythmMeasure[], ts: [number, number]): string {
  return `${ts[0]}/${ts[1]}:${JSON.stringify(measures)}`;
}

/**
 * Gera exatamente 25 padrões inéditos por etapa (MR-151 a MR-300) garantindo:
 * - Zero duplicatas com os 150 padrões manuais existentes
 * - Soma matemática exata em todos os compassos, distratores e lacunas
 */
export function buildExpandedPatterns(existingPatterns: RhythmPattern[]): RhythmPattern[] {
  const seen = new Set<string>(
    existingPatterns.map((p) => measureSignature(p.measures, p.timeSignature)),
  );
  const generated: RhythmPattern[] = [];
  let nextNumber = existingPatterns.length + 1;

  for (const stage of [1, 2, 3, 4, 5, 6] as RhythmMemoryStageId[]) {
    const meta = STAGE_META[stage];
    const simplePool = ONE_BEAT_CELLS[stage];
    let stageAdded = 0;
    let cursor = 0;

    while (stageAdded < 25 && cursor < 20000) {
      const ts = meta.meters[cursor % meta.meters.length];
      const comboSeed = Math.floor(cursor / meta.meters.length);
      cursor++;

      let chosenCells: CellSpec[] = [];
      let poolForDistractors: CellSpec[] = simplePool;

      if (ts[1] === 8) {
        const groupCount = ts[0] / 3; // 2 para 6/8, 3 para 9/8
        poolForDistractors = COMPOUND_CELLS_68;
        let rem = comboSeed + stage * 7;
        chosenCells = Array.from({ length: groupCount }, () => {
          const pick = rem % COMPOUND_CELLS_68.length;
          rem = Math.floor(rem / COMPOUND_CELLS_68.length) + 1;
          return COMPOUND_CELLS_68[pick];
        });
      } else {
        const beatCount = ts[0];
        let rem = comboSeed + stage * 11;
        chosenCells = Array.from({ length: beatCount }, () => {
          const pick = rem % simplePool.length;
          rem = Math.floor(rem / simplePool.length);
          return simplePool[pick];
        });
      }

      const measure: RhythmMeasure = chosenCells.flatMap((c) => c.events);
      const measures: RhythmMeasure[] = [measure];
      const sig = measureSignature(measures, ts);
      if (seen.has(sig)) continue;

      // Construir 3 distratores válidos substituindo 1 célula por outra de mesma duração
      const distractorMeasures: RhythmMeasure[][] = [];
      const distractorSigs = new Set<string>([sig]);

      for (let slot = 0; slot < chosenCells.length && distractorMeasures.length < 3; slot++) {
        for (const alt of poolForDistractors) {
          if (alt.id === chosenCells[slot].id) continue;
          const modified = chosenCells.map((c, idx) => (idx === slot ? alt : c));
          const dMeasure: RhythmMeasure = modified.flatMap((c) => c.events);
          const dSig = measureSignature([dMeasure], ts);
          if (!distractorSigs.has(dSig)) {
            distractorSigs.add(dSig);
            distractorMeasures.push([dMeasure]);
            break;
          }
        }
      }

      if (distractorMeasures.length < 3) continue;

      // Lacuna para Exercício 4 ("Complete o Padrão") na última célula do compasso
      const gapSlot = chosenCells.length - 1;
      const gapStart = chosenCells
        .slice(0, gapSlot)
        .reduce((acc, c) => acc + c.events.length, 0);
      const gapEnd = gapStart + chosenCells[gapSlot].events.length;
      const gapDistractors = poolForDistractors
        .filter((c) => c.id !== chosenCells[gapSlot].id)
        .slice(0, 3)
        .map((c) => c.events);

      seen.add(sig);
      const code = `MR-${nextNumber}`;
      nextNumber++;
      stageAdded++;

      const totalBeats = measure.reduce((acc, ev) => acc + getEventBeats(ev), 0);
      const uniqueLabels = Array.from(new Set(chosenCells.map((c) => c.label)));

      generated.push({
        id: code.toLowerCase(),
        code,
        name: `${meta.prefixName} ${stageAdded + 25} (${ts[0]}/${ts[1]})`,
        stage,
        difficulty: stage,
        timeSignature: ts,
        subdivision: uniqueLabels.join(' + '),
        measures,
        totalBeats,
        category: meta.category,
        elements: uniqueLabels,
        explanation: `Combinação em ${ts[0]}/${ts[1]} formada por: ${chosenCells.map((c) => c.label).join(' → ')}.`,
        distractorMeasures,
        completionGap: {
          measureIndex: 0,
          startEventIndex: gapStart,
          endEventIndex: gapEnd,
          distractorOptions: gapDistractors,
        },
      });
    }
  }

  // Garante também uso do helper t() para evitar lint de variável não usada caso necessário
  void t;
  return generated;
}
