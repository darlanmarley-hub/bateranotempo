import React, { useState, useRef, useEffect } from 'react';
import { Play, Square, BookOpen, Minus, Plus, Clock, ChevronDown, ChevronUp, Trash2, Edit2, X, Save } from 'lucide-react';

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

export interface ScheduleItem {
  name: string;
  duration: string;
  description: string;
}

export interface Schedule {
  id: string;
  title: string;
  level: string;
  totalDuration: string;
  items: ScheduleItem[];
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
  },
  {
    id: '6',
    name: 'Five Stroke Roll',
    videoUrl: 'https://www.dropbox.com/scl/fi/nsrese6afywyw5226c35t/five-stroke-roll.mp4?rlkey=ld59vze76xqwl0j1pbe8od3yr&st=riz80bxg&raw=1',
  },
  {
    id: '7',
    name: 'Five Stroke Roll (Triplet)',
    videoUrl: 'https://www.dropbox.com/scl/fi/31c7zs60120wjugi5xiwl/five-stroke-roll-Triplet.mp4?rlkey=370pznhua169swbwwarv120lj&st=ppvga91p&raw=1',
  },
  {
    id: '8',
    name: 'Six Stroke Roll',
    videoUrl: 'https://www.dropbox.com/scl/fi/jtx2z0buylhp0hqhbe6b6/six-stroke-roll.mp4?rlkey=bfc9p2pgxg6e1g0sw5x8kw06o&st=4933eyyn&raw=1',
  },
  {
    id: '9',
    name: 'Seven Stroke Roll',
    videoUrl: 'https://www.dropbox.com/scl/fi/jnuead4r0d99l16p9q6fa/seven-stroke-roll.mp4?rlkey=xl2mvpvl41jkt142fckcbvemu&st=98uqoyun&raw=1',
  },
  {
    id: '10',
    name: 'Seven Stroke Roll (Triplet)',
    videoUrl: 'https://www.dropbox.com/scl/fi/5om4gg51s4t2x6smbxydj/seven-stroke-roll-triplet.mp4?rlkey=kwouon1m6zez7ore7t6tscf6k&st=qn1ssmd3&raw=1',
  },
  {
    id: '11',
    name: 'Nine Stroke Roll',
    videoUrl: 'https://www.dropbox.com/scl/fi/476gtwhfh128a6nn1uwvc/nine-stroke-roll.mp4?rlkey=kb8tupf5frasrrwltonkdxaxz&st=o4vayug8&raw=1',
  },
  {
    id: '12',
    name: 'Ten Stroke Roll',
    videoUrl: 'https://www.dropbox.com/scl/fi/asexazk51o87p3xtge5dv/ten-stroke-roll.mp4?rlkey=q2k2pmsyssf2blpai27chzop8&st=p3iawbwi&raw=1',
  },
  {
    id: '13',
    name: 'Eleven Stroke Roll',
    videoUrl: 'https://www.dropbox.com/scl/fi/dcdqlsp4ias9h0gkhfesd/eleven-stroke-roll.mp4?rlkey=ejrvr9krfcatzg66x7et1v0do&st=z3qp6x0r&raw=1',
  },
  {
    id: '14',
    name: 'Thirteen Stroke Roll',
    videoUrl: 'https://www.dropbox.com/scl/fi/qdlkg84clz2ls7zhyh9x4/thirteen-stroke-roll.mp4?rlkey=52qarcz0tld3rvqjmo9r8khpm&st=vr6a3g5d&raw=1',
  }
];

