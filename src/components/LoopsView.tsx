import React, { useState, useRef, useEffect } from 'react';
import { Play, Square, Plus, Minus, Music, Repeat, RotateCcw } from 'lucide-react';

export interface Loop {
  id: string;
  name: string;
  style: string;
  filename: string;
  playbackRate: number;
}

// Hardcoded list of loops that come pre-installed with the app
const PRE_INSTALLED_LOOPS: Loop[] = [
  { id: '1', name: 'Forró', style: 'Forró', filename: 'https://www.dropbox.com/scl/fi/znwx7vf79gobtwobcefmz/forro-01.mp3?rlkey=ltuizz8p0c4la79vqjrco0ez2&st=kkqvmmgm&raw=1', playbackRate: 1.0 },
  { id: '2', name: 'Xote', style: 'Xote', filename: 'https://www.dropbox.com/scl/fi/3zh21fzhsqy4nh37du21q/xote-01.mp3?rlkey=q02v42jh5nlge6rs8chq914ts&st=txqnjxe8&raw=1', playbackRate: 1.0 },
];

export default function LoopsView() {
  const [loops, setLoops] = useState<Loop[]>(PRE_INSTALLED_LOOPS);
  const [activeLoopId, setActiveLoopId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentAudioUrlRef = useRef<string | null>(null);

  // Group loops by style
  const styles = Array.from(new Set(loops.map(l => l.style)));

  const togglePlay = (loop: Loop) => {
    if (activeLoopId === loop.id && isPlaying) {
      setIsPlaying(false);
      if (audioRef.current) {
        audioRef.current.pause();
      }
    } else {
      setActiveLoopId(loop.id);
      setIsPlaying(true);
      
      if (audioRef.current) {
        const audioUrl = loop.filename;
        if (currentAudioUrlRef.current !== audioUrl) {
          audioRef.current.src = audioUrl;
          currentAudioUrlRef.current = audioUrl;
          audioRef.current.load(); // Force load on mobile
        }
        audioRef.current.playbackRate = loop.playbackRate;
        
        const playPromise = audioRef.current.play();
        if (playPromise !== undefined) {
          playPromise.catch(e => {
            console.error("Audio play error:", e);
            setIsPlaying(false);
            if (e.name === 'NotSupportedError' || e.message.includes('src')) {
              alert(`Arquivo de áudio não encontrado ou formato não suportado: ${loop.filename}`);
            }
          });
        }
      }
    }
  };

  // Keep playback rate in sync if it changes while playing
  useEffect(() => {
    if (audioRef.current && activeLoopId) {
      const loop = loops.find(l => l.id === activeLoopId);
      if (loop) {
        audioRef.current.playbackRate = loop.playbackRate;
      }
    }
  }, [loops, activeLoopId]);

  const changeSpeed = (loopId: string, delta: number) => {
    setLoops(prevLoops => prevLoops.map(l => {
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

  const setSpeed = (loopId: string, newRate: number) => {
    setLoops(prevLoops => prevLoops.map(l => {
      if (l.id === loopId) {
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
        <h2 className="text-2xl font-black text-white tracking-tight">Loops Inclusos</h2>
      </div>
      
      <audio ref={audioRef} loop playsInline preload="auto" />

      <div className="space-y-8">
        {styles.map(style => (
          <div key={style} className="space-y-4">
            <h3 className="text-xl font-bold text-yellow-500 border-b border-zinc-800 pb-2">{style}</h3>
            <div className="space-y-6">
              {loops.filter(l => l.style === style).map(loop => (
                <div key={loop.id} className="bg-zinc-900 border border-zinc-800 rounded-3xl p-5 sm:p-6 flex flex-col space-y-6 shadow-lg">
                  {/* Header: Title and Play Button */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4 overflow-hidden">
                      <div className="w-12 h-12 rounded-full bg-zinc-800 flex items-center justify-center shrink-0">
                        <Music className="text-yellow-500" size={24} />
                      </div>
                      <span className="text-white font-black text-lg sm:text-xl truncate">{loop.name}</span>
                    </div>
                    
                    <button 
                      onClick={() => togglePlay(loop)}
                      className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center transition-all transform hover:scale-105 active:scale-95 shrink-0 shadow-lg ${
                        activeLoopId === loop.id && isPlaying 
                          ? 'bg-red-500 text-white shadow-red-500/20' 
                          : 'bg-yellow-500 text-black shadow-yellow-500/20'
                      }`}
                    >
                      {activeLoopId === loop.id && isPlaying ? (
                        <Square size={24} fill="currentColor" />
                      ) : (
                        <Play size={28} fill="currentColor" className="ml-1" />
                      )}
                    </button>
                  </div>

                  {/* Speed Controls */}
                  <div className="bg-zinc-950 rounded-2xl p-4 sm:p-5 border border-zinc-800/50 flex flex-col space-y-5">
                    <div className="flex items-center justify-between">
                      <span className="text-zinc-400 text-sm font-bold uppercase tracking-wider">Andamento</span>
                      <div className="flex items-center space-x-3">
                        <button 
                          onClick={() => setSpeed(loop.id, 1.0)}
                          className="flex items-center space-x-1 text-[10px] font-bold uppercase tracking-wider bg-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-700 px-3 py-1.5 rounded-lg transition-colors"
                        >
                          <RotateCcw size={12} />
                          <span>Reset</span>
                        </button>
                        <span className="text-2xl sm:text-3xl font-black text-yellow-500 font-mono w-24 text-right">
                          {loop.playbackRate.toFixed(2)}x
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center space-x-3 sm:space-x-4">
                      <button 
                        onClick={() => changeSpeed(loop.id, -0.05)} 
                        className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-300 flex items-center justify-center transition-colors shrink-0 active:scale-95"
                      >
                        <Minus size={24} />
                      </button>
                      
                      <input 
                        type="range" 
                        min="0.5" 
                        max="2.0" 
                        step="0.01"
                        value={loop.playbackRate}
                        onChange={(e) => setSpeed(loop.id, parseFloat(e.target.value))}
                        className="flex-1 h-3 bg-zinc-800 rounded-full appearance-none cursor-pointer accent-yellow-500"
                      />
                      
                      <button 
                        onClick={() => changeSpeed(loop.id, 0.05)} 
                        className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-300 flex items-center justify-center transition-colors shrink-0 active:scale-95"
                      >
                        <Plus size={24} />
                      </button>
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
