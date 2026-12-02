import React, { useEffect, useRef, useState } from 'react';
import {
  Renderer,
  Stave,
  StaveNote,
  Beam,
  Voice,
  Formatter,
  BarlineType,
  Fraction,
  Dot,
  StaveTie,
  Tuplet,
} from 'vexflow/core';
import 'vexflow/bravura';
import { RhythmMeasure } from '../../data/interactiveExercises';

interface RhythmPatternNotationProps {
  measures: RhythmMeasure[];
  timeSignature: [number, number];
  showTimeSignature?: boolean;
  compact?: boolean;
  /** Índices globais de eventos (flat) que devem aparecer ocultos como lacuna "[ ? ]" no Exercício 4 */
  hiddenRange?: { start: number; end: number };
  /** Índice do evento atualmente em destaque durante reprodução de áudio */
  activeEventIndex?: number;
  className?: string;
}

/**
 * Renderiza padrões rítmicos reais com VexFlow (sem Unicode/emojis).
 * Responsivo para mobile: mede o container com ResizeObserver e quebra automaticamente
 * compassos múltiplos em linhas separadas em telas estreitas.
 */
export function RhythmPatternNotation({
  measures,
  timeSignature,
  showTimeSignature = true,
  compact = false,
  hiddenRange,
  activeEventIndex = -1,
  className = '',
}: RhythmPatternNotationProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number>(340);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const updateWidth = () => {
      const w = Math.floor(el.clientWidth || window.innerWidth);
      if (w > 0) setContainerWidth(w);
    };

    updateWidth();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(updateWidth);
      ro.observe(el);
    }
    window.addEventListener('resize', updateWidth);
    window.addEventListener('orientationchange', updateWidth);
    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener('resize', updateWidth);
      window.removeEventListener('orientationchange', updateWidth);
    };
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || measures.length === 0) return;

    host.innerHTML = '';
    const [numBeats, beatValue] = timeSignature;

    const paddingX = 6;
    const innerWidth = Math.max(220, containerWidth - paddingX * 2);

    // Estima largura mínima confortável por compasso conforme densidade de notas
    const minMeasureWidths = measures.map((m) =>
      Math.max(compact ? 140 : 165, m.length * (compact ? 24 : 28) + 32),
    );

    // Quebra em linhas quando os compassos não cabem confortavelmente lado a lado
    const rows: number[][] = [];
    let currentRow: number[] = [];
    let currentRowWidth = 0;

    measures.forEach((_, idx) => {
      const isFirstRow = rows.length === 0;
      const firstExtra = currentRow.length === 0 ? (isFirstRow && showTimeSignature ? 54 : 28) : 0;
      const needed = minMeasureWidths[idx] + firstExtra;

      if (currentRow.length > 0 && currentRowWidth + minMeasureWidths[idx] > innerWidth) {
        rows.push(currentRow);
        currentRow = [idx];
        currentRowWidth = minMeasureWidths[idx] + 28;
      } else {
        currentRow.push(idx);
        currentRowWidth += needed;
      }
    });
    if (currentRow.length > 0) rows.push(currentRow);

    // Largura virtual de renderização: nunca menor que a necessidade mínima da linha mais larga
    const maxRowMinWidth = Math.max(
      ...rows.map((rIndices, rIdx) => {
        const extra = rIdx === 0 && showTimeSignature ? 54 : 28;
        return extra + rIndices.reduce((acc, idx) => acc + minMeasureWidths[idx], 0);
      }),
    );

    const renderWidth = Math.max(innerWidth, maxRowMinWidth);
    const rowHeight = compact ? 86 : 98;
    const topY = compact ? 6 : 10;
    const totalHeight = topY + rows.length * rowHeight + 8;

    const renderer = new Renderer(host, Renderer.Backends.SVG);
    renderer.resize(renderWidth + paddingX * 2, totalHeight);
    const context = renderer.getContext();

    // SVG fluido via viewBox: se renderWidth > innerWidth no mobile muito estreito, ajusta proporcionalmente sem cortar
    const svg = host.querySelector('svg');
    if (svg) {
      svg.setAttribute('viewBox', `0 0 ${renderWidth + paddingX * 2} ${totalHeight}`);
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      svg.style.width = '100%';
      svg.style.height = 'auto';
      svg.style.display = 'block';
    }

    let globalIdx = 0;
    const allNotes: {
      note: StaveNote;
      rowIdx: number;
      tieToNext: boolean;
      isRest: boolean;
      hidden: boolean;
    }[] = [];

    rows.forEach((rowMeasures, rowIdx) => {
      const y = topY + rowIdx * rowHeight;
      const isFirstRow = rowIdx === 0;
      const firstExtra = isFirstRow && showTimeSignature ? 54 : 28;
      const rowMinSum = rowMeasures.reduce((acc, idx) => acc + minMeasureWidths[idx], 0);
      const distributable = Math.max(120, renderWidth - firstExtra);

      let currentX = paddingX;

      rowMeasures.forEach((mIdx, posInRow) => {
        const measureEvents = measures[mIdx];
        const isFirstInRow = posInRow === 0;
        const isLastMeasure = mIdx === measures.length - 1;
        const w =
          (minMeasureWidths[mIdx] / rowMinSum) * distributable +
          (isFirstInRow ? firstExtra : 0);

        const stave = new Stave(currentX, y, w);
        stave.setConfigForLines([
          { visible: false },
          { visible: false },
          { visible: true },
          { visible: false },
          { visible: false },
        ]);

        if (isFirstInRow) {
          stave.addClef('percussion');
          if (isFirstRow && showTimeSignature) {
            stave.addTimeSignature(`${numBeats}/${beatValue}`);
          }
        }
        if (isLastMeasure) {
          stave.setEndBarType(BarlineType.END);
        }

        stave.setContext(context).draw();

        const vfNotes: StaveNote[] = [];
        const hiddenIndicesInMeasure: number[] = [];

        measureEvents.forEach((ev, eIdx) => {
          const myGlobal = globalIdx++;
          const isHidden =
            hiddenRange !== undefined &&
            myGlobal >= hiddenRange.start &&
            myGlobal < hiddenRange.end;

          const dotsSuffix = ev.dots ? 'd'.repeat(ev.dots) : '';
          const durStr =
            ev.isRest || isHidden
              ? `${ev.duration}${dotsSuffix}r`
              : `${ev.duration}${dotsSuffix}`;

          const note = new StaveNote({
            keys: ['b/4'],
            duration: durStr,
            stemDirection: 1,
            dots: ev.dots || 0,
          });

          if (ev.dots && !isHidden) {
            Dot.buildAndAttach([note], { all: true });
          }

          if (isHidden) {
            note.setStyle({ fillStyle: 'transparent', strokeStyle: 'transparent' });
            hiddenIndicesInMeasure.push(eIdx);
          } else if (myGlobal === activeEventIndex) {
            note.setStyle({ fillStyle: '#f97316', strokeStyle: '#f97316' });
          } else {
            note.setStyle({ fillStyle: '#0f172a', strokeStyle: '#0f172a' });
          }

          vfNotes.push(note);
          allNotes.push({
            note,
            rowIdx,
            tieToNext: Boolean(ev.tieToNext && !ev.isRest),
            isRest: Boolean(ev.isRest),
            hidden: isHidden,
          });
        });

        // Tuplets
        const vfTuplets: Tuplet[] = [];
        for (let i = 0; i < measureEvents.length; i++) {
          const tSpec = measureEvents[i].tuplet;
          if (tSpec && tSpec.start) {
            const groupNotes: StaveNote[] = [vfNotes[i]];
            let j = i + 1;
            while (
              j < measureEvents.length &&
              measureEvents[j].tuplet &&
              !measureEvents[j].tuplet!.start
            ) {
              groupNotes.push(vfNotes[j]);
              j++;
            }
            if (groupNotes.length > 1) {
              const vfTuplet = new Tuplet(groupNotes, {
                numNotes: tSpec.numNotes,
                notesOccupied: tSpec.notesOccupied,
              });
              if (tSpec.label !== undefined) {
                (vfTuplet as unknown as { numNotes: number }).numNotes = tSpec.label;
              }
              vfTuplets.push(vfTuplet);
            }
            i = j - 1;
          }
        }

        const beamGroups =
          beatValue === 8 ? [new Fraction(3, 8)] : [new Fraction(1, 4)];
        const beams = Beam.generateBeams(vfNotes, {
          groups: beamGroups,
          stemDirection: 1,
        });

        const voice = new Voice({
          numBeats,
          beatValue,
        }).setStrict(false);
        voice.addTickables(vfNotes);

        stave.setNoteStartX(stave.getNoteStartX() + 4);
        const noteStartX = stave.getNoteStartX();
        const rightPad = isLastMeasure ? 20 : 14;
        const availableWidth = Math.max(40, currentX + w - noteStartX - rightPad);

        new Formatter().joinVoices([voice]).format([voice], availableWidth);

        voice.draw(context, stave);
        beams.forEach((b) => b.setContext(context).draw());
        vfTuplets.forEach((tup) => tup.setContext(context).draw());

        // Draw "[ ? ]" box over hidden range in Exercise 4
        if (hiddenIndicesInMeasure.length > 0) {
          const firstH = vfNotes[hiddenIndicesInMeasure[0]];
          const lastH = vfNotes[hiddenIndicesInMeasure[hiddenIndicesInMeasure.length - 1]];
          const boxStartX = firstH.getAbsoluteX() - 6;
          const boxEndX = lastH.getAbsoluteX() + 18;
          const lineY = stave.getYForLine(2);
          const boxW = Math.max(34, boxEndX - boxStartX);

          context.save();
          context.setFillStyle('#fff7ed');
          context.setStrokeStyle('#f97316');
          context.setLineWidth(1.8);
          context.fillRect(boxStartX, lineY - 20, boxW, 40);
          context.beginPath();
          context.rect(boxStartX, lineY - 20, boxW, 40);
          context.stroke();
          context.setFillStyle('#ea580c');
          context.setFont('sans-serif', 16, 'bold');
          context.fillText('?', boxStartX + boxW / 2 - 5, lineY + 6);
          context.restore();
        }

        currentX += w;
      });
    });

    // Draw ties (only within same row for clean rendering)
    for (let i = 0; i < allNotes.length - 1; i++) {
      if (
        allNotes[i].tieToNext &&
        !allNotes[i + 1].isRest &&
        !allNotes[i].hidden &&
        !allNotes[i + 1].hidden &&
        allNotes[i].rowIdx === allNotes[i + 1].rowIdx
      ) {
        const tie = new StaveTie({
          firstNote: allNotes[i].note,
          lastNote: allNotes[i + 1].note,
          firstIndexes: [0],
          lastIndexes: [0],
        });
        tie.setContext(context).draw();
      }
    }
  }, [measures, timeSignature, showTimeSignature, compact, hiddenRange, activeEventIndex, containerWidth]);

  return (
    <div
      ref={wrapperRef}
      className={`w-full bg-white rounded-xl border border-slate-200 px-1.5 py-1 shadow-inner overflow-hidden select-none ${className}`}
    >
      <div ref={hostRef} className="w-full" />
    </div>
  );
}
