import React, { useState, useRef, useEffect } from 'react';
import { Play, Square, Plus, Minus, Upload, Music, Repeat } from 'lucide-react';

export interface Loop {
  id: string;
  name: string;
  style: string;
  audioUrl: string | null;
  playbackRate: number;
}

export default function LoopsView() {
  const [loops, setLoops] = useState<Loop[]>([
    { id: '1', name: 'Meu Loop', style: 'Geral', audioUrl: null, playbackRate: 1.0 },
  ]);

  const [activeLoopId, setActiveLoopId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentAudioUrlRef = useRef<string | null>(null);

  // Group loops by style
  const styles = Array.from(new Set(loops.map(l => l.style)));

  const handleFileUpload = (loopId: string, event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setLoops(loops.map(l => l.id === loopId ? { ...l, audioUrl: url } : l));
    }
  };

  const togglePlay = (loop: Loop) => {
    if (activeLoopId === loop.id && isPlaying) {
      setIsPlaying(false);
    } else {
      setActiveLoopId(loop.id);
      setIsPlaying(true);
    }
  };

  useEffect(() => {
    if (audioRef.current && activeLoopId) {
      const loop = loops.find(l => l.id === activeLoopId);
      if (loop && loop.audioUrl) {
        let srcChanged = false;
        if (currentAudioUrlRef.current !== loop.audioUrl) {
          audioRef.current.src = loop.audioUrl;
          currentAudioUrlRef.current = loop.audioUrl;
          srcChanged = true;
        }
        
        audioRef.current.playbackRate = loop.playbackRate;
        
        if (isPlaying) {
          if (srcChanged || audioRef.current.paused) {
            audioRef.current.play().catch(e => console.error("Audio play error:", e));
          }
        } else {
          if (!audioRef.current.paused) {
            audioRef.current.pause();
          }
        }
      }
    } else if (audioRef.current) {
      audioRef.current.pause();
    }
  }, [activeLoopId, isPlaying, loops]);

  const changeSpeed = (loopId: string, delta: number) => {
    setLoops(loops.map(l => {
      if (l.id === loopId) {
        const newRate = Math.max(0.5, Math.min(2.0, l.playbackRate + delta));
        if (activeLoopId === loopId && audioRef.current) {
          audioRef.current.playbackRate = newRate;
        }
        return { ...l, playbackRate: newRate };
      }
      return l;
    }));
  };

  return (
    <div className="flex flex-col h-full bg-black p-4 sm:p-6 overflow-y-auto pb-36">
      <div className="flex items-center space-x-3 mb-6">
        <Repeat className="text-yellow-500" size={28} />
        <h2 className="text-2xl font-black text-white tracking-tight">Loops</h2>
      </div>
      
      <audio ref={audioRef} loop playsInline preload="auto" />

      <div className="space-y-8">
        {styles.map(style => (
          <div key={style} className="space-y-4">
            <h3 className="text-xl font-bold text-yellow-500 border-b border-zinc-800 pb-2">{style}</h3>
            <div className="space-y-3">
              {loops.filter(l => l.style === style).map(loop => (
                <div key={loop.id} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 flex flex-col space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between space-y-4 sm:space-y-0">
                    <div className="flex items-center space-x-3">
                      <Music className="text-zinc-500 shrink-0" size={20} />
                      <span className="text-white font-bold">{loop.name}</span>
                    </div>
                    
                    <div className="flex items-center justify-end space-x-2">
                      <div className="flex items-center space-x-4">
                        {/* Upload Button */}
                        <label className="cursor-pointer flex items-center justify-center p-3 bg-zinc-800 hover:bg-zinc-700 rounded-full transition-colors text-zinc-400 hover:text-white">
                          <Upload size={18} />
                          <input 
                            type="file" 
                            accept="audio/mp3,audio/wav,audio/ogg" 
                            className="hidden" 
                            onChange={(e) => handleFileUpload(loop.id, e)} 
                          />
                        </label>
                        
                        {/* Speed Controls */}
                        <div className="flex items-center space-x-2 bg-zinc-950 rounded-lg p-1">
                          <button onClick={() => changeSpeed(loop.id, -0.05)} className="p-2 text-zinc-400 hover:text-white transition-colors">
                            <Minus size={16} />
                          </button>
                          <span className="text-xs font-mono w-12 text-center text-yellow-500 font-bold">
                            {loop.playbackRate.toFixed(2)}x
                          </span>
                          <button onClick={() => changeSpeed(loop.id, 0.05)} className="p-2 text-zinc-400 hover:text-white transition-colors">
                            <Plus size={16} />
                          </button>
                        </div>
                        
                        {/* Play/Stop */}
                        <button 
                          onClick={() => togglePlay(loop)}
                          className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors shrink-0 ${
                            activeLoopId === loop.id && isPlaying 
                              ? 'bg-red-500/20 text-red-500 hover:bg-red-500/30' 
                              : 'bg-yellow-500/20 text-yellow-500 hover:bg-yellow-500/30'
                          }`}
                        >
                          {activeLoopId === loop.id && isPlaying ? (
                            <Square size={20} fill="currentColor" />
                          ) : (
                            <Play size={20} fill="currentColor" className="ml-1" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
