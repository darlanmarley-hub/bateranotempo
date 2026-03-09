import React, { useState, useEffect, useRef } from 'react';
import { Play, Square, Plus, Minus, Settings, Music, Target, Trophy, ChevronDown, ChevronUp, Save } from 'lucide-react';
import { MetronomeEngine, MetronomeConfig, SmartFeatures } from '../lib/MetronomeEngine';
import { motion } from 'motion/react';

interface MetronomeViewProps {
  engine: MetronomeEngine;
  config: MetronomeConfig;
  setConfig: (config: MetronomeConfig) => void;
  isPlaying: boolean;
  setIsPlaying: (playing: boolean) => void;
  currentBeat: number;
  currentSubdivision: number;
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
  currentSubdivision,
  onSaveClick,
  activeSongName,
}: MetronomeViewProps) {
  const [tapTimes, setTapTimes] = useState<number[]>([]);

  const handlePlayPause = () => {
    if (isPlaying) {
      engine.stop();
      setIsPlaying(false);
    } else {
      engine.setSmartFeatures({ readingMode: { ...engine.smartFeatures.readingMode, enabled: false } });
      engine.start();
      setIsPlaying(true);
    }
  };

  const handleBpmChange = (delta: number) => {
    const newBpm = Math.max(30, Math.min(300, config.bpm + delta));
    setConfig({ ...config, bpm: newBpm });
    engine.setConfig({ bpm: newBpm });
  };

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

  const handleTimeSignatureChange = (beats: number) => {
    // When changing time signature, keep accents that are still within bounds
    const newAccents = config.accents.filter(a => a < beats);
    // If we removed the only accent, maybe add beat 0 back if it was there, but let's just keep it simple
    if (newAccents.length === 0 && config.accents.length > 0) {
      newAccents.push(0);
    }
    setConfig({ ...config, beatsPerMeasure: beats, accents: newAccents });
    engine.setConfig({ beatsPerMeasure: beats, accents: newAccents });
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
    <div className="flex flex-col items-center justify-start sm:justify-center w-full h-full p-4 sm:p-6 space-y-6 sm:space-y-8 overflow-y-auto pb-32 sm:pb-6 pt-8 sm:pt-6">
      {/* Visualizer & Accents */}
      <div className="flex flex-col items-center space-y-4 mb-8">
        <div className="flex space-x-4">
          {Array.from({ length: config.beatsPerMeasure }).map((_, i) => (
            <div key={i} className="flex flex-col items-center space-y-3">
              <motion.div
                className={`w-4 h-4 rounded-full ${
                  currentBeat === i 
                    ? (config.accents.includes(i) ? 'bg-yellow-400 scale-125' : 'bg-zinc-400 scale-125') 
                    : (config.accents.includes(i) ? 'bg-yellow-500/50' : 'bg-zinc-700')
                } transition-all duration-100`}
                animate={currentBeat === i ? { scale: [1, 1.5, 1] } : { scale: 1 }}
                transition={{ duration: 0.2 }}
              />
              <button
                onClick={() => toggleAccent(i)}
                className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                  config.accents.includes(i)
                    ? 'bg-yellow-500/20 text-yellow-500 border border-yellow-500/50'
                    : 'bg-zinc-900 text-zinc-500 border border-zinc-800 hover:bg-zinc-800 hover:text-zinc-300'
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
            onClick={() => handleBpmChange(-1)}
            className="p-3 sm:p-4 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors"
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
            onClick={() => handleBpmChange(1)}
            className="p-3 sm:p-4 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors"
          >
            <Plus className="w-8 h-8 sm:w-10 sm:h-10" />
          </button>
        </div>

        {/* Play Button */}
        <button
          onClick={handlePlayPause}
          className={`w-20 h-20 sm:w-24 sm:h-24 rounded-full flex items-center justify-center shadow-lg transition-all transform hover:scale-105 active:scale-95 shrink-0 ${
            isPlaying
              ? 'bg-red-500 text-white shadow-red-500/20'
              : 'bg-yellow-500 text-black shadow-yellow-500/20'
          }`}
        >
          {isPlaying ? <Square className="w-8 h-8 sm:w-10 sm:h-10" fill="currentColor" /> : <Play className="w-10 h-10 sm:w-12 sm:h-12 ml-2" fill="currentColor" />}
        </button>
      </div>

      {/* Actions */}
      <div className="flex flex-col sm:flex-row space-y-3 sm:space-y-0 sm:space-x-4 w-full max-w-xs sm:max-w-none justify-center">
        <button
          onClick={handleTapTempo}
          className="px-6 py-3 rounded-full border border-zinc-700 text-zinc-400 hover:bg-zinc-800 hover:text-white transition-all font-medium tracking-wide uppercase text-sm w-full sm:w-auto"
        >
          Tap Tempo
        </button>
        <button
          onClick={onSaveClick}
          className="px-6 py-3 rounded-full border border-yellow-500 text-yellow-500 hover:bg-yellow-500 hover:text-black transition-all font-medium tracking-wide uppercase text-sm flex items-center justify-center space-x-2 w-full sm:w-auto"
        >
          <Save size={16} />
          <span>Salvar no Show</span>
        </button>
      </div>

      {/* Controls Grid */}
      <div className="flex flex-col w-full max-w-md mt-4 sm:mt-8 space-y-4">
        {/* Time Signature */}
        <div className="bg-zinc-900 rounded-2xl p-4 flex items-center justify-between border border-zinc-800">
          <span className="text-zinc-400 text-sm font-medium tracking-wide">Compasso</span>
          <select
            value={config.beatsPerMeasure}
            onChange={(e) => handleTimeSignatureChange(parseInt(e.target.value))}
            className="bg-zinc-800 text-white text-lg font-bold focus:outline-none text-center rounded-lg px-4 py-2 cursor-pointer border border-zinc-700 hover:border-zinc-600 transition-colors"
          >
            {[2, 3, 4, 5, 6, 7, 8, 9, 12].map((b) => (
              <option key={b} value={b}>
                {b}/4
              </option>
            ))}
          </select>
        </div>

        {/* Subdivision */}
        <div className="bg-zinc-900 rounded-2xl p-5 flex flex-col space-y-4 border border-zinc-800">
          <div className="flex items-center justify-between">
            <span className="text-zinc-400 text-sm font-medium tracking-wide">Subdivisão</span>
            <span className="text-yellow-500 font-bold text-xs bg-yellow-500/10 px-2 py-1 rounded-md">
              {config.subdivision} {config.subdivision === 1 ? 'nota' : 'notas'} por tempo
            </span>
          </div>
          
          <div 
            className="flex space-x-3 overflow-x-auto pb-2 snap-x [&::-webkit-scrollbar]:hidden" 
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
          >
            {[
              { val: 1, label: 'Semínima', icon: '♩' },
              { val: 2, label: 'Colcheia', icon: '♫' },
              { val: 3, label: 'Tercina', icon: '3' },
              { val: 4, label: 'Semicolcheia', icon: '♬' },
              { val: 5, label: 'Quintina', icon: '5' },
              { val: 6, label: 'Sextina', icon: '6' },
              { val: 7, label: 'Septina', icon: '7' },
              { val: 8, label: 'Fusa', icon: '8' },
            ].map((sub) => (
              <button
                key={sub.val}
                onClick={() => handleSubdivisionChange(sub.val)}
                className={`flex flex-col items-center justify-center min-w-[80px] h-20 rounded-xl snap-center transition-all duration-200 border ${
                  config.subdivision === sub.val
                    ? 'bg-yellow-500 text-black border-yellow-500 shadow-[0_0_15px_rgba(234,179,8,0.15)] scale-105'
                    : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:bg-zinc-800 hover:text-zinc-200'
                }`}
              >
                <span className="text-2xl mb-1">{sub.icon}</span>
                <span className="text-[10px] font-bold uppercase tracking-wider opacity-90">{sub.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

    </div>
  );
}
