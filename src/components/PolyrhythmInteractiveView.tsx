import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Download,
  FlipHorizontal,
  Heart,
  Loader2,
  Minus,
  Pause,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  POLYRHYTHM_EXERCISES,
  type PolyrhythmExercise,
} from '../data/polyrhythmStudies';
import type { ReadingBeat } from '../data/readingStudies';
import {
  playBpmStepBeep,
  playMetronomeClick,
  triggerRudimentAudioStep,
} from '../utils/acousticDrumSynth';
import {
  getAllDownloadedAudioIds,
  getPlayableAudioUrl,
  removeOfflineAudio,
  saveAudioOffline,
} from '../utils/offlineCache';

export interface PolyrhythmInteractiveViewProps {
  items?: PolyrhythmExercise[];
  badge?: string;
  title?: string;
  subtitle?: string;
  theme?: 'warmup' | 'polyrhythms';
  favoriteIds?: string[];
  onToggleFavorite?: (id: string) => void;
}

/** Synthesizes a distinct warm left-hand pad/rim tone so polyrhythms are clearly heard */
function playLeftHandTone(ctx: AudioContext, time: number, accent = false) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(accent ? 220 : 185, time);
  osc.frequency.exponentialRampToValueAtTime(95, time + 0.065);
  gain.gain.setValueAtTime(accent ? 0.55 : 0.38, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.075);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(time);
  osc.stop(time + 0.08);
}

