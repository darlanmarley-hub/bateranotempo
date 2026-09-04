import React, { useState, useEffect, useRef } from 'react';
import { Play, Plus, Minus, Trash2, ChevronLeft, Folder, FolderOpen, Edit2, X, Save, Square, GripVertical, Clock, RotateCcw, Download, CheckCircle2, WifiOff, Check, Loader2, Sparkles } from 'lucide-react';
import { MetronomeEngine, MetronomeConfig } from '../lib/MetronomeEngine';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import { supabase } from '../lib/supabase';
import { safeStorage } from '../utils/safeStorage';

export interface Song {
  id: string;
  name: string;
  bpm: number;
  beatsPerMeasure: number;
  beatUnit?: number;
  subdivision: number;
  accents: number[];
  practiceTime?: number;
  timerSeconds?: number;
}

export interface Setlist {
  id: string;
  name: string;
  type?: 'show' | 'study';
  songs: Song[];
}

interface SetlistViewProps {
  engine: MetronomeEngine;
  config: MetronomeConfig;
  setConfig: (config: MetronomeConfig) => void;
  setTab: (tab: string) => void;
  setlists: Setlist[];
  setSetlists: React.Dispatch<React.SetStateAction<Setlist[]>>;
  onPlaySong: (song: Song) => void;
  isPlaying?: boolean;
  setIsPlaying?: (playing: boolean) => void;
  activeSongId?: string | null;
}

