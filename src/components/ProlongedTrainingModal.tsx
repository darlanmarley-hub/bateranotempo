import React, { useState, useRef, useEffect, useCallback } from 'react';
import { X, Play, Pause, RotateCcw, CheckCircle2, Award, Clock, Sparkles, Download, Loader2, Plus, Minus } from 'lucide-react';
import { normalizeAudioUrl, saveAudioOffline, isAudioDownloaded, removeOfflineAudio, getPlayableAudioUrl } from '../utils/offlineCache';

interface ProlongedTrainingModalProps {
  isOpen: boolean;
  onClose: () => void;
  rudimentId: string;
  rudimentName: string;
  videoUrl: string;
  baseBpm?: number;
  videoClassName?: string;
  isStudied?: boolean;
  onToggleStudied?: () => void;
}

export default function ProlongedTrainingModal({
  isOpen,
  onClose,
  rudimentId,
  rudimentName,
  videoUrl,
  baseBpm,
  videoClassName,
  isStudied,
  onToggleStudied
}: ProlongedTrainingModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isCompleted, setIsCompleted] = useState(false);
  const [isScrubbing, setIsScrubbing] = useState(false);

  const initialBaseBpm = baseBpm || 80;
  const [bpm, setBpm] = useState<number>(initialBaseBpm);

  // Offline download states
  const [isDownloaded, setIsDownloaded] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [effectiveSrc, setEffectiveSrc] = useState(normalizeAudioUrl(videoUrl));

  const applyMediaPitchPreservation = (el: HTMLMediaElement | null) => {
    if (!el) return;
    // @ts-ignore
    el.preservesPitch = true;
    // @ts-ignore
    if (el.mozPreservesPitch !== undefined) el.mozPreservesPitch = true;
    // @ts-ignore
    if (el.webkitPreservesPitch !== undefined) el.webkitPreservesPitch = true;
  };

  const applyRate = (targetBpm: number) => {
    const rate = Math.max(0.25, Math.min(3.0, targetBpm / initialBaseBpm));
    if (videoRef.current) {
      videoRef.current.playbackRate = rate;
      applyMediaPitchPreservation(videoRef.current);
    }
  };

  // Sync BPM to Video PlaybackRate
  useEffect(() => {
    applyRate(bpm);
  }, [bpm, initialBaseBpm]);

  // Handle modal open/reset
  useEffect(() => {
    if (isOpen && rudimentId && videoUrl) {
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
      setIsLoading(true);
      setIsCompleted(false);

      const targetBpm = baseBpm || 80;
      setBpm(targetBpm);

      const downloadKey = `${rudimentId}_prolonged`;
      isAudioDownloaded(downloadKey).then(async (downloaded) => {
        setIsDownloaded(downloaded);
        if (downloaded) {
          const blobUrl = await getPlayableAudioUrl(downloadKey, videoUrl);
          setEffectiveSrc(blobUrl);
        } else {
          setEffectiveSrc(normalizeAudioUrl(videoUrl));
        }
      });
    }
  }, [isOpen, rudimentId, videoUrl, baseBpm]);

  const bpmTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const bpmIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const stopBpmChange = useCallback(() => {
    if (bpmTimeoutRef.current !== null) {
      clearTimeout(bpmTimeoutRef.current);
      bpmTimeoutRef.current = null;
    }
    if (bpmIntervalRef.current !== null) {
      clearInterval(bpmIntervalRef.current);
      bpmIntervalRef.current = null;
    }
  }, []);

  const adjustBpm = useCallback((delta: number) => {
    setBpm(prev => {
      const nextBpm = Math.max(30, Math.min(300, prev + delta));
      applyRate(nextBpm);
      return nextBpm;
    });
  }, [initialBaseBpm]);

  const startBpmChange = useCallback((delta: number) => {
    stopBpmChange();
    adjustBpm(delta);

    bpmTimeoutRef.current = setTimeout(() => {
      bpmIntervalRef.current = setInterval(() => {
        adjustBpm(delta);
      }, 50);
    }, 350);
  }, [adjustBpm, stopBpmChange]);

  useEffect(() => {
    return () => {
      stopBpmChange();
    };
  }, [stopBpmChange]);

  const resetBpm = () => {
    stopBpmChange();
    setBpm(initialBaseBpm);
    applyRate(initialBaseBpm);
  };

  const handleToggleOfflineDownload = async () => {
    if (!rudimentId || !videoUrl || isDownloading) return;
    const downloadKey = `${rudimentId}_prolonged`;

    if (isDownloaded) {
      const removed = await removeOfflineAudio(downloadKey);
      if (removed) {
        setIsDownloaded(false);
        setEffectiveSrc(normalizeAudioUrl(videoUrl));
      }
    } else {
      setIsDownloading(true);
      setDownloadProgress(0);
      const success = await saveAudioOffline(
        downloadKey,
        videoUrl,
        `${rudimentName} - Treino Guiado`,
        (progress) => setDownloadProgress(progress)
      );
      setIsDownloading(false);
      if (success) {
        setIsDownloaded(true);
        const blobUrl = await getPlayableAudioUrl(downloadKey, videoUrl);
        setEffectiveSrc(blobUrl);
      }
    }
  };

  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
        setIsPlaying(false);
      } else {
        applyRate(bpm);
        videoRef.current.play().catch(console.error);
        setIsPlaying(true);
      }
    }
  };

  const handleRestart = () => {
    if (videoRef.current) {
      videoRef.current.currentTime = 0;
      setCurrentTime(0);
      setIsCompleted(false);
      applyRate(bpm);
    }
  };

  const handleSeek = (seconds: number) => {
    if (videoRef.current) {
      const newTime = Math.max(0, Math.min(duration, videoRef.current.currentTime + seconds));
      videoRef.current.currentTime = newTime;
      setCurrentTime(newTime);
    }
  };

  const updateSeekFromPointer = useCallback((clientX: number) => {
    if (!progressBarRef.current || duration <= 0) return;
    const rect = progressBarRef.current.getBoundingClientRect();
    const clickX = clientX - rect.left;
    const percentage = Math.max(0, Math.min(1, clickX / rect.width));
    const newTime = percentage * duration;
    if (videoRef.current) {
      videoRef.current.currentTime = newTime;
    }
    setCurrentTime(newTime);
  }, [duration]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsScrubbing(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (err) {}
    updateSeekFromPointer(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isScrubbing || e.buttons === 1) {
      updateSeekFromPointer(e.clientX);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isScrubbing) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch (err) {}
      setIsScrubbing(false);
    }
  };

  const formatTime = (seconds: number): string => {
    if (!seconds || isNaN(seconds)) return '00:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-2 sm:p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl bg-zinc-950 border border-amber-500/30 rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[96dvh]">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-2 px-3.5 sm:px-6 py-2.5 sm:py-3 border-b border-zinc-800/80 bg-zinc-900/60 shrink-0">
          <div className="flex items-center space-x-2.5 sm:space-x-3 min-w-0 flex-1">
            <div className="hidden sm:flex p-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 shrink-0">
              <Clock size={20} className="animate-pulse" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center space-x-1.5 sm:space-x-2 mb-0.5">
                <span className="px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[10px] font-black uppercase tracking-wider rounded bg-amber-500 text-black shrink-0">
                  Treino Guiado
                </span>
                {isDownloaded && (
                  <span className="px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shrink-0">
                    Offline
                  </span>
                )}
              </div>
              <h2 className="text-sm sm:text-lg font-black text-white leading-tight truncate">{rudimentName}</h2>
            </div>
          </div>

          <div className="flex items-center space-x-1.5 sm:space-x-2 shrink-0">
            {onToggleStudied && (
              <button
                onClick={onToggleStudied}
                className={`flex items-center space-x-1 px-2.5 sm:px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-bold transition-all cursor-pointer border ${
                  isStudied
                    ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40 hover:bg-emerald-500/30'
                    : 'bg-zinc-800 text-amber-400 border-amber-500/40 hover:bg-amber-500/10'
                }`}
                title={isStudied ? "Estudo concluído! Clique para desmarcar." : "Marcar como estudo concluído"}
              >
                <CheckCircle2 size={14} className={isStudied ? 'text-emerald-400 shrink-0' : 'text-amber-400 shrink-0'} />
                <span>{isStudied ? 'Estudado ✓' : 'Estudado'}</span>
              </button>
            )}

            {isDownloading ? (
              <div className="flex items-center space-x-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-400 text-[11px] sm:text-xs font-bold animate-pulse">
                <Loader2 size={14} className="animate-spin shrink-0" />
                <span>{downloadProgress}%</span>
              </div>
            ) : isDownloaded ? (
              <button
                onClick={handleToggleOfflineDownload}
                className="flex items-center space-x-1 px-2.5 sm:px-3 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/30 text-[11px] sm:text-xs font-bold transition-all cursor-pointer"
                title="Exercício salvo para uso offline. Clique para remover."
              >
                <CheckCircle2 size={14} className="shrink-0" />
                <span className="hidden sm:inline">Exercício Offline</span>
              </button>
            ) : (
              <button
                onClick={handleToggleOfflineDownload}
                className="flex items-center space-x-1 px-2.5 sm:px-3 py-1.5 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white border border-zinc-700 text-[11px] sm:text-xs font-bold transition-all cursor-pointer shadow-sm"
                title="Baixar este treino para praticar sem internet"
              >
                <Download size={14} className="shrink-0" />
                <span className="hidden xs:inline sm:inline">Baixar Offline</span>
                <span className="xs:hidden sm:hidden">Baixar</span>
              </button>
            )}

            <button
              onClick={onClose}
              className="p-1.5 sm:p-2 rounded-full text-zinc-400 hover:text-white hover:bg-zinc-800 transition-all cursor-pointer"
              title="Fechar treino"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Video Player Area */}
        <div
          className={`relative w-full bg-black flex items-center justify-center overflow-hidden ${
            isCompleted ? 'min-h-[260px] sm:min-h-[340px] sm:aspect-video' : 'aspect-video'
          }`}
        >
          {isLoading && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-zinc-950/90 backdrop-blur-md space-y-3 sm:space-y-4 p-4 text-center">
              <div className="w-10 h-10 sm:w-12 sm:h-12 border-4 border-amber-500/20 border-t-amber-500 rounded-full animate-spin shadow-[0_0_20px_rgba(245,158,11,0.5)]" />
              <div className="flex flex-col items-center space-y-1">
                <span className="text-xs sm:text-base font-black text-amber-400 tracking-widest uppercase animate-pulse">
                  CARREGANDO EXERCÍCIO...
                </span>
                <span className="text-[11px] sm:text-xs text-zinc-400 font-medium">
                  {isDownloaded ? 'Carregando exercício salvo offline' : 'Preparando o exercício do treino guiado'}
                </span>
              </div>
            </div>
          )}

          {isCompleted && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-zinc-950/95 backdrop-blur-md px-4 py-5 sm:p-6 text-center animate-in zoom-in-95 duration-300 overflow-y-auto">
              <div className="w-12 h-12 sm:w-20 sm:h-20 rounded-full bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center mb-2.5 sm:mb-4 text-amber-400 shadow-[0_0_25px_rgba(245,158,11,0.35)] shrink-0">
                <Award className="w-6 h-6 sm:w-10 sm:h-10" />
              </div>

              <h3 className="text-lg sm:text-3xl font-black text-white mb-1 sm:mb-2 tracking-tight">
                Treino Concluído!
              </h3>

              <p className="text-zinc-300 text-xs sm:text-sm max-w-xs sm:max-w-md mb-4 sm:mb-6 leading-relaxed">
                Parabéns! Você completou a prática guiada de{' '}
                <strong className="text-amber-400 font-extrabold">{rudimentName}</strong>.
              </p>

              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-center gap-2 sm:gap-3 w-full max-w-xs sm:max-w-none">
                {onToggleStudied && (
                  <button
                    onClick={onToggleStudied}
                    className={`px-3.5 py-2.5 sm:px-5 sm:py-3 rounded-xl sm:rounded-full font-bold flex items-center justify-center space-x-1.5 sm:space-x-2 text-xs sm:text-sm transition-all cursor-pointer border ${
                      isStudied
                        ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/50 hover:bg-emerald-500/30'
                        : 'bg-amber-500/20 text-amber-400 border-amber-500/50 hover:bg-amber-500/30'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0" />
                    <span>{isStudied ? 'Estudado ✓' : 'Estudado'}</span>
                  </button>
                )}

                <button
                  onClick={() => {
                    setIsCompleted(false);
                    if (videoRef.current) {
                      videoRef.current.currentTime = 0;
                      applyRate(bpm);
                      videoRef.current.play().catch(console.error);
                      setIsPlaying(true);
                    }
                  }}
                  className={`px-3.5 py-2.5 sm:px-5 sm:py-3 rounded-xl sm:rounded-full bg-zinc-800 hover:bg-zinc-700 text-amber-400 font-bold flex items-center justify-center space-x-1.5 sm:space-x-2 text-xs sm:text-sm transition-all cursor-pointer border border-zinc-700/80 ${
                    !onToggleStudied ? 'col-span-2 sm:col-span-1' : ''
                  }`}
                >
                  <RotateCcw className="w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0" />
                  <span>Repetir Treino</span>
                </button>

                <button
                  onClick={onClose}
                  className="col-span-2 sm:w-auto px-5 py-2.5 sm:px-6 sm:py-3 rounded-xl sm:rounded-full bg-amber-500 hover:bg-amber-400 text-black font-black flex items-center justify-center space-x-1.5 sm:space-x-2 text-xs sm:text-sm transition-all shadow-lg cursor-pointer uppercase tracking-wider"
                >
                  <CheckCircle2 className="w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0" />
                  <span>Concluir</span>
                </button>
              </div>
            </div>
          )}

          <video
            ref={videoRef}
            src={effectiveSrc}
            className={videoClassName || "w-full h-full block object-cover scale-[1.18] sm:scale-[1.22]"}
            playsInline
            onCanPlay={() => {
              setIsLoading(false);
              applyRate(bpm);
            }}
            onPlaying={() => {
              setIsLoading(false);
              setIsPlaying(true);
              applyRate(bpm);
            }}
            onPause={() => {
              setIsPlaying(false);
            }}
            onTimeUpdate={() => {
              if (videoRef.current) {
                setCurrentTime(videoRef.current.currentTime);
              }
            }}
            onLoadedMetadata={() => {
              if (videoRef.current) {
                setDuration(videoRef.current.duration);
                applyRate(bpm);
              }
            }}
            onEnded={() => {
              setIsPlaying(false);
              setIsCompleted(true);
            }}
          />
        </div>

        {/* Training Progress Bar */}
        <div className="px-3.5 sm:px-6 pt-2.5 sm:pt-3 pb-2.5 sm:pb-3 bg-zinc-900/80 border-t border-zinc-800/60 select-none shrink-0">
          <div className="flex items-center justify-between text-[11px] sm:text-xs font-bold text-amber-400 mb-1.5 sm:mb-2">
            <span className="flex items-center space-x-1.5">
              <Sparkles size={13} className="animate-pulse shrink-0" />
              <span>Progresso do Treino</span>
            </span>
            <div className="flex items-center space-x-1.5 sm:space-x-2 font-mono text-zinc-300 text-[11px] sm:text-xs">
              <span className="text-amber-400 font-bold">{formatTime(currentTime)}</span>
              <span className="text-zinc-600">/</span>
              <span>{formatTime(duration)}</span>
              <span className="text-zinc-500 text-[10px] sm:text-[11px]">({Math.round(progressPercent)}%)</span>
            </div>
          </div>

          <div
            ref={progressBarRef}
            className="relative w-full py-2.5 -my-1 cursor-pointer group touch-none flex items-center"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          >
            {/* Track Background */}
            <div className="w-full h-3 sm:h-3.5 bg-zinc-800/90 rounded-full overflow-hidden border border-zinc-700/60 relative shadow-inner">
              {/* Progress Fill */}
              <div
                className={`h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-300 rounded-full shadow-[0_0_14px_rgba(245,158,11,0.7)] ${
                  isScrubbing ? 'transition-none' : 'transition-all duration-100'
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            {/* Glowing Draggable Thumb Handle */}
            <div
              className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-amber-400 border-2 border-zinc-950 shadow-[0_0_12px_rgba(245,158,11,0.9)] transition-transform duration-75 pointer-events-none ${
                isScrubbing ? 'scale-125 bg-amber-300' : 'group-hover:scale-110'
              }`}
              style={{ left: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Controle de Andamento do Vídeo (Sem Metrônomo Externo) */}
        <div className="px-3.5 sm:px-6 py-2.5 sm:py-3 bg-zinc-900/90 border-t border-zinc-800/80 flex items-center justify-center shrink-0">
          <div className="flex items-center space-x-2.5 sm:space-x-3 bg-zinc-950 px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-2xl border border-zinc-800 shadow-inner">
            <span className="text-[11px] sm:text-xs font-bold text-zinc-400 uppercase tracking-wider mr-0.5 sm:mr-1">Andamento</span>
            
            <button
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                try { (e.target as HTMLElement).setPointerCapture(e.pointerId); } catch(err) {}
                startBpmChange(-1);
              }}
              onPointerUp={(e) => {
                try { (e.target as HTMLElement).releasePointerCapture(e.pointerId); } catch(err) {}
                stopBpmChange();
              }}
              onPointerLeave={stopBpmChange}
              onPointerCancel={stopBpmChange}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-zinc-800 hover:bg-zinc-700 active:bg-amber-500 active:text-black text-amber-400 flex items-center justify-center transition-all active:scale-95 cursor-pointer select-none touch-none touch-manipulation shadow-md"
              title="Diminuir andamento (-1 BPM)"
            >
              <Minus size={18} />
            </button>

            <div className="px-2 sm:px-3 text-center min-w-[88px] sm:min-w-[100px] select-none">
              <span className="text-sm sm:text-lg font-black text-amber-400 font-mono tracking-tight">{bpm} BPM</span>
            </div>

            <button
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                try { (e.target as HTMLElement).setPointerCapture(e.pointerId); } catch(err) {}
                startBpmChange(1);
              }}
              onPointerUp={(e) => {
                try { (e.target as HTMLElement).releasePointerCapture(e.pointerId); } catch(err) {}
                stopBpmChange();
              }}
              onPointerLeave={stopBpmChange}
              onPointerCancel={stopBpmChange}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-zinc-800 hover:bg-zinc-700 active:bg-amber-500 active:text-black text-amber-400 flex items-center justify-center transition-all active:scale-95 cursor-pointer select-none touch-none touch-manipulation shadow-md"
              title="Aumentar andamento (+1 BPM)"
            >
              <Plus size={18} />
            </button>
          </div>
        </div>

        {/* Player Controls Bar */}
        <div className="flex items-center justify-center space-x-3 sm:space-x-4 px-4 sm:px-6 py-2.5 sm:py-3.5 bg-zinc-950 border-t border-zinc-900 shrink-0">
          <button
            onClick={handleRestart}
            className="flex items-center space-x-1.5 sm:space-x-2 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-full bg-zinc-900 hover:bg-zinc-800 active:bg-amber-500/20 text-zinc-300 hover:text-amber-400 font-bold text-xs sm:text-sm transition-all border border-zinc-800 hover:border-amber-500/40 cursor-pointer shadow-md"
            title="Voltar ao início do treino (0:00)"
          >
            <RotateCcw size={16} className="text-amber-400 shrink-0" />
            <span>Voltar ao início</span>
          </button>

          <button
            onClick={togglePlay}
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-amber-500 hover:bg-amber-400 text-black flex items-center justify-center transition-all transform hover:scale-105 active:scale-95 shadow-[0_0_20px_rgba(245,158,11,0.4)] cursor-pointer shrink-0"
            title={isPlaying ? "Pausar" : "Iniciar / Continuar"}
          >
            {isPlaying ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" className="ml-0.5" />}
          </button>
        </div>

      </div>
    </div>
  );
}
