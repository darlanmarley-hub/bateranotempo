import React, { useState, useRef, useEffect } from 'react';
import { Play, Square, Plus, Minus, Upload, Music, Repeat, Trash2, Loader2 } from 'lucide-react';

export interface Loop {
  id: number;
  name: string;
  filename: string;
  created_at: string;
  playbackRate?: number; // Client-side only state
}

export default function LoopsView() {
  const [loops, setLoops] = useState<Loop[]>([]);
  const [activeLoopId, setActiveLoopId] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentAudioUrlRef = useRef<string | null>(null);

  // Fetch loops on mount
  useEffect(() => {
    fetchLoops();
  }, []);

  const fetchLoops = async () => {
    try {
      const res = await fetch('/api/loops');
      if (res.ok) {
        const data = await res.json();
        // Initialize playbackRate for each loop
        setLoops(data.map((l: any) => ({ ...l, playbackRate: 1.0 })));
      }
    } catch (error) {
      console.error('Failed to fetch loops:', error);
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    const formData = new FormData();
    formData.append('audio', file);
    // Remove extension for display name
    const name = file.name.replace(/\.[^/.]+$/, "");
    formData.append('name', name);

    try {
      const res = await fetch('/api/loops', {
        method: 'POST',
        body: formData,
      });
      
      if (res.ok) {
        const newLoop = await res.json();
        setLoops(prev => [{ ...newLoop, playbackRate: 1.0 }, ...prev]);
      } else {
        alert('Erro ao fazer upload do loop.');
      }
    } catch (error) {
      console.error('Upload error:', error);
      alert('Erro ao fazer upload do loop.');
    } finally {
      setIsUploading(false);
      // Reset input
      event.target.value = '';
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Tem certeza que deseja excluir este loop?')) return;
    
    if (activeLoopId === id) {
      setIsPlaying(false);
      setActiveLoopId(null);
      if (audioRef.current) audioRef.current.pause();
    }

    try {
      const res = await fetch(`/api/loops/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setLoops(prev => prev.filter(l => l.id !== id));
      }
    } catch (error) {
      console.error('Delete error:', error);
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
      if (loop) {
        const audioUrl = `/uploads/${loop.filename}`;
        let srcChanged = false;
        
        if (currentAudioUrlRef.current !== audioUrl) {
          audioRef.current.src = audioUrl;
          currentAudioUrlRef.current = audioUrl;
          srcChanged = true;
        }
        
        audioRef.current.playbackRate = loop.playbackRate || 1.0;
        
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

  const changeSpeed = (loopId: number, delta: number) => {
    setLoops(prevLoops => prevLoops.map(l => {
      if (l.id === loopId) {
        const currentRate = l.playbackRate || 1.0;
        const newRate = Math.max(0.5, Math.min(2.0, currentRate + delta));
        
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
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-3">
          <Repeat className="text-yellow-500" size={28} />
          <h2 className="text-2xl font-black text-white tracking-tight">Meus Loops</h2>
        </div>
        
        <label className={`cursor-pointer flex items-center justify-center px-4 py-2 bg-yellow-500 hover:bg-yellow-400 text-black font-bold rounded-xl transition-colors ${isUploading ? 'opacity-50 pointer-events-none' : ''}`}>
          {isUploading ? <Loader2 size={18} className="animate-spin mr-2" /> : <Upload size={18} className="mr-2" />}
          <span>{isUploading ? 'Enviando...' : 'Adicionar Loop'}</span>
          <input 
            type="file" 
            accept="audio/mp3,audio/wav,audio/ogg,audio/mpeg" 
            className="hidden" 
            onChange={handleFileUpload} 
            disabled={isUploading}
          />
        </label>
      </div>
      
      <audio ref={audioRef} loop playsInline preload="auto" />

      {loops.length === 0 && !isUploading ? (
        <div className="flex flex-col items-center justify-center h-64 text-zinc-500 space-y-4 border-2 border-dashed border-zinc-800 rounded-3xl">
          <Music size={48} className="opacity-20" />
          <p className="text-center px-4">Nenhum loop adicionado ainda.<br/>Clique em "Adicionar Loop" para fazer o upload.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {loops.map(loop => (
            <div key={loop.id} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 flex flex-col space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between space-y-4 sm:space-y-0">
                <div className="flex items-center space-x-3 overflow-hidden">
                  <Music className="text-zinc-500 shrink-0" size={20} />
                  <span className="text-white font-bold truncate">{loop.name}</span>
                </div>
                
                <div className="flex items-center justify-between sm:justify-end space-x-2">
                  <div className="flex items-center space-x-2 sm:space-x-4">
                    {/* Speed Controls */}
                    <div className="flex items-center space-x-1 bg-zinc-950 rounded-lg p-1 border border-zinc-800">
                      <button onClick={() => changeSpeed(loop.id, -0.05)} className="p-2 text-zinc-400 hover:text-white transition-colors">
                        <Minus size={16} />
                      </button>
                      <span className="text-xs font-mono w-12 text-center text-yellow-500 font-bold">
                        {(loop.playbackRate || 1.0).toFixed(2)}x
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

                    {/* Delete */}
                    <button 
                      onClick={() => handleDelete(loop.id)}
                      className="w-10 h-10 rounded-full flex items-center justify-center text-zinc-500 hover:text-red-500 hover:bg-red-500/10 transition-colors shrink-0"
                      title="Excluir Loop"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
