import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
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
import { Volume2, VolumeX, Music2, Minus, Plus, Drum, Crosshair } from 'lucide-react';
import {
  InteractiveExercise,
  getEventBeats,
} from '../data/interactiveExercises';
import { getSharedAudioContext, unlockAudioContext } from '../utils/audioUnlock';

interface TimelineEvent {
  index: number;
  measureIndex: number;
  eventIndexInMeasure: number;
  startBeat: number;
  durationBeats: number;
  soundingDurationBeats: number;
  isRest: boolean;
  tieToNext: boolean;
  isTiedFromPrev: boolean;
}

interface NoteLayoutBox {
  index: number;
  measureIndex: number;
  x: number;
  y: number;
  height: number;
  rowIndex: number;
  measureEndX: number;
  svgElement?: Element | null;
}

type InstrumentTimbre = 'piano' | 'snare';

interface InteractiveSheetPlayerProps {
  exercise: InteractiveExercise;
  isPlaying: boolean;
  bpm: number;
  isLooping: boolean;
  resetSignal: number;
  seekPercent: { value: number; id: number } | null;
  onProgress: (percent: number) => void;
  onEnded: () => void;
}

export function InteractiveSheetPlayer({
  exercise,
  isPlaying,
  bpm,
  isLooping,
  resetSignal,
  seekPercent,
  onProgress,
  onEnded,
}: InteractiveSheetPlayerProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const svgHostRef = useRef<HTMLDivElement>(null);
  const lastScrolledRowRef = useRef<number>(-1);
  const [containerWidth, setContainerWidth] = useState<number>(800);
  const [metronomeVolume, setMetronomeVolume] = useState<number>(80);
  const [timbre, setTimbre] = useState<InstrumentTimbre>('piano');
  const [isSelectingMeasure, setIsSelectingMeasure] = useState<boolean>(false);
  const [countInBeat, setCountInBeat] = useState<number | null>(null);
  const [activeEventIndex, setActiveEventIndex] = useState<number>(-1);
  const [cursorStyle, setCursorStyle] = useState<{
    x: number;
    y: number;
    height: number;
    visible: boolean;
  }>({ x: 0, y: 0, height: 64, visible: false });

  // Build flat timeline of all rhythmic events in beats (quarter note = 1.0)
  const { timeline, totalBeats, beatsPerMeasure, clickStepBeats, countInQuarterBeats } = useMemo(() => {
    const [num, den] = exercise.timeSignature;
    const bpmMeasure = (num * 4) / den;
    const clickStep = den === 8 ? 0.5 : 1;
    const countInQB = exercise.countInBeats * clickStep;
    const events: TimelineEvent[] = [];
    let currentBeat = 0;
    let idx = 0;

    exercise.measures.forEach((measure, mIdx) => {
      measure.forEach((ev, eIdx) => {
        const dur = getEventBeats(ev);
        const prev = events[events.length - 1];
        const isTiedFromPrev = Boolean(prev && prev.tieToNext && !ev.isRest);
        events.push({
          index: idx++,
          measureIndex: mIdx,
          eventIndexInMeasure: eIdx,
          startBeat: currentBeat,
          durationBeats: dur,
          soundingDurationBeats: dur,
          isRest: Boolean(ev.isRest),
          tieToNext: Boolean(ev.tieToNext && !ev.isRest),
          isTiedFromPrev,
        });
        currentBeat += dur;
      });
    });

    // Compute total sounding duration across chained ties
    for (let i = 0; i < events.length; i++) {
      if (!events[i].isRest && !events[i].isTiedFromPrev && events[i].tieToNext) {
        let total = events[i].durationBeats;
        let j = i;
        while (events[j].tieToNext && j + 1 < events.length && !events[j + 1].isRest) {
          j++;
          total += events[j].durationBeats;
        }
        events[i].soundingDurationBeats = total;
      }
    }

    return {
      timeline: events,
      totalBeats: currentBeat,
      beatsPerMeasure: bpmMeasure,
      clickStepBeats: clickStep,
      countInQuarterBeats: countInQB,
    };
  }, [exercise]);

  // Refs for audio & animation loop so BPM / toggles update live without restarting
  const bpmRef = useRef(bpm);
  bpmRef.current = bpm;
  const isLoopingRef = useRef(isLooping);
  isLoopingRef.current = isLooping;
  const metronomeVolumeRef = useRef(metronomeVolume);
  metronomeVolumeRef.current = metronomeVolume;
  const timbreRef = useRef<InstrumentTimbre>(timbre);
  timbreRef.current = timbre;
  const snareNoiseBufferRef = useRef<AudioBuffer | null>(null);
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;
  const onEndedRef = useRef(onEnded);
  onEndedRef.current = onEnded;

  const layoutBoxesRef = useRef<NoteLayoutBox[]>([]);
  const measureBoundsRef = useRef<
    { measureIndex: number; x: number; y: number; width: number; height: number; startBeat: number }[]
  >([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const compressorRef = useRef<DynamicsCompressorNode | null>(null);

  // Playback cursor state in beats (negative during count-in, 0..totalBeats during exercise)
  const playheadBeatRef = useRef<number>(-exercise.countInBeats);
  const isPlayingRef = useRef<boolean>(false);
  const lastFrameTimeRef = useRef<number>(0);
  const rafIdRef = useRef<number | null>(null);
  const lastTriggeredEventRef = useRef<number>(-1);
  const lastTriggeredBeatIntRef = useRef<number>(-9999);
  const hasCompletedCountInRef = useRef<boolean>(false);

  // Observe container width for responsive engraving (with fallback for older mobile WebViews)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateWidth = () => {
      const w = el.clientWidth || window.innerWidth;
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

  // Ensure shared Web Audio Context is ready & unlocked
  const getAudioContext = useCallback(() => {
    const ctx = getSharedAudioContext();
    audioCtxRef.current = ctx;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }, []);

  const getAudioOutput = useCallback((): { ctx: AudioContext; destination: AudioNode } => {
    const ctx = getAudioContext();
    try {
      if (!compressorRef.current || compressorRef.current.context !== ctx) {
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.setValueAtTime(-6, ctx.currentTime);
        comp.knee.setValueAtTime(12, ctx.currentTime);
        comp.ratio.setValueAtTime(4, ctx.currentTime);
        comp.attack.setValueAtTime(0.005, ctx.currentTime);
        comp.release.setValueAtTime(0.15, ctx.currentTime);
        comp.connect(ctx.destination);
        compressorRef.current = comp;
      }
      return { ctx, destination: compressorRef.current };
    } catch {
      return { ctx, destination: ctx.destination };
    }
  }, [getAudioContext]);

  // Metronome click sound with adjustable volume (0..1) and safe lookahead offset
  const playMetronomeClick = useCallback(
    (isDownbeat: boolean, isCountIn = false, overrideVolume?: number, delayOffsetSec = 0) => {
      const vol =
        overrideVolume !== undefined
          ? overrideVolume
          : metronomeVolumeRef.current / 100;
      if (vol <= 0 && !isCountIn) return;
      const effectiveVol = vol <= 0 && isCountIn ? 0.45 : vol;

      const { ctx, destination } = getAudioOutput();
      const when = ctx.currentTime + 0.012 + Math.max(0, delayOffsetSec);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(
        isCountIn ? (isDownbeat ? 1100 : 880) : isDownbeat ? 1050 : 780,
        when,
      );

      const peak = Math.min(0.4, (isDownbeat ? 0.34 : 0.24) * effectiveVol);
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.linearRampToValueAtTime(Math.max(0.002, peak), when + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.045);

      osc.connect(gain);
      gain.connect(destination);
      osc.start(when);
      osc.stop(when + 0.052);
    },
    [getAudioOutput],
  );

  // Acoustic Snare Drum (Caixa de Bateria) synthesis with band-limited noise (no harsh hiss)
  const playSnareDrum = useCallback((delayOffsetSec = 0) => {
    const { ctx, destination } = getAudioOutput();
    const when = ctx.currentTime + 0.012 + Math.max(0, delayOffsetSec);

    if (
      !snareNoiseBufferRef.current ||
      snareNoiseBufferRef.current.sampleRate !== ctx.sampleRate
    ) {
      const bufferSize = Math.floor(ctx.sampleRate * 0.16);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      snareNoiseBufferRef.current = buffer;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = snareNoiseBufferRef.current;

    const hpFilter = ctx.createBiquadFilter();
    hpFilter.type = 'highpass';
    hpFilter.frequency.setValueAtTime(1100, when);

    const lpFilter = ctx.createBiquadFilter();
    lpFilter.type = 'lowpass';
    lpFilter.frequency.setValueAtTime(5200, when);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.0001, when);
    noiseGain.gain.linearRampToValueAtTime(0.24, when + 0.004);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.11);

    noise.connect(hpFilter);
    hpFilter.connect(lpFilter);
    lpFilter.connect(noiseGain);
    noiseGain.connect(destination);
    noise.start(when);
    noise.stop(when + 0.125);

    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(210, when);
    bodyOsc.frequency.exponentialRampToValueAtTime(135, when + 0.055);

    bodyGain.gain.setValueAtTime(0.0001, when);
    bodyGain.gain.linearRampToValueAtTime(0.26, when + 0.003);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.085);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(destination);
    bodyOsc.start(when);
    bodyOsc.stop(when + 0.095);
  }, [getAudioOutput]);

  // Clean, noise-free Piano A4 (440 Hz) or Snare Drum synthesis
  const playRhythmTone = useCallback(
    (durationSeconds: number, overrideTimbre?: InstrumentTimbre, delayOffsetSec = 0) => {
      const activeTimbre = overrideTimbre ?? timbreRef.current;
      if (activeTimbre === 'snare') {
        playSnareDrum(delayOffsetSec);
        return;
      }

      const { ctx, destination } = getAudioOutput();
      const when = ctx.currentTime + 0.012 + Math.max(0, delayOffsetSec);
      const noteDur = Math.max(0.08, durationSeconds * 0.88);
      const releaseTime = 0.045;
      const stopTime = when + noteDur + releaseTime + 0.015;

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.0001, when);
      masterGain.gain.linearRampToValueAtTime(0.28, when + 0.006);
      masterGain.gain.exponentialRampToValueAtTime(0.14, when + noteDur);
      masterGain.gain.exponentialRampToValueAtTime(0.0001, when + noteDur + releaseTime);
      masterGain.connect(destination);

      // Clean harmonic partials (no per-note filter artifacts or amplitude spikes)
      const partials: { freq: number; amp: number; type: OscillatorType }[] = [
        { freq: 440.0, amp: 0.62, type: 'triangle' },
        { freq: 880.0, amp: 0.24, type: 'sine' },
        { freq: 1320.0, amp: 0.08, type: 'sine' },
      ];

      partials.forEach(({ freq, amp, type }) => {
        const osc = ctx.createOscillator();
        const pGain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, when);
        pGain.gain.setValueAtTime(amp, when);
        osc.connect(pGain);
        pGain.connect(masterGain);
        osc.start(when);
        osc.stop(stopTime);
      });
    },
    [getAudioOutput, playSnareDrum],
  );

  // Render VexFlow SVG sheet music
  useEffect(() => {
    const host = svgHostRef.current;
    if (!host) return;
    host.innerHTML = '';

    const paddingX = containerWidth < 500 ? 12 : 28;
    const usableWidth = Math.max(300, containerWidth - paddingX * 2);

    // Compute comfortable minimum width per measure based on note density
    // so dense measures (e.g., 16th notes) never look cramped or touch barlines
    const pxPerEvent = containerWidth < 500 ? 20 : 22;
    const minWidths = exercise.measures.map((events) =>
      Math.max(88, events.length * pxPerEvent + 46),
    );

    // Pack measures into rows based on actual required width
    const rows: number[][] = [];
    let currentRow: number[] = [];
    let currentRowMinWidth = 0;

    for (let mIdx = 0; mIdx < exercise.measures.length; mIdx++) {
      const isFirstRow = rows.length === 0;
      const firstExtra = isFirstRow ? 74 : 44;
      const mMin = minWidths[mIdx];
      const nextWidth =
        currentRow.length === 0
          ? firstExtra + mMin
          : currentRowMinWidth + mMin;

      if (currentRow.length > 0 && nextWidth > usableWidth) {
        rows.push(currentRow);
        currentRow = [mIdx];
        currentRowMinWidth = 44 + mMin;
      } else {
        currentRow.push(mIdx);
        currentRowMinWidth = nextWidth;
      }
    }
    if (currentRow.length > 0) {
      rows.push(currentRow);
    }

    // Avoid a lone orphan measure on the final row when possible
    if (rows.length >= 2) {
      const lastRow = rows[rows.length - 1];
      const prevRow = rows[rows.length - 2];
      if (lastRow.length === 1 && prevRow.length >= 3) {
        const moved = prevRow[prevRow.length - 1];
        const newLastMin =
          44 + minWidths[moved] + minWidths[lastRow[0]];
        if (newLastMin <= usableWidth) {
          prevRow.pop();
          lastRow.unshift(moved);
        }
      }
    }

    const rowHeight = containerWidth < 500 ? 114 : 124;
    const topMargin = 28;
    const totalHeight = topMargin + rows.length * rowHeight + 24;

    const renderer = new Renderer(host, Renderer.Backends.SVG);
    renderer.resize(usableWidth + paddingX * 2, totalHeight);
    const context = renderer.getContext();

    const boxes: NoteLayoutBox[] = [];
    const measureBounds: {
      measureIndex: number;
      x: number;
      y: number;
      width: number;
      height: number;
      startBeat: number;
    }[] = [];

    const [numBeats, beatValue] = exercise.timeSignature;
    let globalEventIndex = 0;
    const renderedNotesForTies: {
      vfNote: StaveNote;
      rowIdx: number;
      tieToNext: boolean;
      isRest: boolean;
    }[] = [];

    rows.forEach((rowMeasures, rowIdx) => {
      const y = topMargin + rowIdx * rowHeight;
      const isFirstRow = rowIdx === 0;
      const firstMeasureExtra = isFirstRow ? 74 : 44;

      // Distribute row width proportionally to each measure's note density
      const rowMinSum = rowMeasures.reduce((acc, idx) => acc + minWidths[idx], 0);
      const distributableWidth = Math.max(100, usableWidth - firstMeasureExtra);

      let currentX = paddingX;

      rowMeasures.forEach((measureIdx, idxInRow) => {
        const isFirstInRow = idxInRow === 0;
        const isLastMeasure = measureIdx === exercise.measures.length - 1;
        const proportionalWidth =
          (minWidths[measureIdx] / rowMinSum) * distributableWidth;
        const measureWidth =
          proportionalWidth + (isFirstInRow ? firstMeasureExtra : 0);

        const stave = new Stave(currentX, y, measureWidth);
        // Show only the middle line (line index 2) for single-line rhythm notation
        stave.setConfigForLines([
          { visible: false },
          { visible: false },
          { visible: true },
          { visible: false },
          { visible: false },
        ]);

        if (isFirstInRow) {
          stave.addClef('percussion');
          if (isFirstRow) {
            stave.addTimeSignature(`${numBeats}/${beatValue}`);
          }
        }

        if (isLastMeasure) {
          stave.setEndBarType(BarlineType.END);
        }

        stave.setContext(context).draw();

        const measureEvents = exercise.measures[measureIdx];
        const vfNotes = measureEvents.map((ev) => {
          const dotsSuffix = ev.dots ? 'd'.repeat(ev.dots) : '';
          const durStr = ev.isRest
            ? `${ev.duration}${dotsSuffix}r`
            : `${ev.duration}${dotsSuffix}`;
          const note = new StaveNote({
            keys: ['b/4'],
            duration: durStr,
            stemDirection: 1,
            dots: ev.dots || 0,
          });
          if (ev.dots) {
            Dot.buildAndAttach([note], { all: true });
          }
          return note;
        });

        // Build tuplets before adding to Voice so VexFlow scales their tick durations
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
                (vfTuplet as unknown as { numNotes: number }).numNotes =
                  tSpec.label;
              }
              vfTuplets.push(vfTuplet);
            }
            i = j - 1;
          }
        }

        // Generate beams grouped by dotted quarter (3/8) for compound /8 meters, or quarter (1/4) for simple meters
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

        // Add clean inner padding so notes never touch or cross barlines
        stave.setNoteStartX(stave.getNoteStartX() + 6);
        const noteStartX = stave.getNoteStartX();
        const rightPad = isLastMeasure ? 34 : 26;
        const availableNoteWidth = Math.max(
          36,
          currentX + measureWidth - noteStartX - rightPad,
        );

        new Formatter()
          .joinVoices([voice])
          .format([voice], availableNoteWidth);

        voice.draw(context, stave);
        beams.forEach((b) => b.setContext(context).draw());
        vfTuplets.forEach((tup) => tup.setContext(context).draw());

        const lineY = stave.getYForLine(2);

        // Draw subtle measure number above each measure
        context.save();
        context.setFont('sans-serif', 11, '600');
        context.setFillStyle('#64748b');
        const labelX = isFirstInRow ? noteStartX - 4 : currentX + 5;
        context.fillText(String(measureIdx + 1), labelX, lineY - 40);
        context.restore();

        measureBounds.push({
          measureIndex: measureIdx,
          x: currentX,
          y: lineY - 36,
          width: measureWidth,
          height: 72,
          startBeat: measureIdx * beatsPerMeasure,
        });

        vfNotes.forEach((vfNote, noteIdx) => {
          const ev = measureEvents[noteIdx];
          renderedNotesForTies.push({
            vfNote,
            rowIdx,
            tieToNext: Boolean(ev?.tieToNext && !ev?.isRest),
            isRest: Boolean(ev?.isRest),
          });
          const x = vfNote.getAbsoluteX() + 4;
          const svgEl = vfNote.getSVGElement?.() ?? null;
          boxes.push({
            index: globalEventIndex++,
            measureIndex: measureIdx,
            x,
            y: lineY - 34,
            height: 68,
            rowIndex: rowIdx,
            measureEndX: currentX + measureWidth - 6,
            svgElement: svgEl,
          });
        });

        currentX += measureWidth;
      });
    });

    // Draw ties (within measures, across barlines, and across row breaks)
    for (let i = 0; i < renderedNotesForTies.length - 1; i++) {
      const curr = renderedNotesForTies[i];
      const next = renderedNotesForTies[i + 1];
      if (!curr.tieToNext || curr.isRest || next.isRest) continue;

      if (curr.rowIdx === next.rowIdx) {
        const tie = new StaveTie({
          firstNote: curr.vfNote,
          lastNote: next.vfNote,
          firstIndexes: [0],
          lastIndexes: [0],
        });
        tie.setDirection(1);
        tie.setContext(context).draw();
      } else {
        const tieOut = new StaveTie({
          firstNote: curr.vfNote,
          lastNote: null,
          firstIndexes: [0],
        });
        tieOut.setDirection(1);
        tieOut.setContext(context).draw();

        const tieIn = new StaveTie({
          firstNote: null,
          lastNote: next.vfNote,
          lastIndexes: [0],
        });
        tieIn.setDirection(1);
        tieIn.setContext(context).draw();
      }
    }

    layoutBoxesRef.current = boxes;
    measureBoundsRef.current = measureBounds;

    // Position cursor at start if not playing
    if (boxes.length > 0 && playheadBeatRef.current <= 0) {
      setCursorStyle({
        x: Math.max(boxes[0].x - 10, paddingX + 20),
        y: boxes[0].y,
        height: boxes[0].height,
        visible: true,
      });
    }
  }, [exercise, containerWidth, beatsPerMeasure]);

  // Highlight active note in SVG
  useEffect(() => {
    const boxes = layoutBoxesRef.current;
    boxes.forEach((box) => {
      if (!box.svgElement) return;
      const isActive = box.index === activeEventIndex;
      if (isActive) {
        box.svgElement.setAttribute('fill', '#2563eb');
        box.svgElement.setAttribute('stroke', '#2563eb');
        box.svgElement.querySelectorAll('path, rect, line').forEach((child) => {
          child.setAttribute('fill', '#2563eb');
          child.setAttribute('stroke', '#2563eb');
        });
      } else {
        box.svgElement.setAttribute('fill', '#0f172a');
        box.svgElement.setAttribute('stroke', '#0f172a');
        box.svgElement.querySelectorAll('path, rect, line').forEach((child) => {
          child.setAttribute('fill', '#0f172a');
          child.setAttribute('stroke', '#0f172a');
        });
      }
    });
  }, [activeEventIndex]);

  // Update visual cursor for a given beat position
  const updateCursorForBeat = useCallback(
    (beat: number) => {
      const boxes = layoutBoxesRef.current;
      if (boxes.length === 0) return;

      if (beat < 0) {
        const first = boxes[0];
        setActiveEventIndex(-1);
        setCursorStyle({
          x: Math.max(first.x - 10, 12),
          y: first.y,
          height: first.height,
          visible: true,
        });
        if (lastScrolledRowRef.current !== 0 && scrollContainerRef.current) {
          lastScrolledRowRef.current = 0;
          scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
        }
        return;
      }

      // Find current event
      let currentIdx = timeline.length - 1;
      for (let i = 0; i < timeline.length; i++) {
        const ev = timeline[i];
        if (beat >= ev.startBeat && beat < ev.startBeat + ev.durationBeats) {
          currentIdx = i;
          break;
        }
      }

      const ev = timeline[currentIdx];
      const box = boxes[currentIdx];
      if (!ev || !box) return;

      // Auto-scroll smoothly when advancing to a new row of measures
      if (
        box.rowIndex !== lastScrolledRowRef.current &&
        scrollContainerRef.current &&
        containerRef.current
      ) {
        lastScrolledRowRef.current = box.rowIndex;
        const scroller = scrollContainerRef.current;
        if (box.rowIndex === 0) {
          scroller.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          const rowTopInScroller = containerRef.current.offsetTop + box.y;
          const targetTop = Math.max(
            0,
            rowTopInScroller - scroller.clientHeight * 0.28,
          );
          scroller.scrollTo({ top: targetTop, behavior: 'smooth' });
        }
      }

      const nextBox = boxes[currentIdx + 1];
      const endX =
        nextBox && nextBox.rowIndex === box.rowIndex
          ? nextBox.x
          : box.measureEndX;

      const frac = Math.max(
        0,
        Math.min(1, (beat - ev.startBeat) / ev.durationBeats),
      );
      const x = box.x + (endX - box.x) * frac;

      setActiveEventIndex(currentIdx);
      setCursorStyle({
        x,
        y: box.y,
        height: box.height,
        visible: true,
      });
    },
    [timeline],
  );

  // Reset playback when resetSignal changes or exercise changes
  useEffect(() => {
    playheadBeatRef.current = -countInQuarterBeats;
    lastTriggeredEventRef.current = -1;
    lastTriggeredBeatIntRef.current = -9999;
    hasCompletedCountInRef.current = false;
    setCountInBeat(null);
    setActiveEventIndex(-1);
    onProgressRef.current(0);
    updateCursorForBeat(-countInQuarterBeats);
  }, [resetSignal, exercise, countInQuarterBeats, updateCursorForBeat]);

  // Handle external seek from progress bar
  useEffect(() => {
    if (!seekPercent) return;
    const targetBeat = (seekPercent.value / 100) * totalBeats;

    // If user seeks back to the first measure, trigger count-in before starting
    if (targetBeat < beatsPerMeasure) {
      playheadBeatRef.current = -countInQuarterBeats;
      lastTriggeredEventRef.current = -1;
      lastTriggeredBeatIntRef.current = -9999;
      hasCompletedCountInRef.current = false;
      setCountInBeat(null);
      setActiveEventIndex(-1);
      updateCursorForBeat(-countInQuarterBeats);
      return;
    }

    playheadBeatRef.current = targetBeat;
    hasCompletedCountInRef.current = true;
    setCountInBeat(null);

    // Set last triggered refs so we don't fire past notes
    let evIdx = -1;
    for (let i = 0; i < timeline.length; i++) {
      if (timeline[i].startBeat < targetBeat) evIdx = i;
      else break;
    }
    lastTriggeredEventRef.current = evIdx;
    lastTriggeredBeatIntRef.current = Math.floor(targetBeat / clickStepBeats) - 1;
    updateCursorForBeat(targetBeat);
  }, [seekPercent, totalBeats, beatsPerMeasure, clickStepBeats, countInQuarterBeats, timeline, updateCursorForBeat]);

  // Main animation + Web Audio scheduling loop
  useEffect(() => {
    isPlayingRef.current = isPlaying;

    if (!isPlaying) {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      return;
    }

    // Resume/create AudioContext on play
    getAudioContext();

    // If finished previously, restart from count-in
    if (playheadBeatRef.current >= totalBeats) {
      playheadBeatRef.current = -countInQuarterBeats;
      lastTriggeredEventRef.current = -1;
      lastTriggeredBeatIntRef.current = -9999;
      hasCompletedCountInRef.current = false;
    }

    lastFrameTimeRef.current = performance.now();

    const tick = (now: number) => {
      if (!isPlayingRef.current) return;

      const deltaSec = Math.min(0.1, (now - lastFrameTimeRef.current) / 1000);
      lastFrameTimeRef.current = now;

      const beatsPerSec = bpmRef.current / 60;
      const prevBeat = playheadBeatRef.current;
      const nextBeat = prevBeat + deltaSec * beatsPerSec;
      playheadBeatRef.current = nextBeat;

      // Trigger metronome clicks on each beat subdivision (quarter in X/4, eighth in X/8)
      const currentBeatInt = Math.floor(nextBeat / clickStepBeats);
      if (currentBeatInt > lastTriggeredBeatIntRef.current) {
        lastTriggeredBeatIntRef.current = currentBeatInt;
        const beatPos = currentBeatInt * clickStepBeats;
        const clickOffsetSec = Math.max(0, (beatPos - prevBeat) / beatsPerSec);

        if (currentBeatInt < 0) {
          const countNum = exercise.countInBeats + currentBeatInt + 1;
          setCountInBeat(countNum);
          playMetronomeClick(countNum === 1, true, undefined, clickOffsetSec);
        } else if (nextBeat < totalBeats) {
          setCountInBeat(null);
          hasCompletedCountInRef.current = true;
          const clicksPerMeasure = Math.round(beatsPerMeasure / clickStepBeats);
          const isDownbeat = currentBeatInt % clicksPerMeasure === 0;
          playMetronomeClick(isDownbeat, false, undefined, clickOffsetSec);
        }
      }

      // Trigger rhythmic notes with sub-frame timing accuracy
      if (nextBeat >= 0) {
        for (
          let i = lastTriggeredEventRef.current + 1;
          i < timeline.length;
          i++
        ) {
          const ev = timeline[i];
          if (nextBeat >= ev.startBeat) {
            lastTriggeredEventRef.current = i;
            if (!ev.isRest && !ev.isTiedFromPrev) {
              const durationSec = ev.soundingDurationBeats / beatsPerSec;
              const noteOffsetSec = Math.max(0, (ev.startBeat - prevBeat) / beatsPerSec);
              playRhythmTone(durationSec, undefined, noteOffsetSec);
            }
          } else {
            break;
          }
        }
      }

      // Check completion
      if (nextBeat >= totalBeats) {
        if (isLoopingRef.current) {
          // Loop goes straight back to measure 1 without count-in
          const wrappedBeat = nextBeat - totalBeats;
          playheadBeatRef.current = wrappedBeat;
          lastTriggeredEventRef.current = -1;
          lastTriggeredBeatIntRef.current = -1;
          setCountInBeat(null);
          onProgressRef.current((wrappedBeat / totalBeats) * 100);
          updateCursorForBeat(wrappedBeat);
          rafIdRef.current = requestAnimationFrame(tick);
          return;
        } else {
          onProgressRef.current(100);
          setActiveEventIndex(-1);
          setCountInBeat(null);
          onEndedRef.current();
          return;
        }
      }

      // Update UI cursor and progress
      updateCursorForBeat(nextBeat);
      if (nextBeat >= 0) {
        onProgressRef.current((nextBeat / totalBeats) * 100);
      } else {
        onProgressRef.current(0);
      }

      rafIdRef.current = requestAnimationFrame(tick);
    };

    rafIdRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [
    isPlaying,
    exercise.countInBeats,
    totalBeats,
    beatsPerMeasure,
    clickStepBeats,
    countInQuarterBeats,
    timeline,
    getAudioContext,
    playMetronomeClick,
    playRhythmTone,
    updateCursorForBeat,
  ]);

  // Cleanup audio context on unmount
  useEffect(() => {
    return () => {
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  // Click on any measure to jump there ONLY when "Escolher Compasso" mode is active;
  // otherwise let the click bubble up to Player.tsx so tapping the screen plays/pauses.
  const handleSheetClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isSelectingMeasure || !svgHostRef.current) return;
    const rect = svgHostRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    const hit = measureBoundsRef.current.find(
      (m) =>
        clickX >= m.x &&
        clickX <= m.x + m.width &&
        clickY >= m.y &&
        clickY <= m.y + m.height,
    );

    if (hit) {
      e.stopPropagation();
      setIsSelectingMeasure(false);

      // Clicking measure 1 always resets with count-in
      if (hit.measureIndex === 0) {
        playheadBeatRef.current = -countInQuarterBeats;
        lastTriggeredEventRef.current = -1;
        lastTriggeredBeatIntRef.current = -9999;
        hasCompletedCountInRef.current = false;
        setCountInBeat(null);
        setActiveEventIndex(-1);
        onProgressRef.current(0);
        updateCursorForBeat(-countInQuarterBeats);
        return;
      }

      const targetBeat = hit.startBeat;
      playheadBeatRef.current = targetBeat;
      hasCompletedCountInRef.current = true;
      setCountInBeat(null);

      let evIdx = -1;
      for (let i = 0; i < timeline.length; i++) {
        if (timeline[i].startBeat < targetBeat) evIdx = i;
        else break;
      }
      lastTriggeredEventRef.current = evIdx;
      lastTriggeredBeatIntRef.current = Math.floor(targetBeat / clickStepBeats) - 1;
      onProgressRef.current((targetBeat / totalBeats) * 100);
      updateCursorForBeat(targetBeat);
    }
  };

  return (
    <div
      ref={scrollContainerRef}
      className="absolute inset-0 bg-white flex flex-col items-center justify-start overflow-y-auto overflow-x-hidden pt-14 sm:pt-16 pb-36 sm:pb-40 px-2 sm:px-6 select-none scroll-smooth"
    >
      {/* Compact Interactive Controls Bar */}
      <div
        className="w-full max-w-5xl flex flex-wrap items-center justify-center sm:justify-end gap-2 mb-5 px-2 z-20"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2">
          {/* Metronome Volume (- / +) with beep feedback */}
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100 border border-slate-300 text-slate-800 text-xs sm:text-sm font-semibold shadow-sm shrink-0">
            {metronomeVolume > 0 ? (
              <Volume2 className="w-4 h-4 text-orange-600 shrink-0" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400 shrink-0" />
            )}
            <span className="mr-0.5 whitespace-nowrap">Vol. Metrônomo</span>
            <button
              type="button"
              onClick={() => {
                const nextVol = Math.max(0, metronomeVolume - 10);
                setMetronomeVolume(nextVol);
                metronomeVolumeRef.current = nextVol;
                if (nextVol > 0) {
                  playMetronomeClick(true, false, nextVol / 100);
                }
              }}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white hover:bg-slate-200 border border-slate-300 flex items-center justify-center text-slate-800 cursor-pointer active:scale-95 transition-all shadow-xs"
              title="Diminuir volume do metrônomo"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="w-11 text-center font-extrabold tabular-nums text-slate-900 text-xs sm:text-sm">
              {metronomeVolume}%
            </span>
            <button
              type="button"
              onClick={() => {
                const nextVol = Math.min(200, metronomeVolume + 10);
                setMetronomeVolume(nextVol);
                metronomeVolumeRef.current = nextVol;
                playMetronomeClick(true, false, nextVol / 100);
              }}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white hover:bg-slate-200 border border-slate-300 flex items-center justify-center text-slate-800 cursor-pointer active:scale-95 transition-all shadow-xs"
              title="Aumentar volume do metrônomo"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {/* Measure Selector Mode Toggle (fixed width so it never shifts layout) */}
          <button
            type="button"
            onClick={() => setIsSelectingMeasure((v) => !v)}
            className={`w-[164px] sm:w-[184px] justify-center py-2 px-3 rounded-full text-xs sm:text-sm font-semibold border shadow-sm transition-colors flex items-center gap-1.5 cursor-pointer active:scale-95 whitespace-nowrap shrink-0 ${
              isSelectingMeasure
                ? 'bg-blue-600 hover:bg-blue-700 text-white border-blue-700 ring-2 ring-blue-400/60'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
            }`}
            title="Ativar para escolher em qual compasso começar"
          >
            <Crosshair className="w-4 h-4 shrink-0" />
            <span>
              {isSelectingMeasure ? 'Toque no compasso' : 'Escolher Compasso'}
            </span>
          </button>

          {/* Timbre Selector (fixed width so switching Piano/Caixa never moves the button) + Count-in Badge below */}
          <div className="relative flex flex-col items-center shrink-0">
            <button
              type="button"
              onClick={() => {
                const nextTimbre: InstrumentTimbre =
                  timbre === 'piano' ? 'snare' : 'piano';
                setTimbre(nextTimbre);
                timbreRef.current = nextTimbre;
                playRhythmTone(0.35, nextTimbre);
              }}
              className="w-[168px] sm:w-[196px] justify-center py-2 px-3 rounded-full text-xs sm:text-sm font-semibold bg-orange-500 hover:bg-orange-600 text-white border border-orange-600 shadow-sm transition-colors flex items-center gap-1.5 cursor-pointer active:scale-95 whitespace-nowrap"
              title="Clique para alternar o timbre do instrumento"
            >
              {timbre === 'piano' ? (
                <Music2 className="w-4 h-4 shrink-0" />
              ) : (
                <Drum className="w-4 h-4 shrink-0" />
              )}
              <span>
                {timbre === 'piano' ? 'Timbre: Piano (A4)' : 'Timbre: Caixa'}
              </span>
            </button>

            {countInBeat !== null && (
              <span className="absolute top-full mt-1.5 whitespace-nowrap inline-flex items-center px-3 py-1 rounded-full bg-blue-600 text-white text-xs font-black animate-pulse shadow-md">
                Contagem: {countInBeat}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Sheet Music Canvas Container */}
      <div
        ref={containerRef}
        className={`w-full max-w-5xl relative bg-white rounded-2xl transition-all ${
          isSelectingMeasure ? 'ring-2 ring-blue-500/60 bg-blue-50/20' : ''
        }`}
      >
        <div
          ref={svgHostRef}
          onClick={handleSheetClick}
          className={`w-full ${isSelectingMeasure ? 'cursor-crosshair' : 'cursor-pointer'}`}
        />

        {/* Smooth Blue Playback Cursor */}
        {cursorStyle.visible && (
          <div
            className="pointer-events-none absolute w-[3px] rounded-full bg-blue-600 shadow-[0_0_8px_rgba(37,99,235,0.6)]"
            style={{
              left: `${cursorStyle.x}px`,
              top: `${cursorStyle.y}px`,
              height: `${cursorStyle.height}px`,
              transition: 'top 80ms ease-out',
            }}
          />
        )}
      </div>

      <p className="text-[11px] text-slate-400 mt-2 text-center">
        {isSelectingMeasure
          ? 'Modo seleção ativo: toque em qualquer compasso para pular direto para ele.'
          : 'Toque na partitura para iniciar ou pausar o exercício.'}
      </p>
    </div>
  );
}
