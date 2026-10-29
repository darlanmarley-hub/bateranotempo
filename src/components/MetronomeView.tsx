import React, { useState, useEffect, useRef } from 'react';
import { Play, Square, Plus, Minus, Settings, Music, Target, Trophy, ChevronDown, ChevronUp, Save, FolderCheck, CheckCircle2, Loader2, AlertCircle, ExternalLink, Clock, Sparkles, X, FolderLock, ShieldCheck } from 'lucide-react';
import { MetronomeEngine, MetronomeConfig, SmartFeatures } from '../lib/MetronomeEngine';
import { motion } from 'motion/react';
import Logo from './Logo';
import { supabase } from '../lib/supabase';
import InstallAppArea from './InstallAppArea';

const SubdivisionIcon = ({ count, isSixteenth = false, isThirtySecond = false, tuplet = null }: { count: number, isSixteenth?: boolean, isThirtySecond?: boolean, tuplet?: number | null }) => {
  if (count === 1) {
    return (
      <svg viewBox="0 0 24 40" className="h-full w-full max-h-12 fill-current stroke-current">
        <ellipse cx="12" cy="30" rx="4" ry="3" transform="rotate(-20 12 30)" stroke="none" />
        <line x1="15.5" y1="30" x2="15.5" y2="10" strokeWidth="1.5" />
      </svg>
    );
  }

  const noteSpacing = 14;
  const startX = 10;
  const width = startX * 2 + (count - 1) * noteSpacing;
  const endX = startX + (count - 1) * noteSpacing;
  const midX = width / 2;

  return (
    <svg viewBox={`0 0 ${width} 40`} className="h-full w-full max-h-12 max-w-full fill-current stroke-current">
      {Array.from({ length: count }).map((_, i) => {
        const cx = startX + i * noteSpacing;
        return (
          <g key={i}>
            <ellipse cx={cx} cy="30" rx="4" ry="3" transform={`rotate(-20 ${cx} 30)`} stroke="none" />
            <line x1={cx + 3.5} y1="30" x2={cx + 3.5} y2="15" strokeWidth="1.5" />
          </g>
        );
      })}
      
      {/* Beams */}
      <line x1={startX + 3.5} y1="15" x2={endX + 3.5} y2="15" strokeWidth="2.5" />
      {isSixteenth && (
        <line x1={startX + 3.5} y1="19" x2={endX + 3.5} y2="19" strokeWidth="2.5" />
      )}
      {isThirtySecond && (
        <>
          <line x1={startX + 3.5} y1="19" x2={endX + 3.5} y2="19" strokeWidth="2.5" />
          <line x1={startX + 3.5} y1="23" x2={endX + 3.5} y2="23" strokeWidth="2.5" />
        </>
      )}
      
      {/* Tuplet Bracket */}
      {tuplet && (
        <>
          <path d={`M ${startX + 3.5} 10 L ${startX + 3.5} 6 L ${midX - 6} 6`} fill="none" strokeWidth="1" />
          <text x={midX} y="9" fontSize="9" textAnchor="middle" stroke="none" fontWeight="bold" fontFamily="sans-serif">{tuplet}</text>
          <path d={`M ${midX + 6} 6 L ${endX + 3.5} 6 L ${endX + 3.5} 10`} fill="none" strokeWidth="1" />
        </>
      )}
    </svg>
  );
};

interface MetronomeViewProps {
  engine: MetronomeEngine;
  config: MetronomeConfig;
  setConfig: React.Dispatch<React.SetStateAction<MetronomeConfig>>;
  isPlaying: boolean;
  setIsPlaying: (playing: boolean) => void;
  currentBeat: number;
  onSaveClick: () => void;
  activeSongName: string | null;
}

