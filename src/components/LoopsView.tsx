import React, { useState, useRef, useEffect } from 'react';
import { Play, Square, Plus, Minus, Music, Repeat, RotateCcw, Clock, Download, Check, Trash2, Loader2 } from 'lucide-react';
import { saveAudioOffline, getPlayableAudioUrl, removeOfflineAudio, getAllDownloadedAudioIds } from '../utils/offlineCache';

export interface Loop {
  id: string;
  name: string;
  style: string;
  filename: string;
  playbackRate: number;
  baseBpm: number;
}

// Hardcoded list of loops that come pre-installed with the app
const PRE_INSTALLED_LOOPS: Loop[] = [
  { id: '0', name: 'Samba', style: 'Samba', filename: 'https://dl.dropboxusercontent.com/scl/fi/ibiiharc4tpui5i2wc502/samba-01.mp3?rlkey=m5p3z9qb570rx8l38nwuonf28&st=d8lh78yf&raw=1', playbackRate: 1.0, baseBpm: 70 },
  { id: '1', name: 'Forró', style: 'Forró', filename: 'https://dl.dropboxusercontent.com/scl/fi/znwx7vf79gobtwobcefmz/forro-01.mp3?rlkey=ltuizz8p0c4la79vqjrco0ez2&st=kkqvmmgm&raw=1', playbackRate: 1.0, baseBpm: 100 },
  { id: '2', name: 'Xote', style: 'Xote', filename: 'https://dl.dropboxusercontent.com/scl/fi/3zh21fzhsqy4nh37du21q/xote-01.mp3?rlkey=q02v42jh5nlge6rs8chq914ts&st=txqnjxe8&raw=1', playbackRate: 1.0, baseBpm: 80 },
  { id: '3', name: 'Maracatu', style: 'Maracatu', filename: 'https://dl.dropboxusercontent.com/scl/fi/2gk6xyzaei6aid94ug2ta/maracatu-01.mp3?rlkey=86k7oq7h5lk8rkw4q1a7zff87&st=8xsv1a1i&raw=1', playbackRate: 1.0, baseBpm: 95 },
  { id: '4', name: 'Ijexá', style: 'Ijexá', filename: 'https://dl.dropboxusercontent.com/scl/fi/716qasyk52h28cev1hy57/ijexa.mp3?rlkey=bxnk5urq8yi2895pw4l1gz5ir&st=nunqv6w0&raw=1', playbackRate: 1.0, baseBpm: 90 },
  { id: '5', name: 'Worship', style: 'Worship', filename: 'https://dl.dropboxusercontent.com/scl/fi/qbe8m5jtyc7gjv390ojqi/Intense-44-Adagio-Worship-Percussion-Loop-70BPM-PreciseKeys-128k.mp3?rlkey=o6eth7ixhzj1fesplqhxbrtdy&st=dxs4lmhr&raw=1', playbackRate: 1.0, baseBpm: 70 },
  { id: '6', name: 'Rock', style: 'Rock', filename: 'https://dl.dropboxusercontent.com/scl/fi/06tw71pf228m955ckc6xh/Play-Along-Pop-Rock-2-Click-100BPM-10-MIN-Batera-na-Igreja-128k.mp3?rlkey=nzqj9thdicdgg15mvwtgg54m6&st=g4jzn6p6&raw=1', playbackRate: 1.0, baseBpm: 100 },
  { id: '7', name: 'Samba Reggae', style: 'Samba Reggae', filename: 'https://dl.dropboxusercontent.com/scl/fi/667yta9v0p6kk2vv3x9wr/samba-reggae-100-bpm.mp3?rlkey=hhym3jgfuwbdiedp4pn7m5tml&st=xff531dq&raw=1', playbackRate: 1.0, baseBpm: 100 },
  { id: '8', name: 'Funk', style: 'Funk', filename: 'https://dl.dropboxusercontent.com/scl/fi/qr81uoh2gk0kgief5c9jw/funk.mp4?rlkey=io9ipczvlclkdnf5u433sqpf1&st=8t0866l8&raw=1', playbackRate: 1.0, baseBpm: 122 },
  { id: '9', name: 'Reggae', style: 'Reggae', filename: 'https://dl.dropboxusercontent.com/scl/fi/0y1ased5k7mvjyoscjkep/reggae.mp4?rlkey=qvl9c7r4nwntneoonuc9q6556&st=1vk9p0pr&raw=1', playbackRate: 1.0, baseBpm: 80 },
  { id: '10', name: '4/4 Trading de 4 compassos 210 BPM', style: 'Trading', filename: 'https://dl.dropboxusercontent.com/scl/fi/1v0rlobxxv34en2d489c1/4-4-trading-four-210bpm.mp3?rlkey=01dfrdefdq14kfptxz08iucdp&st=bgffrw6u&raw=1', playbackRate: 1.0, baseBpm: 210 },
  { id: '11', name: '4/4 Trading de 4 compassos 160 BPM', style: 'Trading', filename: 'https://dl.dropboxusercontent.com/scl/fi/q925xro0is46mx1yp5p2w/4-4-trading-four-160bpm.mp3?rlkey=an0cldr5d8baq9kgil3bq3uzu&st=9h1hmw9f&raw=1', playbackRate: 1.0, baseBpm: 160 },
  { id: '12', name: '4/4 Trading de 4 compassos 105 BPM', style: 'Trading', filename: 'https://dl.dropboxusercontent.com/scl/fi/hcwhrxs10g32wwqg101gu/4-4-trading-four-105bpm.mp3?rlkey=bhf88ph4dw4tmcdm59ax86xpj&st=m0m7o4b1&raw=1', playbackRate: 1.0, baseBpm: 105 },
  { id: '13', name: '4/4 Trading de 8 compassos 240 BPM', style: 'Trading', filename: 'https://dl.dropboxusercontent.com/scl/fi/2n7lpamup6bmcgd9o5edc/4-4-trading-eight-240bpm.mp3?rlkey=jm6j3hh4xgxg4dqc1tvg9vyeu&st=us4672fq&raw=1', playbackRate: 1.0, baseBpm: 240 },
  { id: '14', name: '4/4 Trading de 8 compassos 210 BPM', style: 'Trading', filename: 'https://dl.dropboxusercontent.com/scl/fi/ji5tfedbh9l9iaqflpcpt/4-4-trading-eight-210bpm.mp3?rlkey=ymrlmk75q1pdjlyaffufcto0r&st=u8ckl98w&raw=1', playbackRate: 1.0, baseBpm: 210 },
  { id: '15', name: '4/4 Trading de 8 compassos 160 BPM', style: 'Trading', filename: 'https://dl.dropboxusercontent.com/scl/fi/djvbm4l91t7hc62i42bzv/4-4-trading-eight-160bpm.mp3?rlkey=1ntk7o26havk1it42s2u1wgfo&st=6pz93dck&raw=1', playbackRate: 1.0, baseBpm: 160 },
  { id: '16', name: '3/4 Trading de 4 compassos 160 BPM', style: 'Trading', filename: 'https://dl.dropboxusercontent.com/scl/fi/cydi6ixxmv6721le0b5yr/3-4-trading-four-160bpm.mp3?rlkey=ehpzacwhc4kbsfdz7780eqpty&st=0e2rvzhl&raw=1', playbackRate: 1.0, baseBpm: 160 },
  { id: '17', name: '3/4 Trading de 4 compassos 130 BPM', style: 'Trading', filename: 'https://dl.dropboxusercontent.com/scl/fi/ah22yy6stuibm6asmotqt/3-4-trading-four-130bpm.mp3?rlkey=eaiux3ad2db2ahdhwuhw6ql3y&st=51imsvwj&raw=1', playbackRate: 1.0, baseBpm: 130 },
  { id: '18', name: 'Jazz', style: 'Jazz', filename: 'https://dl.dropboxusercontent.com/scl/fi/psfmdeu7mictjey1ikeuc/jazz-125bpm.mp4?rlkey=ncb0egj74p8h11tbuqnruwpa5&st=udal0t4o&raw=1', playbackRate: 1.0, baseBpm: 125 },
];

