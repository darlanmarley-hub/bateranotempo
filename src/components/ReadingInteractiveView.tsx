import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Download,
  Heart,
  Loader2,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  READING_EXERCISES,
  type ReadingBeat,
  type ReadingExercise,
  type ReadingNote,
} from '../data/readingStudies';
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

interface FlatReadingStep {
  globalIdx: number;
  lineIdx: number;
  beatIdx: number;
  noteIdx: number;
  isBeatStart: boolean;
  isDownbeat: boolean;
  isTiedTarget: boolean;
  note: ReadingNote;
}

export interface ReadingInteractiveViewProps {
  items?: ReadingExercise[];
  badge?: string;
  title?: string;
  subtitle?: string;
  favoriteIds?: string[];
  onToggleFavorite?: (id: string) => void;
}

export default function ReadingInteractiveView({
  items = READING_EXERCISES,
  badge = '20 LEITURAS',
  title = 'Leitura Rítmica na Partitura',
  subtitle = 'Transcrição exata dos 20 vídeos de leitura com metrônomo e caixa acústica.',
  favoriteIds = [],
  onToggleFavorite,
}: ReadingInteractiveViewProps) {
  const [selectedId, setSelectedId] = useState<string>(items[0]?.id || READING_EXERCISES[0].id);
  const [bpm, setBpm] = useState<number>(items[0]?.defaultBpm || 75);
  const [isPlaying, setIsPlaying] = useState(false);
  const [countInBeat, setCountInBeat] = useState<number>(0);
  const [currentStepIdx, setCurrentStepIdx] = useState<number>(-1);
  const [clickEnabled, setClickEnabled] = useState(true);
  const [isOfflineReady, setIsOfflineReady] = useState(false);
  const [isDownloadingOffline, setIsDownloadingOffline] = useState(false);
  const [studySeconds, setStudySeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const snareForteRef = useRef<AudioBuffer | null>(null);
  const snareLeveRef = useRef<AudioBuffer | null>(null);
  const stepTimerRef = useRef<number | null>(null);
  const currentStepRef = useRef<number>(0);
  const bpmRef = useRef<number>(bpm);
  const clickEnabledRef = useRef<boolean>(clickEnabled);
  const lineRefs = useRef<Array<SVGSVGElement | null>>([]);
  const lastScrolledLineRef = useRef<number>(-1);

  useEffect(() => {
    bpmRef.current = bpm;
  }, [bpm]);

  useEffect(() => {
    clickEnabledRef.current = clickEnabled;
  }, [clickEnabled]);

  const exercise: ReadingExercise = useMemo(() => {
    return items.find((e) => e.id === selectedId) || items[0] || READING_EXERCISES[0];
  }, [items, selectedId]);

  useEffect(() => {
    if (!items.some((e) => e.id === selectedId) && items[0]) {
      setSelectedId(items[0].id);
      setBpm(items[0].defaultBpm);
    }
  }, [items, selectedId]);

  const flatSteps: FlatReadingStep[] = useMemo(() => {
    const list: FlatReadingStep[] = [];
    let globalIdx = 0;
    let prevTied = false;
    exercise.lines.forEach((line, lineIdx) => {
      line.beats.forEach((beat, beatIdx) => {
        beat.notes.forEach((note, noteIdx) => {
          const isTiedTarget = prevTied && !note.isRest;
          list.push({
            globalIdx: globalIdx++,
            lineIdx,
            beatIdx,
            noteIdx,
            isBeatStart: noteIdx === 0,
            isDownbeat: beatIdx === 0 && noteIdx === 0,
            isTiedTarget,
            note,
          });
          prevTied = Boolean(note.tiedToNext);
        });
      });
    });
    return list;
  }, [exercise]);

  // Preload acoustic snare samples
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
        // Fallback synth used automatically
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
        // Fallback synth used automatically
      }
    }
    return ctx;
  };

  // Offline cache check
  useEffect(() => {
    let active = true;
    getAllDownloadedAudioIds()
      .then((ids) => {
        if (!active) return;
        const ok =
          ids.includes('score-snare-forte') &&
          ids.includes('score-snare-leve');
        setIsOfflineReady(ok);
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

  // Study timer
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

  const stopPlayback = () => {
    if (stepTimerRef.current !== null) {
      window.clearTimeout(stepTimerRef.current);
      stepTimerRef.current = null;
    }
    setIsPlaying(false);
    setCountInBeat(0);
    setCurrentStepIdx(-1);
    currentStepRef.current = 0;
    lastScrolledLineRef.current = -1;
  };

  useEffect(() => {
    return () => {
      if (stepTimerRef.current !== null) window.clearTimeout(stepTimerRef.current);
    };
  }, []);

  // Stop when switching exercises
  useEffect(() => {
    stopPlayback();
  }, [selectedId]);

  const scheduleNextStep = () => {
    const idx = currentStepRef.current;
    if (idx < 0 || idx >= flatSteps.length) {
      currentStepRef.current = 0;
    }
    const step = flatSteps[currentStepRef.current];
    if (!step) return;

    const ctx = audioCtxRef.current;
    const beatSec = 60 / Math.max(20, bpmRef.current);
    const stepDurSec = step.note.dur * beatSec;

    if (ctx) {
      const now = ctx.currentTime + 0.015;
      if (clickEnabledRef.current && step.isBeatStart) {
        playMetronomeClick(ctx, now, step.isDownbeat);
      }
      if (!step.note.isRest && !step.isTiedTarget) {
        triggerRudimentAudioStep({
          ctx,
          val: step.note.accent ? 2 : 1,
          accented: Boolean(step.note.accent),
          stepDurationSec: stepDurSec,
          clickEnabled: false,
          isBeatStart: step.isBeatStart,
          isDownbeat: step.isDownbeat,
          snareForteBuffer: snareForteRef.current,
          snareLeveBuffer: snareLeveRef.current,
        });
      }
    }

    setCurrentStepIdx(step.globalIdx);

    if (step.lineIdx !== lastScrolledLineRef.current) {
      lastScrolledLineRef.current = step.lineIdx;
      const svgEl = lineRefs.current[step.lineIdx];
      if (svgEl) {
        svgEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }

    currentStepRef.current = (currentStepRef.current + 1) % flatSteps.length;
    stepTimerRef.current = window.setTimeout(scheduleNextStep, Math.max(20, stepDurSec * 1000));
  };

  const scheduleCountInBeat = (beatNum: number) => {
    const ctx = audioCtxRef.current;
    const beatSec = 60 / Math.max(20, bpmRef.current);

    if (beatNum > 4) {
      setCountInBeat(0);
      scheduleNextStep();
      return;
    }

    setCountInBeat(beatNum);
    if (ctx) {
      const now = ctx.currentTime + 0.015;
      playMetronomeClick(ctx, now, beatNum === 1);
    }

    stepTimerRef.current = window.setTimeout(
      () => scheduleCountInBeat(beatNum + 1),
      Math.max(50, beatSec * 1000)
    );
  };

  const handleTogglePlay = async () => {
    if (isPlaying) {
      stopPlayback();
      return;
    }
    await ensureAudioContext();
    currentStepRef.current = 0;
    setCurrentStepIdx(-1);
    setIsPlaying(true);
    scheduleCountInBeat(1);
  };

  // Precompute global step indices per line/beat/note for rendering highlights
  const stepIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    flatSteps.forEach((s) => {
      map.set(`${s.lineIdx}-${s.beatIdx}-${s.noteIdx}`, s.globalIdx);
    });
    return map;
  }, [flatSteps]);

  // SVG Layout constants
  const SVG_W = 860;
  const SVG_H = 112;
  const STAFF_Y = 68;
  const STEM_TOP_Y = 28;

  const renderRestGlyph = (cx: number, fig: ReadingNote['fig'], dotted?: boolean) => {
    if (fig === 'q') {
      return (
        <g transform={`translate(${cx - 4}, ${STAFF_Y - 14})`}>
          <path
            d="M2,0 L7,7 L2,13 L7,19 C3,21 2,24 5,27"
            fill="none"
            stroke="#18181b"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      );
    }
    if (fig === '8') {
      return (
        <g>
          <circle cx={cx - 2} cy={STAFF_Y - 5} r={2.8} fill="#18181b" />
          <path
            d={`M${cx - 1},${STAFF_Y - 5} Q${cx + 4},${STAFF_Y - 6} ${cx + 5},${STAFF_Y - 10} L${cx - 1},${STAFF_Y + 9}`}
            fill="none"
            stroke="#18181b"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          {dotted && <circle cx={cx + 8} cy={STAFF_Y - 5} r={2.2} fill="#18181b" />}
        </g>
      );
    }
    // 16th or 32nd rest
    return (
      <g>
        <circle cx={cx - 2} cy={STAFF_Y - 7} r={2.5} fill="#18181b" />
        <circle cx={cx - 3.5} cy={STAFF_Y + 1} r={2.5} fill="#18181b" />
        <path
          d={`M${cx - 1},${STAFF_Y - 7} Q${cx + 3},${STAFF_Y - 8} ${cx + 4},${STAFF_Y - 11} L${cx - 2},${STAFF_Y + 11}`}
          fill="none"
          stroke="#18181b"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        {dotted && <circle cx={cx + 8} cy={STAFF_Y - 5} r={2.2} fill="#18181b" />}
      </g>
    );
  };

  const beamCountForFig = (fig: ReadingNote['fig']) => {
    if (fig === '32') return 3;
    if (fig === '16') return 2;
    if (fig === '8') return 1;
    return 0;
  };

  const renderBeat = (
    beatData: ReadingBeat,
    lineIdx: number,
    beatIdx: number,
    beatX: number,
    beatW: number
  ) => {
    const notes = beatData.notes;
    // Position notes proportionally inside [beatX + pad, beatX + beatW - pad]
    const pad = Math.min(18, beatW * 0.12);
    const usableW = beatW - pad * 2;
    const positions: number[] = [];
    let accDur = 0;
    const totalDur = notes.reduce((s, x) => s + x.dur, 0) || 1;
    notes.forEach((nt) => {
      const centerFrac = (accDur + nt.dur * 0.35) / totalDur;
      positions.push(beatX + pad + centerFrac * usableW);
      accDur += nt.dur;
    });

    // Collect beamed groups
    const beamGroups = new Map<number, number[]>();
    notes.forEach((nt, idx) => {
      if (!nt.isRest && nt.beam !== undefined) {
        const arr = beamGroups.get(nt.beam) || [];
        arr.push(idx);
        beamGroups.set(nt.beam, arr);
      }
    });

    // Collect sub-tuplet groups (e.g., 3 inside mixed beat)
    const subTuplets = new Map<number, number[]>();
    notes.forEach((nt, idx) => {
      if (nt.subTuplet && nt.subTupletId !== undefined) {
        const arr = subTuplets.get(nt.subTupletId) || [];
        arr.push(idx);
        subTuplets.set(nt.subTupletId, arr);
      }
    });

    const firstStemX = positions[0] + 4.8;
    const lastStemX = positions[positions.length - 1] + 4.8;

    return (
      <g key={`b-${lineIdx}-${beatIdx}`}>
        {/* Active note highlight + heads + stems */}
        {notes.map((nt, noteIdx) => {
          const cx = positions[noteIdx];
          const globalIdx = stepIndexMap.get(`${lineIdx}-${beatIdx}-${noteIdx}`) ?? -1;
          const isActive = globalIdx === currentStepIdx;
          const stemX = cx + 4.8;
          const isBeamed = !nt.isRest && nt.beam !== undefined && (beamGroups.get(nt.beam)?.length || 0) > 1;

          return (
            <g key={`n-${noteIdx}`}>
              {isActive && (
                <rect
                  x={cx - 12}
                  y={STEM_TOP_Y - 12}
                  width={24}
                  height={STAFF_Y - STEM_TOP_Y + 30}
                  rx={6}
                  fill="rgba(225, 29, 72, 0.16)"
                  stroke="#e11d48"
                  strokeWidth={1.6}
                />
              )}

              {nt.isRest ? (
                renderRestGlyph(cx, nt.fig, nt.dotted)
              ) : (
                <>
                  {/* Notehead */}
                  <ellipse
                    cx={cx}
                    cy={STAFF_Y}
                    rx={5.3}
                    ry={3.9}
                    transform={`rotate(-18 ${cx} ${STAFF_Y})`}
                    fill={isActive ? '#e11d48' : '#18181b'}
                  />
                  {/* Augmentation dot */}
                  {nt.dotted && (
                    <circle
                      cx={cx + 9.2}
                      cy={STAFF_Y - 3.5}
                      r={2.1}
                      fill={isActive ? '#e11d48' : '#18181b'}
                    />
                  )}
                  {/* Stem */}
                  <line
                    x1={stemX}
                    y1={STAFF_Y - 1}
                    x2={stemX}
                    y2={STEM_TOP_Y}
                    stroke={isActive ? '#e11d48' : '#18181b'}
                    strokeWidth={1.7}
                  />
                  {/* Single flag if unbeamed 8th/16th/32nd */}
                  {!isBeamed && nt.fig !== 'q' && (
                    <path
                      d={`M${stemX},${STEM_TOP_Y} Q${stemX + 8},${STEM_TOP_Y + 6} ${stemX + 6},${STEM_TOP_Y + 14}`}
                      fill="none"
                      stroke={isActive ? '#e11d48' : '#18181b'}
                      strokeWidth={1.9}
                      strokeLinecap="round"
                    />
                  )}
                  {/* Accent '>' */}
                  {nt.accent && (
                    <path
                      d={`M${cx - 5},${STEM_TOP_Y - 14} L${cx + 5},${STEM_TOP_Y - 10} L${cx - 5},${STEM_TOP_Y - 6}`}
                      fill="none"
                      stroke="#18181b"
                      strokeWidth={1.8}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                  {/* Tie arc to next note */}
                  {nt.tiedToNext && (
                    <path
                      d={`M${cx + 3},${STAFF_Y + 8} Q${cx + 20},${STAFF_Y + 17} ${
                        noteIdx < notes.length - 1 ? positions[noteIdx + 1] - 3 : beatX + beatW + 10
                      },${STAFF_Y + 8}`}
                      fill="none"
                      stroke="#18181b"
                      strokeWidth={1.5}
                    />
                  )}
                </>
              )}
            </g>
          );
        })}

        {/* Beams */}
        {Array.from(beamGroups.entries()).map(([bgId, indices]) => {
          if (indices.length < 2) return null;
          const xStart = positions[indices[0]] + 4.8;
          const xEnd = positions[indices[indices.length - 1]] + 4.8;
          const maxBeams = Math.max(...indices.map((i) => beamCountForFig(notes[i].fig)));

          return (
            <g key={`bg-${bgId}`}>
              {/* Primary beam (level 0 = 8th) */}
              <rect
                x={xStart - 0.8}
                y={STEM_TOP_Y}
                width={xEnd - xStart + 1.6}
                height={3.6}
                fill="#18181b"
              />
              {/* Secondary & tertiary beams (level 1 = 16th, level 2 = 32nd) */}
              {Array.from({ length: maxBeams - 1 }, (_, levelIdx) => {
                const level = levelIdx + 2; // 2 for 16th, 3 for 32nd
                const yBeam = STEM_TOP_Y + (level - 1) * 5.6;
                // Render contiguous runs of notes having >= level beams
                const segments: React.ReactNode[] = [];
                let runStart: number | null = null;
                indices.forEach((idx, posInGroup) => {
                  const hasLevel = beamCountForFig(notes[idx].fig) >= level;
                  if (hasLevel && runStart === null) {
                    runStart = posInGroup;
                  }
                  const isLast = posInGroup === indices.length - 1;
                  if ((!hasLevel || isLast) && runStart !== null) {
                    const runEnd = hasLevel && isLast ? posInGroup : posInGroup - 1;
                    const sx = positions[indices[runStart]] + 4.8;
                    const ex = positions[indices[runEnd]] + 4.8;
                    if (runStart === runEnd) {
                      // Stub beam pointing inward
                      const stubW = 9;
                      const stubX = runStart === 0 ? sx : sx - stubW;
                      segments.push(
                        <rect
                          key={`sub-${level}-${runStart}`}
                          x={stubX}
                          y={yBeam}
                          width={stubW}
                          height={3.2}
                          fill="#18181b"
                        />
                      );
                    } else {
                      segments.push(
                        <rect
                          key={`sub-${level}-${runStart}`}
                          x={sx - 0.8}
                          y={yBeam}
                          width={ex - sx + 1.6}
                          height={3.2}
                          fill="#18181b"
                        />
                      );
                    }
                    runStart = null;
                  }
                });
                return segments;
              })}
            </g>
          );
        })}

        {/* Whole-beat tuplet number & bracket if needed */}
        {beatData.tuplet && (
          <g>
            {(notes.some((nt) => nt.isRest) || beatData.tuplet >= 5 || beatData.tuplet === 2 || beatData.tuplet === 4) && (
              <path
                d={`M${positions[0] - 4},${STEM_TOP_Y - 6} L${positions[0] - 4},${STEM_TOP_Y - 12} L${
                  (positions[0] + positions[positions.length - 1]) / 2 - 8
                },${STEM_TOP_Y - 12} M${
                  (positions[0] + positions[positions.length - 1]) / 2 + 8
                },${STEM_TOP_Y - 12} L${positions[positions.length - 1] + 6},${STEM_TOP_Y - 12} L${
                  positions[positions.length - 1] + 6
                },${STEM_TOP_Y - 6}`}
                fill="none"
                stroke="#18181b"
                strokeWidth={1.3}
              />
            )}
            <text
              x={(firstStemX + lastStemX) / 2 - (notes.some((nt) => nt.isRest) ? 4 : 0)}
              y={STEM_TOP_Y - 8}
              textAnchor="middle"
              fontSize="12"
              fontWeight="800"
              fontStyle="italic"
              fill="#18181b"
            >
              {beatData.tuplet}
            </text>
          </g>
        )}

        {/* Sub-tuplet labels (e.g., '3' over 16th-triplet inside a mixed beat) */}
        {Array.from(subTuplets.entries()).map(([subId, indices]) => {
          const sx = positions[indices[0]] + 4.8;
          const ex = positions[indices[indices.length - 1]] + 4.8;
          return (
            <text
              key={`st-${subId}`}
              x={(sx + ex) / 2}
              y={STEM_TOP_Y - 6}
              textAnchor="middle"
              fontSize="11"
              fontWeight="800"
              fontStyle="italic"
              fill="#18181b"
            >
              {notes[indices[0]].subTuplet}
            </text>
          );
        })}
      </g>
    );
  };

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* CONTROLS BAR (Rose Theme) */}
      <div className="bg-gradient-to-br from-zinc-900 via-rose-950/35 to-zinc-900 border border-rose-500/30 rounded-2xl sm:rounded-3xl p-3 sm:p-5 shadow-lg space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[11px] font-black tracking-wider uppercase">
              {badge}
            </span>
            <div>
              <h3 className="text-sm sm:text-base font-black text-white leading-tight">{title}</h3>
              <p className="text-[11px] sm:text-xs text-zinc-400">{subtitle}</p>
            </div>
          </div>
        </div>

        {/* Selector + Favorite */}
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
              className="w-full h-11 bg-zinc-950 border border-zinc-800 rounded-xl pl-3.5 pr-9 text-sm sm:text-base font-extrabold text-white focus:outline-none focus:ring-2 focus:ring-rose-500 appearance-none truncate"
            >
              {items.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  #{ex.number.toString().padStart(2, '0')} — {ex.name} ({ex.ptName})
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

        {/* Transport & BPM */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleTogglePlay}
              className={`h-10 px-4 rounded-xl font-black text-xs sm:text-sm flex items-center gap-2 transition-all active:scale-95 ${
                isPlaying
                  ? 'bg-red-500 hover:bg-red-400 text-white shadow-[0_0_16px_rgba(239,68,68,0.4)]'
                  : 'bg-rose-500 hover:bg-rose-400 text-white shadow-[0_0_16px_rgba(244,63,94,0.35)]'
              }`}
            >
              {isPlaying ? <Pause size={16} /> : <Play size={16} fill="currentColor" />}
              {isPlaying ? 'PARAR' : 'TOCAR'}
            </button>

            {countInBeat > 0 && (
              <div className="h-10 px-3 rounded-xl bg-rose-500/20 border border-rose-500/50 text-rose-300 font-black text-xs sm:text-sm flex items-center gap-1.5 animate-pulse">
                <span>Contagem:</span>
                <span className="text-white text-sm sm:text-base tabular-nums">{countInBeat}</span>
                <span className="text-rose-400/80">/ 4</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setClickEnabled((v) => !v)}
              className={`h-10 px-3 rounded-xl font-bold text-xs flex items-center gap-1.5 border transition-colors ${
                clickEnabled
                  ? 'bg-zinc-800 border-rose-500/40 text-rose-300'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-500'
              }`}
            >
              {clickEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
              Click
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
                className="w-20 sm:w-28 accent-rose-500 cursor-pointer"
              />
              <span className="text-xs font-black text-rose-400 tabular-nums whitespace-nowrap">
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
            <Clock size={14} className="text-rose-400" />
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

      {/* SHEET MUSIC CARD */}
      <div className="bg-white rounded-2xl sm:rounded-3xl p-3 sm:p-6 shadow-xl border border-zinc-200 overflow-x-auto">
        <div className="min-w-[540px] space-y-2">
          <div className="flex items-center justify-between border-b border-zinc-200 pb-2 mb-2">
            <div>
              <h4 className="text-base sm:text-lg font-black text-zinc-900">
                {exercise.name} — {exercise.ptName}
              </h4>
              <p className="text-xs text-zinc-500 font-semibold">
                Compasso {exercise.timeSignature} • Andamento sugerido: {exercise.defaultBpm} BPM
              </p>
            </div>
            <span className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-rose-100 text-rose-700">
              {exercise.lines.length} linhas
            </span>
          </div>

          {exercise.lines.map((line, lineIdx) => {
            const isFirst = lineIdx === 0;
            const isLast = lineIdx === exercise.lines.length - 1;
            const startX = isFirst ? 68 : 26;
            const endX = SVG_W - 22;
            const beatW = (endX - startX) / 4;
            const [num, den] = exercise.timeSignature.split('/');

            return (
              <svg
                key={`line-${lineIdx}`}
                ref={(el) => {
                  lineRefs.current[lineIdx] = el;
                }}
                viewBox={`0 0 ${SVG_W} ${SVG_H}`}
                className="w-full h-auto block select-none"
              >
                {/* Single percussion staff line */}
                <line
                  x1={16}
                  y1={STAFF_Y}
                  x2={SVG_W - 16}
                  y2={STAFF_Y}
                  stroke="#52525b"
                  strokeWidth={1.3}
                />

                {/* Left barline / repeat start */}
                <line
                  x1={16}
                  y1={STAFF_Y - 18}
                  x2={16}
                  y2={STAFF_Y + 18}
                  stroke="#18181b"
                  strokeWidth={line.repeat ? 3 : 1.8}
                />
                {line.repeat && (
                  <>
                    <line
                      x1={21}
                      y1={STAFF_Y - 18}
                      x2={21}
                      y2={STAFF_Y + 18}
                      stroke="#18181b"
                      strokeWidth={1.3}
                    />
                    <circle cx={27} cy={STAFF_Y - 7} r={2.2} fill="#18181b" />
                    <circle cx={27} cy={STAFF_Y + 7} r={2.2} fill="#18181b" />
                  </>
                )}

                {/* Time signature on line 1 */}
                {isFirst && (
                  <g>
                    <text
                      x={44}
                      y={STAFF_Y - 3}
                      textAnchor="middle"
                      fontSize="19"
                      fontWeight="900"
                      fill="#18181b"
                    >
                      {num}
                    </text>
                    <text
                      x={44}
                      y={STAFF_Y + 16}
                      textAnchor="middle"
                      fontSize="19"
                      fontWeight="900"
                      fill="#18181b"
                    >
                      {den}
                    </text>
                  </g>
                )}

                {/* 4 Beats */}
                {line.beats.map((b, beatIdx) =>
                  renderBeat(b, lineIdx, beatIdx, startX + beatIdx * beatW, beatW)
                )}

                {/* Right barline / repeat end / final double bar */}
                {line.repeat ? (
                  <>
                    <circle cx={SVG_W - 27} cy={STAFF_Y - 7} r={2.2} fill="#18181b" />
                    <circle cx={SVG_W - 27} cy={STAFF_Y + 7} r={2.2} fill="#18181b" />
                    <line
                      x1={SVG_W - 21}
                      y1={STAFF_Y - 18}
                      x2={SVG_W - 21}
                      y2={STAFF_Y + 18}
                      stroke="#18181b"
                      strokeWidth={1.3}
                    />
                    <line
                      x1={SVG_W - 16}
                      y1={STAFF_Y - 18}
                      x2={SVG_W - 16}
                      y2={STAFF_Y + 18}
                      stroke="#18181b"
                      strokeWidth={3}
                    />
                  </>
                ) : isLast ? (
                  <>
                    <line
                      x1={SVG_W - 22}
                      y1={STAFF_Y - 18}
                      x2={SVG_W - 22}
                      y2={STAFF_Y + 18}
                      stroke="#18181b"
                      strokeWidth={1.4}
                    />
                    <line
                      x1={SVG_W - 16}
                      y1={STAFF_Y - 18}
                      x2={SVG_W - 16}
                      y2={STAFF_Y + 18}
                      stroke="#18181b"
                      strokeWidth={3.5}
                    />
                  </>
                ) : (
                  <line
                    x1={SVG_W - 16}
                    y1={STAFF_Y - 18}
                    x2={SVG_W - 16}
                    y2={STAFF_Y + 18}
                    stroke="#18181b"
                    strokeWidth={1.8}
                  />
                )}
              </svg>
            );
          })}
        </div>
      </div>
    </div>
  );
}