export default function MetronomeView({
  engine,
  config,
  setConfig,
  isPlaying,
  setIsPlaying,
  currentBeat,
  onSaveClick,
  activeSongName,
}: MetronomeViewProps) {
  const [tapTimes, setTapTimes] = useState<number[]>([]);

  const handlePlayPause = () => {
    engine.unlockAudioContext();
    if (isPlaying) {
      engine.stop();
      setIsPlaying(false);
    } else {
      engine.setConfig({ accents: [] });
      setConfig(prev => ({ ...prev, accents: [] }));
      engine.setSmartFeatures({ readingMode: { ...engine.smartFeatures.readingMode, enabled: false } });
      engine.start();
      setIsPlaying(true);
    }
  };

  const bpmIntervalRef = useRef<number | null>(null);
  const bpmTimeoutRef = useRef<number | null>(null);

  const handleBpmChange = (delta: number) => {
    setConfig(prev => {
      const newBpm = Math.max(30, Math.min(300, prev.bpm + delta));
      engine.setConfig({ bpm: newBpm });
      return { ...prev, bpm: newBpm };
    });
  };

  const startBpmChange = (delta: number) => {
    handleBpmChange(delta);
    
    stopBpmChange(); // clear any existing

    bpmTimeoutRef.current = window.setTimeout(() => {
      bpmIntervalRef.current = window.setInterval(() => {
        handleBpmChange(delta);
      }, 50); // 50ms interval for smooth continuous change
    }, 400); // 400ms delay before continuous change starts
  };

  const stopBpmChange = () => {
    if (bpmTimeoutRef.current !== null) {
      clearTimeout(bpmTimeoutRef.current);
      bpmTimeoutRef.current = null;
    }
    if (bpmIntervalRef.current !== null) {
      clearInterval(bpmIntervalRef.current);
      bpmIntervalRef.current = null;
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return stopBpmChange;
  }, []);

  const handleBpmInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseInt(e.target.value);
    if (!isNaN(val)) {
      const newBpm = Math.max(30, Math.min(300, val));
      setConfig({ ...config, bpm: newBpm });
      engine.setConfig({ bpm: newBpm });
    }
  };

  const handleTapTempo = () => {
    const now = performance.now();
    const newTapTimes = [...tapTimes, now].slice(-4); // Keep last 4 taps
    setTapTimes(newTapTimes);

    if (newTapTimes.length >= 2) {
      const intervals = [];
      for (let i = 1; i < newTapTimes.length; i++) {
        intervals.push(newTapTimes[i] - newTapTimes[i - 1]);
      }
      const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
      const newBpm = Math.round(60000 / avgInterval);
      if (newBpm >= 30 && newBpm <= 300) {
        setConfig({ ...config, bpm: newBpm });
        engine.setConfig({ bpm: newBpm });
      }
    }
  };

  const handleTimeSignatureChange = (beats: number, unit: number = 4) => {
    // When changing time signature, keep accents that are still within bounds
    const newAccents = config.accents.filter(a => a < beats);
    // If we removed the only accent, maybe add beat 0 back if it was there, but let's just keep it simple
    if (newAccents.length === 0 && config.accents.length > 0) {
      newAccents.push(0);
    }
    setConfig({ ...config, beatsPerMeasure: beats, beatUnit: unit, accents: newAccents });
    engine.setConfig({ beatsPerMeasure: beats, beatUnit: unit, accents: newAccents });
  };

  const toggleAccent = (beatIndex: number) => {
    const newAccents = config.accents.includes(beatIndex)
      ? config.accents.filter(a => a !== beatIndex)
      : [...config.accents, beatIndex].sort();
    
    setConfig({ ...config, accents: newAccents });
    engine.setConfig({ accents: newAccents });
  };

  const handleSubdivisionChange = (sub: number) => {
    setConfig({ ...config, subdivision: sub as any });
    engine.setConfig({ subdivision: sub as any });
  };

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-start p-4 sm:p-6 space-y-6 sm:space-y-8 overflow-y-auto pb-24 sm:pb-28 pt-8 sm:pt-8">
      <Logo className="mb-2 sm:mb-4" />

      {/* Área Especial: Instalar na tela inicial do celular (desaparece automaticamente após adicionado) */}
      <InstallAppArea
        allowDismiss={true}
        className="max-w-md w-full mb-1 shrink-0"
      />

      {/* Visualizer & Accents */}
      <div className="flex flex-col items-center space-y-4 mb-8 w-full">
        <div className="flex flex-wrap justify-center gap-2 sm:gap-4 max-w-full px-2">
          {Array.from({ length: config.beatsPerMeasure }).map((_, i) => (
            <div key={i} className="flex flex-col items-center space-y-2 sm:space-y-3 mb-2">
              <motion.div
                className={`w-3 h-3 sm:w-4 sm:h-4 rounded-full ${
                  currentBeat === i 
                    ? (config.accents.includes(i) ? 'bg-yellow-400 scale-125' : 'bg-zinc-400 scale-125') 
                    : (config.accents.includes(i) ? 'bg-yellow-500/50' : 'bg-zinc-700')
                } transition-all duration-100`}
                animate={currentBeat === i ? { scale: [1, 1.5, 1] } : { scale: 1 }}
                transition={{ duration: 0.2 }}
              />
              <button
                onPointerDown={(e) => {
                  e.preventDefault();
                  toggleAccent(i);
                }}
                className={`w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-xs sm:text-sm font-bold transition-all transform active:scale-90 select-none touch-manipulation ${
                  config.accents.includes(i)
                    ? 'bg-yellow-500 text-black border-yellow-500 font-bold shadow-[0_0_10px_rgba(234,179,8,0.3)]'
                    : 'bg-zinc-900 text-zinc-500 border border-zinc-800 active:bg-zinc-800 active:text-zinc-300'
                }`}
              >
                {i + 1}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Active Song Name */}
      {activeSongName && (
        <div className="flex items-center space-x-2 bg-zinc-900/50 px-4 py-2 rounded-full border border-zinc-800 mb-2">
          <Music size={16} className="text-yellow-500" />
          <span className="text-yellow-400 font-bold text-sm tracking-wide">{activeSongName}</span>
        </div>
      )}

      {/* BPM Display */}
      <div className="flex flex-col items-center space-y-8">
        <div className="flex items-center space-x-4 sm:space-x-8">
          <button
            onPointerDown={(e) => {
              // Prevent default to avoid text selection/magnifier on some devices,
              // but touch-none class handles most of it.
              (e.target as HTMLElement).setPointerCapture(e.pointerId);
              startBpmChange(-1);
            }}
            onPointerUp={(e) => {
              (e.target as HTMLElement).releasePointerCapture(e.pointerId);
              stopBpmChange();
            }}
            onPointerLeave={stopBpmChange}
            onPointerCancel={stopBpmChange}
            className="p-3 sm:p-4 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors select-none touch-none"
          >
            <Minus className="w-8 h-8 sm:w-10 sm:h-10" />
          </button>
          
          <div className="flex flex-col items-center">
            <input
              type="number"
              value={config.bpm}
              onChange={handleBpmInput}
              className="text-6xl sm:text-7xl font-black text-white bg-transparent text-center w-32 sm:w-48 focus:outline-none font-mono"
              min="30"
              max="300"
            />
            <span className="text-zinc-500 font-medium tracking-widest uppercase text-sm mt-2">BPM</span>
          </div>

          <button
            onPointerDown={(e) => {
              (e.target as HTMLElement).setPointerCapture(e.pointerId);
              startBpmChange(1);
            }}
            onPointerUp={(e) => {
              (e.target as HTMLElement).releasePointerCapture(e.pointerId);
              stopBpmChange();
            }}
            onPointerLeave={stopBpmChange}
            onPointerCancel={stopBpmChange}
            className="p-3 sm:p-4 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors select-none touch-none"
          >
            <Plus className="w-8 h-8 sm:w-10 sm:h-10" />
          </button>
        </div>

        {/* Play Button */}
        <button
          onClick={handlePlayPause}
          onPointerDown={() => {
            engine.unlockAudioContext();
          }}
          className={`w-20 h-20 sm:w-24 sm:h-24 rounded-full flex items-center justify-center shadow-lg transition-all transform active:scale-95 hover:scale-105 shrink-0 select-none touch-manipulation ${
            isPlaying
              ? 'bg-red-500 text-white shadow-red-500/20'
              : 'bg-yellow-500 text-black shadow-yellow-500/20'
          }`}
        >
          {isPlaying ? <Square className="w-8 h-8 sm:w-10 sm:h-10" fill="currentColor" /> : <Play className="w-10 h-10 sm:w-12 sm:h-12 ml-2" fill="currentColor" />}
        </button>
      </div>

      {/* Actions */}
      <div className="flex flex-col sm:flex-row space-y-4 sm:space-y-0 sm:space-x-4 w-full max-w-xs sm:max-w-none justify-center items-start">
        <button
          onPointerDown={(e) => {
            e.preventDefault();
            handleTapTempo();
          }}
          className="px-6 py-3 rounded-full border border-zinc-700 text-zinc-400 active:bg-zinc-800 active:text-white active:scale-95 transition-all font-medium tracking-wide uppercase text-sm w-full sm:w-auto select-none touch-manipulation"
        >
          Tap Tempo
        </button>
        <div className="flex flex-col items-center space-y-2 w-full sm:w-auto">
          <button
            onClick={onSaveClick}
            className="px-6 py-3 rounded-full border border-yellow-500 text-yellow-500 hover:bg-yellow-500 hover:text-black transition-all font-medium tracking-wide uppercase text-sm flex items-center justify-center space-x-2 w-full"
          >
            <Save size={16} />
            <span>Salvar em Setlist</span>
          </button>
        </div>
      </div>

      {/* Controls Grid */}
      <div className="flex flex-col w-full max-w-md md:max-w-5xl mt-4 sm:mt-8 space-y-4">
        {/* Time Signature */}
        <div className="bg-zinc-900 rounded-2xl p-4 flex items-center justify-between border border-zinc-800 md:max-w-md md:mx-auto md:w-full">
          <span className="text-zinc-400 text-sm font-medium tracking-wide">Compasso</span>
          <select
            value={`${config.beatsPerMeasure}/${config.beatUnit || 4}`}
            onChange={(e) => {
              const [beats, unit] = e.target.value.split('/').map(Number);
              handleTimeSignatureChange(beats, unit);
            }}
            className="bg-zinc-800 text-white text-lg font-bold focus:outline-none text-center rounded-lg px-4 py-2 cursor-pointer border border-zinc-700 hover:border-zinc-600 transition-colors"
          >
            {[
              { b: 2, u: 4 },
              { b: 3, u: 4 },
              { b: 4, u: 4 },
              { b: 5, u: 4 },
              { b: 6, u: 4 },
              { b: 7, u: 4 },
              { b: 8, u: 4 },
              { b: 9, u: 4 },
              { b: 12, u: 4 }
            ].map(({ b, u }) => (
              <option key={`${b}/${u}`} value={`${b}/${u}`}>
                {b}/{u}
              </option>
            ))}
          </select>
        </div>

        {/* Timbre Selection */}
        <div className="bg-zinc-900 rounded-2xl p-4 flex items-center justify-between border border-zinc-800 md:max-w-md md:mx-auto md:w-full">
          <span className="text-zinc-400 text-sm font-medium tracking-wide">Timbre</span>
          <select
            value={config.sound || 'default'}
            onChange={(e) => {
              const newSound = e.target.value as any;
              setConfig({ ...config, sound: newSound });
              engine.setConfig({ sound: newSound });
            }}
            className="bg-zinc-800 text-white text-sm font-bold focus:outline-none text-center rounded-lg px-4 py-2 cursor-pointer border border-zinc-700 hover:border-zinc-600 transition-colors"
          >
            <option value="default">Timbre 1</option>
            <option value="woodblock">Timbre 2</option>
            <option value="cowbell">Timbre 3</option>
            <option value="clave">Timbre 4</option>
            <option value="drum">Timbre 5</option>
          </select>
        </div>

        {/* Subdivision */}
        <div className="bg-zinc-900 rounded-2xl p-4 sm:p-5 flex flex-col space-y-2 border border-zinc-800">
          <div className="flex items-center justify-between mb-2">
            <span className="text-zinc-400 text-sm font-medium tracking-wide">Subdivisão</span>
            <span className="text-yellow-500 font-bold text-xs bg-yellow-500/10 px-2 py-1 rounded-md uppercase tracking-wider">
              {[
                '',
                'Semínima',
                'Colcheia',
                'Tercina',
                'Semicolcheia',
                'Quintina',
                'Sextina',
                'Septina',
                'Fusa',
              ][config.subdivision]}
            </span>
          </div>
          
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-2 sm:gap-3">
            {[
              { val: 1, icon: <SubdivisionIcon count={1} /> },
              { val: 2, icon: <SubdivisionIcon count={2} /> },
              { val: 3, icon: <SubdivisionIcon count={3} tuplet={3} /> },
              { val: 4, icon: <SubdivisionIcon count={4} isSixteenth /> },
              { val: 5, icon: <SubdivisionIcon count={5} isSixteenth tuplet={5} /> },
              { val: 6, icon: <SubdivisionIcon count={6} isSixteenth tuplet={6} /> },
              { val: 7, icon: <SubdivisionIcon count={7} isSixteenth tuplet={7} /> },
              { val: 8, icon: <SubdivisionIcon count={8} isThirtySecond /> },
            ].map((sub) => (
              <button
                key={sub.val}
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleSubdivisionChange(sub.val);
                }}
                className={`flex flex-col items-center justify-center p-3 rounded-xl transition-all duration-200 border min-h-[80px] select-none touch-manipulation active:scale-95 ${
                  config.subdivision === sub.val
                    ? 'bg-yellow-500 text-black border-yellow-500 shadow-[0_0_15px_rgba(234,179,8,0.2)] scale-105 z-10'
                    : 'bg-zinc-950 text-zinc-400 border-zinc-800 active:bg-zinc-900 active:text-zinc-200'
                }`}
              >
                <div className="flex-1 flex items-center justify-center w-full">
                  {sub.icon}
                </div>
                <span className="text-xs font-bold opacity-70 mt-2">{sub.val}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

    </div>
  );
}
