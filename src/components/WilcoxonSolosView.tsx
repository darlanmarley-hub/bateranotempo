import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Clock,
  Download,
  FlipHorizontal,
  Heart,
  ListOrdered,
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
  WILCOXON_SOLOS,
  type WilcoxonNote,
  type WilcoxonSolo,
} from '../data/wilcoxonSolos';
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

interface FlatNote {
  globalIdx: number;
  measureIdx: number;
  beatInMeasure: 1 | 2;
  isBeatStart: boolean;
  beatDurSum: number;
  note: WilcoxonNote;
}

export interface WilcoxonSolosViewProps {
  favoriteIds?: string[];
  onToggleFavorite?: (id: string) => void;
}

export default function WilcoxonSolosView({
  favoriteIds = [],
  onToggleFavorite,
}: WilcoxonSolosViewProps = {}) {
  const [selectedNumber, setSelectedNumber] = useState<number>(1);
  const [bpm, setBpm] = useState<number>(WILCOXON_SOLOS[0].defaultBpm);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentNoteIdx, setCurrentNoteIdx] = useState<number>(-1);
  const [clickEnabled, setClickEnabled] = useState(true);
  const [invertHands, setInvertHands] = useState(false);
  const [isOfflineReady, setIsOfflineReady] = useState(false);
  const [isDownloadingOffline, setIsDownloadingOffline] = useState(false);
  const [studySeconds, setStudySeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [bottomSlot, setBottomSlot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setBottomSlot(document.getElementById('bottom-nav-slot'));
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    setIsMobile(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const snareForteRef = useRef<AudioBuffer | null>(null);
  const snareLeveRef = useRef<AudioBuffer | null>(null);
  const stepTimerRef = useRef<number | null>(null);
  const bpmHoldTimeoutRef = useRef<number | null>(null);
  const bpmHoldIntervalRef = useRef<number | null>(null);
  const currentNoteRef = useRef<number>(0);
  const resumeStepRef = useRef<number>(0);
  const rowRefs = useRef<Array<SVGSVGElement | null>>([]);
  const lastScrolledRowRef = useRef<number>(-1);

  const solo: WilcoxonSolo = useMemo(() => {
    return (
      WILCOXON_SOLOS.find((s) => s.number === selectedNumber) ||
      WILCOXON_SOLOS[0]
    );
  }, [selectedNumber]);

  // Flatten solo notes for sequential playback & indexing
  const flatNotes: FlatNote[] = useMemo(() => {
    const list: FlatNote[] = [];
    let globalIdx = 0;
    solo.measures.forEach((m, measureIdx) => {
      const b1Sum = m.beat1.reduce((acc, item) => acc + item.dur, 0) || 4;
      const b2Sum = m.beat2.reduce((acc, item) => acc + item.dur, 0) || 4;
      m.beat1.forEach((note, idx) => {
        list.push({
          globalIdx: globalIdx++,
          measureIdx,
          beatInMeasure: 1,
          isBeatStart: idx === 0,
          beatDurSum: b1Sum,
          note,
        });
      });
      m.beat2.forEach((note, idx) => {
        list.push({
          globalIdx: globalIdx++,
          measureIdx,
          beatInMeasure: 2,
          isBeatStart: idx === 0,
          beatDurSum: b2Sum,
          note,
        });
      });
    });
    return list;
  }, [solo]);

  // Linear playback sequence (no ritornelo repeats) looping back to start
  const playbackSequence: FlatNote[] = useMemo(() => {
    return flatNotes;
  }, [flatNotes]);

  const [selectMeasureMode, setSelectMeasureMode] = useState(false);

  const bpmRef = useRef(bpm);
  const clickRef = useRef(clickEnabled);
  const invertRef = useRef(invertHands);
  const playbackSequenceRef = useRef(playbackSequence);

  useEffect(() => {
    bpmRef.current = bpm;
  }, [bpm]);

  useEffect(() => {
    clickRef.current = clickEnabled;
  }, [clickEnabled]);

  useEffect(() => {
    invertRef.current = invertHands;
  }, [invertHands]);

  useEffect(() => {
    playbackSequenceRef.current = playbackSequence;
  }, [playbackSequence]);

  // Load real acoustic snare buffers
  useEffect(() => {
    const loadBuffers = async () => {
      try {
        const downloaded = await getAllDownloadedAudioIds();
        if (
          downloaded.includes('score-snare-forte') &&
          downloaded.includes('score-snare-leve')
        ) {
          setIsOfflineReady(true);
        }

        const AudioCtx =
          window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = audioCtxRef.current || new AudioCtx();
        audioCtxRef.current = ctx;

        const fetchDecode = async (cacheId: string, url: string) => {
          const playableUrl = await getPlayableAudioUrl(cacheId, url);
          const res = await fetch(playableUrl);
          if (!res.ok) return null;
          const ab = await res.arrayBuffer();
          return await ctx.decodeAudioData(ab);
        };

        const [forte, leve] = await Promise.all([
          fetchDecode('score-snare-forte', '/inward-paradiddle/caixa-forte.wav'),
          fetchDecode('score-snare-leve', '/inward-paradiddle/caixa-leve.wav'),
        ]);
        snareForteRef.current = forte;
        snareLeveRef.current = leve;
      } catch {
        // Fallback synthesis handles missing samples gracefully
      }
    };
    loadBuffers();

    return () => {
      if (stepTimerRef.current) clearTimeout(stepTimerRef.current);
    };
  }, []);

  // Study timer
  useEffect(() => {
    if (!isPlaying && !timerRunning) return;
    const interval = window.setInterval(() => {
      setStudySeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isPlaying, timerRunning]);

  const formatStudyTime = (totalSec: number) => {
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const mm = mins.toString().padStart(2, '0');
    const ss = secs.toString().padStart(2, '0');
    return hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`;
  };

  const handleToggleOfflineDownload = async () => {
    if (isDownloadingOffline) return;
    if (isOfflineReady) {
      await Promise.all([
        removeOfflineAudio('score-snare-forte'),
        removeOfflineAudio('score-snare-leve'),
      ]);
      setIsOfflineReady(false);
      return;
    }

    setIsDownloadingOffline(true);
    try {
      const [ok1, ok2] = await Promise.all([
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
      if (ok1 && ok2) {
        setIsOfflineReady(true);
      } else {
        alert(
          'Não foi possível salvar os áudios para uso offline. Verifique a conexão.'
        );
      }
    } finally {
      setIsDownloadingOffline(false);
    }
  };

  const ensureAudioContext = async () => {
    if (!audioCtxRef.current) {
      const AudioCtx =
        window.AudioContext || (window as any).webkitAudioContext;
      audioCtxRef.current = new AudioCtx();
    }
    if (audioCtxRef.current.state === 'suspended') {
      await audioCtxRef.current.resume();
    }
    return audioCtxRef.current;
  };

  const triggerNote = (flat: FlatNote, scheduleTime?: number) => {
    const ctx = audioCtxRef.current;
    if (!ctx) return;
    const beatWeight =
      solo.timeSignature === '3/8' ? (flat.beatInMeasure === 1 ? 2 : 1) : 1;
    const stepSec =
      (60 * beatWeight) / bpmRef.current / (flat.beatDurSum || 4);
    const totalSec = stepSec * flat.note.dur;

    // Closed roll (2 or 3 slashes): play strokes matching stickingText length (e.g. RL, LRL, RLRL, LRLRL)
    if (flat.note.rollSlashes === 2 || flat.note.rollSlashes === 3) {
      const strokeCount =
        flat.note.stickingText && flat.note.stickingText.length >= 2
          ? flat.note.stickingText.length
          : 4;
      const subSec = totalSec / strokeCount;
      const baseTime = scheduleTime ?? ctx.currentTime;
      for (let k = 0; k < strokeCount; k++) {
        triggerRudimentAudioStep({
          ctx,
          val: flat.note.val,
          diddle: undefined,
          accented: Boolean(flat.note.acc),
          stepDurationSec: subSec,
          clickEnabled: k === 0 && clickRef.current,
          isBeatStart: k === 0 && flat.isBeatStart,
          isDownbeat: k === 0 && flat.isBeatStart && flat.beatInMeasure === 1,
          snareForteBuffer: snareForteRef.current,
          snareLeveBuffer: snareLeveRef.current,
          scheduleTime: baseTime + k * subSec,
        });
      }
      return;
    }

    triggerRudimentAudioStep({
      ctx,
      val: flat.note.val,
      diddle: flat.note.diddle,
      accented: Boolean(flat.note.acc),
      stepDurationSec: totalSec,
      clickEnabled: clickRef.current,
      isBeatStart: flat.isBeatStart,
      isDownbeat: flat.isBeatStart && flat.beatInMeasure === 1,
      snareForteBuffer: snareForteRef.current,
      snareLeveBuffer: snareLeveRef.current,
      scheduleTime,
    });
  };

  // Reset playback position when switching lesson
  useEffect(() => {
    resumeStepRef.current = 0;
    currentNoteRef.current = 0;
    setCurrentNoteIdx(-1);
  }, [selectedNumber]);

  // Web Audio lookahead scheduler (sample-accurate timing immune to React/UI jitter)
  useEffect(() => {
    if (!isPlaying) {
      if (stepTimerRef.current) clearInterval(stepTimerRef.current);
      return;
    }

    const ctx = audioCtxRef.current;
    if (!ctx) return;

    let cancelled = false;
    const initialList = playbackSequenceRef.current;
    currentNoteRef.current =
      resumeStepRef.current >= 0 && resumeStepRef.current < initialList.length
        ? resumeStepRef.current
        : 0;

    const LOOKAHEAD_SEC = 0.12;
    const SCHEDULE_INTERVAL_MS = 20;
    let nextTime = ctx.currentTime + 0.04;
    let countBeat = 1;
    let schedulingDone = false;
    let endTime = 0;
    const visualQueue: Array<{ time: number; globalIdx: number }> = [];
    let lastVisualIdx = -1;
    let rafId = 0;

    const scheduler = () => {
      if (cancelled || schedulingDone) return;
      // If tab was backgrounded and audio clock drifted far ahead, re-sync cleanly
      if (ctx.currentTime - nextTime > 0.25) {
        nextTime = ctx.currentTime + 0.04;
        visualQueue.length = 0;
      }

      while (nextTime < ctx.currentTime + LOOKAHEAD_SEC) {
        const countLimit = solo.timeSignature === '3/8' ? 3 : 2;
        if (countBeat <= countLimit) {
          playMetronomeClick(ctx, nextTime, countBeat === 1);
          countBeat += 1;
          nextTime += 60 / bpmRef.current;
          continue;
        }

        const list = playbackSequenceRef.current;
        if (list.length === 0 || currentNoteRef.current >= list.length) {
          schedulingDone = true;
          endTime = nextTime;
          break;
        }

        const item = list[currentNoteRef.current];
        triggerNote(item, nextTime);
        visualQueue.push({ time: nextTime, globalIdx: item.globalIdx });
        currentNoteRef.current += 1;

        const beatWeight =
          solo.timeSignature === '3/8' ? (item.beatInMeasure === 1 ? 2 : 1) : 1;
        const stepSec =
          (60 * beatWeight) / bpmRef.current / (item.beatDurSum || 4);
        nextTime += stepSec * item.note.dur;
      }
    };

    const renderVisuals = () => {
      if (cancelled) return;
      const now = ctx.currentTime;
      let latestIdx: number | null = null;
      while (visualQueue.length > 0 && visualQueue[0].time <= now) {
        latestIdx = visualQueue.shift()!.globalIdx;
      }
      if (latestIdx !== null && latestIdx !== lastVisualIdx) {
        lastVisualIdx = latestIdx;
        resumeStepRef.current = latestIdx;
        setCurrentNoteIdx(latestIdx);
      }
      if (schedulingDone && visualQueue.length === 0 && now >= endTime) {
        resumeStepRef.current = 0;
        currentNoteRef.current = 0;
        setCurrentNoteIdx(-1);
        setIsPlaying(false);
        return;
      }
      rafId = window.requestAnimationFrame(renderVisuals);
    };

    scheduler();
    stepTimerRef.current = window.setInterval(scheduler, SCHEDULE_INTERVAL_MS);
    rafId = window.requestAnimationFrame(renderVisuals);

    return () => {
      cancelled = true;
      if (stepTimerRef.current) clearInterval(stepTimerRef.current);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isPlaying]);

  // Auto-scroll page smoothly to keep the active reading row visible
  useEffect(() => {
    if (!isPlaying || currentNoteIdx < 0) {
      lastScrolledRowRef.current = -1;
      return;
    }
    const flat = flatNotes[currentNoteIdx];
    if (!flat) return;
    const activeRowIdx = isMobile
      ? flat.measureIdx
      : Math.floor(flat.measureIdx / 2);
    if (activeRowIdx !== lastScrolledRowRef.current) {
      lastScrolledRowRef.current = activeRowIdx;
      const rowEl = rowRefs.current[activeRowIdx];
      if (rowEl) {
        rowEl.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }
    }
  }, [isPlaying, currentNoteIdx, flatNotes]);

  const handleTogglePlay = async () => {
    await ensureAudioContext();
    setSelectMeasureMode(false);
    setIsPlaying((prev) => !prev);
  };

  const handleToggleSelectMeasureMode = () => {
    setSelectMeasureMode((prev) => {
      const next = !prev;
      if (next) {
        if (isPlaying) {
          setIsPlaying(false);
        }
        const targetIdx = currentNoteIdx >= 0 ? currentMeasureIdx : 0;
        const targetGlobalIdx = measureStartGlobal[targetIdx] ?? 0;
        resumeStepRef.current = targetGlobalIdx;
        currentNoteRef.current = targetGlobalIdx;
        setCurrentNoteIdx(targetGlobalIdx);
      }
      return next;
    });
  };

  const stopBpmHold = () => {
    if (bpmHoldTimeoutRef.current !== null) {
      clearTimeout(bpmHoldTimeoutRef.current);
      bpmHoldTimeoutRef.current = null;
    }
    if (bpmHoldIntervalRef.current !== null) {
      clearInterval(bpmHoldIntervalRef.current);
      bpmHoldIntervalRef.current = null;
    }
  };

  const startBpmHold = (delta: 1 | -1) => {
    setBpm((b) => Math.max(20, Math.min(200, b + delta)));
    void ensureAudioContext().then((ctx) => {
      playBpmStepBeep(ctx, delta > 0);
    });
    stopBpmHold();
    bpmHoldTimeoutRef.current = window.setTimeout(() => {
      bpmHoldIntervalRef.current = window.setInterval(() => {
        setBpm((b) => Math.max(20, Math.min(200, b + delta)));
      }, 55);
    }, 320);
  };

  useEffect(() => {
    return stopBpmHold;
  }, []);

  const measureStartGlobal = useMemo(() => {
    const starts: number[] = [];
    let running = 0;
    solo.measures.forEach((m) => {
      starts.push(running);
      running += m.beat1.length + m.beat2.length;
    });
    return starts;
  }, [solo]);

  const currentMeasureIdx =
    currentNoteIdx >= 0 && flatNotes[currentNoteIdx]
      ? flatNotes[currentNoteIdx].measureIdx
      : 0;

  const activeExerciseLabel = useMemo(() => {
    for (let i = currentMeasureIdx; i >= 0; i--) {
      if (solo.measures[i]?.label) return solo.measures[i].label;
    }
    return `Compasso ${currentMeasureIdx + 1}`;
  }, [solo, currentMeasureIdx]);

  const activeMeasureBadge = activeExerciseLabel
    .replace(/\.$/, '')
    .replace(/^Compasso\s+/, '');

  const handleSeekMeasure = (targetMeasureIdx: number) => {
    const clamped = Math.max(0, Math.min(solo.measures.length - 1, targetMeasureIdx));
    const targetGlobalIdx = measureStartGlobal[clamped] ?? 0;
    resumeStepRef.current = targetGlobalIdx;
    currentNoteRef.current = targetGlobalIdx;
    setCurrentNoteIdx(targetGlobalIdx);

    const targetRowIdx = isMobile ? clamped : Math.floor(clamped / 2);
    lastScrolledRowRef.current = targetRowIdx;
    const rowEl = rowRefs.current[targetRowIdx];
    if (rowEl) {
      rowEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const getHandLabel = (hand: 'R' | 'L') => {
    if (!invertHands) return hand;
    return hand === 'R' ? 'L' : 'R';
  };

  // 1 measure per row on mobile, 2 measures per row on desktop
  const measuresPerRow = isMobile ? 1 : 2;
  const measureRows = useMemo(() => {
    const rows: Array<{
      rowIdx: number;
      items: Array<{ measureIdx: number; startGlobalIdx: number }>;
    }> = [];

    const measureStartGlobal: number[] = [];
    let running = 0;
    solo.measures.forEach((m) => {
      measureStartGlobal.push(running);
      running += m.beat1.length + m.beat2.length;
    });

    for (let i = 0; i < solo.measures.length; i += measuresPerRow) {
      const group = [
        { measureIdx: i, startGlobalIdx: measureStartGlobal[i] },
      ];
      if (measuresPerRow === 2 && i + 1 < solo.measures.length) {
        group.push({
          measureIdx: i + 1,
          startGlobalIdx: measureStartGlobal[i + 1],
        });
      }
      rows.push({ rowIdx: Math.floor(i / measuresPerRow), items: group });
    }
    return rows;
  }, [solo, measuresPerRow]);

  const svgWidth = isMobile ? 380 : 600;
  const svgHeight = 142;
  const staffLeft = 20;
  const staffRight = isMobile ? 366 : 586;
  const staffLinesY = [35, 49, 63, 77, 91];
  const snareY = 56;
  const beamY = 14;

  const renderBeat = (
    notes: WilcoxonNote[],
    beatStartX: number,
    beatWidth: number,
    baseGlobalIdx: number,
    isBeat2 = false
  ) => {
    const hasThirdBeam =
      (solo.timeSignature === '3/8' && isBeat2 && notes.length === 4) ||
      notes.some((n) => (n.beams ?? 0) >= 3);
    // Compute X positions proportional to beat duration sum (4 for 16ths, 6 for triplet-6)
    const beatDurSum = notes.reduce((acc, item) => acc + item.dur, 0) || 4;
    const isDoubleTriplet =
      notes[0]?.tuplet33 ||
      (solo.timeSignature !== '6/8' &&
        solo.timeSignature !== '2/2' &&
        notes.length === 6 &&
        beatDurSum === 6);
    const xs: number[] = [];
    let cursor = 0;
    notes.forEach((note) => {
      xs.push(beatStartX + (cursor / beatDurSum) * beatWidth);
      cursor += note.dur;
    });

    const nonRestIndices = notes
      .map((n, idx) => (n.val !== 0 ? idx : -1))
      .filter((idx) => idx !== -1);
    const hasBeam =
      nonRestIndices.length > 1 &&
      notes.some((n) => n.val !== 0 && n.beams !== 0);
    const firstStemX = nonRestIndices.length > 0 ? xs[nonRestIndices[0]] + 6 : xs[0] + 6;
    const lastStemX =
      nonRestIndices.length > 0
        ? xs[nonRestIndices[nonRestIndices.length - 1]] + 6
        : xs[xs.length - 1] + 6;

    return (
      <g>
        {/* Stems */}
        {notes.map((note, idx) => {
          if (note.val === 0) return null;
          const gIdx = baseGlobalIdx + idx;
          const x = xs[idx];
          const stemX = x + 6;
          const isCurrent = currentNoteIdx === gIdx;
          return (
            <line
              key={`stem-${gIdx}`}
              x1={stemX}
              y1={snareY - 2}
              x2={stemX}
              y2={beamY}
              stroke={isCurrent ? '#eab308' : '#e4e4e7'}
              strokeWidth="1.8"
            />
          );
        })}

        {/* Primary beam for beat */}
        {hasBeam && (
          <line
            x1={firstStemX}
            y1={beamY}
            x2={lastStemX}
            y2={beamY}
            stroke="#e4e4e7"
            strokeWidth="3.8"
            strokeLinecap="round"
          />
        )}

        {/* Triplet '3  3' markers for 6-note triplet beats */}
        {isDoubleTriplet && (
          <>
            <text
              x={(xs[0] + xs[2]) / 2 + 6}
              y={beamY - 4}
              textAnchor="middle"
              fontSize="10"
              fontWeight="900"
              fill="#a1a1aa"
            >
              3
            </text>
            <text
              x={(xs[3] + xs[5]) / 2 + 6}
              y={beamY - 4}
              textAnchor="middle"
              fontSize="10"
              fontWeight="900"
              fill="#a1a1aa"
            >
              3
            </text>
          </>
        )}

        {/* Triplet '3' marker for 3-note triplet groups (3/8 or 2/4 eighth triplets or 2/2 quarter triplets) */}
        {notes.length === 3 && beatDurSum === 3 && (
          <text
            x={(xs[0] + xs[2]) / 2 + 6}
            y={beamY - 4}
            textAnchor="middle"
            fontSize="10"
            fontWeight="900"
            fill="#a1a1aa"
          >
            3
          </text>
        )}
        {notes.length === 5 && beatDurSum === 12 && (
          <text
            x={(xs[2] + xs[4]) / 2 + 6}
            y={beamY - 4}
            textAnchor="middle"
            fontSize="10"
            fontWeight="900"
            fill="#a1a1aa"
          >
            3
          </text>
        )}

        {/* Tuplet '8' / '10' marker for 8- or 10-note groups in 6/8, or '5'/'6'/'7'/'10'/'12'/'14' in 2/2 */}
        {!isDoubleTriplet &&
          ((solo.timeSignature === '6/8' && (notes.length === 8 || notes.length === 10)) ||
          (solo.timeSignature === '2/2' &&
            (notes.length === 5 ||
              notes.length === 6 ||
              notes.length === 7 ||
              notes.length === 10 ||
              notes.length === 12 ||
              notes.length === 14))) && (
            <text
              x={(xs[0] + xs[notes.length - 1]) / 2 + 6}
              y={beamY - 4}
              textAnchor="middle"
              fontSize="10"
              fontWeight="900"
              fill="#a1a1aa"
            >
              {notes.length}
            </text>
          )}

        {/* Secondary (16th) & tertiary (32nd / fusa) beams */}
        {hasBeam &&
          (solo.keep16thBeams || notes.length >= 7) &&
          (hasThirdBeam ? [6, 12] : [6]).map((beamOffset) => {
            const minBeams = beamOffset === 12 ? 3 : 2;
            const isBeamed = (n: WilcoxonNote) =>
              n.val !== 0 && (n.beams ? n.beams >= minBeams : n.dur === 1);
            return notes.map((note, idx) => {
              if (!isBeamed(note)) return null;
              const prevIsBeamed = idx > 0 && isBeamed(notes[idx - 1]);
              const nextIsBeamed =
                idx < notes.length - 1 && isBeamed(notes[idx + 1]);
              if (nextIsBeamed) {
                return (
                  <line
                    key={`sec-${beamOffset}-${baseGlobalIdx}-${idx}`}
                    x1={xs[idx] + 6}
                    y1={beamY + beamOffset}
                    x2={xs[idx + 1] + 6}
                    y2={beamY + beamOffset}
                    stroke="#e4e4e7"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />
                );
              }
              if (!prevIsBeamed && !nextIsBeamed) {
                const dir =
                  idx === notes.length - 1 ||
                    (idx > 0 && notes[idx - 1].val !== 0)
                    ? -10
                    : 10;
                return (
                  <line
                    key={`stub-${beamOffset}-${baseGlobalIdx}-${idx}`}
                    x1={xs[idx] + 6}
                    y1={beamY + beamOffset}
                    x2={xs[idx] + 6 + dir}
                    y2={beamY + beamOffset}
                    stroke="#e4e4e7"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />
                );
              }
              return null;
            });
          })}

        {/* Notes, Flams, Accents, Sticking */}
        {notes.map((note, idx) => {
          const gIdx = baseGlobalIdx + idx;
          const x = xs[idx];
          const isCurrent = currentNoteIdx === gIdx;
          const noteColor = isCurrent ? '#eab308' : '#f4f4f5';
          const hand = getHandLabel(note.hand);
          const hasAccent = Boolean(note.acc);

          return (
            <g key={`note-${gIdx}`}>
              <rect x={x - 14} y={0} width={28} height={136} fill="transparent" />

              {isCurrent && (
                <rect
                  x={x - 12}
                  y={12}
                  width={24}
                  height={120}
                  rx={6}
                  fill="rgba(234, 179, 8, 0.14)"
                  stroke="rgba(234, 179, 8, 0.45)"
                  strokeWidth="1"
                />
              )}

              {hasAccent && (
                <path
                  d={`M ${x - 4.5} 2 L ${x + 4.5} 5.2 L ${x - 4.5} 8.4`}
                  fill="none"
                  stroke="#eab308"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {note.val === 4 && (
                <g>
                  <ellipse
                    cx={x - 9.5}
                    cy={snareY - 2}
                    rx={3.2}
                    ry={2.2}
                    transform={`rotate(-20 ${x - 9.5} ${snareY - 2})`}
                    fill={noteColor}
                  />
                  <line
                    x1={x - 6.8}
                    y1={snareY - 2}
                    x2={x - 6.8}
                    y2={snareY - 13}
                    stroke={noteColor}
                    strokeWidth="1.2"
                  />
                  <line
                    x1={x - 10}
                    y1={snareY - 6.5}
                    x2={x - 3.8}
                    y2={snareY - 11.5}
                    stroke={noteColor}
                    strokeWidth="1.2"
                  />
                  <path
                    d={`M ${x - 9.5} ${snareY + 2} Q ${x - 5.5} ${snareY + 6}, ${x - 2} ${snareY + 3}`}
                    fill="none"
                    stroke={noteColor}
                    strokeWidth="1.1"
                  />
                </g>
              )}

              {note.val === 0 ? (
                <g>
                  {/* Pausa de semicolcheia (16th rest) */}
                  <line
                    x1={x + 4}
                    y1={snareY - 9}
                    x2={x - 2.5}
                    y2={snareY + 11}
                    stroke={isCurrent ? '#eab308' : '#d4d4d8'}
                    strokeWidth="1.9"
                    strokeLinecap="round"
                  />
                  {/* Gancho superior */}
                  <circle
                    cx={x - 1.8}
                    cy={snareY - 7.5}
                    r="2.1"
                    fill={isCurrent ? '#eab308' : '#d4d4d8'}
                  />
                  <path
                    d={`M ${x - 1.5} ${snareY - 6.2} Q ${x + 1.8} ${snareY - 5.2} ${x + 3.6} ${snareY - 8.2}`}
                    fill="none"
                    stroke={isCurrent ? '#eab308' : '#d4d4d8'}
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                  {/* Gancho inferior */}
                  <circle
                    cx={x - 3.6}
                    cy={snareY - 1.2}
                    r="2.1"
                    fill={isCurrent ? '#eab308' : '#d4d4d8'}
                  />
                  <path
                    d={`M ${x - 3.3} ${snareY + 0.1} Q ${x} ${snareY + 1.1} ${x + 1.8} ${snareY - 1.9}`}
                    fill="none"
                    stroke={isCurrent ? '#eab308' : '#d4d4d8'}
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </g>
              ) : (
                <>
                  {note.val === 5 && (
                    <g>
                      <ellipse
                        cx={x - 14.5}
                        cy={snareY - 2}
                        rx={2.8}
                        ry={1.9}
                        transform={`rotate(-20 ${x - 14.5} ${snareY - 2})`}
                        fill={noteColor}
                      />
                      <ellipse
                        cx={x - 9}
                        cy={snareY - 2}
                        rx={2.8}
                        ry={1.9}
                        transform={`rotate(-20 ${x - 9} ${snareY - 2})`}
                        fill={noteColor}
                      />
                      <line x1={x - 12} y1={snareY - 2} x2={x - 12} y2={snareY - 13} stroke={noteColor} strokeWidth="1.1" />
                      <line x1={x - 6.5} y1={snareY - 2} x2={x - 6.5} y2={snareY - 13} stroke={noteColor} strokeWidth="1.1" />
                      <line x1={x - 12} y1={snareY - 13} x2={x - 6.5} y2={snareY - 13} stroke={noteColor} strokeWidth="2" />
                      <line x1={x - 12} y1={snareY - 9.5} x2={x - 6.5} y2={snareY - 9.5} stroke={noteColor} strokeWidth="1.7" />
                      <path
                        d={`M ${x - 13} ${snareY + 2} Q ${x - 7.5} ${snareY + 6}, ${x - 2} ${snareY + 3}`}
                        fill="none"
                        stroke={noteColor}
                        strokeWidth="1.1"
                      />
                    </g>
                  )}

                  {(note.diddle || note.rollSlashes === 3) && (
                    <g>
                      <line
                        x1={x + 1}
                        y1={36}
                        x2={x + 10}
                        y2={30}
                        stroke={noteColor}
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                      {(note.diddle === 2 || note.rollSlashes === 3) && (
                        <line
                          x1={x + 1}
                          y1={42}
                          x2={x + 10}
                          y2={36}
                          stroke={noteColor}
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      )}
                      {note.rollSlashes === 3 && (
                        <line
                          x1={x + 1}
                          y1={30}
                          x2={x + 10}
                          y2={24}
                          stroke={noteColor}
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      )}
                    </g>
                  )}

                  <ellipse
                    cx={x}
                    cy={snareY}
                    rx={6.4}
                    ry={4.5}
                    transform={`rotate(-20 ${x} ${snareY})`}
                    fill={note.hollow ? '#09090b' : noteColor}
                    stroke={note.hollow ? noteColor : undefined}
                    strokeWidth={note.hollow ? '2.1' : undefined}
                  />
                  {note.dotted && (
                    <circle
                      cx={x + 11.5}
                      cy={snareY - 3}
                      r={2.1}
                      fill={noteColor}
                    />
                  )}

                  {note.tieRight && (
                    <path
                      d={`M ${x + 8} ${snareY - 6} Q ${x + 36} ${snareY - 24} ${x + 64} ${snareY - 6}`}
                      fill="none"
                      stroke={noteColor}
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                  )}

                  <text
                    x={x}
                    y={122}
                    textAnchor="middle"
                    fontSize={note.stickingText ? '12' : '14'}
                    fontWeight="900"
                    fill={
                      isCurrent
                        ? '#ffffff'
                        : hand === 'R'
                          ? '#fbbf24'
                          : '#38bdf8'
                    }
                  >
                    {note.stickingText
                      ? note.stickingText.length > 1
                        ? (note.stickingText.split('') as Array<'R' | 'L'>)
                          .map((h) => getHandLabel(h))
                          .join(' ')
                        : note.stickingText
                      : hand}
                  </text>
                </>
              )}
            </g>
          );
        })}
      </g>
    );
  };

  const selectorBlock = (
    <div className="flex items-center gap-2">
      <div className="relative flex-1 min-w-0">
        <select
          value={solo.number}
          onChange={(e) => {
            const found = WILCOXON_SOLOS.find(
              (s) => s.number === Number(e.target.value)
            );
            if (found) {
              setSelectedNumber(found.number);
              setBpm(found.defaultBpm);
              setCurrentNoteIdx(-1);
              setSelectMeasureMode(false);
              currentNoteRef.current = 0;
            }
          }}
          className="w-full h-11 bg-zinc-950 border border-zinc-800 rounded-xl pl-3.5 pr-9 text-sm sm:text-base font-extrabold text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 appearance-none truncate"
        >
          {WILCOXON_SOLOS.map((s) => (
            <option key={s.id} value={s.number}>
              {s.name.includes(s.timeSignature) ? s.name : `${s.name} (${s.timeSignature})`}
              {favoriteIds.includes(s.id) ? ' ♥' : ''}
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
            onToggleFavorite(solo.id);
          }}
          className={`h-11 w-11 shrink-0 rounded-xl border flex items-center justify-center transition-all active:scale-95 ${favoriteIds.includes(solo.id)
            ? 'bg-red-500/15 border-red-500/40 text-red-500'
            : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-red-400 hover:border-red-500/30'
            }`}
          title={favoriteIds.includes(solo.id) ? 'Remover dos Favoritos' : 'Adicionar aos Favoritos'}
          aria-label={favoriteIds.includes(solo.id) ? 'Remover dos Favoritos' : 'Adicionar aos Favoritos'}
        >
          <Heart
            size={18}
            className={favoriteIds.includes(solo.id) ? 'fill-red-500 text-red-500' : ''}
          />
        </button>
      )}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          void handleToggleOfflineDownload();
        }}
        disabled={isDownloadingOffline}
        className={`sm:hidden h-11 px-2.5 shrink-0 rounded-xl border text-[11px] font-bold flex items-center gap-1 transition-all active:scale-95 ${isOfflineReady
          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
          : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-yellow-500/50 hover:text-yellow-400'
          }`}
        title={isOfflineReady ? 'Remover download offline' : 'Baixar para usar sem internet'}
        aria-label={isOfflineReady ? 'Offline pronto' : 'Baixar para offline'}
      >
        {isDownloadingOffline ? (
          <Loader2 size={14} className="animate-spin text-yellow-400" />
        ) : isOfflineReady ? (
          <Check size={14} className="text-emerald-400" />
        ) : (
          <Download size={14} />
        )}
        <span>Offline</span>
      </button>
    </div>
  );

  const seekAndPlayBlock = (
    <div className="max-w-4xl mx-auto space-y-2">
      <input
        type="range"
        min={0}
        max={Math.max(0, solo.measures.length - 1)}
        step={1}
        value={currentMeasureIdx}
        onChange={(e) => handleSeekMeasure(Number(e.target.value))}
        aria-label="Selecionar compasso na partitura"
        className="w-full h-2 accent-yellow-400 cursor-pointer block"
      />

      <div className="flex items-center justify-center gap-2">
        <button
          type="button"
          onClick={handleTogglePlay}
          className={`w-full sm:w-auto sm:min-w-[260px] h-10 md:h-11 px-6 rounded-xl font-black text-sm md:text-base flex items-center justify-center gap-2 transition-all active:scale-95 ${isPlaying
            ? 'bg-red-500 hover:bg-red-400 text-white shadow-[0_0_16px_rgba(239,68,68,0.4)]'
            : 'bg-gradient-to-r from-yellow-400 to-amber-400 hover:from-yellow-300 hover:to-amber-300 text-zinc-950 shadow-[0_0_20px_rgba(234,179,8,0.4)]'
            }`}
        >
          {isPlaying ? <Pause size={16} /> : <Play size={16} fill="currentColor" />}
          {isPlaying ? 'PARAR' : 'TOCAR'}
        </button>
        <button
          type="button"
          onClick={() => handleSeekMeasure(0)}
          className="h-10 md:h-11 px-3.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs md:text-sm font-bold text-zinc-200 inline-flex items-center gap-1.5 shrink-0 transition-colors"
          aria-label="Voltar ao início"
        >
          <RotateCcw size={14} />
          Início
        </button>
        <button
          type="button"
          onClick={handleToggleSelectMeasureMode}
          className={`h-10 md:h-11 px-3.5 rounded-xl text-xs md:text-sm font-bold inline-flex items-center gap-1.5 shrink-0 transition-all border ${selectMeasureMode
            ? 'bg-emerald-500 border-emerald-400 text-zinc-950 font-black shadow-[0_0_16px_rgba(16,185,129,0.4)]'
            : 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/40 text-emerald-300'
            }`}
          aria-pressed={selectMeasureMode}
          aria-label="Escolher compasso na partitura"
        >
          <ListOrdered size={15} />
          {selectMeasureMode ? 'Toque no compasso' : 'Escolher compasso'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Mobile: Solo selector directly below Category */}
      <div className="sm:hidden">{selectorBlock}</div>

      {/* 1. CONTROLS BAR (desktop/tablet only) */}
      <div className="hidden sm:block bg-gradient-to-br from-zinc-900 via-emerald-950/35 to-zinc-900 border border-emerald-500/30 rounded-2xl sm:rounded-3xl p-3 sm:p-5 shadow-lg space-y-3">
        {/* Desktop: Solo selector + Favorite button */}
        <div className="hidden sm:block">{selectorBlock}</div>

        {/* Transport & BPM (desktop/tablet only) */}
        <div className="hidden sm:flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setClickEnabled((v) => !v)}
              className={`h-10 px-3 rounded-xl font-bold text-xs flex items-center gap-1.5 border transition-colors ${clickEnabled
                ? 'bg-zinc-800 border-yellow-500/40 text-yellow-400'
                : 'bg-zinc-950 border-zinc-800 text-zinc-500'
                }`}
            >
              {clickEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
              Click
            </button>

            <button
              type="button"
              onClick={() => setInvertHands((v) => !v)}
              className={`h-10 px-3 rounded-xl font-bold text-xs flex items-center gap-1.5 border transition-colors ${invertHands
                ? 'bg-sky-500/20 border-sky-400/50 text-sky-300'
                : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white'
                }`}
            >
              <FlipHorizontal size={15} />
              R↔L
            </button>

            <div className="h-10 flex items-center gap-1.5 bg-zinc-950 border border-zinc-800 rounded-xl px-2.5 text-xs">
              <Clock
                size={14}
                className={
                  isPlaying || timerRunning
                    ? 'text-yellow-400 animate-pulse'
                    : 'text-zinc-400'
                }
              />
              <span className="text-zinc-400 font-semibold">Estudo:</span>
              <span className="font-mono font-black text-white tabular-nums">
                {formatStudyTime(studySeconds)}
              </span>
              <button
                type="button"
                onClick={() => setTimerRunning((v) => !v)}
                className="ml-1 px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-[10px] font-bold text-zinc-200"
              >
                {timerRunning || isPlaying ? 'Pausar' : 'Contar'}
              </button>
              {studySeconds > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setStudySeconds(0);
                  }}
                  className="p-0.5 rounded hover:bg-zinc-800 text-zinc-400 hover:text-white"
                  aria-label="Zerar tempo de estudo"
                >
                  <RotateCcw size={12} />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleToggleOfflineDownload}
              disabled={isDownloadingOffline}
              className={`h-10 px-3 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border ${isOfflineReady
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 hover:bg-red-500/20 hover:text-red-300 hover:border-red-500/40'
                : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-yellow-500/50 hover:text-yellow-400'
                }`}
            >
              {isDownloadingOffline ? (
                <Loader2 size={14} className="animate-spin text-yellow-400" />
              ) : isOfflineReady ? (
                <Check size={14} className="text-emerald-400" />
              ) : (
                <Download size={14} />
              )}
              <span>{isOfflineReady ? 'Offline' : 'Baixar para offline'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2 bg-zinc-950 border border-zinc-800 rounded-xl px-2.5 py-1.5 flex-1 sm:flex-initial justify-between sm:justify-start">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                startBpmHold(-1);
              }}
              onPointerUp={stopBpmHold}
              onPointerLeave={stopBpmHold}
              onPointerCancel={stopBpmHold}
              className="w-7 h-7 rounded-lg bg-zinc-900 hover:bg-zinc-800 active:scale-95 text-zinc-200 flex items-center justify-center touch-none select-none"
              aria-label="Diminuir BPM"
            >
              <Minus size={14} />
            </button>
            <div className="flex items-center gap-2 min-w-[115px] sm:min-w-[145px]">
              <input
                type="range"
                min={20}
                max={200}
                value={bpm}
                onChange={(e) => setBpm(Number(e.target.value))}
                className="w-20 sm:w-28 accent-yellow-500 cursor-pointer touch-none"
              />
              <span className="text-xs font-black text-yellow-400 tabular-nums whitespace-nowrap">
                {bpm} BPM
              </span>
            </div>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                startBpmHold(1);
              }}
              onPointerUp={stopBpmHold}
              onPointerLeave={stopBpmHold}
              onPointerCancel={stopBpmHold}
              className="w-7 h-7 rounded-lg bg-zinc-900 hover:bg-zinc-800 active:scale-95 text-zinc-200 flex items-center justify-center touch-none select-none"
              aria-label="Aumentar BPM"
            >
              <Plus size={14} />
            </button>
          </div>
        </div>

      </div>

      {/* 2. MULTI-ROW SVG SHEET MUSIC */}
      <div
        onClick={() => {
          if (!selectMeasureMode) {
            void handleTogglePlay();
          }
        }}
        className={`relative bg-gradient-to-br from-zinc-900 via-emerald-950/35 to-zinc-900 border rounded-2xl sm:rounded-3xl p-3 sm:p-5 shadow-lg ${selectMeasureMode
          ? 'border-emerald-400/70 ring-1 ring-emerald-400/30 cursor-default'
          : 'border-emerald-500/30 cursor-pointer'
          }`}
      >
        {selectMeasureMode && (
          <div className="mb-3 px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs sm:text-sm font-bold text-center">
            Toque no compasso que deseja tocar e depois aperte <span className="text-yellow-300 font-black">TOCAR</span>
          </div>
        )}
        <div className="w-full md:max-w-3xl lg:max-w-4xl mx-auto space-y-1.5">
          {measureRows.map(({ rowIdx, items }) => {
            const isFirstRow = rowIdx === 0;
            const m1 = solo.measures[items[0].measureIdx];
            const m2 = !isMobile && items[1] ? solo.measures[items[1].measureIdx] : null;
            const midBarX = 330;

            return (
              <svg
                key={`row-${rowIdx}`}
                ref={(el) => {
                  rowRefs.current[rowIdx] = el;
                }}
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                className="w-full h-auto select-none"
              >
                {staffLinesY.map((y) => (
                  <line
                    key={y}
                    x1={staffLeft}
                    y1={y}
                    x2={staffRight}
                    y2={y}
                    stroke="#3f3f46"
                    strokeWidth="1.4"
                  />
                ))}

                {/* Drum Clef */}
                <rect x={28} y={48} width={4} height={30} fill="#e4e4e7" rx={1} />
                <rect x={35} y={48} width={4} height={30} fill="#e4e4e7" rx={1} />

                {/* Time Signature on first row */}
                {isFirstRow && (
                  <>
                    <text
                      x={54}
                      y={58}
                      textAnchor="middle"
                      fontSize="20"
                      fontWeight="900"
                      fill="#eab308"
                    >
                      {solo.timeSignature.split('/')[0]}
                    </text>
                    <text
                      x={54}
                      y={84}
                      textAnchor="middle"
                      fontSize="20"
                      fontWeight="900"
                      fill="#eab308"
                    >
                      {solo.timeSignature.split('/')[1]}
                    </text>
                  </>
                )}

                {/* Left Barline */}
                <line
                  x1={staffLeft}
                  y1={35}
                  x2={staffLeft}
                  y2={91}
                  stroke="#71717a"
                  strokeWidth="2"
                />

                {/* Measure 1 */}
                {renderBeat(
                  m1.beat1,
                  isFirstRow ? (isMobile ? 82 : 84) : isMobile ? 64 : 66,
                  isFirstRow ? (isMobile ? 132 : 115) : isMobile ? 142 : 124,
                  items[0].startGlobalIdx
                )}
                {renderBeat(
                  m1.beat2,
                  isFirstRow ? (isMobile ? 222 : 204) : isMobile ? 212 : 196,
                  isFirstRow ? (isMobile ? 132 : 115) : isMobile ? 142 : 124,
                  items[0].startGlobalIdx + m1.beat1.length,
                  true
                )}

                {!isMobile && (
                  <>
                    {/* Middle Barline */}
                    <line
                      x1={midBarX}
                      y1={35}
                      x2={midBarX}
                      y2={91}
                      stroke="#71717a"
                      strokeWidth="1.8"
                    />

                    {/* Measure 2 */}
                    {m2 && items[1] && (
                      <>
                        {renderBeat(
                          m2.beat1,
                          348,
                          112,
                          items[1].startGlobalIdx
                        )}
                        {renderBeat(
                          m2.beat2,
                          464,
                          112,
                          items[1].startGlobalIdx + m2.beat1.length,
                          true
                        )}
                      </>
                    )}
                  </>
                )}

                {/* Right Barline */}
                <line
                  x1={staffRight}
                  y1={35}
                  x2={staffRight}
                  y2={91}
                  stroke="#e4e4e7"
                  strokeWidth="2"
                />

                {/* Measure Selection Hit Targets & Highlight */}
                {selectMeasureMode && (
                  <>
                    <rect
                      x={staffLeft}
                      y={6}
                      width={(isMobile ? staffRight : midBarX) - staffLeft}
                      height={118}
                      rx={8}
                      fill={
                        currentMeasureIdx === items[0].measureIdx
                          ? 'rgba(16, 185, 129, 0.18)'
                          : 'transparent'
                      }
                      stroke={
                        currentMeasureIdx === items[0].measureIdx
                          ? '#10b981'
                          : 'transparent'
                      }
                      strokeWidth="2"
                      className="cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSeekMeasure(items[0].measureIdx);
                      }}
                    />
                    {!isMobile && m2 && items[1] && (
                      <rect
                        x={midBarX}
                        y={6}
                        width={staffRight - midBarX}
                        height={118}
                        rx={8}
                        fill={
                          currentMeasureIdx === items[1].measureIdx
                            ? 'rgba(16, 185, 129, 0.18)'
                            : 'transparent'
                        }
                        stroke={
                          currentMeasureIdx === items[1].measureIdx
                            ? '#10b981'
                            : 'transparent'
                        }
                        strokeWidth="2"
                        className="cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSeekMeasure(items[1].measureIdx);
                        }}
                      />
                    )}
                  </>
                )}
              </svg>
            );
          })}
        </div>
      </div>

      {/* Mobile & Desktop: Embedded directly in App's bottom bar (replaces main app nav in Stick Control) */}
      {bottomSlot &&
        createPortal(
          <div className="px-3 sm:px-5 pt-2 pb-5 sm:pb-4">
            {/* Desktop: TOCAR + Início + Progress bar */}
            <div className="hidden sm:block">{seekAndPlayBlock}</div>

            {/* Mobile: Progress bar above compact single-row TOCAR & BPM */}
            <div className="sm:hidden space-y-1.5">
              <input
                type="range"
                min={0}
                max={Math.max(0, solo.measures.length - 1)}
                step={1}
                value={currentMeasureIdx}
                onChange={(e) => handleSeekMeasure(Number(e.target.value))}
                aria-label="Selecionar compasso na partitura"
                className="w-full h-1.5 accent-yellow-400 cursor-pointer block"
              />

              <div className="flex items-center justify-between gap-1.5">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  className={`h-9 px-3.5 rounded-xl font-black text-xs flex items-center justify-center gap-1.5 shrink-0 transition-all active:scale-95 ${isPlaying
                    ? 'bg-red-500 hover:bg-red-400 text-white shadow-[0_0_12px_rgba(239,68,68,0.4)]'
                    : 'bg-gradient-to-r from-yellow-400 to-amber-400 text-zinc-950 shadow-[0_0_14px_rgba(234,179,8,0.35)]'
                    }`}
                >
                  {isPlaying ? <Pause size={14} /> : <Play size={14} fill="currentColor" />}
                  {isPlaying ? 'PARAR' : 'TOCAR'}
                </button>

                <button
                  type="button"
                  onClick={handleToggleSelectMeasureMode}
                  className={`h-9 px-2.5 rounded-xl font-black text-xs flex items-center justify-center gap-1 shrink-0 transition-all active:scale-95 border ${selectMeasureMode
                    ? 'bg-emerald-500 border-emerald-400 text-zinc-950 shadow-[0_0_12px_rgba(16,185,129,0.4)]'
                    : 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/40 text-emerald-300'
                    }`}
                  aria-pressed={selectMeasureMode}
                  aria-label="Escolher compasso na partitura"
                  title="Escolher compasso na partitura"
                >
                  <ListOrdered size={14} />
                  <span>Compasso</span>
                </button>

                <div className="h-9 flex-1 max-w-[235px] flex items-center gap-1.5 bg-zinc-900/90 border border-zinc-800 rounded-xl px-1.5">
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      startBpmHold(-1);
                    }}
                    onPointerUp={stopBpmHold}
                    onPointerLeave={stopBpmHold}
                    onPointerCancel={stopBpmHold}
                    className="w-7 h-7 rounded-lg bg-zinc-800 hover:bg-zinc-700 active:scale-95 text-zinc-200 flex items-center justify-center shrink-0 touch-none select-none"
                    aria-label="Diminuir BPM"
                  >
                    <Minus size={12} />
                  </button>
                  <input
                    type="range"
                    min={20}
                    max={200}
                    value={bpm}
                    onChange={(e) => setBpm(Number(e.target.value))}
                    aria-label="Ajustar BPM"
                    className="w-full min-w-[44px] h-1.5 accent-yellow-500 cursor-pointer touch-none"
                  />
                  <span className="text-[11px] font-black text-yellow-400 tabular-nums whitespace-nowrap shrink-0">
                    {bpm} BPM
                  </span>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      startBpmHold(1);
                    }}
                    onPointerUp={stopBpmHold}
                    onPointerLeave={stopBpmHold}
                    onPointerCancel={stopBpmHold}
                    className="w-7 h-7 rounded-lg bg-zinc-800 hover:bg-zinc-700 active:scale-95 text-zinc-200 flex items-center justify-center shrink-0 touch-none select-none"
                    aria-label="Aumentar BPM"
                  >
                    <Plus size={12} />
                  </button>
                </div>
              </div>
            </div>
          </div>,
          bottomSlot
        )}

      {/* Bottom spacer so content is not hidden behind docked bar */}
      <div className="h-20 sm:h-24" />

    </div>
  );
}