export default function LoopsView() {
  const [loops, setLoops] = useState<Loop[]>(PRE_INSTALLED_LOOPS);
  const regularLoops = loops.filter(l => l.style !== 'Trading');
  const tradingLoops = loops.filter(l => l.style === 'Trading');
  
  const [activeLoopId, setActiveLoopId] = useState<string | null>(null);
  const [selectedLoopId, setSelectedLoopId] = useState<string>(regularLoops[0]?.id || '');
  const [selectedTradingId, setSelectedTradingId] = useState<string>(tradingLoops[0]?.id || '');
  const [isPlaying, setIsPlaying] = useState(false);
  const [sessionTime, setSessionTime] = useState(0);

  // Offline audio states
  const [downloadedIds, setDownloadedIds] = useState<Set<string>>(new Set());
  const [downloadProgress, setDownloadProgress] = useState<Record<string, number>>({});
  
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentAudioUrlRef = useRef<string | null>(null);
  const sessionTimerRef = useRef<number | null>(null);

  // Load list of downloaded loops from IndexedDB on mount
  useEffect(() => {
    getAllDownloadedAudioIds().then(ids => {
      setDownloadedIds(new Set(ids));
    });
  }, []);

  const handleToggleDownload = async (loop: Loop) => {
    const isDownloaded = downloadedIds.has(loop.id);
    if (isDownloaded) {
      const ok = await removeOfflineAudio(loop.id);
      if (ok) {
        if (activeLoopId === loop.id) {
          currentAudioUrlRef.current = null;
        }
        setDownloadedIds(prev => {
          const next = new Set(prev);
          next.delete(loop.id);
          return next;
        });
      }
    } else {
      setDownloadProgress(prev => ({ ...prev, [loop.id]: 1 }));
      const success = await saveAudioOffline(loop.id, loop.filename, loop.name, (prog) => {
        setDownloadProgress(prev => ({ ...prev, [loop.id]: prog }));
      });
      setDownloadProgress(prev => {
        const next = { ...prev };
        delete next[loop.id];
        return next;
      });
      if (success) {
        if (activeLoopId === loop.id) {
          currentAudioUrlRef.current = null;
        }
        setDownloadedIds(prev => new Set(prev).add(loop.id));
      } else {
        alert('Não foi possível baixar o áudio para uso offline. Verifique a conexão.');
      }
    }
  };

  const applyPitchPreservation = (audio: HTMLAudioElement | null) => {
    if (!audio) return;
    // @ts-ignore
    audio.preservesPitch = true;
    // @ts-ignore
    if (audio.mozPreservesPitch !== undefined) audio.mozPreservesPitch = true;
    // @ts-ignore
    if (audio.webkitPreservesPitch !== undefined) audio.webkitPreservesPitch = true;
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Group loops by style
  const styles = Array.from(new Set(loops.map(l => l.style)));

  const togglePlay = async (loop: Loop) => {
    if (activeLoopId === loop.id && isPlaying) {
      setIsPlaying(false);
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (sessionTimerRef.current) {
        clearInterval(sessionTimerRef.current);
        sessionTimerRef.current = null;
      }
    } else {
      if (activeLoopId !== loop.id) {
        setSessionTime(0);
      }
      setActiveLoopId(loop.id);
      setIsPlaying(true);
      
      if (sessionTimerRef.current) {
        clearInterval(sessionTimerRef.current);
      }
      sessionTimerRef.current = window.setInterval(() => {
        setSessionTime(prev => prev + 1);
      }, 1000);
      
      if (audioRef.current) {
        const audioUrl = await getPlayableAudioUrl(loop.id, loop.filename);
        if (currentAudioUrlRef.current !== audioUrl) {
          audioRef.current.src = audioUrl;
          currentAudioUrlRef.current = audioUrl;
          audioRef.current.load(); // Force load on mobile
        }
        audioRef.current.playbackRate = loop.playbackRate;
        applyPitchPreservation(audioRef.current);
        
        const playPromise = audioRef.current.play();
        if (playPromise !== undefined) {
          playPromise.catch(e => {
            console.error("Audio play error:", e);
            setIsPlaying(false);
            if (e.name === 'NotSupportedError' || e.message.includes('src')) {
              alert(`Arquivo de áudio não encontrado ou formato não suportado.`);
            }
          });
        }
      }
    }
  };

  // Keep playback rate and pitch preservation in sync if they change while playing
  useEffect(() => {
    if (audioRef.current && activeLoopId) {
      const loop = loops.find(l => l.id === activeLoopId);
      if (loop) {
        audioRef.current.playbackRate = loop.playbackRate;
        applyPitchPreservation(audioRef.current);
      }
    }
  }, [loops, activeLoopId]);

  // Cleanup audio on unmount
  const bpmIntervalRef = useRef<number | null>(null);
  const bpmTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }
      if (sessionTimerRef.current) {
        clearInterval(sessionTimerRef.current);
      }
      stopBpmChange();
    };
  }, []);

  const changeBpm = (loopId: string, deltaBpm: number) => {
    setLoops(prevLoops => prevLoops.map(l => {
      if (l.id === loopId) {
        const currentBpm = Math.round(l.baseBpm * l.playbackRate);
        const newBpm = Math.max(30, Math.min(300, currentBpm + deltaBpm));
        const newRate = newBpm / l.baseBpm;
        
        if (activeLoopId === loopId && audioRef.current) {
          audioRef.current.playbackRate = newRate;
        }
        return { ...l, playbackRate: newRate };
      }
      return l;
    }));
  };

  const startBpmChange = (loopId: string, delta: number) => {
    changeBpm(loopId, delta);
    
    stopBpmChange(); // clear any existing

    bpmTimeoutRef.current = window.setTimeout(() => {
      bpmIntervalRef.current = window.setInterval(() => {
        changeBpm(loopId, delta);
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

  const setBpm = (loopId: string, newBpm: number) => {
    setLoops(prevLoops => prevLoops.map(l => {
      if (l.id === loopId) {
        const newRate = newBpm / l.baseBpm;
        if (activeLoopId === loopId && audioRef.current) {
          audioRef.current.playbackRate = newRate;
        }
        return { ...l, playbackRate: newRate };
      }
      return l;
    }));
  };

  return (
    <div className="absolute inset-0 flex flex-col bg-black p-4 sm:p-6 overflow-y-auto pb-24 sm:pb-28">
      <div className="flex items-center space-x-3 mb-6">
        <Repeat className="text-yellow-500" size={28} />
        <h2 className="text-2xl font-black text-white tracking-tight">Áudios Inclusos</h2>
      </div>
      
      <audio ref={audioRef} loop playsInline preload="auto" />

      <div className="mb-6 relative">
        <label htmlFor="loop-select" className="block text-sm font-bold text-zinc-400 uppercase tracking-wider mb-2">Selecione o Loop</label>
        <div className="relative">
          <select
            id="loop-select"
            value={selectedLoopId}
            onChange={(e) => setSelectedLoopId(e.target.value)}
            className="w-full bg-zinc-900 border border-zinc-800 text-white text-lg font-bold rounded-xl p-4 pr-10 focus:outline-none focus:ring-2 focus:ring-yellow-500 appearance-none"
          >
            {regularLoops.map(loop => (
              <option key={loop.id} value={loop.id} className="text-white font-medium">{loop.name}</option>
            ))}
          </select>
          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-zinc-400">
            <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
          </div>
        </div>
      </div>

      <div className="space-y-8 mb-12">
        {regularLoops.filter(l => l.id === selectedLoopId).map(loop => (
          <div key={loop.id} className="bg-zinc-900 border border-zinc-800 rounded-3xl p-5 sm:p-6 flex flex-col space-y-6 shadow-lg">
            {/* Header: Title and Play Button */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4 overflow-hidden">
                      <div className="w-12 h-12 rounded-full bg-zinc-800 flex items-center justify-center shrink-0">
                        <Music className="text-yellow-500" size={24} />
                      </div>
                      <div className="flex flex-col">
                        <span className="text-white font-black text-lg sm:text-xl truncate">{loop.name}</span>
                        {activeLoopId === loop.id && (
                          <div className="flex items-center mt-1 space-x-2">
                            <span className="text-yellow-500 font-mono text-sm font-bold flex items-center">
                              <Clock size={14} className="mr-1" />
                              {formatTime(sessionTime)}
                            </span>
                            <button
                              onClick={(e) => { e.stopPropagation(); setSessionTime(0); }}
                              className="p-1.5 text-zinc-500 hover:text-red-400 hover:bg-red-400/10 rounded-md transition-colors"
                              title="Zerar tempo"
                            >
                              <RotateCcw size={16} />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-2 shrink-0">
                      <button
                        onClick={() => handleToggleDownload(loop)}
                        disabled={downloadProgress[loop.id] !== undefined}
                        className={`p-3.5 rounded-2xl flex items-center justify-center transition-all ${
                          downloadedIds.has(loop.id)
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 hover:bg-red-500/20 hover:text-red-400 hover:border-red-500/30'
                            : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700 hover:text-yellow-400 border border-zinc-700/60'
                        }`}
                        title={downloadedIds.has(loop.id) ? "Salvo offline (Clique para remover)" : "Baixar para offline"}
                      >
                        {downloadProgress[loop.id] !== undefined ? (
                          <div className="flex items-center space-x-1.5 px-1">
                            <Loader2 size={18} className="animate-spin text-yellow-500" />
                            <span className="text-[11px] font-mono font-bold text-yellow-400">{downloadProgress[loop.id]}%</span>
                          </div>
                        ) : downloadedIds.has(loop.id) ? (
                          <div className="flex items-center space-x-1">
                            <Check size={18} className="text-emerald-400" />
                            <span className="text-xs font-bold text-emerald-400 hidden sm:inline">Offline</span>
                          </div>
                        ) : (
                          <div className="flex items-center space-x-1">
                            <Download size={18} />
                            <span className="text-xs font-bold hidden sm:inline">Baixar para offline</span>
                          </div>
                        )}
                      </button>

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
                  </div>

                  {/* Speed Controls */}
                  <div className="bg-zinc-950 rounded-2xl p-4 sm:p-5 border border-zinc-800/50 flex flex-col space-y-5">
                    <div className="flex items-center justify-between">
                      <span className="text-zinc-400 text-sm font-bold uppercase tracking-wider">Andamento</span>
                      <div className="flex items-center space-x-3">
                        <button 
                          onClick={() => setBpm(loop.id, loop.baseBpm)}
                          className="flex items-center space-x-1 text-[10px] font-bold uppercase tracking-wider bg-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-700 px-3 py-1.5 rounded-lg transition-colors"
                        >
                          <RotateCcw size={12} />
                          <span>Reset</span>
                        </button>
                        <div className="flex flex-col items-end">
                          <span className="text-2xl sm:text-3xl font-black text-yellow-500 font-mono text-right">
                            {Math.round(loop.baseBpm * loop.playbackRate)} BPM
                          </span>
                          <span className="text-[10px] text-zinc-500 font-mono mt-[-4px]">{loop.playbackRate.toFixed(2)}x</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center space-x-3 sm:space-x-4">
                      <button 
                        onPointerDown={(e) => {
                          (e.target as HTMLElement).setPointerCapture(e.pointerId);
                          startBpmChange(loop.id, -1);
                        }}
                        onPointerUp={(e) => {
                          (e.target as HTMLElement).releasePointerCapture(e.pointerId);
                          stopBpmChange();
                        }}
                        onPointerLeave={stopBpmChange}
                        onPointerCancel={stopBpmChange}
                        className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-300 flex items-center justify-center transition-colors shrink-0 select-none touch-none"
                      >
                        <Minus size={24} />
                      </button>
                      
                      <input 
                        type="range" 
                        min={Math.round(loop.baseBpm * 0.5)} 
                        max={Math.round(loop.baseBpm * 2.0)} 
                        step="1"
                        value={Math.round(loop.baseBpm * loop.playbackRate)}
                        onChange={(e) => setBpm(loop.id, parseInt(e.target.value))}
                        className="flex-1 h-3 bg-zinc-800 rounded-full appearance-none cursor-pointer accent-yellow-500"
                      />
                      
                      <button 
                        onPointerDown={(e) => {
                          (e.target as HTMLElement).setPointerCapture(e.pointerId);
                          startBpmChange(loop.id, 1);
                        }}
                        onPointerUp={(e) => {
                          (e.target as HTMLElement).releasePointerCapture(e.pointerId);
                          stopBpmChange();
                        }}
                        onPointerLeave={stopBpmChange}
                        onPointerCancel={stopBpmChange}
                        className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-300 flex items-center justify-center transition-colors shrink-0 select-none touch-none"
                      >
                        <Plus size={24} />
                      </button>
                    </div>
                  </div>
                </div>
        ))}
      </div>

      <div className="flex items-center space-x-3 mb-6 mt-8">
        <Music className="text-yellow-500" size={28} />
        <h2 className="text-2xl font-black text-white tracking-tight">Estudos de solos no Jazz</h2>
      </div>

      <div className="mb-6 relative">
        <label htmlFor="trading-select" className="block text-sm font-bold text-zinc-400 uppercase tracking-wider mb-2">Selecione o Estudo</label>
        <div className="relative">
          <select
            id="trading-select"
            value={selectedTradingId}
            onChange={(e) => setSelectedTradingId(e.target.value)}
            className="w-full bg-zinc-900 border border-zinc-800 text-white text-lg font-bold rounded-xl p-4 pr-10 focus:outline-none focus:ring-2 focus:ring-yellow-500 appearance-none"
          >
            {tradingLoops.map(loop => (
              <option key={loop.id} value={loop.id} className="text-white font-medium">{loop.name}</option>
            ))}
          </select>
          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-zinc-400">
            <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
          </div>
        </div>
      </div>

      <div className="space-y-8">
        {tradingLoops.filter(l => l.id === selectedTradingId).map(loop => (
          <div key={loop.id} className="bg-zinc-900 border border-zinc-800 rounded-3xl p-5 sm:p-6 flex flex-col space-y-6 shadow-lg">
            {/* Header: Title and Play Button */}
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4 overflow-hidden">
                <div className="w-12 h-12 rounded-full bg-zinc-800 flex items-center justify-center shrink-0">
                  <Music className="text-yellow-500" size={24} />
                </div>
                <span className="text-white font-black text-lg sm:text-xl truncate">{loop.name}</span>
              </div>
              
              <div className="flex items-center space-x-2 shrink-0">
                <button
                  onClick={() => handleToggleDownload(loop)}
                  disabled={downloadProgress[loop.id] !== undefined}
                  className={`p-3.5 rounded-2xl flex items-center justify-center transition-all ${
                    downloadedIds.has(loop.id)
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 hover:bg-red-500/20 hover:text-red-400 hover:border-red-500/30'
                      : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700 hover:text-yellow-400 border border-zinc-700/60'
                  }`}
                  title={downloadedIds.has(loop.id) ? "Salvo offline (Clique para remover)" : "Baixar para offline"}
                >
                  {downloadProgress[loop.id] !== undefined ? (
                    <div className="flex items-center space-x-1.5 px-1">
                      <Loader2 size={18} className="animate-spin text-yellow-500" />
                      <span className="text-[11px] font-mono font-bold text-yellow-400">{downloadProgress[loop.id]}%</span>
                    </div>
                  ) : downloadedIds.has(loop.id) ? (
                    <div className="flex items-center space-x-1">
                      <Check size={18} className="text-emerald-400" />
                      <span className="text-xs font-bold text-emerald-400 hidden sm:inline">Offline</span>
                    </div>
                  ) : (
                    <div className="flex items-center space-x-1">
                      <Download size={18} />
                      <span className="text-xs font-bold hidden sm:inline">Baixar para offline</span>
                    </div>
                  )}
                </button>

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
            </div>

            {/* Speed Controls */}
            <div className="bg-zinc-950 rounded-2xl p-4 sm:p-5 border border-zinc-800/50 flex flex-col space-y-5">
              <div className="flex items-center justify-between">
                <span className="text-zinc-400 text-sm font-bold uppercase tracking-wider">Andamento</span>
                <div className="flex items-center space-x-3">
                  <button 
                    onClick={() => setBpm(loop.id, loop.baseBpm)}
                    className="flex items-center space-x-1 text-[10px] font-bold uppercase tracking-wider bg-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-700 px-3 py-1.5 rounded-lg transition-colors"
                  >
                    <RotateCcw size={12} />
                    <span>Reset</span>
                  </button>
                  <div className="flex flex-col items-end">
                    <span className="text-2xl sm:text-3xl font-black text-yellow-500 font-mono text-right">
                      {Math.round(loop.baseBpm * loop.playbackRate)} BPM
                    </span>
                    <span className="text-[10px] text-zinc-500 font-mono mt-[-4px]">{loop.playbackRate.toFixed(2)}x</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center space-x-3 sm:space-x-4">
                <button 
                  onPointerDown={(e) => {
                    (e.target as HTMLElement).setPointerCapture(e.pointerId);
                    startBpmChange(loop.id, -1);
                  }}
                  onPointerUp={(e) => {
                    (e.target as HTMLElement).releasePointerCapture(e.pointerId);
                    stopBpmChange();
                  }}
                  onPointerLeave={stopBpmChange}
                  onPointerCancel={stopBpmChange}
                  className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-300 flex items-center justify-center transition-colors shrink-0 select-none touch-none"
                >
                  <Minus size={24} />
                </button>
                
                <input 
                  type="range" 
                  min={Math.round(loop.baseBpm * 0.5)} 
                  max={Math.round(loop.baseBpm * 2.0)} 
                  step="1"
                  value={Math.round(loop.baseBpm * loop.playbackRate)}
                  onChange={(e) => setBpm(loop.id, parseInt(e.target.value))}
                  className="flex-1 h-3 bg-zinc-800 rounded-full appearance-none cursor-pointer accent-yellow-500"
                />
                
                <button 
                  onPointerDown={(e) => {
                    (e.target as HTMLElement).setPointerCapture(e.pointerId);
                    startBpmChange(loop.id, 1);
                  }}
                  onPointerUp={(e) => {
                    (e.target as HTMLElement).releasePointerCapture(e.pointerId);
                    stopBpmChange();
                  }}
                  onPointerLeave={stopBpmChange}
                  onPointerCancel={stopBpmChange}
                  className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-300 flex items-center justify-center transition-colors shrink-0 select-none touch-none"
                >
                  <Plus size={24} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