export default function RudimentsView() {
  const [activeCategory, setActiveCategory] = useState<'rudiments' | 'schedules'>('rudiments');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedRudimentId, setSelectedRudimentId] = useState<string>(RUDIMENTS[0].id);
  const [expandedScheduleId, setExpandedScheduleId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackRates, setPlaybackRates] = useState<Record<string, number>>({});

  const [customSchedules, setCustomSchedules] = useState<Schedule[]>(() => {
    try {
      const saved = localStorage.getItem('customSchedules');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });
  const [isCreatingSchedule, setIsCreatingSchedule] = useState(false);
  const [formData, setFormData] = useState<Schedule>({ id: '', title: '', level: '', totalDuration: '', items: [] });
  const [formError, setFormError] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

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

  useEffect(() => {
    localStorage.setItem('customSchedules', JSON.stringify(customSchedules));
  }, [customSchedules]);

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

  const handleSaveSchedule = () => {
    if (!formData.title.trim()) return setFormError('Dê um título ao cronograma');
    if (formData.items.length === 0) return setFormError('Adicione pelo menos um exercício');
    if (formData.items.some(i => !i.name.trim())) return setFormError('Preencha o nome de todos os exercícios');

    setFormError('');
    if (formData.id) {
      setCustomSchedules(prev => prev.map(s => s.id === formData.id ? formData : s));
    } else {
      setCustomSchedules(prev => [...prev, { ...formData, id: `custom-${Date.now()}` }]);
    }
    setIsCreatingSchedule(false);
  };

  const togglePlay = (rudiment: Rudiment) => {
    if (!rudiment.audioUrl && !rudiment.videoUrl) {
      alert('A mídia para este estudo ainda não foi adicionada.');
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
    <div className="absolute inset-0 flex flex-col bg-black p-4 sm:p-6 overflow-y-auto pb-40">
      <div className="flex items-center space-x-3 mb-6">
        <BookOpen className="text-yellow-500" size={28} />
        <h2 className="text-2xl font-black text-white tracking-tight">Estudos</h2>
      </div>
      
        <audio 
          ref={audioRef} 
          onEnded={() => {
            setIsPlaying(false);
            setCurrentTime(0);
          }}
          onTimeUpdate={handleTimeUpdate}
          playsInline 
          preload="auto" 
        />

      <div className="flex bg-zinc-900 p-1 rounded-xl border border-zinc-800 mb-6">
        <button
          onClick={() => {
            setActiveCategory('rudiments');
            setIsPlaying(false);
          }}
          className={`flex-1 py-3 text-xs sm:text-sm font-bold rounded-lg transition-colors ${activeCategory === 'rudiments' ? 'bg-yellow-500 text-black' : 'text-zinc-400 hover:text-white'}`}
        >
          40 Rudimentos
        </button>
        <button
          onClick={() => {
            setActiveCategory('schedules');
            setIsPlaying(false);
          }}
          className={`flex-1 py-3 text-xs sm:text-sm font-bold rounded-lg transition-colors ${activeCategory === 'schedules' ? 'bg-yellow-500 text-black' : 'text-zinc-400 hover:text-white'}`}
        >
          Cronogramas
        </button>
      </div>

      {activeCategory !== 'schedules' ? (
        <>
          <div className="mb-6 relative">
            <label htmlFor="study-select" className="block text-sm font-bold text-zinc-400 uppercase tracking-wider mb-2">
              Selecione o Rudimento
            </label>
            <div className="relative">
              <select
                id="study-select"
                value={selectedRudimentId}
                onChange={(e) => setSelectedRudimentId(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 text-white text-lg font-bold rounded-xl p-4 pr-10 focus:outline-none focus:ring-2 focus:ring-yellow-500 appearance-none"
              >
                {RUDIMENTS.map(study => (
                  <option key={study.id} value={study.id} className="text-white font-medium">{study.name}</option>
                ))}
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-zinc-400">
                <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            {RUDIMENTS
              .filter(r => r.id === selectedRudimentId)
              .map(rudiment => {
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
                <div className="relative w-full max-w-4xl overflow-hidden rounded-xl bg-white flex items-center justify-center aspect-[16/6] sm:aspect-[16/4.5]">
                  {rudiment.videoUrl ? (
                    <video
                      id={`video-${rudiment.id}`}
                      src={rudiment.videoUrl}
                      className="w-full h-full block pointer-events-none object-cover scale-[1.35] sm:scale-[1.25]"
                      playsInline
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
                {/* Speed Control */}
                <div className="flex items-center space-x-3 bg-zinc-800/50 rounded-full px-4 py-2 w-full sm:w-auto justify-center">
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
        </>
      ) : isCreatingSchedule ? (
        <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-5 sm:p-6 shadow-lg">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-xl font-black text-white">{formData.id ? 'Editar Cronograma' : 'Novo Cronograma'}</h3>
            <button onClick={() => setIsCreatingSchedule(false)} className="text-zinc-400 hover:text-white transition-colors bg-zinc-800 p-2 rounded-full">
              <X size={20} />
            </button>
          </div>

          {formError && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-500 px-4 py-3 rounded-xl mb-6 text-sm font-bold">
              {formError}
            </div>
          )}

          <div className="space-y-4 mb-8">
            <div>
              <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">Título do Cronograma</label>
              <input 
                className="w-full bg-black border border-zinc-800 rounded-xl p-4 text-white focus:outline-none focus:border-yellow-500 transition-colors" 
                placeholder="Ex: Treino de Velocidade" 
                value={formData.title} 
                onChange={e => setFormData({...formData, title: e.target.value})} 
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1">
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">Nível</label>
                <input 
                  className="w-full bg-black border border-zinc-800 rounded-xl p-4 text-white focus:outline-none focus:border-yellow-500 transition-colors" 
                  placeholder="Ex: Iniciante" 
                  value={formData.level} 
                  onChange={e => setFormData({...formData, level: e.target.value})} 
                />
              </div>
              <div className="flex-1">
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">Duração Total</label>
                <input 
                  className="w-full bg-black border border-zinc-800 rounded-xl p-4 text-white focus:outline-none focus:border-yellow-500 transition-colors" 
                  placeholder="Ex: 30 min" 
                  value={formData.totalDuration} 
                  onChange={e => setFormData({...formData, totalDuration: e.target.value})} 
                />
              </div>
            </div>
          </div>

          <div className="space-y-4 mb-8">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-white font-bold uppercase tracking-wider text-sm">Exercícios</h4>
              <span className="text-zinc-500 text-xs font-bold">{formData.items.length} itens</span>
            </div>
            
            {formData.items.map((item, idx) => (
              <div key={idx} className="bg-black/50 border border-zinc-800 rounded-2xl p-4 relative group">
                <button 
                  onClick={() => {
                    const newItems = [...formData.items];
                    newItems.splice(idx, 1);
                    setFormData({...formData, items: newItems});
                  }} 
                  className="absolute top-4 right-4 text-zinc-500 hover:text-red-500 transition-colors bg-zinc-900 p-2 rounded-lg"
                  title="Remover exercício"
                >
                  <Trash2 size={16} />
                </button>
                
                <div className="pr-12 space-y-3">
                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="flex-[2]">
                      <input 
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-white text-sm focus:outline-none focus:border-yellow-500 transition-colors" 
                        placeholder="Nome do exercício" 
                        value={item.name} 
                        onChange={e => {
                          const newItems = [...formData.items];
                          newItems[idx].name = e.target.value;
                          setFormData({...formData, items: newItems});
                        }} 
                      />
                    </div>
                    <div className="flex-1">
                      <input 
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-white text-sm focus:outline-none focus:border-yellow-500 transition-colors" 
                        placeholder="Duração (ex: 5 min)" 
                        value={item.duration} 
                        onChange={e => {
                          const newItems = [...formData.items];
                          newItems[idx].duration = e.target.value;
                          setFormData({...formData, items: newItems});
                        }} 
                      />
                    </div>
                  </div>
                  <textarea 
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-white text-sm min-h-[80px] focus:outline-none focus:border-yellow-500 transition-colors resize-none" 
                    placeholder="Descrição / Foco do exercício" 
                    value={item.description} 
                    onChange={e => {
                      const newItems = [...formData.items];
                      newItems[idx].description = e.target.value;
                      setFormData({...formData, items: newItems});
                    }} 
                  />
                </div>
              </div>
            ))}
            
            <button 
              onClick={() => setFormData({...formData, items: [...formData.items, { name: '', duration: '', description: '' }]})} 
              className="w-full py-4 border-2 border-dashed border-zinc-800 text-zinc-400 rounded-2xl hover:text-white hover:border-zinc-600 hover:bg-zinc-800/30 flex items-center justify-center gap-2 font-bold transition-all"
            >
              <Plus size={20} /> Adicionar Exercício
            </button>
          </div>

          <button 
            onClick={handleSaveSchedule} 
            className="w-full bg-yellow-500 text-black font-black py-4 rounded-xl flex items-center justify-center gap-2 hover:bg-yellow-400 transition-transform active:scale-95 shadow-lg shadow-yellow-500/20"
          >
            <Save size={20} /> Salvar Cronograma
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
            <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-2xl p-4 flex-1 w-full">
              <h3 className="text-yellow-500 font-bold flex items-center gap-2 mb-2">
                <Clock size={20} />
                Organize seus estudos
              </h3>
              <p className="text-zinc-400 text-sm">
                Crie sua própria rotina personalizada.
              </p>
            </div>
            <button
              onClick={() => {
                setFormData({ id: '', title: '', level: '', totalDuration: '', items: [] });
                setIsCreatingSchedule(true);
              }}
              className="bg-yellow-500 text-black font-black py-3 px-5 rounded-xl flex items-center justify-center gap-2 hover:bg-yellow-400 transition-transform active:scale-95 shadow-lg shadow-yellow-500/20 w-full sm:w-auto whitespace-nowrap"
            >
              <Plus size={20} />
              Novo Cronograma
            </button>
          </div>

          {customSchedules.length === 0 ? (
            <div className="text-center py-12 bg-zinc-900/50 border border-zinc-800/50 rounded-2xl">
              <Clock className="mx-auto h-12 w-12 text-zinc-600 mb-4" />
              <h3 className="text-lg font-bold text-white mb-2">Nenhum cronograma criado</h3>
              <p className="text-zinc-400 text-sm max-w-md mx-auto">
                Você ainda não tem nenhum cronograma personalizado. Clique em "Novo Cronograma" para criar sua primeira rotina de estudos.
              </p>
            </div>
          ) : (
            customSchedules.map((schedule) => {
              const isExpanded = expandedScheduleId === schedule.id;
              const isCustom = schedule.id.startsWith('custom-');
              
              return (
              <div 
                key={schedule.id} 
                className={`bg-zinc-900 border transition-colors rounded-2xl overflow-hidden ${isExpanded ? 'border-yellow-500/50' : 'border-zinc-800 hover:border-zinc-700'}`}
              >
                <div className="w-full flex items-center justify-between p-5">
                  <button 
                    onClick={() => setExpandedScheduleId(isExpanded ? null : schedule.id)}
                    className="flex-1 text-left pr-4"
                  >
                    <div className="flex items-center gap-3 mb-1">
                      <h3 className="text-lg font-black text-white">{schedule.title}</h3>
                    </div>
                    <div className="flex items-center gap-3 text-xs font-bold uppercase tracking-wider">
                      <span className="text-yellow-500">{schedule.level}</span>
                      <span className="text-zinc-600">•</span>
                      <span className="text-zinc-400 flex items-center gap-1">
                        <Clock size={14} />
                        {schedule.totalDuration}
                      </span>
                    </div>
                  </button>
                  
                  <div className="flex items-center gap-2">
                    {isCustom && (
                      <div className="flex items-center gap-1 mr-2 bg-black/50 p-1 rounded-lg border border-zinc-800/50">
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            setFormData(schedule);
                            setIsCreatingSchedule(true);
                          }}
                          className="p-2 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-md transition-colors"
                          title="Editar"
                        >
                          <Edit2 size={16} />
                        </button>
                        
                        {deletingId === schedule.id ? (
                          <div className="flex items-center gap-1 px-1">
                            <button 
                              onClick={(e) => { 
                                e.stopPropagation(); 
                                setCustomSchedules(prev => prev.filter(s => s.id !== schedule.id)); 
                                setDeletingId(null); 
                              }} 
                              className="text-white font-bold text-xs bg-red-500 hover:bg-red-600 px-3 py-2 rounded-md transition-colors"
                            >
                              Excluir
                            </button>
                            <button 
                              onClick={(e) => { 
                                e.stopPropagation(); 
                                setDeletingId(null); 
                              }} 
                              className="text-zinc-300 font-bold text-xs bg-zinc-700 hover:bg-zinc-600 px-3 py-2 rounded-md transition-colors"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button 
                            onClick={(e) => { 
                              e.stopPropagation(); 
                              setDeletingId(schedule.id); 
                            }} 
                            className="p-2 text-zinc-400 hover:text-red-500 hover:bg-red-500/10 rounded-md transition-colors"
                            title="Excluir"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    )}
                    <button 
                      onClick={() => setExpandedScheduleId(isExpanded ? null : schedule.id)}
                      className={`text-zinc-500 transition-transform p-1 ${isExpanded ? 'rotate-180' : ''}`}
                    >
                      <ChevronDown size={24} />
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="px-5 pb-5 pt-2 border-t border-zinc-800/50">
                    <div className="space-y-3">
                      {schedule.items.length > 0 ? schedule.items.map((item, index) => (
                        <div key={index} className="bg-black/50 rounded-xl p-4 border border-zinc-800/50">
                          <div className="flex justify-between items-start mb-2">
                            <h4 className="text-white font-bold flex items-center gap-2">
                              <span className="bg-zinc-800 text-zinc-400 w-6 h-6 rounded-full flex items-center justify-center text-xs">
                                {index + 1}
                              </span>
                              {item.name}
                            </h4>
                            {item.duration && (
                              <span className="text-yellow-500 text-xs font-bold bg-yellow-500/10 px-2 py-1 rounded-md whitespace-nowrap">
                                {item.duration}
                              </span>
                            )}
                          </div>
                          {item.description && (
                            <p className="text-zinc-400 text-sm pl-8">
                              {item.description}
                            </p>
                          )}
                        </div>
                      )) : (
                        <div className="text-center py-6 text-zinc-500 text-sm">
                          Nenhum exercício adicionado a este cronograma.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          }))}
        </div>
      )}
    </div>
  );
}