export default function SetlistView({ engine, config, setConfig, setTab, setlists, setSetlists, onPlaySong, isPlaying, setIsPlaying, activeSongId }: SetlistViewProps) {
  const [activeSetlistId, setActiveSetlistId] = useState<string | null>(null);
  const [viewType, setViewType] = useState<'show' | 'study'>('show');
  const [newSetlistName, setNewSetlistName] = useState('');
  const [isAddingSetlist, setIsAddingSetlist] = useState(false);

  const [downloadedOfflineSetlistIds, setDownloadedOfflineSetlistIds] = useState<string[]>(() => {
    try {
      const saved = safeStorage.getItem('batera_offline_setlists');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleSaveSetlistOffline = (setlistId: string, setlistName: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      safeStorage.setItem('metronome_setlists', JSON.stringify(setlists));
      setDownloadedOfflineSetlistIds(prev => {
        const next = prev.includes(setlistId) ? prev : [...prev, setlistId];
        safeStorage.setItem('batera_offline_setlists', JSON.stringify(next));
        return next;
      });
      showToast(`Setlist "${setlistName}" e Metrônomo salvos para uso offline!`);
    } catch (err) {
      console.error('Error saving setlist offline:', err);
    }
  };

  const handleSaveAllOffline = () => {
    try {
      safeStorage.setItem('metronome_setlists', JSON.stringify(setlists));
      const allIds = setlists.map(s => s.id);
      setDownloadedOfflineSetlistIds(allIds);
      safeStorage.setItem('batera_offline_setlists', JSON.stringify(allIds));
      showToast('Todos os setlists e andamentos foram salvos para uso offline!');
    } catch (err) {
      console.error('Error saving all setlists offline:', err);
    }
  };

  const [newSongName, setNewSongName] = useState('');
  const [newSongBpm, setNewSongBpm] = useState(config.bpm);
  const [newSongMinutes, setNewSongMinutes] = useState(0);
  const [newSongSeconds, setNewSongSeconds] = useState(0);
  const [isAddingSong, setIsAddingSong] = useState(false);
  const [editingSongId, setEditingSongId] = useState<string | null>(null);
  const [editSongName, setEditSongName] = useState('');
  const [editSongBpm, setEditSongBpm] = useState(120);
  const [editSongMinutes, setEditSongMinutes] = useState(0);
  const [editSongSeconds, setEditSongSeconds] = useState(0);
  const [songPlayTimeRemaining, setSongPlayTimeRemaining] = useState<number | null>(null);

  const activeSetlist = setlists.find(s => s.id === activeSetlistId);

  // Practice Timer Logic
  const [activeSessionTime, setActiveSessionTime] = useState(0);
  const sessionTimerRef = useRef<number | null>(null);
  const lastTickRef = useRef<number>(Date.now());
  const accumulatedTimeRef = useRef<number>(0);

  useEffect(() => {
    if (isPlaying && activeSongId && activeSetlist?.type === 'study') {
      lastTickRef.current = Date.now();
      setActiveSessionTime(0); // Reset local session time when starting
      accumulatedTimeRef.current = 0;
      
      sessionTimerRef.current = window.setInterval(() => {
        const now = Date.now();
        const delta = Math.floor((now - lastTickRef.current) / 1000);
        if (delta > 0) {
          lastTickRef.current = now;
          accumulatedTimeRef.current += delta;
          setActiveSessionTime(accumulatedTimeRef.current);
        }
      }, 1000);
    } else {
      if (sessionTimerRef.current) {
        clearInterval(sessionTimerRef.current);
        sessionTimerRef.current = null;
      }
      
      // Save accumulated time to setlists when stopping
      if (accumulatedTimeRef.current > 0 && activeSongId && activeSetlist?.type === 'study') {
        const timeToSave = accumulatedTimeRef.current;
        setSetlists(prevSetlists => prevSetlists.map(s => {
          if (s.id === activeSetlist.id) {
            return {
              ...s,
              songs: s.songs.map(song =>
                song.id === activeSongId
                  ? { ...song, practiceTime: (song.practiceTime || 0) + timeToSave }
                  : song
              )
            };
          }
          return s;
        }));
        accumulatedTimeRef.current = 0;
        setActiveSessionTime(0);
      }
    }

    return () => {
      if (sessionTimerRef.current) {
        clearInterval(sessionTimerRef.current);
        sessionTimerRef.current = null;
      }
    };
  }, [isPlaying, activeSongId, activeSetlist?.id, activeSetlist?.type, setSetlists]);

  // Play Limit Timer Logic
  useEffect(() => {
    const activeSong = activeSetlist?.songs.find(s => s.id === activeSongId);
    if (isPlaying && activeSong && activeSong.timerSeconds && activeSong.timerSeconds > 0) {
      setSongPlayTimeRemaining(activeSong.timerSeconds);
      
      const interval = window.setInterval(() => {
        setSongPlayTimeRemaining(prev => {
          if (prev === null) return null;
          if (prev <= 1) {
            engine.stop();
            if (setIsPlaying) setIsPlaying(false);
            clearInterval(interval);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      
      return () => {
        clearInterval(interval);
        setSongPlayTimeRemaining(null);
      };
    } else {
      setSongPlayTimeRemaining(null);
    }
  }, [isPlaying, activeSongId, activeSetlist?.id, engine, setIsPlaying]);

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) return `${h}h ${m}m ${s}s`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  };

  const generateUUID = () => {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  };

  const handleResetTime = (songId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    // We cannot use window.confirm directly in this environment, but we can use a custom modal or just reset it.
    // Since the prompt says "coloque a opcao para reiniciar a contagem", we can just reset it directly or use a simple confirm if it's not blocked.
    // Wait, the instructions say "Do NOT use confirm(), window.confirm(), alert() or window.alert() in the code. The code is running in an iframe and the user will NOT see the confirmation dialog or alerts. Instead, use custom modal UI for these."
    // So let's just reset it directly for now, or add a state for confirmation.
    // Let's just reset it directly to keep it simple, or add a small inline confirmation.
    setSetlists(prevSetlists => prevSetlists.map(s => {
      if (s.id === activeSetlist?.id) {
        return {
          ...s,
          songs: s.songs.map(song =>
            song.id === songId
              ? { ...song, practiceTime: 0 }
              : song
          )
        };
      }
      return s;
    }));
    
    if (activeSongId === songId) {
      accumulatedTimeRef.current = 0;
      setActiveSessionTime(0);
      lastTickRef.current = Date.now();
    }
  };

  const handleCreateSetlist = () => {
    if (!newSetlistName.trim()) return;
    const newId = generateUUID();
    const newSetlist: Setlist = {
      id: newId,
      name: newSetlistName,
      type: viewType,
      songs: []
    };
    const updated = [...setlists, newSetlist];
    setSetlists(updated);
    safeStorage.setItem('metronome_setlists', JSON.stringify(updated));
    setDownloadedOfflineSetlistIds(prev => {
      const next = [...prev, newId];
      safeStorage.setItem('batera_offline_setlists', JSON.stringify(next));
      return next;
    });
    setNewSetlistName('');
    setIsAddingSetlist(false);
    showToast(`Setlist "${newSetlistName}" criado e salvo para uso offline!`);
  };

  const handleAddSong = () => {
    if (!newSongName.trim() || !activeSetlist) return;
    const totalSeconds = (newSongMinutes * 60) + newSongSeconds;
    const newSong: Song = {
      id: generateUUID(),
      name: newSongName,
      bpm: newSongBpm,
      beatsPerMeasure: config.beatsPerMeasure,
      beatUnit: config.beatUnit,
      subdivision: config.subdivision,
      accents: config.accents || [0],
      timerSeconds: totalSeconds > 0 ? totalSeconds : undefined
    };
    const updatedSetlists = setlists.map(s => {
      if (s.id === activeSetlist.id) {
        return { ...s, songs: [...s.songs, newSong] };
      }
      return s;
    });
    setSetlists(updatedSetlists);
    setNewSongName('');
    setNewSongBpm(config.bpm);
    setNewSongMinutes(0);
    setNewSongSeconds(0);
    setIsAddingSong(false);
  };

  const handlePlaySong = (song: Song) => {
    if (editingSongId) return; // Prevent playing while editing
    
    const isThisSongPlaying = isPlaying && activeSongId === song.id;

    if (isThisSongPlaying) {
      engine.stop();
      if (setIsPlaying) setIsPlaying(false);
    } else {
      const newConfig = {
        ...config,
        bpm: song.bpm,
        beatsPerMeasure: song.beatsPerMeasure,
        beatUnit: song.beatUnit || 4,
        subdivision: song.subdivision as any,
        accents: song.accents || [0]
      };
      engine.setConfig(newConfig);
      setConfig(newConfig);
      onPlaySong(song);
      
      engine.unlockAudioContext();
      engine.setSmartFeatures({ readingMode: { ...engine.smartFeatures.readingMode, enabled: false } });
      engine.start();
      if (setIsPlaying) setIsPlaying(true);
    }
  };

  const handleEditSong = (song: Song) => {
    setEditingSongId(song.id);
    setEditSongName(song.name);
    setEditSongBpm(song.bpm);
    const mins = song.timerSeconds ? Math.floor(song.timerSeconds / 60) : 0;
    const secs = song.timerSeconds ? song.timerSeconds % 60 : 0;
    setEditSongMinutes(mins);
    setEditSongSeconds(secs);
  };

  const handleSaveEditSong = (songId: string) => {
    if (!activeSetlist || !editSongName.trim()) return;
    const totalSeconds = (editSongMinutes * 60) + editSongSeconds;
    const updatedSetlists = setlists.map(s => {
      if (s.id === activeSetlist.id) {
        return {
          ...s,
          songs: s.songs.map(song => 
            song.id === songId ? { 
              ...song, 
              name: editSongName, 
              bpm: editSongBpm, 
              timerSeconds: totalSeconds > 0 ? totalSeconds : undefined 
            } : song
          )
        };
      }
      return s;
    });
    setSetlists(updatedSetlists);
    setEditingSongId(null);
  };

  const handleCancelEditSong = () => {
    setEditingSongId(null);
    setEditSongName('');
    setEditSongMinutes(0);
    setEditSongSeconds(0);
  };

  const handleDeleteSong = (songId: string) => {
    if (!activeSetlist) return;
    const updatedSetlists = setlists.map(s => {
      if (s.id === activeSetlist.id) {
        return { ...s, songs: s.songs.filter(song => song.id !== songId) };
      }
      return s;
    });
    setSetlists(updatedSetlists);
  };

  async function deleteSetlist(id: string) {
    const { error } = await supabase
      .from("setlists")
      .delete()
      .eq("id", id);

    if (error) {
      console.error("Erro ao apagar:", error);
    } else {
      console.log("Setlist apagada com sucesso");
      setSetlists(setlists.filter(s => s.id !== id));
      if (activeSetlistId === id) {
        setActiveSetlistId(null);
      }
    }
  }

  const handleDragEnd = (result: DropResult) => {
    if (!result.destination || !activeSetlist) return;
    const items = Array.from(activeSetlist.songs);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);

    const updatedSetlists = setlists.map(s =>
      s.id === activeSetlist.id ? { ...s, songs: items } : s
    );
    setSetlists(updatedSetlists);
  };

  if (activeSetlist) {
    return (
      <div className="absolute inset-0 flex flex-col w-full p-4 sm:p-6 space-y-6 overflow-y-auto pb-24 sm:pb-28">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-zinc-900/60 p-4 rounded-2xl border border-zinc-800">
          <div className="flex items-center space-x-3">
            <button onClick={() => setActiveSetlistId(null)} className="p-2 bg-zinc-800 hover:bg-zinc-700 rounded-full text-zinc-400 hover:text-white transition-colors cursor-pointer">
              <ChevronLeft size={24} />
            </button>
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight leading-tight">{activeSetlist.name}</h2>
              <div className="flex items-center space-x-2 mt-1">
                <span className="text-xs text-zinc-400 font-medium">
                  {activeSetlist.songs.length} {activeSetlist.songs.length === 1 ? 'música' : 'músicas'}
                </span>
                {downloadedOfflineSetlistIds.includes(activeSetlist.id) && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-bold border border-emerald-500/30 flex items-center gap-1">
                    <CheckCircle2 size={11} />
                    <span>Metrônomo Salvo Offline</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            onClick={() => handleSaveSetlistOffline(activeSetlist.id, activeSetlist.name)}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center space-x-2 cursor-pointer ${
              downloadedOfflineSetlistIds.includes(activeSetlist.id)
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 hover:bg-emerald-500/30'
                : 'bg-yellow-500 hover:bg-yellow-400 text-black shadow-md'
            }`}
            title="Salvar metrônomo deste setlist para uso sem internet"
          >
            {downloadedOfflineSetlistIds.includes(activeSetlist.id) ? (
              <>
                <CheckCircle2 size={16} />
                <span>Salvo Offline ✓</span>
              </>
            ) : (
              <>
                <Download size={16} />
                <span>Baixar Metrônomo Offline</span>
              </>
            )}
          </button>
        </div>

        <div className="space-y-3">
          {activeSetlist.songs.length === 0 && !isAddingSong && (
            <div className="text-center py-8 text-zinc-500">
              Nenhuma música neste {activeSetlist.type === 'study' ? 'estudo' : 'show'} ainda.
            </div>
          )}
          
          <DragDropContext onDragEnd={handleDragEnd}>
            <Droppable droppableId="songs">
              {(provided) => (
                <div {...provided.droppableProps} ref={provided.innerRef} className="space-y-3">
                  {activeSetlist.songs.map((song, index) => (
                    // @ts-ignore
                    <Draggable key={song.id} draggableId={song.id} index={index}>
                      {(provided, snapshot) => (
                        <div 
                          ref={provided.innerRef}
                          {...provided.draggableProps}
                          onClick={() => handlePlaySong(song)}
                          className={`bg-zinc-900 border ${snapshot.isDragging ? 'border-yellow-500 shadow-xl z-50' : 'border-zinc-800'} rounded-2xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between cursor-pointer hover:border-yellow-500/50 transition-colors space-y-3 sm:space-y-0`}
                        >
                          <div className="flex items-center space-x-3 sm:space-x-4 w-full sm:w-auto">
                            <div {...provided.dragHandleProps} className="text-zinc-600 hover:text-white cursor-grab active:cursor-grabbing p-1">
                              <GripVertical size={20} />
                            </div>
                            <span className="text-zinc-600 font-black text-lg sm:text-xl w-6 text-center shrink-0">{index + 1}</span>
                            <div className="flex-1 min-w-0">
                              {editingSongId === song.id ? (
                                <div className="flex flex-col space-y-2">
                                  <input
                                    autoFocus
                                    type="text"
                                    value={editSongName}
                                    onChange={(e) => setEditSongName(e.target.value)}
                                    onClick={(e) => e.stopPropagation()}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') handleSaveEditSong(song.id);
                                      if (e.key === 'Escape') handleCancelEditSong();
                                    }}
                                    className="w-full bg-zinc-950 text-white rounded-lg px-3 py-1 border border-yellow-500 focus:outline-none text-sm sm:text-base"
                                    placeholder="Nome da música/estudo"
                                  />
                                  <div className="flex items-center space-x-2">
                                    <span className="text-zinc-400 text-xs font-bold uppercase tracking-wider">BPM:</span>
                                    <div className="flex items-center bg-zinc-950 border border-yellow-500 rounded-lg overflow-hidden h-8">
                                      <button 
                                        onClick={(e) => { e.stopPropagation(); setEditSongBpm(Math.max(20, editSongBpm - 1)); }}
                                        className="px-2 h-full text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors flex items-center justify-center"
                                      >
                                        <Minus size={14} />
                                      </button>
                                      <input
                                        type="number"
                                        value={editSongBpm}
                                        onChange={(e) => setEditSongBpm(Number(e.target.value))}
                                        onClick={(e) => e.stopPropagation()}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') handleSaveEditSong(song.id);
                                          if (e.key === 'Escape') handleCancelEditSong();
                                        }}
                                        className="w-12 bg-transparent text-yellow-400 font-mono font-bold text-center focus:outline-none text-sm"
                                        min="20"
                                        max="300"
                                      />
                                      <button 
                                        onClick={(e) => { e.stopPropagation(); setEditSongBpm(Math.min(300, editSongBpm + 1)); }}
                                        className="px-2 h-full text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors flex items-center justify-center"
                                      >
                                        <Plus size={14} />
                                      </button>
                                    </div>
                                  </div>
                                  <div className="flex items-center space-x-2" onClick={(e) => e.stopPropagation()}>
                                    <span className="text-zinc-400 text-xs font-bold uppercase tracking-wider">Timer:</span>
                                    <div className="flex items-center bg-zinc-950 border border-zinc-800 rounded-lg overflow-hidden h-8">
                                      <input
                                        type="number"
                                        value={editSongMinutes === 0 ? '' : editSongMinutes}
                                        onChange={(e) => setEditSongMinutes(Math.max(0, Number(e.target.value)))}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') handleSaveEditSong(song.id);
                                          if (e.key === 'Escape') handleCancelEditSong();
                                        }}
                                        placeholder="Min"
                                        className="w-12 bg-transparent text-yellow-400 font-mono font-bold text-center focus:outline-none text-xs"
                                        min="0"
                                      />
                                      <span className="text-zinc-600 text-xs border-r border-zinc-800 pr-1 shrink-0">m</span>
                                      <input
                                        type="number"
                                        value={editSongSeconds === 0 ? '' : editSongSeconds}
                                        onChange={(e) => setEditSongSeconds(Math.max(0, Math.min(59, Number(e.target.value))))}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') handleSaveEditSong(song.id);
                                          if (e.key === 'Escape') handleCancelEditSong();
                                        }}
                                        placeholder="Seg"
                                        className="w-12 bg-transparent text-yellow-400 font-mono font-bold text-center focus:outline-none text-xs"
                                        min="0"
                                        max="59"
                                      />
                                      <span className="text-zinc-600 text-xs pr-2 shrink-0">s</span>
                                    </div>
                                  </div>
                                </div>
                              ) : (
                                <h4 className="text-white font-bold text-sm sm:text-base truncate">{song.name}</h4>
                              )}
                              {editingSongId !== song.id && (
                                <div className="flex flex-wrap items-center gap-2 mt-2">
                                  <span className="bg-zinc-950 text-yellow-400 text-[10px] sm:text-xs font-mono font-bold px-2 py-1 rounded-md">{song.bpm} BPM</span>
                                  <span className="bg-zinc-950 text-zinc-400 text-[10px] sm:text-xs font-mono px-2 py-1 rounded-md">{song.beatsPerMeasure}/{song.beatUnit || 4}</span>
                                  {song.timerSeconds && song.timerSeconds > 0 && (
                                    <span className={`text-[10px] sm:text-xs font-mono font-bold px-2 py-1 rounded-md flex items-center gap-1 ${isPlaying && activeSongId === song.id ? 'bg-red-500/20 text-red-400 border border-red-500/30 animate-pulse' : 'bg-zinc-950 text-zinc-400'}`}>
                                      <Clock size={12} />
                                      {isPlaying && activeSongId === song.id && songPlayTimeRemaining !== null
                                        ? `Para em: ${formatTime(songPlayTimeRemaining)}`
                                        : `Toque: ${formatTime(song.timerSeconds)}`}
                                    </span>
                                  )}
                                </div>
                              )}
                              {activeSetlist.type === 'study' && editingSongId !== song.id && (
                                <div className="mt-3 flex items-center space-x-2">
                                  <span className="bg-blue-500/20 text-blue-400 text-xl sm:text-2xl font-mono font-black px-4 py-2 rounded-xl flex items-center shadow-lg border border-blue-500/30">
                                    <Clock size={24} className="mr-3" />
                                    {formatTime((song.practiceTime || 0) + (activeSongId === song.id ? activeSessionTime : 0))}
                                  </span>
                                  <button
                                    onClick={(e) => handleResetTime(song.id, e)}
                                    className="p-2 text-zinc-500 hover:text-red-400 hover:bg-red-400/10 rounded-xl transition-colors flex items-center justify-center"
                                    title="Zerar tempo"
                                  >
                                    <RotateCcw size={20} />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center justify-end space-x-2 w-full sm:w-auto border-t border-zinc-800 sm:border-t-0 pt-3 sm:pt-0 mt-2 sm:mt-0 shrink-0">
                            {editingSongId === song.id ? (
                              <>
                                <button 
                                  onClick={(e) => { e.stopPropagation(); handleCancelEditSong(); }} 
                                  className="p-2 sm:p-3 text-zinc-500 hover:text-zinc-300 transition-colors"
                                >
                                  <X size={20} />
                                </button>
                                <button 
                                  onClick={(e) => { e.stopPropagation(); handleSaveEditSong(song.id); }} 
                                  className="p-2 sm:p-3 text-yellow-500 hover:text-yellow-400 transition-colors"
                                >
                                  <Save size={20} />
                                </button>
                              </>
                            ) : (
                              <>
                                <button 
                                  onClick={(e) => { e.stopPropagation(); handleEditSong(song); }} 
                                  className="p-2 sm:p-3 text-zinc-600 hover:text-blue-400 transition-colors"
                                >
                                  <Edit2 size={18} />
                                </button>
                                <button 
                                  onClick={(e) => { e.stopPropagation(); handleDeleteSong(song.id); }} 
                                  className="p-2 sm:p-3 text-zinc-600 hover:text-red-500 transition-colors"
                                >
                                  <Trash2 size={20} />
                                </button>
                                <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center ${isPlaying && activeSongId === song.id ? 'bg-red-500/10 text-red-500' : 'bg-yellow-500/10 text-yellow-500'}`}>
                                  {isPlaying && activeSongId === song.id ? (
                                    <Square size={18} fill="currentColor" />
                                  ) : (
                                    <Play size={18} fill="currentColor" className="ml-1" />
                                  )}
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                      )}
                    </Draggable>
                  ))}
                  {provided.placeholder}
                </div>
              )}
            </Droppable>
          </DragDropContext>
        </div>

        {!isAddingSong ? (
          <button onClick={() => { setIsAddingSong(true); setNewSongBpm(config.bpm); }} className="w-full py-4 border-2 border-dashed border-zinc-800 rounded-2xl text-zinc-500 font-bold hover:border-zinc-600 hover:text-zinc-300 transition-colors flex items-center justify-center space-x-2 text-sm sm:text-base">
            <Plus size={20} />
            <span>Adicionar Música</span>
          </button>
        ) : (
          <div className="bg-zinc-900 p-4 rounded-2xl border border-zinc-800 space-y-4">
            <div>
              <label className="text-zinc-500 text-xs uppercase font-bold tracking-wider mb-2 block">Nome da Música</label>
              <input
                autoFocus
                type="text"
                value={newSongName}
                onChange={e => setNewSongName(e.target.value)}
                placeholder="Ex: Abertura do Show"
                className="w-full bg-zinc-950 text-white rounded-xl px-4 py-3 border border-zinc-800 focus:border-yellow-500 focus:outline-none"
              />
            </div>
            <div className="flex items-center justify-between bg-zinc-950 p-3 rounded-xl border border-zinc-800">
              <span className="text-zinc-400 text-sm font-bold uppercase tracking-wider">BPM:</span>
              <div className="flex items-center bg-zinc-900 border border-yellow-500 rounded-lg overflow-hidden h-10">
                <button 
                  onClick={() => setNewSongBpm(Math.max(20, newSongBpm - 1))}
                  className="px-3 h-full text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors flex items-center justify-center"
                >
                  <Minus size={16} />
                </button>
                <input
                  type="number"
                  value={newSongBpm}
                  onChange={(e) => setNewSongBpm(Number(e.target.value))}
                  className="w-16 bg-transparent text-yellow-400 font-mono font-bold text-center focus:outline-none text-base"
                  min="20"
                  max="300"
                />
                <button 
                  onClick={() => setNewSongBpm(Math.min(300, newSongBpm + 1))}
                  className="px-3 h-full text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors flex items-center justify-center"
                >
                  <Plus size={16} />
                </button>
              </div>
            </div>
            <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-800 space-y-2">
              <span className="text-zinc-400 text-xs font-bold uppercase tracking-wider block">Duração do Metrônomo:</span>
              <div className="flex items-center space-x-4">
                <div className="flex-1 flex items-center space-x-2">
                  <input
                    type="number"
                    value={newSongMinutes === 0 ? '' : newSongMinutes}
                    onChange={(e) => setNewSongMinutes(Math.max(0, Number(e.target.value)))}
                    placeholder="0"
                    className="w-full bg-zinc-900 text-yellow-400 font-mono font-bold text-center rounded-lg py-2 border border-zinc-800 focus:border-yellow-500 focus:outline-none"
                    min="0"
                  />
                  <span className="text-zinc-500 text-sm">min</span>
                </div>
                <div className="flex-1 flex items-center space-x-2">
                  <input
                    type="number"
                    value={newSongSeconds === 0 ? '' : newSongSeconds}
                    onChange={(e) => setNewSongSeconds(Math.max(0, Math.min(59, Number(e.target.value))))}
                    placeholder="0"
                    className="w-full bg-zinc-900 text-yellow-400 font-mono font-bold text-center rounded-lg py-2 border border-zinc-800 focus:border-yellow-500 focus:outline-none"
                    min="0"
                    max="59"
                  />
                  <span className="text-zinc-500 text-sm">seg</span>
                </div>
              </div>
              <p className="text-zinc-600 text-[10px] italic">Deixe em 0 para tocar sem limite de tempo.</p>
            </div>
            <div className="flex space-x-3">
              <button onClick={() => setIsAddingSong(false)} className="flex-1 py-3 rounded-xl font-bold text-zinc-400 hover:bg-zinc-800 transition-colors">Cancelar</button>
              <button onClick={handleAddSong} className="flex-1 py-3 rounded-xl font-bold bg-yellow-500 text-black hover:bg-yellow-400 transition-colors">Salvar</button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="absolute inset-0 flex flex-col w-full p-4 sm:p-6 space-y-6 overflow-y-auto pb-24 sm:pb-28">
      <div>
        <div className="flex items-center space-x-3">
          <FolderOpen size={28} className="text-yellow-500" />
          <h2 className="text-2xl font-black text-white tracking-tight">Setlist</h2>
        </div>
        <p className="text-zinc-400 text-xs sm:text-sm mt-1">
          Salve aqui andamentos de músicas e estudos
        </p>
      </div>

      {/* Offline Metronome Information Banner */}
      <div className="bg-gradient-to-r from-zinc-900 via-zinc-900 to-zinc-950 border border-zinc-800 rounded-2xl p-4 sm:p-5 shadow-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-start space-x-3">
          <div className="p-2.5 rounded-xl bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 shrink-0 mt-0.5">
            <WifiOff size={22} />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h3 className="text-sm sm:text-base font-black text-white">Metrônomo Offline em Setlists</h3>
              <span className="px-2 py-0.5 text-[10px] font-black uppercase tracking-wider rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                Uso Sem Internet
              </span>
            </div>
            <p className="text-zinc-400 text-xs sm:text-sm mt-1 max-w-xl">
              Todos os andamentos (BPM), rítmicas e cronogramas salvos nos seus setlists funcionam 100% sem conexão com a internet.
            </p>
          </div>
        </div>

        <button
          onClick={handleSaveAllOffline}
          className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-yellow-500 hover:bg-yellow-400 text-black font-extrabold text-xs sm:text-sm flex items-center justify-center space-x-2 shadow-md transition-all active:scale-95 shrink-0 cursor-pointer"
          title="Salvar todos os setlists para praticar sem internet"
        >
          <Download size={16} />
          <span>Baixar Todos Offline</span>
        </button>
      </div>

      <div className="flex bg-zinc-900 rounded-xl p-1">
        <button
          onClick={() => setViewType('show')}
          className={`flex-1 py-2 text-sm font-bold rounded-lg transition-colors ${viewType === 'show' ? 'bg-yellow-500 text-black' : 'text-zinc-400 hover:text-white'}`}
        >
          Shows
        </button>
        <button
          onClick={() => setViewType('study')}
          className={`flex-1 py-2 text-sm font-bold rounded-lg transition-colors ${viewType === 'study' ? 'bg-yellow-500 text-black' : 'text-zinc-400 hover:text-white'}`}
        >
          Estudos
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {setlists.filter(s => (s.type || 'show') === viewType).map(setlist => (
          <div key={setlist.id} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-3 sm:p-4 flex items-center justify-between hover:border-zinc-700 transition-colors cursor-pointer" onClick={() => setActiveSetlistId(setlist.id)}>
            <div className="flex items-center space-x-3 sm:space-x-4 min-w-0 flex-1 mr-2">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-400 shrink-0">
                <Folder size={18} className="sm:w-5 sm:h-5 text-yellow-500" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center space-x-2">
                  <h3 className="text-white font-bold text-base sm:text-lg truncate">{setlist.name}</h3>
                  {downloadedOfflineSetlistIds.includes(setlist.id) && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-bold border border-emerald-500/30 flex items-center gap-1 shrink-0">
                      <CheckCircle2 size={10} />
                      <span>Offline</span>
                    </span>
                  )}
                </div>
                <p className="text-zinc-500 text-xs sm:text-sm">{setlist.songs.length} {setlist.songs.length === 1 ? 'música' : 'músicas'}</p>
              </div>
            </div>

            <div className="flex items-center space-x-1 shrink-0" onClick={(e) => e.stopPropagation()}>
              <button
                onClick={(e) => handleSaveSetlistOffline(setlist.id, setlist.name, e)}
                className={`p-2 sm:px-3 sm:py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 cursor-pointer ${
                  downloadedOfflineSetlistIds.includes(setlist.id)
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 hover:bg-emerald-500/30'
                    : 'bg-zinc-800 text-zinc-300 hover:text-yellow-400 border border-zinc-700 hover:bg-zinc-700'
                }`}
                title={downloadedOfflineSetlistIds.includes(setlist.id) ? "Metrônomo e setlist salvos para uso offline" : "Baixar metrônomo e setlist para uso offline"}
              >
                {downloadedOfflineSetlistIds.includes(setlist.id) ? (
                  <>
                    <CheckCircle2 size={15} className="text-emerald-400" />
                    <span className="hidden md:inline">Salvo Offline</span>
                  </>
                ) : (
                  <>
                    <Download size={15} />
                    <span className="hidden sm:inline">Baixar Offline</span>
                  </>
                )}
              </button>

              <button onClick={(e) => { e.stopPropagation(); deleteSetlist(setlist.id); }} className="p-2 sm:p-3 text-zinc-600 hover:text-red-500 transition-colors">
                <Trash2 size={20} />
              </button>
            </div>
          </div>
        ))}
        {setlists.filter(s => (s.type || 'show') === viewType).length === 0 && !isAddingSetlist && (
          <div className="text-center py-8 text-zinc-500">
            Nenhum {viewType === 'show' ? 'setlist' : 'estudo'} criado.
          </div>
        )}
      </div>

      {!isAddingSetlist ? (
        <button onClick={() => setIsAddingSetlist(true)} className="w-full py-4 border-2 border-dashed border-zinc-800 rounded-2xl text-zinc-500 font-bold hover:border-zinc-600 hover:text-zinc-300 transition-colors flex items-center justify-center space-x-2">
          <Plus size={20} />
          <span>Novo {viewType === 'show' ? 'Setlist' : 'Estudo'} (Pasta)</span>
        </button>
      ) : (
        <div className="bg-zinc-900 p-4 rounded-2xl border border-zinc-800 space-y-4">
          <div>
            <label className="text-zinc-500 text-xs uppercase font-bold tracking-wider mb-2 block">Nome do {viewType === 'show' ? 'Setlist' : 'Estudo'}</label>
            <input
              autoFocus
              type="text"
              value={newSetlistName}
              onChange={e => setNewSetlistName(e.target.value)}
              placeholder={viewType === 'show' ? "Ex: Show de Sábado" : "Ex: Rotina de Aquecimento"}
              className="w-full bg-zinc-950 text-white rounded-xl px-4 py-3 border border-zinc-800 focus:border-yellow-500 focus:outline-none"
            />
          </div>
          <div className="flex space-x-3">
            <button onClick={() => setIsAddingSetlist(false)} className="flex-1 py-3 rounded-xl font-bold text-zinc-400 hover:bg-zinc-800 transition-colors">Cancelar</button>
            <button onClick={handleCreateSetlist} className="flex-1 py-3 rounded-xl font-bold bg-yellow-500 text-black hover:bg-yellow-400 transition-colors">Criar</button>
          </div>
        </div>
      )}

      {/* Floating Toast Notification Banner */}
      {toastMessage && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 bg-emerald-500 text-black font-extrabold px-5 py-3 rounded-2xl shadow-2xl flex items-center space-x-2 text-xs sm:text-sm animate-in fade-in slide-in-from-bottom-4 duration-200 border border-emerald-400">
          <CheckCircle2 size={18} className="shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