export default function PolyrhythmInteractiveView({
  items = POLYRHYTHM_EXERCISES,
  badge = '',
  title = '',
  subtitle = '',
  theme,
  favoriteIds = [],
  onToggleFavorite,
}: PolyrhythmInteractiveViewProps) {
  const [selectedId, setSelectedId] = useState<string>(items[0]?.id || POLYRHYTHM_EXERCISES[0].id);
  const [bpm, setBpm] = useState<number>(items[0]?.defaultBpm || 80);
  const [isPlaying, setIsPlaying] = useState(false);
  const [countInBeat, setCountInBeat] = useState<number>(0);
  const [clickEnabled, setClickEnabled] = useState(true);
  const [invertHands, setInvertHands] = useState(false);
  const [lockedRowIdx, setLockedRowIdx] = useState<number | null>(null);

  // Active playback cursors
  const [activeWarmupIdx, setActiveWarmupIdx] = useState<number>(-1);
  const [activeDualState, setActiveDualState] = useState<{
    rowIdx: number;
    leftNoteIdx: number;
    rightNoteIdx: number;
  }>({ rowIdx: -1, leftNoteIdx: -1, rightNoteIdx: -1 });

  const [isOfflineReady, setIsOfflineReady] = useState(false);
  const [isDownloadingOffline, setIsDownloadingOffline] = useState(false);
  const [studySeconds, setStudySeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const snareForteRef = useRef<AudioBuffer | null>(null);
  const snareLeveRef = useRef<AudioBuffer | null>(null);
  const timersRef = useRef<number[]>([]);
  const bpmRef = useRef<number>(bpm);
  const clickEnabledRef = useRef<boolean>(clickEnabled);
  const invertHandsRef = useRef<boolean>(invertHands);
  const lockedRowRef = useRef<number | null>(lockedRowIdx);
  const isPlayingRef = useRef<boolean>(false);
  const warmupCursorRef = useRef<number>(0);
  const dualRowCursorRef = useRef<{ rowIdx: number; rep: number }>({ rowIdx: 0, rep: 0 });
  const warmupGroupRefs = useRef<Array<HTMLDivElement | null>>([]);
  const dualRowRefs = useRef<Array<HTMLDivElement | null>>([]);
  const lastScrolledKeyRef = useRef<string>('');

  useEffect(() => {
    bpmRef.current = bpm;
  }, [bpm]);

  useEffect(() => {
    clickEnabledRef.current = clickEnabled;
  }, [clickEnabled]);

  useEffect(() => {
    invertHandsRef.current = invertHands;
  }, [invertHands]);

  useEffect(() => {
    lockedRowRef.current = lockedRowIdx;
  }, [lockedRowIdx]);

  const exercise: PolyrhythmExercise = useMemo(() => {
    return items.find((e) => e.id === selectedId) || items[0] || POLYRHYTHM_EXERCISES[0];
  }, [items, selectedId]);

  useEffect(() => {
    if (!items.some((e) => e.id === selectedId) && items[0]) {
      setSelectedId(items[0].id);
      setBpm(items[0].defaultBpm);
    }
  }, [items, selectedId]);

  // Flatten warmup steps dynamically from exercise.warmupPattern
  const warmupNotesPerCell = useMemo(() => {
    if (exercise.mode !== 'warmup' || !exercise.warmupPattern) return 0;
    return exercise.warmupPattern.reduce((sum, bt) => sum + bt.notes.length, 0);
  }, [exercise]);

  const warmupSteps = useMemo(() => {
    if (exercise.mode !== 'warmup' || !exercise.warmupPattern) return [];
    const rowsCount = exercise.warmupRows || 4;
    const pattern = exercise.warmupPattern;
    const list: Array<{
      globalIdx: number;
      blockIdx: number;
      rowIdx: number;
      groupIdx: number;
      noteIdx: number;
      hand: 'R' | 'L';
      dur: number;
      accent: boolean;
      isBeatStart: boolean;
      isDownbeat: boolean;
    }> = [];
    let gIdx = 0;
    for (let rowIdx = 0; rowIdx < rowsCount; rowIdx++) {
      for (let colIdx = 0; colIdx < 2; colIdx++) {
        const hand: 'R' | 'L' = colIdx === 0 ? 'R' : 'L';
        pattern.forEach((bt, btIdx) => {
          bt.notes.forEach((nt, nIdx) => {
            list.push({
              globalIdx: gIdx++,
              blockIdx: 0,
              rowIdx,
              groupIdx: colIdx,
              noteIdx: nIdx,
              hand,
              dur: nt.dur,
              accent: Boolean(nt.accent),
              isBeatStart: nIdx === 0,
              isDownbeat: colIdx === 0 && btIdx === 0 && nIdx === 0,
            });
          });
        });
      }
    }
    return list;
  }, [exercise]);

  const ensureAudioContext = async () => {
    if (!audioCtxRef.current) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (!snareForteRef.current) {
      try {
        const forteUrl = await getPlayableAudioUrl(
          'score-snare-forte',
          '/inward-paradiddle/caixa-forte.wav'
        );
        const res = await fetch(forteUrl);
        if (res.ok) snareForteRef.current = await ctx.decodeAudioData(await res.arrayBuffer());
      } catch {
        // Fallback synth
      }
    }
    if (!snareLeveRef.current) {
      try {
        const leveUrl = await getPlayableAudioUrl(
          'score-snare-leve',
          '/inward-paradiddle/caixa-leve.wav'
        );
        const res = await fetch(leveUrl);
        if (res.ok) snareLeveRef.current = await ctx.decodeAudioData(await res.arrayBuffer());
      } catch {
        // Fallback synth
      }
    }
    return ctx;
  };

  useEffect(() => {
    let active = true;
    getAllDownloadedAudioIds()
      .then((ids) => {
        if (!active) return;
        setIsOfflineReady(
          ids.includes('score-snare-forte') && ids.includes('score-snare-leve')
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleToggleOffline = async () => {
    if (isDownloadingOffline) return;
    setIsDownloadingOffline(true);
    try {
      if (isOfflineReady) {
        await removeOfflineAudio('score-snare-forte');
        await removeOfflineAudio('score-snare-leve');
        setIsOfflineReady(false);
      } else {
        await Promise.all([
          saveAudioOffline(
            'score-snare-forte',
            '/inward-paradiddle/caixa-forte.wav',
            'Caixa Forte (Partitura)'
          ),
          saveAudioOffline(
            'score-snare-leve',
            '/inward-paradiddle/caixa-leve.wav',
            'Caixa Leve (Partitura)'
          ),
        ]);
        setIsOfflineReady(true);
      }
    } finally {
      setIsDownloadingOffline(false);
    }
  };

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => setStudySeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const clearAllTimers = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  };

  const stopPlayback = () => {
    isPlayingRef.current = false;
    clearAllTimers();
    setIsPlaying(false);
    setCountInBeat(0);
    setActiveWarmupIdx(-1);
    setActiveDualState({ rowIdx: -1, leftNoteIdx: -1, rightNoteIdx: -1 });
    warmupCursorRef.current = 0;
    dualRowCursorRef.current = { rowIdx: lockedRowRef.current ?? 0, rep: 0 };
  };

  useEffect(() => {
    return () => clearAllTimers();
  }, []);

  useEffect(() => {
    setLockedRowIdx(null);
    stopPlayback();
  }, [selectedId]);

  const scheduleWarmupNext = () => {
    if (!isPlayingRef.current || warmupSteps.length === 0) return;
    if (warmupCursorRef.current >= warmupSteps.length) warmupCursorRef.current = 0;
    const step = warmupSteps[warmupCursorRef.current];
    const ctx = audioCtxRef.current;
    const beatSec = 60 / Math.max(20, bpmRef.current);
    const durSec = step.dur * beatSec;

    if (ctx) {
      const now = ctx.currentTime + 0.015;
      if (clickEnabledRef.current && step.isBeatStart) {
        playMetronomeClick(ctx, now, step.isDownbeat);
      }
      const effectiveHand = invertHandsRef.current
        ? step.hand === 'R'
          ? 'L'
          : 'R'
        : step.hand;
      if (effectiveHand === 'L') {
        playLeftHandTone(ctx, now, step.accent);
      } else {
        triggerRudimentAudioStep({
          ctx,
          val: step.accent ? 2 : 1,
          accented: step.accent,
          stepDurationSec: durSec,
          clickEnabled: false,
          isBeatStart: step.isBeatStart,
          isDownbeat: step.isDownbeat,
          snareForteBuffer: snareForteRef.current,
          snareLeveBuffer: snareLeveRef.current,
        });
      }
    }

    setActiveWarmupIdx(step.globalIdx);
    const warmupKey = `w-${step.blockIdx}-${step.rowIdx}-${step.groupIdx}`;
    if (warmupKey !== lastScrolledKeyRef.current) {
      lastScrolledKeyRef.current = warmupKey;
      const groupIdx = step.blockIdx * 8 + step.rowIdx * 2 + step.groupIdx;
      const el = warmupGroupRefs.current[groupIdx];
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    warmupCursorRef.current = (warmupCursorRef.current + 1) % warmupSteps.length;
    const tid = window.setTimeout(scheduleWarmupNext, Math.max(20, durSec * 1000));
    timersRef.current.push(tid);
  };

  const scheduleDualBeat = () => {
    if (!isPlayingRef.current || !exercise.rows || exercise.rows.length === 0) return;
    const rows = exercise.rows;
    if (lockedRowRef.current !== null) {
      dualRowCursorRef.current.rowIdx = lockedRowRef.current;
    } else if (dualRowCursorRef.current.rowIdx >= rows.length) {
      dualRowCursorRef.current.rowIdx = 0;
    }

    const rowIdx = dualRowCursorRef.current.rowIdx;
    const row = rows[rowIdx];
    const dualKey = `d-${rowIdx}`;
    if (dualKey !== lastScrolledKeyRef.current) {
      lastScrolledKeyRef.current = dualKey;
      const el = dualRowRefs.current[rowIdx];
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    const ctx = audioCtxRef.current;
    const beatSec = 60 / Math.max(20, bpmRef.current);
    const beatMs = beatSec * 1000;

    if (ctx && clickEnabledRef.current) {
      playMetronomeClick(ctx, ctx.currentTime + 0.015, dualRowCursorRef.current.rep === 0);
    }

    const leftBeat = invertHandsRef.current ? row.right : row.left;
    const rightBeat = invertHandsRef.current ? row.left : row.right;

    // Schedule all left-hand notes within this 1-beat window
    let leftOffset = 0;
    leftBeat.notes.forEach((nt, nIdx) => {
      const delayMs = leftOffset * beatMs;
      const tid = window.setTimeout(() => {
        if (!isPlayingRef.current) return;
        setActiveDualState((prev) => ({ ...prev, rowIdx, leftNoteIdx: nIdx }));
        if (ctx && !nt.isRest) {
          playLeftHandTone(ctx, ctx.currentTime + 0.01, nIdx === 0);
        }
      }, delayMs);
      timersRef.current.push(tid);
      leftOffset += nt.dur;
    });

    // Schedule all right-hand notes within this 1-beat window
    let rightOffset = 0;
    rightBeat.notes.forEach((nt, nIdx) => {
      const delayMs = rightOffset * beatMs;
      const tid = window.setTimeout(() => {
        if (!isPlayingRef.current) return;
        setActiveDualState((prev) => ({ ...prev, rowIdx, rightNoteIdx: nIdx }));
        if (ctx && !nt.isRest) {
          triggerRudimentAudioStep({
            ctx,
            val: nIdx === 0 ? 2 : 1,
            accented: nIdx === 0,
            stepDurationSec: nt.dur * beatSec,
            clickEnabled: false,
            isBeatStart: nIdx === 0,
            isDownbeat: nIdx === 0 && dualRowCursorRef.current.rep === 0,
            snareForteBuffer: snareForteRef.current,
            snareLeveBuffer: snareLeveRef.current,
          });
        }
      }, delayMs);
      timersRef.current.push(tid);
      rightOffset += nt.dur;
    });

    // Advance rep/row for next beat
    const maxReps = row.repeats || 4;
    if (lockedRowRef.current === null) {
      dualRowCursorRef.current.rep += 1;
      if (dualRowCursorRef.current.rep >= maxReps) {
        dualRowCursorRef.current.rep = 0;
        dualRowCursorRef.current.rowIdx = (rowIdx + 1) % rows.length;
      }
    } else {
      dualRowCursorRef.current.rep = (dualRowCursorRef.current.rep + 1) % maxReps;
    }

    const nextTid = window.setTimeout(scheduleDualBeat, Math.max(40, beatMs));
    timersRef.current.push(nextTid);
  };

  const scheduleCountInBeat = (beatNum: number) => {
    if (!isPlayingRef.current) return;
    const ctx = audioCtxRef.current;
    const beatSec = 60 / Math.max(20, bpmRef.current);

    if (beatNum > 4) {
      setCountInBeat(0);
      if (exercise.mode === 'warmup') {
        scheduleWarmupNext();
      } else {
        scheduleDualBeat();
      }
      return;
    }

    setCountInBeat(beatNum);
    if (ctx) {
      playMetronomeClick(ctx, ctx.currentTime + 0.015, beatNum === 1);
    }

    const tid = window.setTimeout(
      () => scheduleCountInBeat(beatNum + 1),
      Math.max(50, beatSec * 1000)
    );
    timersRef.current.push(tid);
  };

  const handleTogglePlay = async () => {
    if (isPlaying) {
      stopPlayback();
      return;
    }
    await ensureAudioContext();
    clearAllTimers();
    warmupCursorRef.current = 0;
    dualRowCursorRef.current = { rowIdx: lockedRowRef.current ?? 0, rep: 0 };
    isPlayingRef.current = true;
    setIsPlaying(true);
    scheduleCountInBeat(1);
  };

  // Helper to render a single beat figure in SVG (for Dual-Hand Polyrhythm rows)
  const renderBeatSvg = (
    beat: ReadingBeat,
    width: number,
    height: number,
    activeNoteIdx: number,
    dotColor: string
  ) => {
    const notes = beat.notes;
    const staffY = height * 0.62;
    const stemTopY = height * 0.24;
    const pad = Math.min(26, width * 0.16);
    const usableW = Math.max(24, width - pad * 2);
    const totalDur = notes.reduce((s, n) => s + n.dur, 0) || 1;
    const positions: number[] = [];
    let acc = 0;
    notes.forEach((nt) => {
      if (notes.length === 1) {
        positions.push(width / 2);
      } else {
        positions.push(pad + ((acc + nt.dur * 0.35) / totalDur) * usableW);
      }
      acc += nt.dur;
    });

    const beamedIndices = notes
      .map((nt, i) => (!nt.isRest && nt.beam !== undefined ? i : -1))
      .filter((i) => i >= 0);

    const beamCount = (fig: 'q' | '8' | '16' | '32') =>
      fig === '32' ? 3 : fig === '16' ? 2 : fig === '8' ? 1 : 0;

    return (
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-14 sm:h-16 block select-none">
        {notes.map((nt, idx) => {
          const cx = positions[idx];
          const stemX = cx + 4.8;
          const isActive = idx === activeNoteIdx;

          if (nt.isRest) {
            return (
              <g key={idx}>
                <circle cx={cx - 2} cy={staffY - 7} r={2.3} fill="#e4e4e7" />
                <circle cx={cx - 3.5} cy={staffY + 1} r={2.3} fill="#e4e4e7" />
                <path
                  d={`M${cx - 1},${staffY - 7} Q${cx + 3},${staffY - 8} ${cx + 4},${staffY - 11} L${cx - 2},${staffY + 11}`}
                  fill="none"
                  stroke="#e4e4e7"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                {isActive && <circle cx={cx} cy={staffY + 14} r={4.2} fill={dotColor} />}
              </g>
            );
          }

          return (
            <g key={idx}>
              <ellipse
                cx={cx}
                cy={staffY}
                rx={5.3}
                ry={3.9}
                transform={`rotate(-18 ${cx} ${staffY})`}
                fill={isActive ? dotColor : '#e4e4e7'}
              />
              {nt.dotted && (
                <circle cx={cx + 9.2} cy={staffY - 3.5} r={2.1} fill="#e4e4e7" />
              )}
              <line
                x1={stemX}
                y1={staffY - 1}
                x2={stemX}
                y2={stemTopY}
                stroke={isActive ? dotColor : '#e4e4e7'}
                strokeWidth={1.8}
              />
              {isActive && <circle cx={cx} cy={staffY + 14} r={4.4} fill={dotColor} />}
            </g>
          );
        })}

        {beamedIndices.length >= 2 && (() => {
          const sx = positions[beamedIndices[0]] + 4.8;
          const ex = positions[beamedIndices[beamedIndices.length - 1]] + 4.8;
          const maxB = Math.max(...beamedIndices.map((i) => beamCount(notes[i].fig)));
          return (
            <g>
              <rect x={sx - 0.8} y={stemTopY} width={ex - sx + 1.6} height={3.6} fill="#e4e4e7" />
              {maxB >= 2 &&
                (() => {
                  const y2 = stemTopY + 5.6;
                  const segs: React.ReactNode[] = [];
                  let runStart: number | null = null;
                  beamedIndices.forEach((idx, p) => {
                    const has2 = beamCount(notes[idx].fig) >= 2;
                    if (has2 && runStart === null) runStart = p;
                    const isLast = p === beamedIndices.length - 1;
                    if ((!has2 || isLast) && runStart !== null) {
                      const runEnd = has2 && isLast ? p : p - 1;
                      const rx1 = positions[beamedIndices[runStart]] + 4.8;
                      const rx2 = positions[beamedIndices[runEnd]] + 4.8;
                      if (runStart === runEnd) {
                        const stubW = 9;
                        segs.push(
                          <rect
                            key={`s-${p}`}
                            x={runStart === 0 ? rx1 : rx1 - stubW}
                            y={y2}
                            width={stubW}
                            height={3.2}
                            fill="#e4e4e7"
                          />
                        );
                      } else {
                        segs.push(
                          <rect
                            key={`s-${p}`}
                            x={rx1 - 0.8}
                            y={y2}
                            width={rx2 - rx1 + 1.6}
                            height={3.2}
                            fill="#e4e4e7"
                          />
                        );
                      }
                      runStart = null;
                    }
                  });
                  return segs;
                })()}
            </g>
          );
        })()}

        {beat.tuplet && (
          <text
            x={(positions[0] + positions[positions.length - 1]) / 2 + 4}
            y={stemTopY - 5}
            textAnchor="middle"
            fontSize="12"
            fontWeight="800"
            fontStyle="italic"
            fill="#e4e4e7"
          >
            {beat.tuplet}
          </text>
        )}
      </svg>
    );
  };

  const selectorBlock = (
    <div className="flex items-center gap-2">
      <div className="relative flex-1 min-w-0">
        <select
          value={exercise.id}
          onChange={(e) => {
            const found = items.find((ex) => ex.id === e.target.value);
            if (found) {
              setSelectedId(found.id);
              setBpm(found.defaultBpm);
            }
          }}
          className="w-full h-11 bg-zinc-950 border border-zinc-800 rounded-xl pl-3.5 pr-9 text-sm sm:text-base font-extrabold text-white focus:outline-none focus:ring-2 focus:ring-sky-500 appearance-none truncate"
        >
          {items.map((ex) => (
            <option key={ex.id} value={ex.id}>
              {ex.name}
              {favoriteIds.includes(ex.id) ? ' ♥' : ''}
            </option>
          ))}
        </select>
        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-zinc-400">
          <svg className="fill-current h-4 w-4" viewBox="0 0 20 20">
            <path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z" />
          </svg>
        </div>
      </div>

      {onToggleFavorite && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(exercise.id);
          }}
          className={`h-11 w-11 shrink-0 rounded-xl border flex items-center justify-center transition-all active:scale-95 ${
            favoriteIds.includes(exercise.id)
              ? 'bg-red-500/15 border-red-500/40 text-red-500'
              : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-red-400 hover:border-red-500/30'
          }`}
          title={favoriteIds.includes(exercise.id) ? 'Remover dos Favoritos' : 'Adicionar aos Favoritos'}
          aria-label={favoriteIds.includes(exercise.id) ? 'Remover dos Favoritos' : 'Adicionar aos Favoritos'}
        >
          <Heart
            size={18}
            className={favoriteIds.includes(exercise.id) ? 'fill-red-500 text-red-500' : ''}
          />
        </button>
      )}
    </div>
  );

  const resolvedTheme = theme || (exercise.mode === 'warmup' ? 'warmup' : 'polyrhythms');
  const isWarmupTheme = resolvedTheme === 'warmup';

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Mobile: Exercise selector directly below Category */}
      <div className="sm:hidden">{selectorBlock}</div>

      {/* CONTROLS BAR */}
      <div
        className={`bg-gradient-to-br rounded-2xl sm:rounded-3xl p-3 sm:p-5 shadow-lg space-y-3 ${
          isWarmupTheme
            ? 'from-zinc-900 via-sky-950/35 to-zinc-900 border border-sky-500/30'
            : 'from-zinc-900 via-teal-950/35 to-zinc-900 border border-teal-500/30'
        }`}
      >
        {(badge || title || subtitle) && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {badge && (
                <span
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-black tracking-wider uppercase border ${
                    isWarmupTheme
                      ? 'bg-sky-500/20 border-sky-500/40 text-sky-300'
                      : 'bg-teal-500/20 border-teal-500/40 text-teal-300'
                  }`}
                >
                  {badge}
                </span>
              )}
              {(title || subtitle) && (
                <div>
                  {title && <h3 className="text-sm sm:text-base font-black text-white leading-tight">{title}</h3>}
                  {subtitle && <p className="text-[11px] sm:text-xs text-zinc-400">{subtitle}</p>}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Desktop: Selector + Favorite */}
        <div className="hidden sm:block">{selectorBlock}</div>

        {/* Transport & BPM */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleTogglePlay}
              className={`h-10 px-4 rounded-xl font-black text-xs sm:text-sm flex items-center gap-2 transition-all active:scale-95 ${
                isPlaying
                  ? 'bg-red-500 hover:bg-red-400 text-white shadow-[0_0_16px_rgba(239,68,68,0.4)]'
                  : isWarmupTheme
                    ? 'bg-sky-500 hover:bg-sky-400 text-white shadow-[0_0_16px_rgba(14,165,233,0.35)]'
                    : 'bg-teal-500 hover:bg-teal-400 text-white shadow-[0_0_16px_rgba(20,184,166,0.35)]'
              }`}
            >
              {isPlaying ? <Pause size={16} /> : <Play size={16} fill="currentColor" />}
              {isPlaying ? 'PARAR' : 'TOCAR'}
            </button>

            <button
              type="button"
              onClick={() => setClickEnabled((v) => !v)}
              className={`h-10 px-3 rounded-xl font-bold text-xs flex items-center gap-1.5 border transition-colors ${
                clickEnabled
                  ? isWarmupTheme
                    ? 'bg-zinc-800 border-sky-500/40 text-sky-300'
                    : 'bg-zinc-800 border-teal-500/40 text-teal-300'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-500'
              }`}
            >
              {clickEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
              Click
            </button>

            <button
              type="button"
              onClick={() => setInvertHands((v) => !v)}
              className={`h-10 px-3 rounded-xl font-bold text-xs flex items-center gap-1.5 border transition-colors ${
                invertHands
                  ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white'
              }`}
              title="Inverter Mão Esquerda e Direita"
            >
              <FlipHorizontal size={15} />
              R↔L
            </button>
          </div>

          <div className="flex items-center gap-2 bg-zinc-950 border border-zinc-800 rounded-xl px-2.5 py-1.5 flex-1 sm:flex-initial justify-between sm:justify-start">
            <button
              type="button"
              onClick={async () => {
                setBpm((b) => Math.max(20, b - 1));
                const ctx = await ensureAudioContext();
                playBpmStepBeep(ctx, false);
              }}
              className="w-7 h-7 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-200 flex items-center justify-center"
              aria-label="Diminuir BPM"
            >
              <Minus size={14} />
            </button>
            <div className="flex items-center gap-2 min-w-[115px] sm:min-w-[145px]">
              <input
                type="range"
                min={20}
                max={220}
                value={bpm}
                onChange={(e) => setBpm(Number(e.target.value))}
                className={`w-20 sm:w-28 cursor-pointer ${
                  isWarmupTheme ? 'accent-sky-500' : 'accent-teal-500'
                }`}
              />
              <span
                className={`text-xs font-black tabular-nums whitespace-nowrap ${
                  isWarmupTheme ? 'text-sky-400' : 'text-teal-400'
                }`}
              >
                {bpm} BPM
              </span>
            </div>
            <button
              type="button"
              onClick={async () => {
                setBpm((b) => Math.min(220, b + 1));
                const ctx = await ensureAudioContext();
                playBpmStepBeep(ctx, true);
              }}
              className="w-7 h-7 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-200 flex items-center justify-center"
              aria-label="Aumentar BPM"
            >
              <Plus size={14} />
            </button>
          </div>
        </div>

        {/* Study Timer & Offline Download */}
        <div className="hidden sm:flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-800/80">
          <div className="flex items-center gap-1.5 bg-zinc-950 border border-zinc-800 rounded-xl px-2.5 py-1.5 text-xs">
            <Clock size={14} className="text-sky-400" />
            <span className="font-mono font-bold text-white tabular-nums">
              {formatTime(studySeconds)}
            </span>
            <button
              type="button"
              onClick={() => setTimerRunning((v) => !v)}
              className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-[11px] font-bold text-zinc-200"
            >
              {timerRunning ? 'Pausar' : 'Iniciar'}
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                setStudySeconds(0);
              }}
              className="p-1 rounded hover:bg-zinc-800 text-zinc-400"
              aria-label="Zerar cronômetro"
            >
              <RotateCcw size={12} />
            </button>
          </div>

          <button
            type="button"
            onClick={handleToggleOffline}
            disabled={isDownloadingOffline}
            className={`h-8 px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-colors ${
              isOfflineReady
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700'
            }`}
          >
            {isDownloadingOffline ? (
              <Loader2 size={13} className="animate-spin" />
            ) : isOfflineReady ? (
              <Check size={13} />
            ) : (
              <Download size={13} />
            )}
            {isOfflineReady ? 'Áudio Offline Pronto' : 'Baixar Áudio Offline'}
          </button>
        </div>
      </div>

      {/* SHEET MUSIC CARD (sem background branco, integrado ao tema escuro) */}
      <div
        onClick={handleTogglePlay}
        className="relative rounded-2xl sm:rounded-3xl p-2 sm:p-4 cursor-pointer"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3 mb-4">
          <div>
            <h4 className="text-base sm:text-lg font-black text-white">
              {exercise.name}
            </h4>
            <p className="text-xs text-zinc-400 font-semibold">
              {exercise.defaultBpm} BPM • Toque na partitura para tocar/parar
            </p>
          </div>
          {exercise.mode === 'dual' && lockedRowIdx !== null && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLockedRowIdx(null);
              }}
              className="px-3 py-1 rounded-full bg-sky-500/20 border border-sky-500/40 text-sky-300 text-xs font-extrabold flex items-center gap-1 hover:bg-sky-500/30"
            >
              <Repeat size={12} />
              Loop Linha {lockedRowIdx + 1} (Desativar)
            </button>
          )}
        </div>

        {/* WARMUP MODE */}
        {/* WARMUP MODE (Mão Direita | Mão Esquerda lado a lado) */}
        {exercise.mode === 'warmup' && exercise.warmupPattern && (() => {
          const rowsCount = exercise.warmupRows || 4;
          const pattern = exercise.warmupPattern;
          const leftHand: 'R' | 'L' = invertHands ? 'L' : 'R';
          const rightHand: 'R' | 'L' = invertHands ? 'R' : 'L';
          const leftColor = leftHand === 'R' ? '#dc2626' : '#15803d';
          const rightColor = rightHand === 'R' ? '#dc2626' : '#15803d';
          const cellW = pattern.length * 105;
          const beatW = cellW / pattern.length;

          return (
            <div className="space-y-2.5">
              {/* Column headers side-by-side */}
              <div className="grid grid-cols-2 gap-2 sm:gap-3 text-center">
                <div className="flex justify-center">
                  <span
                    className="px-2.5 py-0.5 rounded-full text-[11px] sm:text-xs font-black text-white"
                    style={{ backgroundColor: leftColor }}
                  >
                    {leftHand === 'R' ? 'Mão Direita (R)' : 'Mão Esquerda (L)'}
                  </span>
                </div>
                <div className="flex justify-center">
                  <span
                    className="px-2.5 py-0.5 rounded-full text-[11px] sm:text-xs font-black text-white"
                    style={{ backgroundColor: rightColor }}
                  >
                    {rightHand === 'R' ? 'Mão Direita (R)' : 'Mão Esquerda (L)'}
                  </span>
                </div>
              </div>

              {/* Rows x 2 side-by-side columns */}
              <div className="space-y-2">
                {Array.from({ length: rowsCount }).map((_, rowIdx) => (
                  <div key={rowIdx} className="grid grid-cols-2 gap-2 sm:gap-3">
                    {[0, 1].map((colIdx) => {
                      const displayHand = colIdx === 0 ? leftHand : rightHand;
                      const handColor = colIdx === 0 ? leftColor : rightColor;
                      const baseGlobalIdx = (rowIdx * 2 + colIdx) * warmupNotesPerCell;
                      const isGroupActive =
                        activeWarmupIdx >= baseGlobalIdx &&
                        activeWarmupIdx < baseGlobalIdx + warmupNotesPerCell;
                      const activeLocalNote = isGroupActive ? activeWarmupIdx - baseGlobalIdx : -1;
                      const flatGroupIdx = rowIdx * 2 + colIdx;

                      let runningNoteOffset = 0;

                      return (
                        <div
                          key={`${rowIdx}-${colIdx}`}
                          ref={(el) => {
                            warmupGroupRefs.current[flatGroupIdx] = el;
                          }}
                          className={`rounded-xl border p-1.5 sm:p-2 transition-colors ${
                            isGroupActive
                              ? 'bg-sky-500/15 border-sky-400 shadow-sm'
                              : 'bg-transparent border-zinc-800/80'
                          }`}
                        >
                          <svg
                            viewBox={`0 0 ${cellW} 74`}
                            className="w-full h-14 sm:h-16 block select-none"
                          >
                            {pattern.map((bt, btIdx) => {
                              const bx = btIdx * beatW;
                              const startOffset = runningNoteOffset;
                              runningNoteOffset += bt.notes.length;
                              const pad = Math.min(16, beatW * 0.14);
                              const usableW = Math.max(20, beatW - pad * 2);
                              const totalDur = bt.notes.reduce((s, n) => s + n.dur, 0) || 1;
                              const positions: number[] = [];
                              let acc = 0;
                              bt.notes.forEach((nt) => {
                                if (bt.notes.length === 1) {
                                  positions.push(bx + beatW / 2);
                                } else {
                                  positions.push(bx + pad + ((acc + nt.dur * 0.35) / totalDur) * usableW);
                                }
                                acc += nt.dur;
                              });

                              const beamedIndices = bt.notes
                                .map((nt, i) => (!nt.isRest && nt.beam !== undefined ? i : -1))
                                .filter((i) => i >= 0);

                              return (
                                <g key={btIdx}>
                                  {bt.notes.map((nt, nIdx) => {
                                    const cx = positions[nIdx];
                                    const stemX = cx + 4.8;
                                    const isActive = activeLocalNote === startOffset + nIdx;
                                    return (
                                      <g key={nIdx}>
                                        <ellipse
                                          cx={cx}
                                          cy={46}
                                          rx={5.2}
                                          ry={3.8}
                                          transform={`rotate(-18 ${cx} 46)`}
                                          fill={isActive ? '#0284c7' : '#e4e4e7'}
                                        />
                                        {nt.dotted && (
                                          <circle cx={cx + 9} cy={42.5} r={2.1} fill="#e4e4e7" />
                                        )}
                                        <line
                                          x1={stemX}
                                          y1={45}
                                          x2={stemX}
                                          y2={17}
                                          stroke={isActive ? '#0284c7' : '#e4e4e7'}
                                          strokeWidth={1.8}
                                        />
                                        {nt.accent && (
                                          <path
                                            d={`M${cx - 5},6 L${cx + 5},10 L${cx - 5},14`}
                                            fill="none"
                                            stroke="#e4e4e7"
                                            strokeWidth={1.8}
                                            strokeLinecap="round"
                                          />
                                        )}
                                        <text
                                          x={cx}
                                          y={64}
                                          textAnchor="middle"
                                          fontSize="12"
                                          fontWeight="900"
                                          fill={handColor}
                                        >
                                          {displayHand}
                                        </text>
                                      </g>
                                    );
                                  })}

                                  {beamedIndices.length >= 2 && (() => {
                                    const sx = positions[beamedIndices[0]] + 4.8;
                                    const ex = positions[beamedIndices[beamedIndices.length - 1]] + 4.8;
                                    const has16 = beamedIndices.some((i) => bt.notes[i].fig === '16');
                                    return (
                                      <g>
                                        <rect x={sx - 0.8} y={17} width={ex - sx + 1.6} height={3.4} fill="#e4e4e7" />
                                        {has16 &&
                                          (() => {
                                            const y2 = 22.5;
                                            const segs: React.ReactNode[] = [];
                                            let runStart: number | null = null;
                                            beamedIndices.forEach((idx, p) => {
                                              const is16 = bt.notes[idx].fig === '16';
                                              if (is16 && runStart === null) runStart = p;
                                              const isLast = p === beamedIndices.length - 1;
                                              if ((!is16 || isLast) && runStart !== null) {
                                                const runEnd = is16 && isLast ? p : p - 1;
                                                const rx1 = positions[beamedIndices[runStart]] + 4.8;
                                                const rx2 = positions[beamedIndices[runEnd]] + 4.8;
                                                if (runStart === runEnd) {
                                                  const stubW = 9;
                                                  segs.push(
                                                    <rect
                                                      key={`ws-${p}`}
                                                      x={runStart === 0 ? rx1 : rx1 - stubW}
                                                      y={y2}
                                                      width={stubW}
                                                      height={3}
                                                      fill="#e4e4e7"
                                                    />
                                                  );
                                                } else {
                                                  segs.push(
                                                    <rect
                                                      key={`ws-${p}`}
                                                      x={rx1 - 0.8}
                                                      y={y2}
                                                      width={rx2 - rx1 + 1.6}
                                                      height={3}
                                                      fill="#e4e4e7"
                                                    />
                                                  );
                                                }
                                                runStart = null;
                                              }
                                            });
                                            return segs;
                                          })()}
                                      </g>
                                    );
                                  })()}

                                  {bt.tuplet && (
                                    <text
                                      x={(positions[0] + positions[positions.length - 1]) / 2 + 4}
                                      y={12}
                                      textAnchor="middle"
                                      fontSize="11"
                                      fontWeight="800"
                                      fontStyle="italic"
                                      fill="#e4e4e7"
                                    >
                                      {bt.tuplet}
                                    </text>
                                  )}
                                </g>
                              );
                            })}
                          </svg>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

        {/* DUAL-HAND POLYRHYTHM MODE */}
        {exercise.mode === 'dual' && exercise.rows && (
          <div className="space-y-2">
            {/* Column headers */}
            <div className="grid grid-cols-[1fr_2px_1fr] items-center pb-2 border-b border-zinc-800 text-center">
              <span className="text-xs sm:text-sm font-black text-rose-400 uppercase tracking-wider">
                {invertHands ? 'Mão Direita' : 'Mão Esquerda'}
              </span>
              <div className="h-4 bg-zinc-700" />
              <span className="text-xs sm:text-sm font-black text-sky-400 uppercase tracking-wider">
                {invertHands ? 'Mão Esquerda' : 'Mão Direita'}
              </span>
            </div>

            {exercise.rows.map((row, rowIdx) => {
              const isRowActive = activeDualState.rowIdx === rowIdx;
              const isRowLocked = lockedRowIdx === rowIdx;
              const leftBeat = invertHands ? row.right : row.left;
              const rightBeat = invertHands ? row.left : row.right;
              const showInvertHeader =
                rowIdx > 0 &&
                row.leftLabel &&
                row.leftLabel !== exercise.rows![rowIdx - 1].leftLabel;

              return (
                <React.Fragment key={rowIdx}>
                  {showInvertHeader && (
                    <div className="grid grid-cols-[1fr_2px_1fr] items-center pt-4 pb-1 border-t-2 border-dashed border-zinc-700 text-center">
                      <span className="text-xs font-black text-rose-400 uppercase tracking-wider">
                        {invertHands ? row.rightLabel : row.leftLabel} (Inversão)
                      </span>
                      <div className="h-4 bg-zinc-700" />
                      <span className="text-xs font-black text-sky-400 uppercase tracking-wider">
                        {invertHands ? row.leftLabel : row.rightLabel} (Inversão)
                      </span>
                    </div>
                  )}

                  <div
                    ref={(el) => {
                      dualRowRefs.current[rowIdx] = el;
                    }}
                    className={`relative w-full grid grid-cols-[1fr_2px_1fr] items-center rounded-xl border px-2 py-1 transition-all text-left ${
                      isRowActive
                        ? 'bg-sky-500/15 border-sky-400 shadow-sm'
                        : isRowLocked
                          ? 'bg-amber-500/15 border-amber-400'
                          : 'bg-transparent border-zinc-800/80 hover:border-sky-500/50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setLockedRowIdx((prev) => (prev === rowIdx ? null : rowIdx));
                      }}
                      title={isRowLocked ? 'Desativar loop desta linha' : 'Repetir apenas esta linha'}
                      className={`absolute top-1.5 right-1.5 p-1 rounded-md transition-colors ${
                        isRowLocked
                          ? 'bg-amber-500 text-white'
                          : 'text-zinc-400 hover:text-sky-600 hover:bg-sky-100'
                      }`}
                    >
                      <Repeat size={12} />
                    </button>
                    <div className="px-1">
                      {renderBeatSvg(
                        leftBeat,
                        180,
                        68,
                        isRowActive ? activeDualState.leftNoteIdx : -1,
                        '#e11d48'
                      )}
                    </div>
                    <div className="h-12 bg-zinc-700" />
                    <div className="px-1">
                      {renderBeatSvg(
                        rightBeat,
                        180,
                        68,
                        isRowActive ? activeDualState.rightNoteIdx : -1,
                        '#0284c7'
                      )}
                    </div>
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
