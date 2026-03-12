import React, { useState, useRef, useEffect } from 'react';
import { Play, Square, BookOpen, Minus, Plus, Repeat } from 'lucide-react';

export interface Rudiment {
  id: string;
  name: string;
  imageUrl?: string;
  videoUrl?: string;
  audioUrl?: string;
  visualizer?: {
    bpm: number;
    offsetSeconds: number;
    notesPerBeat: number; // e.g., 4 for 16th notes
    notes: { x: number; y: number }[]; // X and Y percentages (0-100)
  };
}

// Mapeamento aproximado das 16 notas na imagem do Single Stroke Roll
const singleStrokeNotes = Array.from({ length: 16 }).map((_, i) => {
  const startX = 10.5;
  const endX = 89.5;
  const gap = 3.5; // Espaço extra no meio
  const step = (endX - startX - gap) / 15;
  return {
    x: startX + (i * step) + (i >= 8 ? gap : 0),
    y: 42
  };
});

// Placeholder list of rudiments. You can update the URLs when you have them!
const RUDIMENTS: Rudiment[] = [
  {
    id: '1',
    name: 'Single Stroke Roll',
    videoUrl: 'https://www.dropbox.com/scl/fi/fo1g7d285d8i0crc537jr/single-stroke.mp4?rlkey=vtz5es1r3wbnzvn9quv0nqwvo&st=4u1456o3&raw=1',
  },
  {
    id: '2',
    name: 'Single Stroke Four',
    videoUrl: 'https://www.dropbox.com/scl/fi/rk5cv8c9f96k9u00water/single-stroke-four.mp4?rlkey=xpiz1spkodj7sx5ydj75h7qyv&st=7etk43bt&raw=1',
  },
  {
    id: '3',
    name: 'Single Stroke Seven',
    videoUrl: 'https://www.dropbox.com/scl/fi/3v4xix2mfc1yvbom5mjgl/single-stroke-seven.mp4?rlkey=vx1b6nbew1rxi1n7qu1mf9cbj&st=zc7ufbm5&raw=1',
  },
  {
    id: '4',
    name: 'Double Stroke Roll',
    videoUrl: 'https://www.dropbox.com/scl/fi/14e3nrdnfe0qijo222gqn/double-stroke-roll.mp4?rlkey=x2okkwu5s7t8apwr6x838keg0&st=56wy73ck&raw=1',
  },
  {
    id: '5',
    name: 'Triple Stroke Roll',
    videoUrl: 'https://www.dropbox.com/scl/fi/woicfb0jmiab4j1tkmslq/triple-stroke-roll.mp4?rlkey=fs6tapsclol4gha7cxjba0jaw&st=l1qk4v80&raw=1',
  }
];

