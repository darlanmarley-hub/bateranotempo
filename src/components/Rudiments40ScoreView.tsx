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
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  PAS_40_RUDIMENTS,
  type PasRudiment,
} from '../data/pas40Rudiments';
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

export interface RudimentsScoreViewProps {
  items?: PasRudiment[];
  badge?: string;
  title?: string;
  subtitle?: string;
  planLabel?: string;
  theme?: 'default' | 'rudiments' | 'paradiddles' | 'inward' | 'reading' | 'endurance' | 'samba';
  favoriteIds?: string[];
  onToggleFavorite?: (id: string) => void;
  afterScoreSlot?: React.ReactNode;
  hidePlayButton?: boolean;
  singleLineStaff?: boolean;
  soundInstrument?: 'snare' | 'hihat';
  onStudyChange?: (studyNumber: number) => void;
  externalTrigger?: {
    seq: number;
    studyNumber?: number;
    targetBpm?: number;
    play: boolean;
  } | null;
}

export default function Rudiments40ScoreView({
  items = PAS_40_RUDIMENTS,
  badge = 'PAS 40',
  title = '40 Rudimentos na Partitura',
  subtitle = 'Leitura interativa com manulação R/L, diddles, flams, drags e caixa acústica.',
  planLabel = 'Incluído no Plano Standard',
  theme = 'default',
  favoriteIds = [],
  onToggleFavorite,
  afterScoreSlot,
  hidePlayButton = false,
  singleLineStaff = false,
  soundInstrument = 'snare',
  onStudyChange,
  externalTrigger = null,
}: RudimentsScoreViewProps) {
  const [selectedNumber, setSelectedNumber] = useState<number>(items[0]?.number ?? 1);
  const [bpm, setBpm] = useState<number>(items[0]?.defaultBpm ?? 80);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentStep, setCurrentStep] = useState<number>(-1);
  const [clickEnabled, setClickEnabled] = useState(true);
  const [invertHands, setInvertHands] = useState(false);
  const [accentOverrides, setAccentOverrides] = useState<
    Record<string, Record<number, boolean>>
  >({});
  const [isOfflineReady, setIsOfflineReady] = useState(false);
  const [isDownloadingOffline, setIsDownloadingOffline] = useState(false);
  const [studySeconds, setStudySeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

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
  const currentStepRef = useRef<number>(0);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentStep(-1);
    if (items[0]) {
      setSelectedNumber(items[0].number);
      setBpm(items[0].defaultBpm);
    }
  }, [items]);

  const rudiment: PasRudiment = useMemo(() => {
    return (
      items.find((r) => r.number === selectedNumber) ||
      items[0] ||
      PAS_40_RUDIMENTS[0]
    );
  }, [items, selectedNumber]);

  const bpmRef = useRef(bpm);
  const clickRef = useRef(clickEnabled);
  const invertRef = useRef(invertHands);
  const rudimentRef = useRef(rudiment);
  const accentOverridesRef = useRef(accentOverrides);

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
    rudimentRef.current = rudiment;
  }, [rudiment]);

  useEffect(() => {
    accentOverridesRef.current = accentOverrides;
  }, [accentOverrides]);

  const selectRudiment = (target: PasRudiment) => {
    setSelectedNumber(target.number);
    setBpm(target.defaultBpm);
    setCurrentStep(-1);
    currentStepRef.current = 0;
    onStudyChange?.(target.number);
  };

  useEffect(() => {
    if (!externalTrigger) return;
    if (externalTrigger.studyNumber !== undefined) {
      const target = items.find((r) => r.number === externalTrigger.studyNumber);
      if (target) {
        setSelectedNumber(target.number);
        setBpm(externalTrigger.targetBpm ?? target.defaultBpm);
      }
    } else if (externalTrigger.targetBpm !== undefined) {
      setBpm(externalTrigger.targetBpm);
    }
    setCurrentStep(-1);
    currentStepRef.current = 0;
    if (externalTrigger.play) {
      ensureAudioContext().then(() => {
        setIsPlaying(true);
      });
    } else {
      setIsPlaying(false);
    }
  }, [externalTrigger]);

  // Load real acoustic snare buffers (using offline cache if available)
  useEffect(() => {
    const loadBuffers = async () => {
      try {
        const downloaded = await getAllDownloadedAudioIds();
        if (downloaded.includes('score-snare-forte') && downloaded.includes('score-snare-leve')) {
          setIsOfflineReady(true);
        }

        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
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

  // Study timer: runs automatically while playing or when manually started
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
        saveAudioOffline('score-snare-forte', '/inward-paradiddle/caixa-forte.wav', 'Caixa Forte (Partitura)'),
        saveAudioOffline('score-snare-leve', '/inward-paradiddle/caixa-leve.wav', 'Caixa Leve (Partitura)'),
      ]);
      if (ok1 && ok2) {
        setIsOfflineReady(true);
      } else {
        alert('Não foi possível salvar os áudios para uso offline. Verifique a conexão.');
      }
    } finally {
      setIsDownloadingOffline(false);
    }
  };

  const ensureAudioContext = async () => {
    if (!audioCtxRef.current) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      audioCtxRef.current = new AudioCtx();
    }
    if (audioCtxRef.current.state === 'suspended') {
      await audioCtxRef.current.resume();
    }
    return audioCtxRef.current;
  };

  const isStepAccented = (r: PasRudiment, stepIdx: number): boolean => {
    const override = accentOverridesRef.current[r.id]?.[stepIdx];
    if (override !== undefined) return override;
    return r.steps[stepIdx]?.val === 2;
  };

  const handleToggleAccent = async (stepIdx: number) => {
    const step = rudiment.steps[stepIdx];
    if (!step || step.val === 0) return;
    const currentlyAccented = isStepAccented(rudiment, stepIdx);
    const nextAccented = !currentlyAccented;
    setAccentOverrides((prev) => ({
      ...prev,
      [rudiment.id]: {
        ...(prev[rudiment.id] || {}),
        [stepIdx]: nextAccented,
      },
    }));

    if (!isPlaying) {
      const ctx = await ensureAudioContext();
      triggerRudimentAudioStep({
        ctx,
        val: step.val,
        diddle: step.diddle,
        accented: nextAccented,
        stepDurationSec: 60 / bpmRef.current / rudiment.stepsPerBeat,
        clickEnabled: false,
        instrument: soundInstrument,
        isBeatStart: false,
        isDownbeat: false,
        snareForteBuffer: snareForteRef.current,
        snareLeveBuffer: snareLeveRef.current,
      });
    }
  };

  const triggerStep = (stepIdx: number, scheduleTime?: number) => {
    const ctx = audioCtxRef.current;
    if (!ctx) return;
    const r = rudimentRef.current;
    const step = r.steps[stepIdx];
    if (!step) return;

    const stepDurationSec = 60 / bpmRef.current / r.stepsPerBeat;
    const isBeatStart = stepIdx % r.stepsPerBeat === 0;

    triggerRudimentAudioStep({
      ctx,
      val: step.val,
      diddle: step.diddle,
      accented: isStepAccented(r, stepIdx),
      stepDurationSec,
      clickEnabled: clickRef.current,
      instrument: soundInstrument,
      isBeatStart,
      isDownbeat: stepIdx === 0,
      snareForteBuffer: snareForteRef.current,
      snareLeveBuffer: snareLeveRef.current,
      scheduleTime,
    });
  };

  // Sample-accurate Web Audio lookahead scheduler (immune to React/setTimeout jitter)
  useEffect(() => {
    if (!isPlaying) {
      if (stepTimerRef.current) clearInterval(stepTimerRef.current);
      setCurrentStep(-1);
      return;
    }

    const ctx = audioCtxRef.current;
    if (!ctx) return;

    let cancelled = false;
    const uiTimeouts: number[] = [];
    const totalCountBeats = rudimentRef.current.beats;
    let countBeat = 0;
    let stepIdx = 0;
    let nextTime = ctx.currentTime + 0.06;

    const lookaheadMs = 20;
    const scheduleAheadSec = 0.12;

    const scheduler = () => {
      if (cancelled) return;
      const r = rudimentRef.current;
      const total = r.steps.length;

      while (nextTime < ctx.currentTime + scheduleAheadSec) {
        if (countBeat < totalCountBeats) {
          playMetronomeClick(ctx, nextTime, countBeat === 0);
          nextTime += 60 / bpmRef.current;
          countBeat += 1;
        } else {
          const idx = stepIdx % total;
          const schedAt = nextTime;
          triggerStep(idx, schedAt);

          const delayMs = Math.max(0, (schedAt - ctx.currentTime) * 1000);
          const tId = window.setTimeout(() => {
            if (!cancelled) setCurrentStep(idx);
          }, delayMs);
          uiTimeouts.push(tId);
          if (uiTimeouts.length > 96) {
            uiTimeouts.splice(0, 48);
          }

          stepIdx = (idx + 1) % total;
          nextTime += 60 / bpmRef.current / r.stepsPerBeat;
        }
      }
    };

    scheduler();
    stepTimerRef.current = window.setInterval(scheduler, lookaheadMs);

    return () => {
      cancelled = true;
      if (stepTimerRef.current) clearInterval(stepTimerRef.current);
      uiTimeouts.forEach((t) => window.clearTimeout(t));
    };
  }, [isPlaying]);

  const handleTogglePlay = async () => {
    await ensureAudioContext();
    setIsPlaying((prev) => !prev);
  };

  const getHandLabel = (hand: 'R' | 'L' | 'RL' | '') => {
    if (!hand) return '';
    if (hand === 'RL') return 'R+L';
    if (!invertHands) return hand;
    return hand === 'R' ? 'L' : 'R';
  };

  // --- SVG SHEET MUSIC GEOMETRY (Stick Control mobile scale on <768px, 600px on desktop) ---
  const totalSteps = rudiment.steps.length;
  const svgWidth = isMobile ? (totalSteps > 16 ? 440 : 380) : 600;
  const svgHeight = 142;
  const staffLeft = isMobile ? 16 : 24;
  const staffRight = isMobile ? svgWidth - 14 : 584;
  const firstNoteX = isMobile ? 80 : 100;
  const lastNoteX = isMobile ? svgWidth - 28 : 560;
  const stepSpacing = (lastNoteX - firstNoteX) / Math.max(1, totalSteps - 1);
  const getStepX = (idx: number) => firstNoteX + idx * stepSpacing;
  const staffLinesY = singleLineStaff ? [76] : [35, 49, 63, 77, 91];
  const snareY = singleLineStaff ? 70 : 56; // On top of single line or 3rd space
  const barTopY = singleLineStaff ? 50 : 35;
  const barBottomY = singleLineStaff ? 86 : 91;

  const beatGroups = useMemo(() => {
    return Array.from({ length: rudiment.beats }, (_, beatIdx) => {
      const start = beatIdx * rudiment.stepsPerBeat;
      return {
        beatIdx,
        start,
        steps: Array.from(
          { length: rudiment.stepsPerBeat },
          (__, sub) => start + sub
        ),
      };
    });
  }, [rudiment]);

  const [tsTop, tsBottom] = rudiment.timeSignature.split('/');
  const cardSurfaceClass =
    theme === 'rudiments'
      ? 'bg-gradient-to-br from-zinc-900 via-amber-950/30 to-zinc-900 border border-amber-500/30'
      : theme === 'paradiddles'
        ? 'bg-gradient-to-br from-slate-900 via-sky-950/40 to-zinc-900 border border-sky-500/30'
        : theme === 'inward'
          ? 'bg-gradient-to-br from-zinc-900 via-purple-950/35 to-zinc-900 border border-purple-500/30'
          : theme === 'reading'
            ? 'bg-gradient-to-br from-zinc-900 via-rose-950/35 to-zinc-900 border border-rose-500/30'
            : theme === 'endurance'
              ? 'bg-gradient-to-br from-zinc-900 via-orange-950/35 to-zinc-900 border border-orange-500/30'
              : theme === 'samba'
                ? 'bg-gradient-to-br from-zinc-900 via-emerald-950/40 to-zinc-900 border border-emerald-500/35'
                : 'bg-zinc-900 border border-zinc-800';

  const selectorBlock = (
    <div className="flex items-center gap-2">
      <div className="relative flex-1 min-w-0">
        <select
          value={rudiment.number}
          onChange={(e) => {
            const num = Number(e.target.value);
            const found = items.find((r) => r.number === num);
            if (found) selectRudiment(found);
          }}
          className="w-full h-11 bg-zinc-950 border border-zinc-800 rounded-xl pl-3.5 pr-9 text-sm sm:text-base font-extrabold text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 appearance-none truncate"
        >
          {items.map((r) => (
            <option key={r.id} value={r.number}>
              {r.name}{favoriteIds.includes(r.id) ? ' ♥' : ''}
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
          onClick={() => onToggleFavorite(rudiment.id)}
          className={`h-11 w-11 shrink-0 rounded-xl border flex items-center justify-center transition-all active:scale-95 ${favoriteIds.includes(rudiment.id)
              ? 'bg-red-500/15 border-red-500/40 text-red-500'
              : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-red-400 hover:border-red-500/30'
            }`}
          title={favoriteIds.includes(rudiment.id) ? 'Remover dos Favoritos' : 'Adicionar aos Favoritos'}
          aria-label={favoriteIds.includes(rudiment.id) ? 'Remover dos Favoritos' : 'Adicionar aos Favoritos'}
        >
          <Heart
            size={18}
            className={favoriteIds.includes(rudiment.id) ? 'fill-red-500 text-red-500' : ''}
          />
        </button>
      )}
    </div>
  );

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Mobile: Exercise selector directly below Category, outside controls card */}
      <div className="sm:hidden">{selectorBlock}</div>

      {/* 1. CONTROLS BAR */}
      <div className={`${cardSurfaceClass} rounded-2xl sm:rounded-3xl p-3 sm:p-5 shadow-lg space-y-3`}>
        {/* Desktop: Rudiment selector + Favorite button */}
        <div className="hidden sm:block">{selectorBlock}</div>

        {/* Transport & Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <div className="flex items-center gap-2">
            {!hidePlayButton && (
              <button
                type="button"
                onClick={handleTogglePlay}
                className={`h-10 px-4 rounded-xl font-black text-xs sm:text-sm flex items-center gap-2 transition-all active:scale-95 ${isPlaying
                  ? 'bg-red-500 hover:bg-red-400 text-white shadow-[0_0_16px_rgba(239,68,68,0.4)]'
                  : 'bg-yellow-500 hover:bg-yellow-400 text-black shadow-[0_0_16px_rgba(234,179,8,0.35)]'
                  }`}
              >
                {isPlaying ? <Pause size={16} /> : <Play size={16} fill="currentColor" />}
                {isPlaying ? 'PARAR' : 'TOCAR'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setClickEnabled((v) => !v)}
              className={`h-10 px-3 rounded-xl font-bold text-xs flex items-center gap-1.5 border transition-colors ${clickEnabled
                ? 'bg-zinc-800 border-yellow-500/40 text-yellow-400'
                : 'bg-zinc-950 border-zinc-800 text-zinc-500'
                }`}
              title="Metrônomo Click"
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
              title="Inverter R ↔ L (Canhoto / Mão fraca)"
            >
              <FlipHorizontal size={15} />
              R↔L
            </button>
          </div>

          {/* BPM Control */}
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
                max={200}
                value={bpm}
                onChange={(e) => setBpm(Number(e.target.value))}
                className="w-20 sm:w-28 accent-yellow-500 cursor-pointer"
              />
              <span className="text-xs font-black text-yellow-400 tabular-nums whitespace-nowrap">
                {bpm} BPM
              </span>
            </div>
            <button
              type="button"
              onClick={async () => {
                setBpm((b) => Math.min(200, b + 1));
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

        {/* Study Timer & Offline Download below BPM (desktop/tablet only) */}
        <div className="hidden sm:flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-800/80">
          {/* Study Time Marker */}
          <div className="flex items-center gap-1.5 bg-zinc-950 border border-zinc-800 rounded-xl px-2.5 py-1.5 text-xs">
            <Clock size={14} className={isPlaying || timerRunning ? 'text-yellow-400 animate-pulse' : 'text-zinc-400'} />
            <span className="text-zinc-400 font-semibold">Estudo:</span>
            <span className="font-mono font-black text-white tabular-nums">
              {formatStudyTime(studySeconds)}
            </span>
            <button
              type="button"
              onClick={() => setTimerRunning((v) => !v)}
              className="ml-1 px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-[10px] font-bold text-zinc-200"
              title={timerRunning || isPlaying ? 'Pausar cronômetro' : 'Iniciar cronômetro'}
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
                title="Zerar tempo de estudo"
                aria-label="Zerar tempo de estudo"
              >
                <RotateCcw size={12} />
              </button>
            )}
          </div>

          {/* Download for Offline */}
          <button
            type="button"
            onClick={handleToggleOfflineDownload}
            disabled={isDownloadingOffline}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border ${isOfflineReady
              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 hover:bg-red-500/20 hover:text-red-300 hover:border-red-500/40'
              : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-yellow-500/50 hover:text-yellow-400'
              }`}
            title={isOfflineReady ? 'Salvo offline (Clique para remover)' : 'Baixar para offline'}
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

        {!singleLineStaff && (
          <div className="bg-zinc-950/80 border border-zinc-800/90 rounded-xl px-3.5 py-2 text-center">
            <p className="text-xs sm:text-sm text-zinc-300 font-semibold leading-snug">
              Toque em qualquer nota da partitura para adicionar ou remover o acento (<strong className="text-yellow-400 font-black">&gt;</strong>).
            </p>
          </div>
        )}
      </div>

      {/* 2. SVG SHEET MUSIC STAFF */}
      <div className={`${cardSurfaceClass} rounded-2xl sm:rounded-3xl p-3 sm:p-5 shadow-lg`}>
        <div className="w-full md:max-w-3xl lg:max-w-4xl mx-auto overflow-x-auto pb-1">
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="min-w-[560px] sm:min-w-0 w-full h-auto select-none"
          >
            {/* Staff lines */}
            {staffLinesY.map((y) => (
              <line
                key={y}
                x1={staffLeft}
                y1={y}
                x2={staffRight}
                y2={y}
                stroke={singleLineStaff ? '#71717a' : '#3f3f46'}
                strokeWidth={singleLineStaff ? '1.8' : '1.4'}
              />
            ))}

            {/* Drum Clef */}
            <rect x={isMobile ? 24 : 44} y={singleLineStaff ? 56 : 48} width={4.5} height={singleLineStaff ? 24 : 30} fill="#e4e4e7" rx={1} />
            <rect x={isMobile ? 31 : 52} y={singleLineStaff ? 56 : 48} width={4.5} height={singleLineStaff ? 24 : 30} fill="#e4e4e7" rx={1} />

            {/* Time Signature */}
            <text
              x={isMobile ? 52 : 74}
              y={singleLineStaff ? 64 : 58}
              textAnchor="middle"
              fontSize="22"
              fontWeight="900"
              fill="#eab308"
            >
              {tsTop}
            </text>
            <text
              x={isMobile ? 52 : 74}
              y={singleLineStaff ? 84 : 84}
              textAnchor="middle"
              fontSize="22"
              fontWeight="900"
              fill="#eab308"
            >
              {tsBottom}
            </text>

            {/* Start & End Barlines */}
            <line x1={staffLeft} y1={barTopY} x2={staffLeft} y2={barBottomY} stroke="#71717a" strokeWidth="2" />
            <line x1={staffRight - 5} y1={barTopY} x2={staffRight - 5} y2={barBottomY} stroke="#71717a" strokeWidth="1.5" />
            <line x1={staffRight} y1={barTopY} x2={staffRight} y2={barBottomY} stroke="#e4e4e7" strokeWidth="3.5" />

            {/* Beat dividers & Beams per beat */}
            {beatGroups.map(({ beatIdx, start, steps }) => {
              const activeSteps = steps.filter((sIdx) => rudiment.steps[sIdx]?.val > 0);
              const beamedSteps = activeSteps.filter((sIdx) => !rudiment.steps[sIdx]?.eighth);
              const eighthSteps = activeSteps.filter((sIdx) => rudiment.steps[sIdx]?.eighth);
              const firstBeamed = beamedSteps[0];
              const lastBeamed = beamedSteps[beamedSteps.length - 1];
              const beamY = 14;
              const isTripletOrSextuplet =
                rudiment.stepsPerBeat === 3 || rudiment.stepsPerBeat === 6;
              const tupletNum =
                rudiment.stepsPerBeat === 6 && beamedSteps.length === 3
                  ? 3
                  : rudiment.stepsPerBeat;

              return (
                <g key={`beat-${beatIdx}`}>
                  {/* Subtle beat separator */}
                  {beatIdx > 0 && (
                    <line
                      x1={getStepX(start) - stepSpacing * 0.5}
                      y1={barTopY}
                      x2={getStepX(start) - stepSpacing * 0.5}
                      y2={barBottomY}
                      stroke="#27272a"
                      strokeDasharray="3 4"
                      strokeWidth="1.2"
                    />
                  )}

                  {/* Stems */}
                  {activeSteps.map((sIdx) => {
                    const x = getStepX(sIdx) + 6;
                    const step = rudiment.steps[sIdx];
                    const isCurrent = currentStep === sIdx;
                    return (
                      <g key={`stem-${sIdx}`}>
                        <line
                          x1={x}
                          y1={soundInstrument === 'hihat' ? snareY - 4 : snareY - 2}
                          x2={x}
                          y2={beamY}
                          stroke={isCurrent ? '#eab308' : '#e4e4e7'}
                          strokeWidth="1.8"
                        />
                        {/* Diddle slash (/) on stem */}
                        {step.diddle === 1 && (
                          <line
                            x1={x - 5}
                            y1={28}
                            x2={x + 5}
                            y2={22}
                            stroke="#38bdf8"
                            strokeWidth="2.3"
                            strokeLinecap="round"
                          />
                        )}
                        {/* Buzz roll Z / double slash */}
                        {step.diddle === 2 && (
                          <g>
                            <line
                              x1={x - 5}
                              y1={30}
                              x2={x + 5}
                              y2={24}
                              stroke="#a855f7"
                              strokeWidth="2"
                              strokeLinecap="round"
                            />
                            <line
                              x1={x - 5}
                              y1={24}
                              x2={x + 5}
                              y2={18}
                              stroke="#a855f7"
                              strokeWidth="2"
                              strokeLinecap="round"
                            />
                          </g>
                        )}
                      </g>
                    );
                  })}

                  {/* Primary Beam */}
                  {beamedSteps.length > 1 && (
                    <line
                      x1={getStepX(firstBeamed) + 6}
                      y1={beamY}
                      x2={getStepX(lastBeamed) + 6}
                      y2={beamY}
                      stroke="#e4e4e7"
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                  )}

                  {/* Secondary Beam for 16th / 6-per-beat */}
                  {beamedSteps.length > 1 && rudiment.stepsPerBeat >= 4 && (
                    <line
                      x1={getStepX(firstBeamed) + 6}
                      y1={beamY + 6}
                      x2={getStepX(lastBeamed) + 6}
                      y2={beamY + 6}
                      stroke="#e4e4e7"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                  )}

                  {/* Standalone Eighth Note Flags (colcheia) */}
                  {eighthSteps.map((sIdx) => {
                    const fx = getStepX(sIdx) + 6;
                    return (
                      <path
                        key={`flag-${sIdx}`}
                        d={`M ${fx} ${beamY} Q ${fx + 10} ${beamY + 6}, ${fx + 7} ${beamY + 18}`}
                        fill="none"
                        stroke="#e4e4e7"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                      />
                    );
                  })}

                  {/* Triplet / Sextuplet number */}
                  {isTripletOrSextuplet && beamedSteps.length >= 3 && (
                    <text
                      x={(getStepX(firstBeamed) + getStepX(lastBeamed)) / 2 + 4}
                      y={9}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="800"
                      fill="#a1a1aa"
                    >
                      {tupletNum}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Notes, Accents, Flams, Drags, Rests, and Sticking */}
            {rudiment.steps.map((step, stepIdx) => {
              const x = getStepX(stepIdx);
              const isCurrent = currentStep === stepIdx;
              const noteColor = isCurrent ? '#eab308' : '#f4f4f5';
              const hand = getHandLabel(step.hand);
              const customAcc = accentOverrides[rudiment.id]?.[stepIdx];
              const hasAccent = customAcc !== undefined ? customAcc : step.val === 2;

              return (
                <g
                  key={`step-${stepIdx}`}
                  onClick={!singleLineStaff && step.val > 0 ? () => handleToggleAccent(stepIdx) : undefined}
                  className={!singleLineStaff && step.val > 0 ? 'cursor-pointer' : undefined}
                >
                  {/* Generous invisible hit area for easy mobile/desktop accent toggling */}
                  {!singleLineStaff && step.val > 0 && (
                    <rect
                      x={x - Math.min(18, stepSpacing * 0.45)}
                      y={0}
                      width={Math.min(36, stepSpacing * 0.9)}
                      height={136}
                      fill="transparent"
                    />
                  )}

                  {/* Active Playhead Highlight */}
                  {isCurrent && (
                    <rect
                      x={x - 14}
                      y={12}
                      width={28}
                      height={120}
                      rx={6}
                      fill="rgba(234, 179, 8, 0.12)"
                      stroke="rgba(234, 179, 8, 0.4)"
                      strokeWidth="1"
                    />
                  )}

                  {step.val === 0 ? (
                    <text
                      x={x}
                      y={snareY + 6}
                      textAnchor="middle"
                      fontSize="16"
                      fontWeight="700"
                      fill="#52525b"
                    >
                      𝄽
                    </text>
                  ) : (
                    <g>
                      {/* Accent (>) */}
                      {hasAccent && (
                        <path
                          d={`M ${x - 5} 2 L ${x + 5} 5.5 L ${x - 5} 9`}
                          fill="none"
                          stroke="#eab308"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )}

                      {/* Flam grace note */}
                      {step.val === 4 && (
                        <g>
                          <ellipse
                            cx={x - 10}
                            cy={snareY - 2}
                            rx={3.4}
                            ry={2.4}
                            transform={`rotate(-20 ${x - 10} ${snareY - 2})`}
                            fill={noteColor}
                          />
                          <line
                            x1={x - 7.2}
                            y1={snareY - 2}
                            x2={x - 7.2}
                            y2={snareY - 14}
                            stroke={noteColor}
                            strokeWidth="1.2"
                          />
                          <line
                            x1={x - 10.5}
                            y1={snareY - 7}
                            x2={x - 4}
                            y2={snareY - 12}
                            stroke={noteColor}
                            strokeWidth="1.2"
                          />
                          <path
                            d={`M ${x - 10} ${snareY + 2} Q ${x - 6} ${snareY + 6}, ${x - 2} ${snareY + 3}`}
                            fill="none"
                            stroke={noteColor}
                            strokeWidth="1.1"
                          />
                        </g>
                      )}

                      {/* Drag double grace notes */}
                      {step.val === 5 && (
                        <g>
                          <ellipse
                            cx={x - 15.5}
                            cy={snareY - 2}
                            rx={3}
                            ry={2.1}
                            transform={`rotate(-20 ${x - 15.5} ${snareY - 2})`}
                            fill={noteColor}
                          />
                          <ellipse
                            cx={x - 9.5}
                            cy={snareY - 2}
                            rx={3}
                            ry={2.1}
                            transform={`rotate(-20 ${x - 9.5} ${snareY - 2})`}
                            fill={noteColor}
                          />
                          <line
                            x1={x - 13}
                            y1={snareY - 2}
                            x2={x - 13}
                            y2={snareY - 14}
                            stroke={noteColor}
                            strokeWidth="1.1"
                          />
                          <line
                            x1={x - 7}
                            y1={snareY - 2}
                            x2={x - 7}
                            y2={snareY - 14}
                            stroke={noteColor}
                            strokeWidth="1.1"
                          />
                          <line
                            x1={x - 13}
                            y1={snareY - 14}
                            x2={x - 7}
                            y2={snareY - 14}
                            stroke={noteColor}
                            strokeWidth="2.1"
                          />
                          <line
                            x1={x - 13}
                            y1={snareY - 10.5}
                            x2={x - 7}
                            y2={snareY - 10.5}
                            stroke={noteColor}
                            strokeWidth="1.8"
                          />
                          <path
                            d={`M ${x - 14} ${snareY + 2} Q ${x - 8} ${snareY + 6.5}, ${x - 2} ${snareY + 3}`}
                            fill="none"
                            stroke={noteColor}
                            strokeWidth="1.1"
                          />
                        </g>
                      )}

                      {/* Main Notehead */}
                      {soundInstrument === 'hihat' ? (
                        <g>
                          <line
                            x1={x - 5.5}
                            y1={snareY - 5}
                            x2={x + 5.5}
                            y2={snareY + 5}
                            stroke={noteColor}
                            strokeWidth="2.3"
                            strokeLinecap="round"
                          />
                          <line
                            x1={x - 5.5}
                            y1={snareY + 5}
                            x2={x + 5.5}
                            y2={snareY - 5}
                            stroke={noteColor}
                            strokeWidth="2.3"
                            strokeLinecap="round"
                          />
                        </g>
                      ) : (
                        <ellipse
                          cx={x}
                          cy={snareY}
                          rx={6.8}
                          ry={4.8}
                          transform={`rotate(-20 ${x} ${snareY})`}
                          fill={noteColor}
                        />
                      )}
                    </g>
                  )}

                  {/* Sticking R / L */}
                  {hand && (
                    <text
                      x={x}
                      y={122}
                      textAnchor="middle"
                      fontSize={hand === 'R+L' ? 11 : 15}
                      fontWeight="900"
                      fill={
                        isCurrent
                          ? '#ffffff'
                          : hand === 'R+L'
                            ? '#34d399'
                            : hand === 'R'
                              ? '#fbbf24'
                              : '#38bdf8'
                      }
                    >
                      {hand}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {afterScoreSlot}

      {/* Study Timer & Offline Download below sheet music (mobile only) */}
      <div className={`flex sm:hidden flex-wrap items-center justify-between gap-2 ${cardSurfaceClass} rounded-2xl p-3 shadow-lg`}>
        <div className="flex items-center gap-1.5 bg-zinc-950 border border-zinc-800 rounded-xl px-2.5 py-1.5 text-xs">
          <Clock size={14} className={isPlaying || timerRunning ? 'text-yellow-400 animate-pulse' : 'text-zinc-400'} />
          <span className="text-zinc-400 font-semibold">Estudo:</span>
          <span className="font-mono font-black text-white tabular-nums">
            {formatStudyTime(studySeconds)}
          </span>
          <button
            type="button"
            onClick={() => setTimerRunning((v) => !v)}
            className="ml-1 px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-[10px] font-bold text-zinc-200"
            title={timerRunning || isPlaying ? 'Pausar cronômetro' : 'Iniciar cronômetro'}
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
              title="Zerar tempo de estudo"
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
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border ${isOfflineReady
            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 hover:bg-red-500/20 hover:text-red-300 hover:border-red-500/40'
            : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-yellow-500/50 hover:text-yellow-400'
            }`}
          title={isOfflineReady ? 'Salvo offline (Clique para remover)' : 'Baixar para offline'}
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
    </div>
  );
}