export default function RudimentsView() {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedRudimentId, setSelectedRudimentId] = useState<string>(RUDIMENTS[0].id);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackRates, setPlaybackRates] = useState<Record<string, number>>({});
  const [loopingRudiments, setLoopingRudiments] = useState<Record<string, boolean>>({});

  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }
    };
  }, []);

  // Update playback rate when it changes
  useEffect(() => {
    if (activeId) {
      const rudiment = RUDIMENTS.find(r => r.id === activeId);
      const rate = playbackRates[activeId] || 1;
      if (rudiment?.videoUrl) {
        const videoEl = document.getElementById(`video-${activeId}`) as HTMLVideoElement;
        if (videoEl) videoEl.playbackRate = rate;
      } else if (audioRef.current) {
        audioRef.current.playbackRate = rate;
      }
    }
  }, [playbackRates, activeId]);

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const togglePlay = (rudiment: Rudiment) => {
    if (!rudiment.audioUrl && !rudiment.videoUrl) {
      alert('A mídia para este rudimento ainda não foi adicionada.');
      return;
    }

    if (activeId === rudiment.id && isPlaying) {
      setIsPlaying(false);
      if (rudiment.videoUrl) {
        const videoEl = document.getElementById(`video-${rudiment.id}`) as HTMLVideoElement;
        videoEl?.pause();
      } else if (audioRef.current) {
        audioRef.current.pause();
      }
    } else {
      setActiveId(rudiment.id);
      setIsPlaying(true);
      
      if (rudiment.videoUrl) {
        audioRef.current?.pause();
        
        // Pause any playing videos
        document.querySelectorAll('video').forEach(v => {
          v.pause();
          v.currentTime = 0;
        });

        const videoEl = document.getElementById(`video-${rudiment.id}`) as HTMLVideoElement;
        if (videoEl) {
          videoEl.currentTime = 0;
          videoEl.playbackRate = playbackRates[rudiment.id] || 1;
          const playPromise = videoEl.play();
          if (playPromise !== undefined) {
            playPromise.catch(e => {
              console.error("Video play error:", e);
              setIsPlaying(false);
            });
          }
        }
      } else if (audioRef.current && rudiment.audioUrl) {
        // Pause any playing videos
        document.querySelectorAll('video').forEach(v => v.pause());
        
        audioRef.current.src = rudiment.audioUrl;
        audioRef.current.playbackRate = playbackRates[rudiment.id] || 1;
        audioRef.current.load();
        
        const playPromise = audioRef.current.play();
        if (playPromise !== undefined) {
          playPromise.catch(e => {
            console.error("Audio play error:", e);
            setIsPlaying(false);
            alert(`Erro ao reproduzir o áudio.`);
          });
        }
      }
    }
  };

  return (
    <div className="flex flex-col h-full bg-black p-4 sm:p-6 overflow-y-auto pb-36">
      <div className="flex items-center space-x-3 mb-6">
        <BookOpen className="text-yellow-500" size={28} />
        <h2 className="text-2xl font-black text-white tracking-tight">40 Rudimentos</h2>
      </div>
      
        <audio 
          ref={audioRef} 
          onEnded={() => {
            if (activeId && loopingRudiments[activeId]) {
              if (audioRef.current) {
                audioRef.current.currentTime = 0;
                audioRef.current.play().catch(e => console.error("Audio loop play error:", e));
              }
            } else {
              setIsPlaying(false);
              setCurrentTime(0);
            }
          }}
          onTimeUpdate={handleTimeUpdate}
          playsInline 
          preload="auto" 
        />

      <div className="mb-6 relative">
        <label htmlFor="rudiment-select" className="block text-sm font-bold text-zinc-400 uppercase tracking-wider mb-2">Selecione o Rudimento</label>
        <div className="relative">
          <select
            id="rudiment-select"
            value={selectedRudimentId}
            onChange={(e) => setSelectedRudimentId(e.target.value)}
            className="w-full bg-zinc-900 border border-zinc-800 text-white text-lg font-bold rounded-xl p-4 pr-10 focus:outline-none focus:ring-2 focus:ring-yellow-500 appearance-none"
          >
            {RUDIMENTS.map(rudiment => (
              <option key={rudiment.id} value={rudiment.id} className="text-white font-medium">{rudiment.name}</option>
            ))}
          </select>
          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-zinc-400">
            <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
          </div>
        </div>
      </div>

      <div className="space-y-6">
        {RUDIMENTS.filter(r => r.id === selectedRudimentId).map(rudiment => {
          // Calculate which note should be highlighted
          let activeNoteIndex = -1;

          if (rudiment.visualizer && activeId === rudiment.id && isPlaying) {
            const timePerNote = 60 / rudiment.visualizer.bpm / rudiment.visualizer.notesPerBeat;
            const timeSinceStart = currentTime - rudiment.visualizer.offsetSeconds;
            if (timeSinceStart >= 0) {
              activeNoteIndex = Math.floor(timeSinceStart / timePerNote);
            }
          }

          return (
            <div key={rudiment.id} className="bg-zinc-900 border border-zinc-800 rounded-3xl p-5 sm:p-6 flex flex-col space-y-5 shadow-lg">
              <h3 className="text-xl font-black text-white">{rudiment.name}</h3>
              
              {/* Media Container */}
              <div className="w-full bg-black rounded-2xl overflow-hidden flex items-center justify-center border border-zinc-800/50 p-0 sm:p-2">
                <div className="relative w-full max-w-4xl overflow-hidden rounded-xl aspect-[16/6] sm:aspect-[16/4.5] bg-white flex items-center justify-center">
                  {rudiment.videoUrl ? (
                    <video
                      id={`video-${rudiment.id}`}
                      src={rudiment.videoUrl}
                      className="w-full h-full object-cover scale-[1.35] sm:scale-[1.25] block pointer-events-none"
                      playsInline
                      loop={loopingRudiments[rudiment.id] || false}
                      onPlay={() => {
                        setActiveId(rudiment.id);
                        setIsPlaying(true);
                        audioRef.current?.pause();
                      }}
                      onPause={() => {
                        if (activeId === rudiment.id) setIsPlaying(false);
                      }}
                      onEnded={() => {
                        if (activeId === rudiment.id) setIsPlaying(false);
                      }}
                    />
                  ) : rudiment.imageUrl ? (
                    <>
                      <img 
                        src={rudiment.imageUrl} 
                        alt={`Partitura de ${rudiment.name}`} 
                        className="w-full h-auto block rounded-xl" 
                        referrerPolicy="no-referrer" 
                      />
                      {/* Visualizer Overlay */}
                      {rudiment.visualizer && activeId === rudiment.id && isPlaying && (
                        <div className="absolute top-0 left-0 w-full h-full pointer-events-none">
                          {rudiment.visualizer.notes.map((note, index) => {
                            const isActive = index === activeNoteIndex;
                            return (
                              <div
                                key={index}
                                className={`absolute w-4 h-4 sm:w-6 sm:h-6 rounded-full -ml-2 -mt-2 sm:-ml-3 sm:-mt-3 transition-all duration-75 shadow-lg ${
                                  isActive 
                                    ? 'bg-yellow-500 scale-100 opacity-90 shadow-yellow-500/50' 
                                    : 'bg-yellow-500/0 scale-50 opacity-0'
                                }`}
                                style={{ left: `${note.x}%`, top: `${note.y}%` }}
                              />
                            );
                          })}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="min-h-[120px] flex items-center justify-center">
                      <span className="text-zinc-500 text-sm font-medium uppercase tracking-wider">Imagem não disponível</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Controls */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-4">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 w-full sm:w-auto">
                  {/* Speed Control */}
                  <div className="flex items-center space-x-3 bg-zinc-800/50 rounded-full px-4 py-2">
                    <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider mr-2">Velocidade</span>
                    <button 
                      onClick={() => setPlaybackRates(prev => ({ ...prev, [rudiment.id]: Math.max(0.25, (prev[rudiment.id] || 1) - 0.25) }))} 
                      className="text-zinc-400 hover:text-white disabled:opacity-30 transition-colors" 
                      disabled={(playbackRates[rudiment.id] || 1) <= 0.25}
                    >
                      <Minus size={18} />
                    </button>
                    <span className="text-sm font-bold text-white w-12 text-center">{playbackRates[rudiment.id] || 1}x</span>
                    <button 
                      onClick={() => setPlaybackRates(prev => ({ ...prev, [rudiment.id]: Math.min(2.0, (prev[rudiment.id] || 1) + 0.25) }))} 
                      className="text-zinc-400 hover:text-white disabled:opacity-30 transition-colors" 
                      disabled={(playbackRates[rudiment.id] || 1) >= 2.0}
                    >
                      <Plus size={18} />
                    </button>
                  </div>

                  {/* Loop Toggle */}
                  <button
                    onClick={() => setLoopingRudiments(prev => ({ ...prev, [rudiment.id]: !prev[rudiment.id] }))}
                    className={`flex items-center space-x-2 px-4 py-2 rounded-full font-bold transition-colors text-sm ${
                      loopingRudiments[rudiment.id]
                        ? 'bg-yellow-500/20 text-yellow-500 border border-yellow-500/50'
                        : 'bg-zinc-800/50 text-zinc-400 border border-transparent hover:text-white'
                    }`}
                  >
                    <Repeat size={16} />
                    <span>Loop</span>
                  </button>
                </div>

                {/* Play Button */}
                <button 
                  onClick={() => togglePlay(rudiment)}
                  className={`px-6 py-3 rounded-full flex items-center space-x-2 font-bold transition-all transform hover:scale-105 active:scale-95 shadow-lg w-full sm:w-auto justify-center ${
                    activeId === rudiment.id && isPlaying 
                      ? 'bg-red-500 text-white shadow-red-500/20' 
                      : 'bg-yellow-500 text-black shadow-yellow-500/20'
                  }`}
                >
                  {activeId === rudiment.id && isPlaying ? (
                    <>
                      <Square size={20} fill="currentColor" />
                      <span>Parar Áudio</span>
                    </>
                  ) : (
                    <>
                      <Play size={20} fill="currentColor" />
                      <span>Ouvir Exemplo</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
